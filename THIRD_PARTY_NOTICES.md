# 第三方声明

PStack 适配内容参考 [Cursor PStack](https://github.com/cursor/plugins/tree/792440e8a560a4a3f63748cdee70491ecd412982/pstack) 与 [独立镜像](https://github.com/backnotprop/pstack/tree/c3464c11c60b1352d5e8f5f0428a3a6943837568)。上游采用 MIT 许可证，版权人为 Lauren Tan；相应 MIT 条款保留在根目录 LICENSE 中。

本包随附 [Minimal UI Decider](https://github.com/zhangmuchangqing/minimal-ui-decider) 的纯文档快照，固定于 [a3c38a74fef52f5c39d4b1f6adfed73010d2d21e](https://github.com/zhangmuchangqing/minimal-ui-decider/commit/a3c38a74fef52f5c39d4b1f6adfed73010d2d21e)。内容为 78 个普通文档文件。版权和 MIT 许可全文见 [上游 LICENSE](vendor/minimal-ui-decider/LICENSE)；上游资料与致谢原样保留。

升级时审阅固定提交的文件差异，保留许可并复跑 `test/package.cjs` 和 `test/runtime.cjs`。运行时只读本地资料，不联网更新。PStack 的任务路由、授权边界和验收状态由 [适配技能](skills/pstack-ui/SKILL.md) 管理，不由上游文档覆盖。

PStack 通过 [离线裁决表](skills/pstack-ui/offline.md) 合并快照中重复的验收动作并区分风格建议与不可豁免的缺陷；这部分为本项目适配，不是上游原文的修改。升级快照时一并核对编号和分组。
