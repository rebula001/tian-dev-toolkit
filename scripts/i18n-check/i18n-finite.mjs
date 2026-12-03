// 从简单 Vue 模板和相对导入中保守寻找动态翻译的固定候选。
import path from 'node:path';

// 查找具名相对导入对应的源码；不执行目标模块。
function importedSource(source, file, name, sources) {
  const imports = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(imports)) {
    if (!match[2].startsWith('.')) continue;
    if (!match[1].split(',').some((item) => item.trim() === name)) continue;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), match[2]));
    const found = sources.find((item) => [target, `${target}.ts`, `${target}.js`, `${target}.mjs`].includes(item.file));
    if (found) return found;
  }
  return null;
}

// 仅从纯字符串数组字面量收集名称。
function arrayValues(source, name) {
  const match = new RegExp(String.raw`\b(?:export\s+)?const\s+${name}\s*=\s*\[([^\]]*)\]`).exec(source);
  if (!match) return null;
  const parts = match[1].split(',').map((part) => part.trim());
  if (parts.at(-1) === '') parts.pop();
  const values = parts.map((part) => /^(['"])([\w-]+)\1$/.exec(part)?.[2]);
  return values.includes(undefined) ? null : values;
}

// 从导出函数的简单对象字面量中收集字段名，仅用于人工核对。
function functionKeys(source, name) {
  const match = new RegExp(String.raw`\bexport\s+function\s+${name}\s*\([^)]*\)\s*\{\s*return\s*\{([\s\S]*?)\n\s*\};`).exec(source);
  if (!match || /\.\.\.|^[ \t]*\[/m.test(match[1])) return null;
  return [...match[1].matchAll(/^[ \t]*([A-Za-z_$][\w$]*)[ \t]*:/gm)].map((item) => item[1]);
}

// 从当前调用所属标签中提取循环变量及数据源。
function loopInfo(source, pattern) {
  const lines = source.split('\n');
  const offset = lines.slice(0, pattern.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + pattern.column - 1;
  const tag = source.slice(source.lastIndexOf('<', offset), offset);
  const loop = /v-for="\s*(?:\(\s*\w+\s*,\s*(\w+)\s*\)|(\w+))\s+in\s+(\w+)\s*"/.exec(tag);
  if (!loop) return null;
  const call = source.slice(offset, offset + 300);
  const interpolation = /\$\{(\w+)\}|\+\s*(\w+)/.exec(call);
  if (!interpolation || (interpolation[1] ?? interpolation[2]) !== (loop[1] ?? loop[2])) return null;
  return { variable: loop[1] ?? loop[2], collection: loop[3], object: !!loop[1] };
}

// 只报告可定位到简单声明的候选，不推断其完整性。
export function findImportedCandidates(source, pattern, sources) {
  const loop = loopInfo(source.text, pattern);
  if (!loop) return null;
  let name = loop.collection;
  if (loop.object) {
    const computed = new RegExp(String.raw`\bconst\s+${name}\s*=\s*computed\(\s*\(\)\s*=>\s*(\w+)\(`).exec(source.text);
    if (!computed) return null;
    name = computed[1];
  }
  const target = importedSource(source.text, source.file, name, sources);
  if (!target) return null;
  const values = loop.object ? functionKeys(target.text, name) : arrayValues(target.text, name);
  if (!values?.length) return null;
  return { source: target.file, candidates: values.map((value) => `${pattern.prefix}${value}${pattern.suffix}`) };
}

// 从同一文件的简单选择器绑定中提取固定选项；结果仍须人工确认。
export function findBoundOptionsCandidates(source, pattern) {
  const lines = source.split('\n');
  const line = lines[pattern.line - 1] ?? '';
  const call = line.slice((pattern.column ?? 1) - 1);
  const match = /\$\{([A-Za-z_$][\w$]*)(?:\.value)?\}/.exec(call);
  if (!match) return null;
  const variable = match[1];
  const tags = source.match(/<Listbox\b[^>]*>/g) ?? [];
  const matching = tags.filter((tag) => tag.includes(`v-model="${variable}"`));
  if (matching.length !== 1) return null;
  const options = /:options="([A-Za-z_$][\w$]*)"/.exec(matching[0])?.[1];
  if (!options) return null;
  const declaration = `const ${options} = computed(() =>`;
  const start = source.indexOf(declaration);
  if (start < 0 || source.includes(declaration, start + 1)) return null;
  const definition = source.slice(start + declaration.length).trimStart();
  if (!definition.startsWith('[')) return null;
  const end = definition.indexOf(']');
  if (end < 0) return null;
  const parts = definition.slice(1, end).split(',').map((part) => part.trim());
  if (parts.at(-1) === '') parts.pop();
  const values = parts.map((part) => /^(['"])([\w-]+)\1$/.exec(part)?.[2]);
  if (!values.length || values.includes(undefined)) return null;
  return [...new Set(values.map((value) => `${pattern.prefix}${value}${pattern.suffix}`))];
}
