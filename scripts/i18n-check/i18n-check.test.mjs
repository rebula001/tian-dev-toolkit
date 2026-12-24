// 国际化检查测试：覆盖配置、重复键、多语言一致性与扫描边界。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { findDuplicateKeys, formatLocation, inspect, parseConfig, placeholders, summarizeHints } from './i18n-check.mjs';
import { findBoundOptionsCandidates } from './i18n-finite.mjs';
import { findDynamicReferences, matchesDynamicPattern, findMetadataCandidates, findReferenceCandidates, findReferenceMetadataField, findLiteralArrayCandidates } from './i18n-dynamic.mjs';

test('发现同级重复键，同时允许不同对象使用相同键名', () => {
  assert.deepEqual(findDuplicateKeys('{\n "a": {"x": 1, "x": 2}, "b": {"x": 3}\n}'), [{ key: 'a.x', line: 2, column: 16 }]);
});
test('检查配置及命名占位符', () => {
  assert.throws(() => parseConfig('locales=x\nsources=x'), /defaultLocale/);
  assert.throws(() => parseConfig('locales=x\nlocales=y'), /重复/);
  assert.deepEqual(placeholders('{count} {name} {count}'), ['count', 'name']);
});
test('全项目扫描排除 tests 和翻译文件，区别错误与待确认', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-check-'));
  try {
    await mkdir(path.join(root, 'src', 'locales'), { recursive: true });
    await mkdir(path.join(root, 'src', 'tests'), { recursive: true });
    await writeFile(
      path.join(root, '.i18n.properties'),
      'locales=src/locales\nsources=src\ndefaultLocale=de\npreserve=app.public\nduplicateValues=true\n'
    );
    await writeFile(path.join(root, 'src/locales/de.json'), JSON.stringify({ app: { used: 'Hallo {name}', missing: 'Text', public: 'Öffentlich' } }));
    await writeFile(path.join(root, 'src/locales/en.json'), JSON.stringify({ app: { used: 'Hi {other}', missing: 'Text', public: 'Public' } }));
    await writeFile(path.join(root, 'src/main.ts'), "t(flag ? 'app.used' : 'app.other')");
    await writeFile(path.join(root, 'src/tests/test.ts'), "t('app.missing')");
    await writeFile(path.join(root, 'src/ignored.test.ts'), "t('app.missing')");
    const result = await inspect(root);
    assert.equal(result.fileCount, 1);
    assert.deepEqual(result.uncertain, ['app.missing']);
    assert.deepEqual(result.errors, ['en 占位符不一致：app.used']);
    assert.deepEqual(result.duplicateValues, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('不能将测试目录的子目录配置为扫描源', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-source-'));
  try {
    await mkdir(path.join(root, 'src/locales'), { recursive: true });
    await mkdir(path.join(root, 'tests/e2e'), { recursive: true });
    await writeFile(path.join(root, '.i18n.properties'), 'locales=src/locales\nsources=tests/e2e\ndefaultLocale=de\n');
    await writeFile(path.join(root, 'src/locales/de.json'), '{}');
    await writeFile(path.join(root, 'src/locales/en.json'), '{}');
    await assert.rejects(inspect(root), /扫描目录被排除/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('发现重复翻译值仅作为可选提示', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-values-'));
  try {
    await mkdir(path.join(root, 'src/locales'), { recursive: true });
    await writeFile(path.join(root, '.i18n.properties'), 'locales=src/locales\nsources=src\ndefaultLocale=de\nduplicateValues=true\n');
    await writeFile(path.join(root, 'src/locales/de.json'), JSON.stringify({ first: 'Gleich', second: 'Gleich' }));
    await writeFile(path.join(root, 'src/locales/en.json'), JSON.stringify({ first: 'Same', second: 'Same' }));
    await writeFile(path.join(root, 'src/main.ts'), "t('first'); t('second')");
    const result = await inspect(root);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.duplicateValues, [
      { locale: 'de', keys: ['first', 'second'] },
      { locale: 'en', keys: ['first', 'second'] }
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('语言不一致、空值和重复键都报告为错误', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-errors-'));
  try {
    await mkdir(path.join(root, 'src/locales'), { recursive: true });
    await writeFile(path.join(root, '.i18n.properties'), 'locales=src/locales\nsources=src\ndefaultLocale=de\n');
    await writeFile(path.join(root, 'src/locales/de.json'), '{"app":{"used":"A","used":"B","missing":"Text"}}');
    await writeFile(path.join(root, 'src/locales/en.json'), '{"app":{"used":"","extra":"Value"}}');
    await writeFile(path.join(root, 'src/main.ts'), "t('app.used')");
    const result = await inspect(root);
    assert.ok(result.errors.some((item) => item.includes('重复 key：app.used')));
    assert.ok(result.errors.some((item) => item.includes('空翻译：app.used')));
    assert.ok(result.errors.some((item) => item.includes('缺少 key：app.missing')));
    assert.ok(result.errors.some((item) => item.includes('未定义的 key：app.extra')));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('识别模板、拼接及无法推断的动态引用，并保留位置', () => {
  const source = [
    't(`column.${value}`)',
    't(`column.${value}Description`)',
    "t('colors.' + color)",
    "t('column.' + value + 'Description')",
    't(detail)',
    't(`unknown.${a}.${b}`)',
    "t('static.key')"
  ].join('\n');
  const result = findDynamicReferences(source, 'src/example.vue');
  assert.deepEqual(
    result.patterns.map(({ prefix, suffix, line }) => ({ prefix, suffix, line })),
    [
      { prefix: 'column.', suffix: '', line: 1 },
      { prefix: 'column.', suffix: 'Description', line: 2 },
      { prefix: 'colors.', suffix: '', line: 3 },
      { prefix: 'column.', suffix: 'Description', line: 4 }
    ]
  );
  assert.deepEqual(result.unresolved, [
    { file: 'src/example.vue', line: 5, column: 1 },
    { file: 'src/example.vue', line: 6, column: 1 }
  ]);
  assert.equal(matchesDynamicPattern('column.textDescription', result.patterns[1]), true);
  assert.equal(matchesDynamicPattern('column.Description', result.patterns[1]), false);
  assert.equal(matchesDynamicPattern('column.text', result.patterns[1]), false);
});

test('将可能动态使用的 key 与未发现引用的 key 分开', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-dynamic-'));
  try {
    await mkdir(path.join(root, 'src/locales'), { recursive: true });
    await writeFile(path.join(root, '.i18n.properties'), 'locales=src/locales\nsources=src\ndefaultLocale=de\n');
    const messages = { column: { text: 'Text', number: 'Number' }, unused: 'Unused' };
    await writeFile(path.join(root, 'src/locales/de.json'), JSON.stringify(messages));
    await writeFile(path.join(root, 'src/locales/en.json'), JSON.stringify(messages));
    await writeFile(path.join(root, 'src/main.ts'), 't(`column.${value}`); t(detail)');
    const result = await inspect(root);
    assert.deepEqual(result.possibleDynamic, ['column.text', 'column.number']);
    assert.deepEqual(result.uncertain, ['unused']);
    assert.deepEqual(result.unresolved, [{ file: 'src/main.ts', line: 1, column: 23, candidates: [] }]);
    assert.deepEqual(result.errors, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('固定三元表达式可识别，混合变量仍需人工确认', () => {
  const source = ["t(isDark ? 'layout.light' : 'layout.dark')", "t(flag ? 'known' : unknown)", 't(String(route.meta.titleKey))'].join('\n');
  const result = findDynamicReferences(source, 'src/view.vue');
  assert.deepEqual(result.unresolved, [{ file: 'src/view.vue', line: 2, column: 1 }]);
  assert.deepEqual(result.metadata, [{ file: 'src/view.vue', line: 3, field: 'titleKey' }]);
  assert.deepEqual(findMetadataCandidates([{ text: "meta: { titleKey: 'layout.a' }, { titleKey: 'layout.b' }" }], 'titleKey'), [
    'layout.a',
    'layout.b'
  ]);
  assert.deepEqual(findMetadataCandidates([{ text: 'const x = 1' }], 'titleKey'), []);
});


test('识别比较条件和可选链，混合动态分支仍需确认', () => {
  const source = [
    "t(rows.value.size > 1 ? 'database.rows' : 'database.row')",
    "t(row?.count === 1 ? 'database.column' : 'database.row')",
    "t(rows.value.size > 1 ? 'database.rows' : unknown)"
  ].join('\n');
  assert.deepEqual(findDynamicReferences(source, 'src/view.vue').unresolved, [{ file: 'src/view.vue', line: 3, column: 1 }]);
});


test('从条件和变量赋值提取候选，仍保留不确定状态', () => {
  const source = [
    "let detail = 'messages.first';",
    "if (other) detail = 'messages.second';",
    't(detail)',
    "t(kind === 'row' ? 'messages.first' : 'messages.second')",
    't(external)'
  ].join('\n');
  const keys = ['messages.first', 'messages.second', 'messages.unused'];
  assert.deepEqual(findReferenceCandidates(source, { line: 3, column: 1 }, keys), ['messages.first', 'messages.second']);
  assert.deepEqual(findReferenceCandidates(source, { line: 4, column: 1 }, keys), ['messages.first', 'messages.second']);
  assert.deepEqual(findReferenceCandidates(source, { line: 5, column: 1 }, keys), []);
});


test('从同文件函数映射提取候选，不推断外部函数', () => {
  const source = [
    'function errorKey(error) {',
    "  const keys = { duplicate: 'messages.duplicate' };",
    "  return keys[error] || 'messages.failed';",
    '}',
    't(errorKey(error))',
    't(external(error))'
  ].join('\n');
  const keys = ['messages.duplicate', 'messages.failed'];
  assert.deepEqual(findReferenceCandidates(source, { line: 5, column: 1 }, keys), keys);
  assert.deepEqual(findReferenceCandidates(source, { line: 6, column: 1 }, keys), []);
});


test('同一行多个翻译调用按列定位，候选属于正确调用', () => {
  const source = "let detail = 'messages.detail'; t('messages.summary'); t(detail)";
  const unresolved = findDynamicReferences(source, 'src/view.vue').unresolved;
  assert.equal(unresolved.length, 1);
  assert.deepEqual(findReferenceCandidates(source, unresolved[0], ['messages.summary', 'messages.detail']), ['messages.detail']);
});


test('从局部变量发现路由元数据字段，并拒绝混合字段', () => {
  const source = [
    "const labelKey = typeof route.meta.breadcrumbLabel === 'string' ? route.meta.breadcrumbLabel : '';",
    't(labelKey)',
    'const mixed = route.meta.first || route.meta.second;',
    't(mixed)'
  ].join('\n');
  assert.equal(findReferenceMetadataField(source, { line: 2, column: 1 }), 'breadcrumbLabel');
  assert.equal(findReferenceMetadataField(source, { line: 4, column: 1 }), null);
});


test('从直接 map 的固定数组生成动态键候选，不推断其他表达式', () => {
  const source = "['text', 'number'].map((value) => ({ label: t(`column.${value}Description`) }))";
  const pattern = findDynamicReferences(source, 'src/view.vue').patterns[0];
  assert.deepEqual(findLiteralArrayCandidates(source, pattern), ['column.textDescription', 'column.numberDescription']);
  const unknown = "[someValue].map((value) => t(`column.${value}`))";
  assert.equal(findLiteralArrayCandidates(unknown, findDynamicReferences(unknown, 'src/view.vue').patterns[0]), null);
});

test('固定数组候选报告默认语言缺失，保留动态引用提示', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-array-'));
  try {
    await mkdir(path.join(root, 'src/locales'), { recursive: true });
    await writeFile(path.join(root, '.i18n.properties'), 'locales=src/locales\nsources=src\ndefaultLocale=de\n');
    for (const locale of ['de', 'en']) await writeFile(path.join(root, `src/locales/${locale}.json`), JSON.stringify({ column: { text: 'Text' } }));
    await writeFile(path.join(root, 'src/main.ts'), "['text', 'number'].map((value) => t(`column.${value}`))");
    const result = await inspect(root);
    assert.deepEqual(result.finiteArrays[0].missing, ['column.number']);
    assert.deepEqual(result.possibleDynamic, ['column.text']);
    assert.deepEqual(result.errors, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('从相对导入的数组和函数返回对象列出候选，拒绝动态数组及展开字段', async () => {
  const { findImportedCandidates } = await import('./i18n-finite.mjs');
  const source = { file: 'src/Example.vue', text: `
import { colors, check } from './values';
const rules = computed(() => check(value));
<button v-for="color in colors" :title="t('colors.' + color)"></button>
<li v-for="(valid, rule) in rules">{{ t(\`rules.${'${rule}'}\`) }}</li>` };
  const values = { file: 'src/values.ts', text: `
export const colors = ['red', 'blue'] as const;
export function check(value) {
  return {
    required: !!value,
    long: value.length > 8
  };
}` };
  const patterns = findDynamicReferences(source.text, source.file).patterns;
  assert.deepEqual(findImportedCandidates(source, patterns[0], [source, values]).candidates, ['colors.red', 'colors.blue']);
  assert.deepEqual(findImportedCandidates(source, patterns[1], [source, values]).candidates, ['rules.required', 'rules.long']);
  const dynamic = { ...values, text: values.text.replace("['red', 'blue']", '[other]') };
  assert.equal(findImportedCandidates(source, patterns[0], [source, dynamic]), null);
  const spread = { ...values, text: values.text.replace('required: !!value,', '...other,') };
  assert.equal(findImportedCandidates(source, patterns[1], [source, spread]), null);
});

test('导入数据候选列出缺少的翻译，不误报为确定错误', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-import-'));
  try {
    await mkdir(path.join(root, 'src/locales'), { recursive: true });
    await writeFile(path.join(root, '.i18n.properties'), 'locales=src/locales\nsources=src\ndefaultLocale=de\n');
    for (const locale of ['de', 'en']) await writeFile(path.join(root, `src/locales/${locale}.json`), JSON.stringify({ colors: { red: 'Red' } }));
    await writeFile(path.join(root, 'src/colors.ts'), "export const colors = ['red', 'blue'] as const;");
    await writeFile(path.join(root, 'src/example.vue'), "import { colors } from './colors';\n<button v-for=\"color in colors\" :title=\"t('colors.' + color)\"></button>");
    const result = await inspect(root);
    assert.deepEqual(result.importedCandidates[0].missing, ['colors.blue']);
    assert.deepEqual(result.errors, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('固定数组识别拒绝异常字符串及大量空白输入', async () => {
  const { findImportedCandidates } = await import('./i18n-finite.mjs');
  const view = { file: 'src/Example.vue', text: `import { colors } from './values';\n<button v-for="color in colors" :title="t('colors.' + color)"></button>` };
  const pattern = findDynamicReferences(view.text, view.file).patterns[0];
  for (const array of [`['red', ${' '.repeat(100000)}other]`, `['red", 'blue']`, `['red',, 'blue']`]) {
    const values = { file: 'src/values.ts', text: `export const colors = ${array};` };
    assert.equal(findImportedCandidates(view, pattern, [view, values]), null);
  }
});

// 输出文件位置不依赖命令执行目录。
test('将项目相对路径转换为带行号的绝对路径', () => {
  assert.equal(formatLocation('/projects/fwm', 'fwm-dev/src/App.vue', 29), '/projects/fwm/fwm-dev/src/App.vue:29');
});

// 只从明确绑定的简单固定选项推断候选，拒绝动态选项。
test('从选择器绑定提取动态翻译的固定候选', () => {
  const source = `const types = computed(() => ['text', 'number'].map((value) => ({ value })));
const selectedType = ref('text');
const label = t(\`type.\${selectedType.value}Description\`);
<Listbox v-model="selectedType" :options="types" />`;
  const pattern = findDynamicReferences(source, 'test.vue').patterns[0];
  assert.deepEqual(findBoundOptionsCandidates(source, pattern), ['type.textDescription', 'type.numberDescription']);
  assert.equal(findBoundOptionsCandidates(source.replace("'number'", 'other'), pattern), null);
});

// 只统计动态匹配键中的候选，重复候选不重复计数。
test('将动态键和无法推断调用按候选情况分类', () => {
  const summary = summarizeHints({
    possibleDynamic: ['a.x', 'a.y', 'a.z'],
    finiteArrays: [{ candidates: ['a.x', 'a.extra'] }],
    importedCandidates: [{ candidates: ['a.x', 'a.y'] }],
    unresolved: [{ candidates: ['a.x'] }, { candidates: [] }]
  });
  assert.deepEqual(summary, { grouped: 2, ungrouped: 1, withCandidates: 1, withoutCandidates: 1 });
});

test('静态键检查覆盖 Vue 表达式和脚本，忽略动态调用、注释和其他对象的方法', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'i18n-static-'));
  try {
    await mkdir(path.join(root, 'locales'));
    await mkdir(path.join(root, 'shared'));
    const config = 'locales=locales\nsources=.\ndefaultLocale=de\n';
    await writeFile(path.join(root, '.i18n.properties'), config);
    for (const language of ['de', 'en']) {
      await writeFile(path.join(root, 'locales', `${language}.json`), '{"preview":{"title":"Title"}}');
      await writeFile(path.join(root, 'shared', `${language}.json`), '{"layout":{"title":"Layout"}}');
    }
    const source = [
      '<script setup>',
      "// t('preview.comment')",
      "const source = \"t('preview.sample')\";",
      "const pattern = /t('preview.regex')/;",
      "other.t('preview.other');",
      "i18n.global.t('preview.titel');",
      "t('layout.title');",
      "t('preview.' + suffix);",
      '</script>',
      '<template>',
      "  <!-- {{ t('preview.hidden') }} -->",
      '  <span title="ordinary">{{ $t(\'preview.missing\') }}</span>',
      '  <span :title="t(\'preview.missingAttribute\')">{{ t(\'preview.title\') }}</span>',
      '</template>'
    ].join('\n');
    const file = path.join(root, 'Example.vue');
    await writeFile(file, source);
    assert.deepEqual((await inspect(root)).errors, []);
    await writeFile(path.join(root, '.i18n.properties'), `${config}checkStaticKeys=true\nadditionalLocales=shared\n`);
    const result = await inspect(root);
    assert.deepEqual(result.errors, [
      `${file}:6:1 静态翻译键未定义：preview.titel（词库：locales + shared）`,
      `${file}:12:29 静态翻译键未定义：preview.missing（词库：locales + shared）`,
      `${file}:13:17 静态翻译键未定义：preview.missingAttribute（词库：locales + shared）`
    ]);
    assert.throws(() => parseConfig(`${config}checkStaticKeys=sometimes\n`), /checkStaticKeys/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
