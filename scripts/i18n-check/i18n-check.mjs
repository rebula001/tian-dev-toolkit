// 项目国际化检查：按配置核对语言文件，并保守识别源码中的翻译键引用。
import { readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { findStaticReferences } from './i18n-static.mjs';
import { findBoundOptionsCandidates, findImportedCandidates } from './i18n-finite.mjs';
import { findDynamicReferences, matchesDynamicPattern, findMetadataCandidates, findReferenceCandidates, findReferenceMetadataField, findLiteralArrayCandidates } from './i18n-dynamic.mjs';

const sourceExtensions = new Set(['.vue', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const excludedNames = new Set([
  'tests',
  '__tests__',
  'node_modules',
  'dist',
  'dist-ssr',
  'coverage',
  'test-results',
  'playwright-report',
  'docs',
  'public',
  '.git',
  '.local',
  '.vscode',
  '.sonarlint',
  '.sonarqube-report',
  '.agents',
  '.codex',
  '.aws'
]);

// 解析项目配置；未知或重复配置应显式报错。
export function parseConfig(text) {
  const values = {};
  const keys = new Set(['locales', 'sources', 'defaultLocale', 'exclude', 'preserve', 'duplicateValues', 'checkStaticKeys', 'additionalLocales']);
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    const key = line.slice(0, separator).trim();
    if (separator < 0 || !keys.has(key))
      throw new Error(`配置第 ${index + 1} 行无效`);
    if (Object.hasOwn(values, key)) throw new Error(`配置项重复：${key}`);
    values[key] = line.slice(separator + 1).trim();
  }
  for (const key of ['locales', 'sources', 'defaultLocale']) if (!values[key]) throw new Error(`缺少配置项：${key}`);
  if (values.duplicateValues && !['true', 'false'].includes(values.duplicateValues)) throw new Error('duplicateValues 必须为 true 或 false');
  if (values.checkStaticKeys && !['true', 'false'].includes(values.checkStaticKeys)) throw new Error('checkStaticKeys 必须为 true 或 false');
  const list = (value) =>
    value
      ? value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
  return {
    locales: values.locales,
    sources: list(values.sources),
    defaultLocale: values.defaultLocale,
    exclude: list(values.exclude),
    preserve: list(values.preserve),
    duplicateValues: values.duplicateValues === 'true',
    checkStaticKeys: values.checkStaticKeys === 'true',
    additionalLocales: list(values.additionalLocales)
  };
}

// 在 JSON 解析前扫描对象键，报告同一对象内被覆盖的重复键。
export function findDuplicateKeys(text) {
  JSON.parse(text);
  const duplicates = [];
  let index = 0;
  const whitespace = () => {
    while (/\s/.test(text[index] ?? '') && index < text.length) index++;
  };
  function string() {
    const start = index++;
    while (index < text.length) {
      if (text[index] === '\\') {
        index += 2;
        continue;
      }
      if (text[index++] === '"') return JSON.parse(text.slice(start, index));
    }
    throw new Error('JSON 字符串未闭合');
  }
  function object(keys) {
    index++;
    const seen = new Set();
    whitespace();
    while (text[index] !== '}') {
      whitespace();
      const offset = index;
      const key = string();
      if (seen.has(key)) {
        const before = text.slice(0, offset);
        duplicates.push({ key: [...keys, key].join('.'), line: before.split('\n').length, column: offset - before.lastIndexOf('\n') });
      }
      seen.add(key);
      whitespace();
      index++;
      value([...keys, key]);
      whitespace();
      if (text[index] === ',') index++;
    }
    index++;
  }
  function array(keys) {
    index++;
    whitespace();
    while (text[index] !== ']') {
      value(keys);
      whitespace();
      if (text[index] === ',') index++;
    }
    index++;
  }
  function value(keys) {
    whitespace();
    if (text[index] === '{') object(keys);
    else if (text[index] === '[') array(keys);
    else if (text[index] === '"') string();
    else while (index < text.length && !/[\s,}\]]/.test(text[index])) index++;
  }
  value([]);
  return duplicates;
}

// 将多层翻译对象转为完整 key；非字符串叶子被单独报告。
export function flattenMessages(value, prefix = '', result = new Map(), invalid = []) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid.push(prefix || '<root>');
    return { result, invalid };
  }
  for (const [key, entry] of Object.entries(value)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof entry === 'string') result.set(full, entry);
    else if (entry && typeof entry === 'object' && !Array.isArray(entry)) flattenMessages(entry, full, result, invalid);
    else invalid.push(full);
  }
  return { result, invalid };
}

