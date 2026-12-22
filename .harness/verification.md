# Tian Dev Toolkit 验证约定

## Harness、文档与模板

- 核对入口、相对链接和章节锚点。调整模板时，将涉及的文件复制到临时项目，验证新项目的协作入口能够定位项目概览、模块、时段和交接。
- 涉及 Mermaid 时分别记录语法检查和实际渲染结果。按本次变更范围检查 Markdown 格式，并运行 `git diff --check`。
- 核对任务编号、验收证据和交接。更新规则时，从对应的模块或时段链接实际改动。

## 公共脚本

变更公共脚本时，从 TDT 仓库根目录运行对应的现有测试。使用方配置、运行命令和验证要求以各工具说明为准。Cloud 模拟测试覆盖模拟响应，真实连接和报告对应的提交版本需要单独核对。

| 工具           | 本地测试                                                         | 使用说明                                                |
| -------------- | ---------------------------------------------------------------- | ------------------------------------------------------- |
| 国际化检查     | `node --test scripts/i18n-check/i18n-check.test.mjs`             | [i18n 检查](../scripts/i18n-check/README.md)            |
| SonarQube 报告 | `node --test scripts/sonarqube-report/sonarqube-report.test.mjs` | [SonarQube 报告](../scripts/sonarqube-report/README.md) |

## Skills

按仓库 README 核对受影响的入口、平台配置和引用文件。涉及 Git 提交规则时，在[项目通用](modules/general.md)记录授权场景和验证结果，实际执行按 [Codex Git 提交 Skill](../shared-harness/skills/codex/git-commit/SKILL.md)。
