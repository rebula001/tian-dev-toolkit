# GitHub 个人私有仓库配置指南

本指南记录个人项目的默认参考，适用于 GitHub Free 个人账户下的私有仓库。GitHub 的功能、套餐和界面可能变化，配置前核对当前账户和官方文档；项目需要不同时可调整。读取指南不代表授权修改仓库设置。

## 仓库和分支

- 默认使用 `main` 作为长期分支；需要审阅或隔离改动时可以创建临时分支。
- 提交和推送前按项目规则完成适当验证。GitHub Free 私有仓库不提供分支保护；不要把手动约定当成平台强制检查。套餐可用性以 [GitHub 分支保护文档](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)为准。
- 仓库可见性、协作者及权限按项目实际需要确认。

## 账户安全

- 用户已确认个人 GitHub 账户设置了双重身份验证。配置新账户时，在 **Settings → Password and authentication** 检查其状态。
- 确认恢复码及其他恢复方式已安全保存；不要将验证码、恢复码或密钥写入文档或仓库。Passkey 是可选的登录方式，是否配置由用户决定。

## Dependabot

对每个需要使用此功能的仓库，进入 **Settings → Advanced Security** 或当前对应的安全设置页面，确认：

1. 开启 **Dependency graph**。
2. 开启 **Dependabot alerts**，接收依赖漏洞提醒。
3. 开启 **Dependabot security updates**，在可用时由 Dependabot 创建安全更新 PR。
4. 开启 **Malware alerts**，接收依赖中已知恶意软件的提醒。它不能发现所有恶意包，仍需核查依赖来源。
5. 普通版本更新按项目需要决定；无需仅为漏洞提醒创建 `dependabot.yml`。
6. 打开 **Security and quality → Dependabot**，检查已有提醒；首次启用后不要假定会收到所有历史问题的通知。

Dependabot PR 的分析与验证使用项目明确关联的 `dependabot-pr-review` skill；提交和推送按项目规则执行。检查或提出建议不代表授权合并；合并前核对漏洞、许可证、兼容性和验证结果。相关功能见 [GitHub Dependabot 设置文档](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-dependabot-alerts)。

## 通知

- 在个人 [GitHub 通知设置](https://github.com/settings/notifications)中检查 Dependabot 漏洞提醒的网页、邮件或 CLI 通知，并按个人偏好选择汇总频率。
- 在各仓库的 **Watch → Custom** 中检查并订阅 **Security alerts**；确认仓库没有被设为 Ignore。账户通知渠道和仓库订阅共同影响通知，详见 [GitHub 安全通知说明](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-security-notifications)。

## 自动检查

默认不为新项目配置 GitHub Actions。项目需要云端自动测试或质量检查时，再讨论配置、免费额度及费用；直接推送后的检查不能阻止该提交已进入 `main`。

## 配置核对

- [ ] 确认仓库归属、可见性和默认分支。
- [ ] 确认 Dependency graph、Dependabot alerts、安全更新和 Malware alerts 状态，并查看已有提醒。
- [ ] 确认仓库安全提醒订阅及个人通知渠道。
- [ ] 检查账户双重身份验证及恢复方式。
- [ ] 记录与默认参考不同的项目决定，并按项目规则选择关联 skills。
