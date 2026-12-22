# TDT 技术基线

## 已采用的技术

| 范围     | 技术与依据                                                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 共享文档 | Markdown 用于协作、指南和模板，Mermaid 用于[时段流程图](../shared-harness/workflows/work-session.md)。                                    |
| 公共脚本 | Node.js ESM，入口和配置见[检查脚本模块](modules/check-scripts.md)。本地测试使用 `node:test`。                                             |
| 版本管理 | 使用工作区内的独立 Git 仓库。读取规则的本地和 GitHub CLI 顺序见[共享工作流程](../shared-harness/workflows/work-session.md#读取共享规则)。 |
| 工作区   | 已记录的使用方式为 VS Code 多根工作区。接入步骤见[仓库 README](../README.md)。                                                            |

## 运行和发行约束

公共工具由调用项目按工具说明选择配置和运行位置，工具自身检查从 TDT 根目录执行。测试命令与结果见[验证约定](verification.md)。SonarQube 的真实 Cloud 调用需要调用项目的绑定和授权，配置方式见[工具说明](../scripts/sonarqube-report/README.md)。

## 待确认或待验证

面向调用方的最低 Node.js 版本尚未明确，以各工具实际声明和验证结果为准。
