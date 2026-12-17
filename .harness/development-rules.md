# TDT 开发规则

## 目录与职责

- `workflows/` 和 `rules/` 存放共享流程与规则，`shared-harness/` 提供阅读入口。
- `templates/harness/` 存放用于初始化项目的模板，`.harness/` 记录 TDT 自身的决定、任务和验收。
- `scripts/` 按工具存放实现、使用说明和本地测试。Skill 按 Agent 平台存放在各自目录，入口和支持文件以各 Skill 的说明为准。

## 实现与文档

遵循[共享软件开发规则](../rules/software-development.md)和 [Markdown 规则](../rules/markdown.md)。公共脚本以调用项目的配置为输入，使用说明链接到各工具的 README。维护 Skill 的平台同步及目录检查见[仓库 README](../README.md)。

## 需要确认的变更

变更会影响其他项目的共享规则、公开工具参数、输出格式或 Git 操作权限时，记录影响范围和调用方，按[共享工作流程](../workflows/work-session.md)确认变更。提交、推送和发布使用用户授权的范围。

## 验证与同步

按[验证约定](verification.md)选择检查。公共路径调整时核对模板、仓库入口及已知调用方链接。执行结果和待确认项按[任务入口](tasks/README.md)归档。