// 只比较命名占位符；Vue I18n 的复数等其他语法另行处理。
export function placeholders(value) {
  return [...new Set([...value.matchAll(/\{\s*([A-Za-z_][\w.-]*)\s*\}/g)].map((match) => match[1]))].sort((a, b) => a.localeCompare(b));
}

// 目录只读取配置指定范围，始终排除测试和生成文件；不跟随符号链接。
async function collect(directory, excluded, root) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(directory, entry.name);
      const relative = path.relative(root, full).split(path.sep).join('/');
      if (entry.isSymbolicLink() || excludedNames.has(entry.name) || excluded.some((item) => relative === item || relative.startsWith(`${item}/`)))
        return [];
      if (entry.isDirectory()) return collect(full, excluded, root);
      return entry.isFile() && sourceExtensions.has(path.extname(entry.name)) && !/\.(?:test|spec|pw|d)\.[^.]+$/.test(entry.name) ? [full] : [];
    })
  );
  return nested.flat();
}

// 拒绝配置指向项目根目录以外的位置。
async function projectPath(root, configured) {
  const full = await realpath(path.resolve(root, configured));
  const relative = path.relative(root, full);
  if (relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative)) throw new Error(`配置路径超出项目：${configured}`);
  return full;
}

// 读取语言文件及确定的格式错误。
async function readLocales(localeDir, localeFiles) {
  const entries = await Promise.all(localeFiles.map(async (file) => ({ file, text: await readFile(path.join(localeDir, file), 'utf8') })));
  const errors = [];
  const locales = new Map();
  for (const { file, text } of entries) {
    errors.push(...findDuplicateKeys(text).map((item) => `${file}:${item.line}:${item.column} 重复 key：${item.key}`));
    const parsed = flattenMessages(JSON.parse(text));
    errors.push(...parsed.invalid.map((key) => `${file} 的值必须为字符串或对象：${key}`));
    for (const [key, value] of parsed.result) if (!value.trim()) errors.push(`${file} 存在空翻译：${key}`);
    locales.set(file.slice(0, -5), parsed.result);
  }
  return { locales, errors };
}

// 比较一种语言与默认语言的 key 及占位符。
function compareLanguage(base, locale, messages, errors) {
  for (const [key, value] of base) {
    if (!messages.has(key)) errors.push(`${locale} 缺少 key：${key}`);
    else if (JSON.stringify(placeholders(value)) !== JSON.stringify(placeholders(messages.get(key)))) errors.push(`${locale} 占位符不一致：${key}`);
  }
  for (const key of messages.keys()) if (!base.has(key)) errors.push(`${locale} 存在默认语言未定义的 key：${key}`);
}

// 收集同一语言中相同翻译值对应的 key。
function findSameValues(locale, messages) {
  const grouped = new Map();
  for (const [key, value] of messages) {
    const keys = grouped.get(value) ?? [];
    keys.push(key);
    grouped.set(value, keys);
  }
  return [...grouped.values()].filter((keys) => keys.length > 1).map((keys) => ({ locale, keys }));
}

// 分别核对语言差异及可选的重复值。
function compareLocales(locales, defaultLocale, checkValues, errors) {
  const base = locales.get(defaultLocale);
  const duplicateValues = [];
  for (const [locale, messages] of locales) {
    if (locale !== defaultLocale) compareLanguage(base, locale, messages, errors);
    if (checkValues) duplicateValues.push(...findSameValues(locale, messages));
  }
  return duplicateValues;
}

// 合并运行时共用的词库，仅将所有词库都未定义的静态键报告为错误。
async function checkStaticReferences(root, config, sources, locales, errors) {
  const keys = new Set([...locales.values()].flatMap((messages) => [...messages.keys()]));
  for (const directory of config.additionalLocales) {
    const localeDir = await projectPath(root, directory);
    const files = (await readdir(localeDir)).filter((file) => file.endsWith('.json'));
    if (!files.length) throw new Error(`附加词库未找到 JSON 翻译：${directory}`);
    const additional = await readLocales(localeDir, files);
    for (const locale of additional.locales.values()) for (const key of locale.keys()) keys.add(key);
  }

  const catalogues = [config.locales, ...config.additionalLocales].join(' + ');
  for (const source of sources) {
    for (const { key, file, line, column } of findStaticReferences(source.text, source.file)) {
      if (!keys.has(key)) errors.push(`${formatLocation(root, file, line)}:${column} 静态翻译键未定义：${key}（词库：${catalogues}）`);
    }
  }
}

