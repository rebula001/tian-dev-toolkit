// 仅识别源码中的字面量调用，动态表达式由原有检查处理。
const tokens = /<!--[^]*?-->|\/\*[^]*?\*\/|\/\/[^\r\n]*|'(?:\\[^]|[^'\\])*'|"(?:\\[^]|[^"\\])*"|`(?:\\[^]|[^`\\])*`|(?<![\w$.])(?:i18n\.global\.t|\$?t)\s*\(\s*(?<quote>['"`])(?<key>[\w-]+(?:\.[\w-]+)*)\k<quote>\s*(?=[,)])|\/(?:\\[^]|\[(?:\\[^]|[^\]\\])*\]|[^/\\\r\n])+\/[dgimsuvy]*/g;

function findInExpressions(source, offset) {
  return [...source.matchAll(tokens)].flatMap((match) =>
    match.groups.key ? [{ key: match.groups.key, index: offset + match.index }] : []
  );
}

export function findStaticReferences(source, file) {
  let matches;
  if (file.endsWith('.vue')) {
    // 仅扫描脚本及 Vue 表达式，避免把示例文字、样式或普通属性当成调用。
    const scripts = [...source.matchAll(/<!--[^]*?-->|<script\b[^>]*>(?<code>[^]*?)<\/script\s*>/g)];
    matches = scripts.flatMap(({ groups, index, 0: block }) =>
      groups.code === undefined ? [] : findInExpressions(groups.code, index + block.indexOf('>') + 1)
    );
    const template = [...source.matchAll(/<!--[^]*?-->|<(?:script|style)\b[^>]*>[^]*?<\/(?:script|style)\s*>|\{\{\s*(?<interpolation>[^]*?)\}\}|(?<![\w:-])(?:[:@#][\w:.\[\]-]+|v-[\w:.\[\]-]+)\s*=\s*(?<delimiter>['"])(?<attribute>[^]*?)\k<delimiter>/g)];
    for (const { groups, index, 0: block } of template) {
      if (groups.interpolation !== undefined) {
        matches.push(...findInExpressions(groups.interpolation, index + block.indexOf(groups.interpolation, 2)));
      } else if (groups.attribute !== undefined) {
        matches.push(...findInExpressions(groups.attribute, index + block.indexOf(groups.delimiter) + 1));
      }
    }
  } else {
    matches = findInExpressions(source, 0);
  }
  return matches
    .sort((left, right) => left.index - right.index)
    .map(({ key, index }) => ({
      key,
      file,
      line: source.slice(0, index).split('\n').length,
      column: index - source.lastIndexOf('\n', index - 1)
    }));
}
