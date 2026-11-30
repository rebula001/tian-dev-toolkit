# SonarQube Cloud 与 VS Code 配置指南

本指南记录个人项目使用 SonarQube Cloud 和 SonarQube for IDE 的配置及验证方式。实际可用功能和界面以当前账户与官方文档为准；不把凭据写入仓库或聊天。

## 已确认的项目状态

- FWM 和 TianVue 是独立 GitHub 仓库，也是两个独立的 SonarQube Cloud 私有项目；两者均已开启 GitHub 自动分析，2026-11-27 已显示分析结果。
- 用户已在 VS Code 的 WSL 环境安装 SonarQube for IDE。独立 FWM 和 TianVue 文件夹在 Connected Mode 面板中分别显示了正确绑定；用户确认打开 FWM 的 `App.vue` 后插件进行了分析。规则同步与 IDE、Cloud 诊断一致性尚待验证。
- 当前使用 IDE 本地分析和 Cloud 自动分析，不配置本地 SonarQube Community Build 或 GitHub Actions。Docker 已另行安装，但不用于此方案。
- Cloud Free 的私有项目共享代码行数额度；同一项目重复分析不按次数累计。额度和套餐条款以 [SonarQube 套餐文档](https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-subscription/subscription-plans)为准。

## 配置 Cloud 项目

