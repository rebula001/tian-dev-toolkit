# Tian Dev Toolkit

本仓库维护可在不同项目中复用的 AI skills、工作流程、协作规则、指南和公共程序：

项目缘起、痛点和目标见[项目背景与目标](.harness/project-overview.md)。

## 项目 Harness 模板与共享资源

TDT 维护新项目可复用的 Harness 模板和参考资料。项目按实际需要采用模板，并在自己的仓库维护协作入口、项目背景、任务和时段记录。需要引用 TDT 的共享资源时，按[读取顺序](workflows/work-session.md#读取共享规则)优先使用本地文件。

- [项目 Harness 模板库与使用说明](templates/harness/README.md)供 Agent 在新项目建立协作入口、项目文档和任务记录。
- [公共 Harness 入口](shared-harness/README.md)集中列出工作时段流程、Markdown 规则和 Git 提交 Skill 的使用时机。
- [项目背景与目标模板](templates/project-overview.md)帮助各项目用统一结构说明项目缘起、痛点和目标。
- [共享软件开发规则](rules/software-development.md)适用于应用、组件库等软件项目。[Markdown 书写规则](rules/markdown.md)适用于所有项目的 Harness。

## Skills、指南与公共程序

- [Codex skills](codex-skills/README.md)
- [Claude Code skills](claude-skills/README.md)
- [参考资源清单](guides/useful-resources.md)：记录值得按需重新查看的外部 skills、工具和文档，不代表自动启用。
- [GitHub 个人私有仓库配置指南](guides/github-repository.md)：跨项目复用的默认配置参考。
- [WSL 中的 Docker Engine 安装与配置](guides/docker-wsl.md)：本地容器环境的安装计划与验证步骤。
- [SonarQube Cloud 与 VS Code 配置指南](guides/sonarqube-cloud.md)：自动分析与本地 IDE 连接的参考步骤。
- [SonarQube 报告程序](scripts/sonarqube-report/README.md)：供各项目读取 Cloud 结果并生成本地报告。
- [国际化检查程序](scripts/i18n-check/README.md)：按项目配置核对翻译文件与源码引用。

新增或修改 skill 时，同时维护 Codex 和 Claude Code 两个版本，保持功能和规则一致，并保留各自的配置差异。skill 的入口是 `SKILL.md`，按需使用同目录下的参考资料、脚本或资源。

## 编写原则

- 优先为反复出现、值得跨项目复用的流程编写 skill；项目状态和一次性事项放在对应项目文档中。
- 入口说明适用场景、必要流程和约束；较长或只在特定情况下使用的资料放入 `references/`，并从入口链接。避免多处重复维护同一规则。
- 不在仓库中保存密码、密钥或其他敏感信息；引用外部内容和资源时核实来源及许可。
- 项目应明确选择实际需要的 skills；将本仓库加入项目不代表自动启用全部 skills。项目的明确指令和规则仍然适用。
- 新增或删除 skill 时检查本 README 和 Codex、Claude Code 两个目录的 README；只更新受影响的说明和目录入口。各版本的 skill 清单分别维护在对应目录，避免重复维护。

## 在 workspace 中使用

使用本仓库共享资源的项目，将 `tian-dev-toolkit` 作为独立仓库加入同一个 VS Code 多根 workspace。这样可以在工作时同时查看和维护项目、共享文档及公共程序；各仓库仍独立提交和推送。

先将本仓库克隆到可访问的位置，然后在 VS Code 中选择 **File → Add Folder to Workspace…**，加入 `tian-dev-toolkit` 并保存 workspace。各项目的协作入口应明确说明共享规则位置及关联的 skills；加入 workspace 不代表自动发现或启用所有 skills。路径随本地目录变化，调用公共程序时应按实际位置配置，不要假定所有电脑的路径一致。

workspace 只是协作方式，不会自动安装依赖或固定共享仓库的 Git 版本；项目需要时分别检查其依赖、仓库版本和工作区状态。

## 本仓库的开发协作记录

本仓库以 `.harness/` 作为[共享工作流程](workflows/work-session.md)中的记录根目录，通用 `docs/modules/` 和 `docs/tasks/` 分别对应 `.harness/modules/` 和 `.harness/tasks/`。从[任务入口](.harness/tasks/README.md)读取当前模块任务、历史核对和[时间总表](.harness/tasks/time-log.md)。

`rules/`、`workflows/`、`guides/`、`scripts/` 及两套 skill 目录继续保存供其他项目使用的共享内容；`.harness/` 保存维护本仓库自身的任务和工作记录。采用本仓库资源不代表自动启用所有 skills。
