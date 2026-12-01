// 国际化动态引用识别：保守提取常见的固定前缀、后缀和无法推断的变量调用。
const calls = /(?<![\w$])(?:t|\$t)\s*\(\s*/g;

// 读取调用的首个字符串或变量，跳过字符串中的转义字符。
function readArgument(source, start) {
  const quote = source[start];
  if (quote !== '`' && quote !== "'" && quote !== '"') return /^[A-Za-z_$][\w.$]*/.exec(source.slice(start))?.[0] ?? '';
  let index = start + 1;
  while (index < source.length) {
    if (source[index] === '\\') index += 2;
    else if (source[index++] === quote) return source.slice(start, index);
  }
  return '';
}

// 仅处理一个插值且不含转义字符的模板，复杂表达式留待人工判断。
function templatePattern(argument) {
  const match = /^`([^`\\]*)\$\{[^{}\n]+\}([^`\\]*)`$/.exec(argument);
  if (!match || match[1].includes('${') || match[2].includes('${')) return null;
  if (!match[1] && !match[2]) return null;
  return { prefix: match[1], suffix: match[2] };
}

// 识别单次字符串拼接；不能安全解析时保守标为未知。
function concatenationPattern(argument, tail) {
  const concatenation = /^\s*\+\s*[A-Za-z_$][\w.$]*(?:\s*\+\s*(['"])([^'"\\]*)\1)?/.exec(tail);
  if (!concatenation || argument.includes('\\')) return null;
  const prefix = argument.slice(1, -1);
  return prefix ? { prefix, suffix: concatenation[2] ?? '' } : null;
}

// 仅将条件两侧均为静态字符串的简单三元表达式视为已识别。
function isLiteralConditional(tail) {
  return /^[\s.\w$?!<>=&|]*\?\s*(['"])[^'"\\\n]*\1\s*:\s*(['"])[^'"\\\n]*\2\s*[,)]/.test(tail);
}

// 识别路由元数据字段，候选值仍需结合整个项目并人工核对。
function routeMetadataField(argument, tail) {
  if (argument !== 'String') return null;
  return /^\(\s*route\.meta\.([A-Za-z_$][\w$]*)\s*\)\s*[,)]/.exec(tail)?.[1] ?? null;
}

// 根据首个参数分类，不推断变量的所有可能值。
function classifyArgument(argument, tail) {
  if (!argument) return { unresolved: true };
  const field = routeMetadataField(argument, tail);
  if (field) return { metadataField: field };
  if (isLiteralConditional(tail)) return {};
  if (argument.startsWith('`')) return { pattern: templatePattern(argument), unresolved: argument.includes('${') };
  if (argument.startsWith("'") || argument.startsWith('"')) {
    const pattern = concatenationPattern(argument, tail);
    return { pattern, unresolved: !pattern && /^\s*\+/.test(tail) };
  }
  return { unresolved: true };
}

// 根据源码提取常见模式和变量调用及其位置。
export function findDynamicReferences(source, file) {
  const patterns = [];
  const unresolved = [];
  const metadata = [];
  for (const match of source.matchAll(calls)) {
    const start = match.index + match[0].length;
    const argument = readArgument(source, start);
    const position = { file, line: source.slice(0, match.index).split('\n').length };
    const result = classifyArgument(argument, source.slice(start + argument.length));
    if (result.pattern) patterns.push({ ...result.pattern, ...position, column: match.index - source.lastIndexOf('\n', match.index - 1) });
    else if (result.metadataField) metadata.push({ field: result.metadataField, ...position });
    else if (result.unresolved) unresolved.push({ ...position, column: match.index - source.lastIndexOf('\n', match.index - 1) });
  }
  return { patterns, unresolved, metadata };
}

// 插值至少匹配一个字符，避免将固定前后缀本身误当成动态 key。
export function matchesDynamicPattern(key, pattern) {
  return key.startsWith(pattern.prefix) && key.endsWith(pattern.suffix) && key.length > pattern.prefix.length + pattern.suffix.length;
}

// 从源码文字收集同名元数据的静态候选值，不声称穷举运行时路由。
export function findMetadataCandidates(sources, field) {
  const safeField = field.replaceAll('$', String.raw`\$`);
  const expression = new RegExp(String.raw`\b${safeField}\s*:\s*(['"])([^'"\\\n]*)\1`, 'g');
  return [...new Set(sources.flatMap((source) => [...source.text.matchAll(expression)].map((match) => match[2])))];
}

// 根据报告的行列定位翻译调用的参数起点。
function callArgumentStart(source, reference) {
  const lines = source.split('\n');
  const offset = lines.slice(0, reference.line - 1).reduce((sum, line) => sum + line.length + 1, 0);
  const callOffset = offset + (reference.column ?? 1) - 1;
  const call = /^(?:t|\$t)\s*\(/.exec(source.slice(callOffset));
  return call ? callOffset + call[0].length : -1;
}

// 从参数起点读取配对括号中的表达式；无法闭合时返回空值。
function readBalancedExpression(source, start) {
  let depth = 1;
  let quote = '';
  let end = start;
  for (; end < source.length && depth; end++) {
    const character = source[end];
    if (quote) {
      if (character === '\\') end++;
      if (character === quote) quote = '';
      continue;
    }
    if (character === '"' || character === "'" || character === '`') quote = character;
    else if (character === '(') depth++;
    else if (character === ')') depth--;
  }
  if (depth) return null;
  return source.slice(start, end - 1);
}

// 定位调用并读取首个表达式。
function readCallExpression(source, reference) {
  const start = callArgumentStart(source, reference);
  return start < 0 ? null : readBalancedExpression(source, start);
}

// 为无法推断的调用提供同一表达式或赋值中出现的候选键；不代表完整数据流。
export function findReferenceCandidates(source, reference, keys) {
  const expression = readCallExpression(source, reference);
  if (expression === null) return [];
  const texts = [expression];
  const variable = /^\s*([A-Za-z_$][\w$]*)\s*$/.exec(expression)?.[1];
  if (variable) {
    const escaped = variable.replaceAll('$', String.raw`\$`);
    const assignments = new RegExp(String.raw`\b${escaped}\s*=\s*([^;\n]+)`, 'g');
    for (const match of source.matchAll(assignments)) texts.push(match[1]);
  }
  const functionName = /^\s*([A-Za-z_$][\w$]*)\s*\(/.exec(expression)?.[1];
  if (functionName) {
    const escaped = functionName.replaceAll('$', String.raw`\$`);
    const declaration = new RegExp(String.raw`\bfunction\s+${escaped}\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}`).exec(source);
    if (declaration) texts.push(declaration[1]);
  }
  return [...keys].filter((key) => texts.some((text) => text.includes(`'${key}'`) || text.includes(`"${key}"`)));
}

// 查找局部变量赋值中引用的路由元数据字段，结果仍需人工确认。
export function findReferenceMetadataField(source, reference) {
  const line = source.split('\n')[reference.line - 1] ?? '';
  const call = /^(?:t|\$t)\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/.exec(line.slice((reference.column ?? 1) - 1));
  if (!call) return null;
  const name = call[1].replaceAll('$', String.raw`\$`);
  const declaration = new RegExp(String.raw`\b(?:const|let)\s+${name}\s*=\s*([^;]+);`).exec(source)?.[1];
  if (!declaration) return null;
  const fields = [...new Set([...declaration.matchAll(/\broute\.meta\.([A-Za-z_$][\w$]*)/g)].map((match) => match[1]))];
  return fields.length === 1 ? fields[0] : null;
}

// 查找直接在字面量字符串数组上调用 map 的有限候选；不推断其他数据来源。
export function findLiteralArrayCandidates(source, pattern) {
  const start = callArgumentStart(source, pattern);
  if (start < 0) return null;
  const argument = readArgument(source, start);
  const variable = /^`[^`\\]*\$\{([A-Za-z_$][\w$]*)\}[^`\\]*`$/.exec(argument)?.[1];
  if (!variable) return null;
  const before = source.slice(Math.max(0, start - 2048), start);
  const match = /\[((?:\s*['"][A-Za-z0-9_-]+['"]\s*,?)+)\]\s*\.map\(\s*\(?\s*([A-Za-z_$][\w$]*)\s*\)?\s*=>[^;]{0,300}$/.exec(before);
  if (!match || match[2] !== variable) return null;
  const values = [...match[1].matchAll(/['"]([A-Za-z0-9_-]+)['"]/g)].map((item) => item[1]);
  return [...new Set(values.map((value) => `${pattern.prefix}${value}${pattern.suffix}`))];
}
