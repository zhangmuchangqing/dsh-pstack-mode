# 贡献指南

本仓库是 DeepSeek Harness 的本地插件 bundle。提交时应保持可安装、可回归和来源清晰。

## 分支与版本

- `main` 是唯一日常集成主线；从 `main` 建立短期功能或修复分支，通过 Pull Request 合并。
- `1.5.0-release` 当前用于保存 `1.5.0-rc.3` 发布基线。若不再承担发布用途，先更新本文件及发布流程，再单独确认是否退役；不要默认删除远端分支。
- 每次公开预发布或正式发布都更新 `package.json` 版本、变更日志和兼容声明，并创建新 Git tag。已推送的 tag 不移动、不覆盖。
- 不提交工作区、备份、模型输出、密钥、用户数据、评测原始会话或个人环境配置。

## 变更范围

- 先读相关技能、补充参考、插件 patch 和测试，再采用最小差异。
- 修改公开工具、角色限制、版本兼容或打包内容时，增加对应的回归断言。
- 只在验证不改变行为且有明确维护收益时拆分复杂函数；保留边界条件和拒绝路径测试。
- `vendor/minimal-ui-decider/` 是授权保留的第三方上游快照。更新时同时核对许可证、固定提交、清单摘要、来源声明和 UI 回归；不要手工改写其内容。
- `eval/` 的矩阵和任务是评测定义，不是真实模型成绩。只有实际执行、保留证据后才报告模型效果。

## 本地检查

使用 Node 24 或兼容的 Node 运行以下无模型检查：

```sh
node test/preserve-docs.cjs
node test/npm-release.cjs
node test/ownership.cjs
node test/review-envelope.cjs
npm pack --dry-run --ignore-scripts --json | node test/package.cjs --pack
```

`test/runtime.cjs`、`test/lifecycle.cjs`、`test/review-runtime.cjs`、`test/review-lifecycle.cjs` 和适用时的 `test/revision-rollback.cjs` 需要安装版 DSH Electron 与 `DSH_INSTALL_DIR`。遵循 README 的 Windows 命令。云端静态 CI 不代表这些集成测试已通过。

提交 PR 前检查 `git diff --check`，确认文档链接、`package.json` 的 `files` / `exports`、`cordis.patch.yml` 的入口，以及包内资源相互一致。
