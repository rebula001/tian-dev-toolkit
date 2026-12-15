# 公共 Harness

这里是 Tian Dev Toolkit 的共享协作入口。项目在根目录 `AGENTS.md` 中引用采用的资源，并在自己的 `.harness/` 保存项目决定、任务和时段记录。

## 各项目共用

| 资源                                                                                                                 | 何时读取                                                                                         |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [工作时段流程](../workflows/work-session.md)                                                                         | 首次接手项目时通读。启动、验证、交接和收尾时查看对应步骤                                         |
| [Markdown 书写规则](../rules/markdown.md)                                                                            | 编写或修改 Harness 的 Markdown 文档前                                                            |
| Git 提交 Skill（[Codex](../codex-skills/git-commit/SKILL.md) · [Claude Code](../claude-skills/git-commit/SKILL.md)） | 用户要求准备或执行 Git 提交、分类提交或推送时，按所用 Agent 读取对应入口。Git 操作以用户授权为准 |

## 按任务采用

应用、组件库等软件项目在相关开发工作开始前读取[共享软件开发规则](../rules/software-development.md)，按实际技术栈选择章节。其他工具和 Skills 由各项目按实际需要关联。

## 在项目中接入

1. 在项目的 `AGENTS.md` 中注明公共 Harness 的本地位置及阅读时机。共享文件按[读取顺序](../workflows/work-session.md#读取共享规则)从本地优先读取，所需文件在本地不可用时优先通过 GitHub CLI 从 GitHub 读取。
2. 共享内容直接链接上面的维护文件。执行目录、验证命令、项目特有约定和当前任务写入本项目的 Harness。
3. 创建新项目的协作入口和记录时，使用[项目 Harness 模板说明](../templates/harness/README.md)。按项目需要选用并填写。
