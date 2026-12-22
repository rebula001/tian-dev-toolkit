# Tian Dev Toolkit 项目概览

## 1. 项目缘起

Tian Dev Toolkit 是为自己的多个项目建立的私有共享仓库。这里集中保存和维护可在其他项目中复用的资源，包括 Agent Skills、共享 Harness、工作流程、规则、模板和公共工具。

## 2. 使用者与场景

主要供仓库维护者和与其协作的 Agent 使用。TDT 可以作为独立仓库加入 VS Code 多根工作区。启动项目时使用模板建立协作入口和记录，日常工作中按需引用共享规则、工作流程和 Skills。遇到仓库配置、本地容器环境、国际化检查或 SonarQube 报告任务时，查阅对应指南并运行项目配置的工具。

## 3. 主要痛点

同一套流程在多个项目分别维护，容易出现版本差异，修改时也需要逐个同步。Agent 还需要清楚知道共享资源在哪里、什么时候使用，以及工具需要哪些配置，才能在不同仓库中接续工作。

## 4. 主要任务与预期结果

集中维护可复用的规则、流程、模板、Skills、指南和脚本。新项目可按 [Harness 模板](../shared-harness/templates/README.md)建立自己的协作入口、项目概览、任务和时段记录。已有项目可从[公共 Harness 入口](../shared-harness/README.md)找到工作时段流程、Markdown 规则和 Codex Git 提交 Skill。软件项目按需引用[共享软件开发规则](../shared-harness/rules/software-development.md)，并按各自配置运行[国际化检查](../scripts/i18n-check/README.md)或生成 [SonarQube 报告](../scripts/sonarqube-report/README.md)。

## 5. 当前阶段与范围边界

TDT 负责共享资源的维护。项目按需选择规则、Skills 和工具，在各自仓库维护项目决定、任务和工作时段。各仓库独立提交和推送。读取共享资源优先使用可访问的本地 TDT 文件，回退方式见[共享工作流程](../shared-harness/workflows/work-session.md#读取共享规则)。TDT 自身的维护任务和交接从[任务入口](tasks/README.md)查阅。