// 并行扫描项目配置的目录并去重。
async function collectSources(root, config, excluded) {
  const groups = await Promise.all(
    config.sources.map(async (source) => {
      const directory = await projectPath(root, source);
      const relative = path.relative(root, directory).split(path.sep).join('/');
      if (
        relative.split('/').some((part) => excludedNames.has(part)) ||
        excluded.some((item) => relative === item || relative.startsWith(`${item}/`))
      )
        throw new Error(`扫描目录被排除：${source}`);
      return collect(directory, excluded, root);
    })
  );
  const files = [...new Set(groups.flat())].sort((a, b) => a.localeCompare(b));
  if (!files.length) throw new Error('未找到可扫描的源码文件，请检查 sources 配置');
  return Promise.all(files.map(async (file) => ({ file: path.relative(root, file).split(path.sep).join('/'), text: await readFile(file, 'utf8') })));
}

// 执行检查；未发现静态引用仅为人工确认提示，不会自动删除。
export async function inspect(project) {
  const root = await realpath(project);
  const config = parseConfig(await readFile(path.join(root, '.i18n.properties'), 'utf8'));
  const localeDir = await projectPath(root, config.locales);
  const localeFiles = (await readdir(localeDir)).filter((file) => file.endsWith('.json')).sort((a, b) => a.localeCompare(b));
  if (!localeFiles.includes(`${config.defaultLocale}.json`)) throw new Error(`未找到默认语言文件：${config.defaultLocale}.json`);
  if (localeFiles.length < 2) throw new Error('至少需要两个语言文件才能比较');
  const { locales, errors } = await readLocales(localeDir, localeFiles);
  const base = locales.get(config.defaultLocale);
  const duplicateValues = compareLocales(locales, config.defaultLocale, config.duplicateValues, errors);
  const excluded = [...config.exclude, path.relative(root, localeDir)].map((item) =>
    item.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/$/, '')
  );
  const sources = await collectSources(root, config, excluded);
  if (config.checkStaticKeys) await checkStaticReferences(root, config, sources, locales, errors);
  const content = sources.map((source) => source.text).join('\n');
  const references = sources.map((source) => findDynamicReferences(source.text, source.file));
  const patterns = references.flatMap((reference) => reference.patterns);
  const finiteArrays = patterns.flatMap((pattern) => {
    const source = sources.find((item) => item.file === pattern.file);
    const candidates = source ? (findLiteralArrayCandidates(source.text, pattern) ?? findBoundOptionsCandidates(source.text, pattern)) : null;
    if (!candidates) return [];
    return [{ file: pattern.file, line: pattern.line, candidates, missing: candidates.filter((key) => !base.has(key)) }];
  });
  const importedCandidates = patterns.flatMap((pattern) => {
    const source = sources.find((item) => item.file === pattern.file);
    const found = source ? findImportedCandidates(source, pattern, sources) : null;
    if (!found) return [];
    return [{ file: pattern.file, line: pattern.line, ...found, missing: found.candidates.filter((key) => !base.has(key)) }];
  });
  const unresolved = references.flatMap((reference) => reference.unresolved).map((reference) => {
    const source = sources.find((item) => item.file === reference.file);
    const candidates = source ? findReferenceCandidates(source.text, reference, base.keys()) : [];
    const field = source ? findReferenceMetadataField(source.text, reference) : null;
    if (field) candidates.push(...findMetadataCandidates(sources, field).filter((key) => base.has(key)));
    return { ...reference, candidates: [...new Set(candidates)] };
  });
  const metadata = references
    .flatMap((reference) => reference.metadata)
    .map((reference) => ({
      ...reference,
      candidates: findMetadataCandidates(sources, reference.field)
    }));
  const possibleDynamic = [...base.keys()].filter((key) => !content.includes(key) && patterns.some((pattern) => matchesDynamicPattern(key, pattern)));
  const preserved = (key) => config.preserve.some((item) => key === item || key.startsWith(`${item}.`));
  const uncertain = [...base.keys()].filter((key) => !preserved(key) && !content.includes(key) && !possibleDynamic.includes(key));
  return {
    config,
    errors,
    uncertain,
    possibleDynamic,
    patterns,
    finiteArrays,
    importedCandidates,
    unresolved,
    metadata,
    duplicateValues,
    fileCount: sources.length,
    localeCount: localeFiles.length
  };
}

// 使用绝对路径与行号，确保不同执行目录下均可定位源码。
export function formatLocation(root, file, line) {
  return `${path.resolve(root, file)}:${line}`;
}

