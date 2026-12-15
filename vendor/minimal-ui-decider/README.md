# Minimal UI Decider — UI 设计 Skill

一个给 AI 编码 Agent 用的专业 UI 设计 skill。它不是单文件的品味注入，而是一套可检索的设计知识库：9 种页面配方定结构，14 个风格原型和 158 条母题定气质，29 个组件定构成，14 份规范定底线，55 条去 AI 味规则和 165 项自检清单定交付标准。共 78 个文件，全目录索引见 `llms.txt`。

它解决的问题：AI 生成的界面有默认坏习惯，紫蓝渐变、三等分图标卡、编造的数据和评价。这个 skill 把设计师的判断拆成 Agent 能执行的流程：编码前先判断，检索候选再选型，决策落成项目 `DESIGN.md`，交付前过自检。

## 怎么用

把本仓库放进 Agent 的 skills 目录，或在对话中引用 `SKILL.md`，然后直接提 UI 需求。Agent 会判断模式（新建、打磨、审计、换风格），检索页面配方定结构，给 2 到 3 个风格候选，选定后按区块检索组件实现，交付前过自检清单并报告结果。

也可以直接报风格名（如「暖纸编辑」「午夜精密」）或母题词（如「玻璃拟态」）跳过候选。其他 Agent 可先读 `llms.txt` 定位，再按需抓取单条，不必拉全量。

## 致谢

在学习大量公开资源后蒸馏写成，条目为原创表述。特别感谢：

- [Impeccable](https://impeccable.style) 与 [Taste Skill](https://github.com/Leonxlnx/taste-skill)，去 AI 味的方法论
- [Refero Styles](https://styles.refero.design)，风格库的组织方式
- [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance)，平台实现层
- [Radix UI Colors](https://www.radix-ui.com/colors)，色彩系统

## License

MIT

---

# Minimal UI Decider (English)

A professional UI design skill for AI coding agents: a retrievable design knowledge base, not a single-file taste injection. Nine page recipes define structure, 14 style prototypes and 158 motifs define character, 29 components define composition, 14 references define the floor, and 55 anti-slop rules with a 165-item checklist define what "done" means. 78 files in total; see `llms.txt` for the full catalog.

## Usage

Place the repository in your agent's skills directory, or reference `SKILL.md` in conversation, then ask for UI work. The agent picks a mode (create, refine, audit, restyle), retrieves a page recipe, offers 2 to 3 style candidates, records the decision in a project `DESIGN.md`, builds section by section from the component library, and reports checklist results before delivery. You can also name a style or motif directly to skip the candidates.

## Acknowledgements

Distilled from many public resources; entry text is original. Special thanks to [Impeccable](https://impeccable.style) and [Taste Skill](https://github.com/Leonxlnx/taste-skill) for anti-slop methodology, [Refero Styles](https://styles.refero.design) for style-library organization, [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) for the platform layer, and [Radix UI Colors](https://www.radix-ui.com/colors) for the color system.

## License

MIT
