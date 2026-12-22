# TDT 开发规则

## 目录与职责

- `shared-harness/workflows/` 和 `shared-harness/rules/` 存放共享流程与规则，`shared-harness/` 提供阅读入口。
- `shared-harness/templates/` 存放用于初始化项目的模板，`.harness/` 记录 TDT 自身的决定、任务和验收。
- `scripts/` 按工具存放实现、使用说明和本地测试。Codex Skills 及支持文件存放在 `shared-harness/skills/codex/`。各项目按自己的协作入口选用。

## 实现与文档

遵循[共享软件开发规则](../shared-harness/rules/software-development.md)和 [Markdown 规则](../shared-harness/rules/markdown.md)。公共脚本以调用项目的配置为输入，使用说明链接到各工具的 README。Skill 目录约定和维护说明见 [Codex Skills 清单](../shared-harness/skills/codex/README.md)。

## 需要确认的变更

变更会影响其他项目的共享规则、公开工具参数、输出格式或 Git 操作权限时，记录影响范围和调用方，按[共享工作流程](../shared-harness/workflows/work-session.md)确认变更。提交、推送和发布使用用户授权的范围。

## 验证与同步

按[验证约定](verification.md)选择检查。公共路径调整时核对模板、仓库入口及已知调用方链接。执行结果和待确认项按[任务入口](tasks/README.md)归档。
