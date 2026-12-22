# SonarQube Cloud 报告程序

## 设计理念

这个程序供多个项目复用，将 SonarQube Cloud **已经完成的项目分析**整理成项目本地 JSON，方便用户与 AI 助手按问题、热点和重复代码分步检查。它只读取 Cloud 数据，不触发扫描、不修改 Cloud 问题状态，也不会自动修复、提交或推送代码。

报告是抓取时的快照。程序记录 Cloud 返回的分析时间和提交，但不会自动确认它是否对应 GitHub 上的最新提交；检查前必须核对项目和提交版本。指标无数据、报告过期或获取失败，都不能视为没有问题。整体工作流程见[推送 main 后的 SonarQube 报告处理](../../shared-harness/workflows/work-session.md#推送-main-后的-sonarqube-报告处理)。

## 前提与配置

- 项目已在 SonarQube Cloud 完成分析，本机能够访问对应区域的 Cloud 服务。
- 项目根目录存在 `.sonarlint/connectedMode.json`，其中 `projectKey` 和 `region` 必须与 Cloud 一致；`region` 支持 `EU` 和 `US`。`sonarCloudOrganization` 可用于报告标识。
- 用户持有可读取目标项目的 Token。程序优先读取环境变量 `SONAR_TOKEN`；未设置时读取 WSL 中的 `~/.config/sonar-qube/token`。不要将 Token 写入项目、报告、命令历史或聊天。
- 项目应把 `.sonarqube-report/` 加入 Git 忽略规则。绑定配置及 Token 的详细设置见 [SonarQube Cloud 配置指南](../../guides/sonarqube-cloud.md#项目绑定与连接测试)。

## 运行

推送更新到 `main` 后，等待 Cloud 自动分析完成，再在项目中运行：

```bash
npm run sonarqube:report
```

FWM 在 `fwm-dev/` 中执行，TianVue 在仓库根目录执行。npm 命令引用工作区中的共享工具仓库；路径随实际目录调整。程序从当前目录向上查找最近的项目绑定，并把报告写入该绑定所在目录的 `.sonarqube-report/report.json`。执行后核对输出的项目、分析时间和提交，再让助手读取报告。

也可以在目标项目目录直接运行脚本，脚本路径按实际位置调整：

```bash
node ../tian-dev-toolkit/scripts/sonarqube-report/sonarqube-report.mjs
```

## 报告内容

- `project`、`fetchedAt` 和 `analysis`：项目、抓取时间、分析标识及 Cloud 返回的提交；`revisionVerified` 默认是 `false`。
- `summary`：安全性、可靠性、可维护性、安全热点审核、覆盖率、重复代码和质量门禁的 Cloud 指标。Cloud 未提供的指标保留 `null`，不解释为零。
- `findings`：按影响分类的开放或已确认问题、待审核安全热点以及重复代码详情；没有内容的分类不写入。一个问题可能属于多个类别，同一重复组也可能按文件重复出现。
- `notes`：说明指标和报告的解释限制。

程序检查分页完整性，超过服务端分页限制时会报错；抓取前后分析标识不一致时也会中止。全部数据获取成功后先写临时文件，再替换旧报告；认证、读取或写入失败时报告错误，不把旧报告当作新结果。

## 程序测试

在 `tian-dev-toolkit` 根目录运行模拟测试：

```bash
node --test scripts/sonarqube-report/sonarqube-report.test.mjs
```

这些测试使用模拟响应，不代表已经连接实际 Cloud 项目，也不代替核对真实报告的提交版本。