// 合并来源和候选相同的调用，保留每个调用位置。
function groupImportedCandidates(items, root) {
  const groups = new Map();
  for (const item of items) {
    const key = JSON.stringify([item.source, item.candidates, item.missing]);
    const group = groups.get(key) ?? { ...item, locations: [] };
    group.locations.push(formatLocation(root, item.file, item.line));
    groups.set(key, group);
  }
  return [...groups.values()];
}

// 统计仅作为人工复核的线索，已有候选不表示引用已被证明。
export function summarizeHints(result) {
  const candidates = new Set([...result.finiteArrays, ...result.importedCandidates].flatMap((item) => item.candidates));
  const grouped = result.possibleDynamic.filter((key) => candidates.has(key)).length;
  const withCandidates = result.unresolved.filter((item) => item.candidates.length > 0).length;
  return { grouped, ungrouped: result.possibleDynamic.length - grouped, withCandidates, withoutCandidates: result.unresolved.length - withCandidates };
}

// 分组输出动态引用和其他待确认项。
function printHints(result, root) {
  const shownCandidates = new Set([...result.finiteArrays, ...result.importedCandidates].flatMap((item) => item.candidates));
  const groups = [
    [
      '动态引用模式（可能匹配，不代表确定使用）',
      result.patterns.map((pattern) => `${formatLocation(root, pattern.file, pattern.line)} ${pattern.prefix}{…}${pattern.suffix}`),
      '处'
    ],
    ['其他可能由动态模式使用（需人工确认）', result.possibleDynamic.filter((key) => !shownCandidates.has(key)), '项'],
    [
      '固定数组候选（需人工确认）',
      result.finiteArrays.map((item) => `${formatLocation(root, item.file, item.line)} → ${item.candidates.join(', ')}；默认语言缺少：${item.missing.join(', ') || '无'}`),
      '处'
    ],
    [
      '导入数据候选（需人工确认）',
      groupImportedCandidates(result.importedCandidates, root).map((item) => `${item.locations.join(', ')} ← ${path.resolve(root, item.source)}；候选：${item.candidates.join(', ')}；默认语言缺少：${item.missing.join(', ') || '无'}`),
      '处'
    ],
    [
      '路由元数据动态调用（候选值需人工确认）',
      result.metadata.map(
        (reference) => `${formatLocation(root, reference.file, reference.line)} route.meta.${reference.field} → ${reference.candidates.join(', ') || '未发现静态候选'}`
      ),
      '处'
    ],
    [
      '无法推断的调用：有候选但需确认',
      result.unresolved.filter((reference) => reference.candidates.length).map((reference) =>
        `${formatLocation(root, reference.file, reference.line)} → 候选：${reference.candidates.join(', ')}`
      ),
      '处'
    ],
    [
      '无法推断的调用：未找到候选，需人工确认',
      result.unresolved.filter((reference) => !reference.candidates.length).map((reference) =>
        formatLocation(root, reference.file, reference.line)
      ),
      '处'
    ],
    ['未发现引用（需人工确认）', result.uncertain, '项']
  ];
  for (const [label, items, unit] of groups) {
    if (!items.length) continue;
    console.log(`${label}（${items.length} ${unit}）：`);
    for (const item of items) console.log(`  ${item}`);
  }
}

// 输出扫描范围、确定错误以及需要人工复核的项目。
async function main() {
  try {
    const root = await realpath(process.argv[2] ?? process.cwd());
    const result = await inspect(root);
    console.log(`翻译目录：${result.config.locales}（${result.localeCount} 种语言）`);
    console.log(`扫描目录：${result.config.sources.join(', ')}（${result.fileCount} 个源码文件）`);
    for (const error of result.errors) console.error(`错误：${error}`);
    printHints(result, root);
    for (const group of result.duplicateValues) console.log(`相同翻译值（可合理重复）：${group.locale} ${group.keys.join(', ')}`);
    const summary = summarizeHints(result);
    console.log(
      `检查结束：${result.errors.length} 项错误，${result.uncertain.length} 项未发现引用，${result.possibleDynamic.length} 项可能动态使用（已有候选 ${summary.grouped} 项，未分组 ${summary.ungrouped} 项），${result.unresolved.length} 处无法推断（有候选 ${summary.withCandidates} 处，无候选 ${summary.withoutCandidates} 处），${result.metadata.length} 处路由元数据需确认，${result.duplicateValues.length} 组相同翻译值。`
    );
    if (result.errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(`国际化检查失败：${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
