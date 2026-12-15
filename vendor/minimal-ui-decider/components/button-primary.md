---
id: button-primary
name_zh: 主按钮
name_en: Primary Button
category: 基础控件/按钮
effect: 微交互
styles: [中性]
cost: low
deps: []
props:
  variant: [primary, secondary, ghost, danger]   # 本条目只规范 primary，其余见 references/components.md
  size: [sm, md, lg]                              # 默认 md，高 36 到 40
  boolean: [loading, disabled, full_width]
  text: [label]                                   # 动词短语，单行不换行
  instance_swap: [icon_leading, icon_trailing]    # 可选图标槽，无图标时整槽隐藏不留空位
layout_contract: 横向 hug 内容、纵向 fixed 高度；gap 8；padding 左右 16 到 20；min-width 88；label 超长截断不换行，full_width 时 fill 父容器
token_bindings: {bg: accent, bg_hover: accent_active, text: accent_text, radius: radius_control, focus_ring: focus_ring, disabled_bg: accent_disabled, disabled_text: text_disabled}
code_mapping: Button 组件 variant=primary；loading/disabled 与代码同名布尔；图标槽对应 icon prop，默认省略不渲染占位
---

# 主按钮

主按钮是页面优先级的试金石：一屏只能有一个最强行动。找不到唯一主按钮的页面，不是按钮设计问题，是信息架构问题。

## 结构拆解

- 文案：动词加对象，如「保存修改」「开始免费试用」「发送邀请」。不用「确定」「提交」这种点了不知道发生什么的词，更不用「点我」
- 尺寸：高度 40px（移动端 44px），左右内边距 16 到 20px；大号 CTA 可 48px 高，全站只用两档
- 图标可选：16px 线性图标放文案左侧，间距 8px。图标是辅助，文案单独成立时才加
- 圆角走风格词汇表的控件档，边框无或 0.5px 同色。阴影默认不用，风格条目明确允许时才加一层

## 状态矩阵

| 状态 | 表现 |
|---|---|
| idle | accent 实底，on-accent 文字 |
| hover | 底色提亮或加深一档，150ms 过渡，不放大不位移 |
| active | 再深一档或缩放 0.98，给按压确认 |
| focus-visible | 2px 焦点环，颜色 accent，偏移 2px，键盘用户必须看得见 |
| loading | 文案换进行时如「保存中」，左侧小转圈，宽度锁定不抖动，不可重复点 |
| disabled | 底色降饱和变浅，文字次级色。禁用必须有原因可查，优先用可点加报错代替静默禁用 |

## 响应式与触屏降级

- 移动端主按钮可全宽，触控高度不低于 44px；底部固定操作栏时避开安全区
- hover 效果在触屏不存在，active 态承担全部反馈，不能把关键信息藏在 hover 里
- 文案过长时按钮增宽不换行；极窄屏允许文案缩短版，如「开始免费试用」变「开始试用」

## 与相邻组件的边界

- 与次按钮：次按钮透明底加 0.5px 边框。主次并排时主按钮在右（桌面对话框）或在上（移动端堆叠），全站一致
- 与文字链接：跳转阅读用链接，执行动作用按钮。把链接做成按钮样子、把按钮做成链接样子都会误导预期
- 与危险按钮：删除类不可逆行动用 danger 色，且不与主按钮同屏争抢；确认弹窗里危险按钮才是主行动

## 实现要点

- accent 面积配额：主按钮是全页 accent 色的主要出处，按钮之外 accent 出现越多，按钮越不突出
- loading 锁定宽度，防止文案变化引起布局抖动；超过 10s 给失败反馈，不要无限转
- 表单未填完时不要禁用主按钮：让用户点，点完就地报错指出缺什么。静默禁用让用户猜规则
- 同一行动全站同文案：保存就都叫保存，不要一处叫「保存」另一处叫「确认修改」
- 无障碍：对比度不低于 4.5:1；焦点环清晰可见不用 outline:none 抹掉；loading 时 aria-busy 且文案播报。

## 参数阈值与已知坑

- disabled 与 loading 是必备状态不是可选：异步提交必有 loading，条件未满足必有 disabled 或可点报错，二选一写明，不许只有静默灰。
- focus-visible 用独立描边（2px、偏移 2px），不与 hover 共用同一视觉变化；只靠底色变深表达焦点，键盘用户找不到位置。
- 作用域变量分工：底色、文字、边框、焦点环各自绑语义令牌，hover/active 只改对应变量，不整块重写样式，避免状态组合互相覆盖。
- 危险操作变体（删除、清空、不可逆提交）：优先二次确认弹窗；确需防误触的用按住确认——按住 800 到 1200ms 才触发，进度环或填充条同步显示，松手即取消；键盘等价操作为聚焦后按住空格或回车，Esc 立即取消；读屏播报剩余时长与完成结果。按住时长短于 600ms 防不住误触，长于 1500ms 用户会以为坏了。
- 已知坑：loading 转圈与文案同宽挤压导致按钮变宽；disabled 态仍响应点击事件；危险按钮与主按钮同色同屏，用户分不清哪个是安全出口。

## 翻车与排查

| 症状 | 根因 | 改法 |
|---|---|---|
| 一屏多个实底按钮 | 优先级未排 | 一个最强行动，其余降级 |
| 禁用了但不知道为什么 | 静默禁用 | 优先可点加报错，禁用必须有原因 |
| loading 时宽度跳动 | 未锁定宽度 | 锁定宽度，文案换进行时 |

另防：文案写「确定」，点了才发现是删除；焦点环被抹掉，键盘用户在页面上失明。

