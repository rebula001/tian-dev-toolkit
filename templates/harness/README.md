# 项目 Harness 模板使用说明

这套模板以 TianVue 的 Harness 为参考，覆盖产品、技术、开发规则、验证、许可、模块、审阅和工作时段。模板库可扩展，各项目按自身职责建立和维护 Harness。

## 给 Agent 的指令示例

> 请先读取 Tian Dev Toolkit 的 `templates/harness/README.md`，再按说明为当前项目建立 Harness。先查阅现有项目资料，保留已经确认的规则和记录，并说明选用了哪些模板、哪些内容仍需确认。

## 按顺序构建

1. **核对目标仓库。** 查看根目录、现有协作入口、工作区改动和项目资料。已有 Harness 时，原地补齐缺项，保留有效规则、编号和历史记录。
2. **建立入口和记录。** 在目标仓库根目录建立或补充 `AGENTS.md`，使用 `.harness/` 保存项目记录。采用下表中适用的模板，将文件放在对应位置。
3. **填写可核实的信息。** 根据项目资料写明缘起、使用者、约束、执行目录及检查方法。未确定的业务、技术、许可或对外接口标“待确认”。只在缺少的信息会影响实质决定时询问用户，继续完成其余内容。
4. **接入公共 Harness。** 读取 [TDT 公共 Harness](../../shared-harness/README.md)，把通用工作流程、Markdown 规则和 Git 提交 Skill 的引用及使用时机写入项目的 `AGENTS.md`。应用、组件库等软件项目同时引用共享软件开发规则。按公共入口指引记录本地位置与 GitHub 回退方式。
5. **接通任务和交接。** 从任务索引能进入模块、进行中时段或最近交接。模块维护当前决定与任务状态，时段文档保存当时的工作与证据。只有开始实际任务才建立活动时段并登记工时。
6. **交付前检查。** 确认入口和链接可用，任务编号与索引一致，文档中的命令和执行目录对应项目实际配置，工时表连续。按适用的项目约定检查格式，只修本次范围内的文件。报告已采用的文件和仍待补充的事实。

## 模板目录和选用条件

| 模板                                                    | 目标位置                                     | 何时采用                                                           |
| ------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------ |
| [协作入口](AGENTS.md)                                   | 根目录 `AGENTS.md`                           | 所有项目，按实际环境填写入口、权限与决策边界                       |
| [产品背景与目标](.harness/product.md)                   | `.harness/product.md`                        | 所有项目。已有项目总览或设计简报时，可沿用文件名并更新链接         |
| [开发规则](.harness/development-rules.md)               | `.harness/development-rules.md`              | 记录项目特有的开发、设计或维护约定                                 |
| [技术基线](.harness/technology.md)                      | `.harness/technology.md`                     | 需要记录运行环境、框架、构建、发布方式或工具链时                   |
| [验证约定](.harness/verification.md)                    | `.harness/verification.md`                   | 记录检查命令、验收方式与证据要求                                   |
| [依赖许可](.harness/dependency-licenses.md)             | `.harness/dependency-licenses.md`            | 引入或发行依赖、字体、图标、素材等资源时                           |
| [项目工程](.harness/modules/project.md)                 | `.harness/modules/project.md`                | 维护公共工程任务和跨模块决定                                       |
| [模块文档](.harness/modules/module-template.md)         | `.harness/modules/<模块名>.md`               | 每个有明确职责的模块单独采用一份。布局、文档浏览器和组件可各有模块 |
| [审阅记录](.harness/audits/audit-template.md)           | `.harness/audits/<日期>-<主题>.md`           | 需要保存依赖、许可、架构、通知等专项盘点时                         |
| [任务入口](.harness/tasks/README.md)                    | `.harness/tasks/README.md`                   | 索引任务编号、模块、活动时段和交接                                 |
| [远期待办](.harness/tasks/pending-tasks.md)             | `.harness/tasks/pending-tasks.md`            | 记录尚未展开的项目目标                                             |
| [时段文档](.harness/tasks/sessions/session-template.md) | `.harness/tasks/sessions/YYYY-MM-DD_序号.md` | 开始或恢复具体工作时使用，填写实际时间                             |
| [工时总表](.harness/tasks/time-log.md)                  | `.harness/tasks/time-log.md`                 | 采用时段记录的项目使用，初始累计为零                               |

TianVue 的具体组件模块统一对应“模块文档”模板。有日期的审阅文件和时段快照分别对应“审阅记录”和“时段文档”。按目标项目创建同类文件，并从索引链接到实际路径。模板中的示例文件名、占位符和 TianVue 的具体任务均用于参考。

## 扩展模板库

新的文件类别如果能被不同项目复用，可以加入本目录并在上表说明用途、目标位置和选用条件。例如为设计项目增加素材和导出记录，为数据项目增加迁移与恢复方案。一次性工作保存在项目自己的模块、任务或审阅文档中。
