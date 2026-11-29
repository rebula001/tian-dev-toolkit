# SonarQube Cloud 与 VS Code 配置指南

本指南记录个人项目使用 SonarQube Cloud 和 SonarQube for IDE 的配置及验证方式。实际可用功能和界面以当前账户与官方文档为准；不把凭据写入仓库或聊天。

## 已确认的项目状态

- FWM 和 TianVue 是独立 GitHub 仓库，也是两个独立的 SonarQube Cloud 私有项目；两者均已开启 GitHub 自动分析，2026-11-27 已显示分析结果。
- 用户已在 VS Code 的 WSL 环境安装 SonarQube for IDE。2026-11-29 的 Connected Mode 面板显示：`family-wealth-manager` 绑定 FWM 云端项目，`.tianvue` 绑定 TianVue 云端项目。绑定已显示；实际规则同步与诊断一致性尚待验证。
- 当前使用 IDE 本地分析和 Cloud 自动分析，不配置本地 SonarQube Community Build 或 GitHub Actions。Docker 已另行安装，但不用于此方案。
- Cloud Free 的私有项目共享代码行数额度；同一项目重复分析不按次数累计。额度和套餐条款以 [SonarQube 套餐文档](https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-subscription/subscription-plans)为准。

## 配置 Cloud 项目

1. 使用具备所需权限的账户登录 SonarQube Cloud，选择对应组织，从 GitHub 导入目标仓库；确认项目可见性与仓库一致。
2. 在组织或项目的 **New Code** 设置中选择新代码定义。按当前开发方式可采用 **Number of days：30 天**；组织设置是新项目默认值，项目可按需调整。超出期限的问题进入整体代码范围，不代表问题已修复。
3. 在项目 **Administration → Analysis Method** 确认 **Automatic analysis** 已开启。符合条件的 GitHub 仓库可以自动分析默认分支及 PR，无需配置 GitHub Actions。[自动分析说明](https://docs.sonarsource.com/sonarqube-cloud/getting-started/github)
4. 查看项目分析状态和问题列表，先确认扫描范围，不为消除警告而盲目排除文件。源码与测试代码的分类、默认范围及忽略规则需要通过实际分析结果和扫描上下文核对。

当前 TianVue 的 `src/` 和 `e2e/` 均出现在分析列表；扫描上下文显示 `sonar.sources=.`，未看到 `sonar.tests`，但尚不能仅据此确定每个测试文件的分类。不要仅用源码排除规则移除测试文件，以免它们不再接受分析。FWM 的范围和两个项目的测试分类仍待核实。

## 连接 VS Code 与 Cloud

1. 在运行项目的 VS Code 环境安装 **SonarQube for IDE**；本机使用 WSL 时，确认扩展可在对应的远程环境运行。
2. 在 **SonarQube Setup → Connected Mode** 中创建 SonarQube Cloud 连接，按照向导完成认证。认证信息由用户自行输入和保存，不要粘贴到聊天或项目文件。
3. 在连接下选择 **Add Project Binding**，将本地工作区文件夹绑定到对应 Cloud 项目。检查项目名称和本地路径，不将 FWM 根目录绑定到 TianVue。
4. 如果同时打开 FWM 和它的 `.tianvue` 子模块，可使用 **File → Add Folder to Workspace…**，将 `.tianvue` 作为另一个工作区文件夹；添加绑定时分别选择本地文件夹和云端项目。
5. 在 Connected Mode 面板核对两个项目各自的绑定与错误状态。可使用 **File → Save Workspace As…** 保存多根工作区；是否提交工作区配置按项目需要决定，不能包含 Token。

IDE 连接模式会尝试同步云端质量配置和部分设置，但不保证 IDE 与云端结果完全相同；参见 [Connected Mode 配置](https://docs.sonarsource.com/sonarqube-for-vs-code/connect-your-ide/setup)。

## 日常验证与限制

- SonarQube for IDE 对普通代码问题主要在文件打开或保存时本地分析；用户可打开本次更改的受支持文件查看提示。特定安全热点能力可能支持其他扫描范围，不将此等同于完整仓库扫描。[VS Code 扫描说明](https://docs.sonarsource.com/sonarqube-for-vs-code/using/scan-my-project)
- Cloud 自动分析用于查看仓库分析结果；直接推送到 `main` 后才触发的检查不能阻止该次推送。IDE 和 Cloud 不替代类型检查、测试或人工验收。
- 质量门禁的 **Not computed**、覆盖率 `–`、没有安全问题等状态应结合项目具体情况判断，不能直接推断代码完全安全。
- 自动分析目前不支持导入覆盖率报告；如将来确需 Cloud 覆盖率，再单独讨论分析方式、工具和成本。[覆盖率说明](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/test-coverage/overview)
