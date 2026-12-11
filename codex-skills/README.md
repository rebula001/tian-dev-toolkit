# Codex Skills

本目录维护供 Codex 使用的共享 skills。共享仓库的使用与编写原则见[根目录 README](../README.md)。

## Skills

- [dependabot-pr-review](dependabot-pr-review/SKILL.md)：检查和验证 Dependabot 更新 PR。
- [git-commit](git-commit/SKILL.md)：准备普通、分类或子模块提交方案，确认后提交并推送。
- [plan](plan/SKILL.md)：任务规划。
- [release-versioning](release-versioning/SKILL.md)：版本与发布规划。
- [vite-vue-primevue-setup](vite-vue-primevue-setup/SKILL.md)：配置前端开发环境。

## 目录结构

```text
codex-skills/
  <skill-name>/
    SKILL.md
    agents/openai.yaml  # 可选的界面元数据及调用配置
    references/         # 可选的按需参考资料
    scripts/            # 可选的辅助脚本
    assets/             # 可选的输出资源
  templates/basic-skill/ # 本仓库提供的起始模板
```

skill 目录使用小写英文、数字及连字符；`SKILL.md` 的 YAML frontmatter 包含 `name` 和 `description`。正文保持聚焦，详细或条件性的资料可以放在 `references/`，并在入口说明何时读取；是否拆分取决于实际用途，而非文件长度。

## 在项目中引用

将独立的 `tian-dev-toolkit` 仓库加入同一个 workspace，并按项目规则配置需要的 Codex skills。**加入 workspace 不代表 skill 已自动安装或启用**；按实际环境确认可用方式。

如果维护 Codex 和 Claude Code 的同名版本，更新后核对共同流程，同时保留各自的元数据和调用方式。模板可作为起点，但不必为简单 skill 创建没有用途的文件。
