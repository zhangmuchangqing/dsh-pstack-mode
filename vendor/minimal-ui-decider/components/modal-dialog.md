---
id: modal-dialog
name_zh: 模态弹窗
name_en: Modal Dialog
category: 反馈与状态/弹窗
effect: 微交互
styles: [中性]
cost: low
deps: []
props:
  variant: [confirm, form, danger]
  boolean: [dismissible, with_footer]
  text: [title, description, confirm_label, cancel_label]
  slot: [body, footer]
layout_contract: 固定定位居中，宽 hug 内容、max-width 560、移动端左右留边 16 fill 可用宽；padding 24；标题、正文、页脚纵向 gap 16；正文超高时正文区内部滚动，标题与页脚固定
token_bindings: {bg: surface, border: border, title: text, body: text_2, confirm_bg: accent, danger_bg: danger, radius: radius_container, scrim: scrim}
code_mapping: 复合 API 分工 Provider 管开关状态、Trigger 管触发、Body 管面板、Footer 管行动区；优先用原生 dialog 元素承接焦点与 Esc 语义
---

# 模态弹窗

弹窗是借用注意力的组件：它把背景冻住，只为问一个问题或办一件小事。借得越频繁，用户越烦。所以先问能不能不用：能就地解决的不弹窗，能事后撤销的不确认。

## 结构拆解

- **遮罩层**：半透明压暗背景，宣告背景暂时不可用；点击遮罩关闭仅限可放弃的弹窗，危险确认与填了一半的表单不许点遮罩误关。
- **面板**：标题一句话说清要决策什么，正文给足判断依据（影响范围、不可逆后果），页脚行动区主次分明。
- **行动区**：确认与取消并排，危险确认时危险按钮才是主行动，取消保持中性且位置稳定，不玩左右互换。
- **触发与状态**：开关状态由外部持有，触发元素带 aria-expanded 反映开合。

## 状态矩阵

| 状态 | 表现 |
| --- | --- |
| closed | 不在键盘序中，背景正常交互 |
| opening | 遮罩与面板入场，焦点移入面板首个可聚焦元素或标题 |
| open | 焦点陷阱生效，背景 inert，滚动锁定 |
| submitting | 确认按钮 loading 且不可重复点，取消暂时禁用，Esc 不关闭 |
| closing | 反向动画后焦点回触发元素，背景解锁 |

## 参数阈值与已知坑

- Esc、焦点陷阱、aria-modal、aria-expanded 是必补四件套：只有点击外部关闭的弹窗实现不合格，键盘用户会被困或逃逸。
- 复合 API 分工固定：Provider 管状态、Trigger 管触发、Body 管面板、Footer 管行动；不要把开关逻辑散进每个使用处。
- 面板宽度按内容分档：确认类 400 到 480px，短表单 480 到 560px；再宽就该用抽屉或页面。
- 弹窗叠弹窗至多两层，第二层关闭回第一层焦点；三层以上说明流程该拆页。
- 已知坑：打开时焦点落在确认按钮上，用户回车误确认危险操作，危险确认初始焦点放取消；关闭后焦点丢失回到页面顶部；移动端键盘弹起把页脚顶出视口。

## 响应式与触屏降级

移动端面板贴底改为底部抽屉式呈现，行动按钮纵向堆叠且触控目标不低于 48px；下滑关闭只用于可放弃弹窗，且有明确关闭按钮兜底，不靠手势唯一出口。

## 与相邻组件的边界

- 与 toast：需要决策用弹窗，只告知结果用 toast。
- 与抽屉：内容长、要边看边改用抽屉；短决策用弹窗。
- 与气泡确认：单行小确认可用就地气泡，但危险操作仍用弹窗给足后果说明。

## 实现要点

- 优先原生 dialog 元素加 showModal，焦点陷阱与 Esc 由平台承接；自研实现必须补齐四件套并实测键盘全程。
- 打开时记录触发元素，关闭时归还焦点；背景滚动锁定且不引起布局抖动。
- 提交失败留在弹窗内就地报错，不关闭再弹新弹窗。
- 动效细则：遮罩淡入 180ms，面板缩放 0.98 到 1 加淡入 220ms ease-out，关闭反向 160ms，减动效直接显隐。
- 无障碍：role=dialog 加 aria-modal=true，标题用 aria-labelledby 关联；打开时焦点进面板，关闭后焦点回触发元素；Esc 关闭，焦点陷阱不许逃逸到背景。

## 翻车与排查

| 症状 | 原因 | 改法 |
| --- | --- | --- |
| Esc 关不掉 | 自研实现没绑键盘 | 用原生 dialog 或补 Esc 处理 |
| 焦点跑到背景 | 无焦点陷阱 | 打开后陷阱生效、背景 inert |
| 关闭后页面跳回顶部 | 焦点未归还触发元素 | 记录并归还焦点 |

另防：进站即弹订阅窗，内容还没看先被打断；确认弹窗不说后果，只问「确定吗」，用户无从判断；取消按钮做得比确认还醒目，或两按钮同色同重。