1. 使用具备所需权限的账户登录 SonarQube Cloud，选择对应组织，从 GitHub 导入目标仓库；确认项目可见性与仓库一致。
2. 在组织或项目的 **New Code** 设置中选择新代码定义。按当前开发方式可采用 **Number of days：30 天**；组织设置是新项目默认值，项目可按需调整。超出期限的问题进入整体代码范围，不代表问题已修复。
3. 在项目 **Administration → Analysis Method** 确认 **Automatic analysis** 已开启。符合条件的 GitHub 仓库可以自动分析默认分支及 PR，无需配置 GitHub Actions。[自动分析说明](https://docs.sonarsource.com/sonarqube-cloud/getting-started/github)
4. 查看项目分析状态和问题列表，先确认扫描范围，不为消除警告而盲目排除文件。源码与测试代码的分类、默认范围及忽略规则需要通过实际分析结果和扫描上下文核对。

2026-11-30 两个项目均已将自动化测试迁入 `tests/unit/` 和 `tests/e2e/`（FWM 位于 `fwm-dev/tests/`）；各仓库的 `.sonarcloud.properties` 分别指定源码和测试范围。用户提供的自动分析 Scanner Context 显示两个项目均读取了 `sonar.tests`，FWM 还从源码范围排除了测试目录。随后两项目的私有代码行数均下降；这些证据支持配置已被读取，但不单独证明每个文件的最终分类，必要时通过分析结果进一步核查。

## 连接 VS Code 与 Cloud

1. 在运行项目的 VS Code 环境安装 **SonarQube for IDE**；本机使用 WSL 时，确认扩展可在对应的远程环境运行。
2. 在 **SonarQube Setup → Connected Mode** 中创建 SonarQube Cloud 连接，按照向导完成认证。认证信息由用户自行输入和保存，不要粘贴到聊天或项目文件。
3. 在连接下选择 **Add Project Binding**，将本地工作区文件夹绑定到对应 Cloud 项目。检查项目名称和本地路径，不将 FWM 根目录绑定到 TianVue。
4. 如果同时打开独立的 FWM 和 TianVue 仓库，可使用 **File → Add Folder to Workspace…**，将各自的文件夹加入多根工作区；添加绑定时分别选择本地文件夹和云端项目。子模块场景也应区分其文件夹和主项目。
5. 在 Connected Mode 面板核对两个项目各自的绑定与错误状态。可使用 **File → Save Workspace As…** 保存多根工作区；是否提交工作区配置按项目需要决定，不能包含 Token。

IDE 连接模式会尝试同步云端质量配置和部分设置，但不保证 IDE 与云端结果完全相同；参见 [Connected Mode 配置](https://docs.sonarsource.com/sonarqube-for-vs-code/connect-your-ide/setup)。

## 项目绑定与连接测试

- 项目根目录的 `.sonarlint/connectedMode.json` 保存 Cloud 组织、项目 key 和区域，不保存 Token。FWM 与 TianVue 各有自己的配置；两者的 `.vscode/settings.json` 也保留 SonarQube 绑定设置，以便当前 Connected Mode 显示绑定。FWM 的共享绑定信息已由用户修正，提交状态以 Git 为准。
- 凭据由用户在 [SonarQube Cloud 个人 Token 页面](https://sonarcloud.io/account/security/)生成；不要放进项目、终端命令历史、报告或聊天。VS Code 插件连接和测试程序的凭据分别管理。
- 当前 WSL 测试程序读取 `~/.config/sonar-qube/token`，即用户目录下无扩展名的普通文本文件。它是明文文件；目录权限 `700`、文件权限 `600` 限制其他普通用户访问，但不防止当前账户或管理员读取。

在 WSL 终端创建 Token 文件（不要将实际 Token 写入命令或聊天）：

```bash
mkdir -p ~/.config/sonar-qube
chmod 700 ~/.config/sonar-qube
read -rs -p "SonarQube Token: " sonar_token_input
```

粘贴 Token 并按 Enter 后，再执行：

```bash
(umask 077; printf '%s' "$sonar_token_input" > ~/.config/sonar-qube/token)
chmod 600 ~/.config/sonar-qube/token
unset sonar_token_input
```

## 抓取项目报告

在 FWM 的 `fwm-dev/` 或 TianVue 仓库根目录运行：

```bash
npm run sonarqube:report
```

程序向上查找当前项目的 `.sonarlint/connectedMode.json`，读取 Token 后只读访问 Cloud。完整获取成功后，将报告写入项目根目录的 `.sonarqube-report/report.json`；目录已在两个项目中忽略。认证、读取或写入失败时显示错误并保留旧报告；抓取期间分析版本发生变化时要求重试。

报告包含项目、分析时间和提交标识、六类指标及质量门禁，并按质量分类列出开放或已确认问题、待审安全热点和重复代码位置。无数据指标为 `null`；同一问题可能影响多个质量类别，同一重复组可能按文件重复出现。截图所示评分取 Cloud 的标准评分指标，问题数量取软件质量指标，两者可能因 Cloud 统计模式不同而不能直接比较。脚本显示 Cloud 分析版本，但尚未自动验证它是否为 GitHub 最新提交，使用前需自行核对。

用户可用 `SONAR_TOKEN` 临时覆盖文件中的 Token；设置了环境变量时它优先。2026-11-30 用户已在两个项目中实际运行报告命令；生成的报告分别与当时推送的提交核对一致。模拟测试可在 tian-dev-toolkit 根目录执行 `node --test scripts/sonarqube-report/sonarqube-report.test.mjs`。

## 日常验证与限制

- SonarQube for IDE 对普通代码问题主要在文件打开或保存时本地分析；用户可打开本次更改的受支持文件查看提示。特定安全热点能力可能支持其他扫描范围，不将此等同于完整仓库扫描。[VS Code 扫描说明](https://docs.sonarsource.com/sonarqube-for-vs-code/using/scan-my-project)
- Cloud 自动分析用于查看仓库分析结果；直接推送到 `main` 后才触发的检查不能阻止该次推送。IDE 和 Cloud 不替代类型检查、测试或人工验收。
- 质量门禁的 **Not computed**、覆盖率 `–`、没有安全问题等状态应结合项目具体情况判断，不能直接推断代码完全安全。
- 自动分析目前不支持导入覆盖率报告；如将来确需 Cloud 覆盖率，再单独讨论分析方式、工具和成本。[覆盖率说明](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/test-coverage/overview)
