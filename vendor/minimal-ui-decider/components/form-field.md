---
id: form-field
name_zh: 表单字段
name_en: Form Field
category: 表单与输入/基础字段
effect: 无
styles: [中性]
cost: low
deps: []
props:
  variant: [text, password, number, select, textarea]
  boolean: [required, disabled, readonly, show_hint]
  text: [label, placeholder, hint, error_message]
  slot: [prefix, suffix]                          # 前后缀图标或单位，如 ¥、%
layout_contract: 纵向堆叠 label、control、hint/error；gap 6；control 高 36 到 40、fill 容器宽；hint 与 error 共用一行高，切换不跳版；textarea min-height 96 可纵向拉伸
token_bindings: {bg: surface, border: border, border_focus: accent, border_error: error, label: text, hint: text_2, error_text: error, radius: radius_control, focus_ring: focus_ring}
code_mapping: FormField 包裹 Input/Select/Textarea；error_message 非空即错误态，aria-describedby 自动关联；show_hint=false 时 hint 不渲染
---

# 表单字段

表单的最小单位。设计重点不是输入框长相，是用户填错时能不能立刻知道错在哪、怎么改。字段设计得好，整张表单的完成率就高。

## 结构拆解

- 标签：字段上方，14px，墨色。必填标星号或「必填」二字，全表单统一一种。标签不写进 placeholder，placeholder 输入后消失，等于把说明书撕掉
- 输入框：高度 40px（移动端 44px），内边距左右 12px，0.5px 边框，圆角走风格词汇表的控件档。字号 16px 起，低于 16px 会触发 iOS 自动缩放
- 说明文字：输入框下方，12 到 13px，次级文字色。只写用户填之前需要知道的规则，如「至少 8 位，含字母和数字」。没有规则就不写，不凑字数
- 错误信息：说明文字的位置被错误替换，红色 13px，说清错因和改法：「手机号少一位，应为 11 位」，不要只写「格式错误」
- 可选后缀：单位、清除按钮、密码可见切换，放在输入框内右侧，不占外部布局

## 状态矩阵

| 状态 | 边框 | 背景 | 附加 |
|---|---|---|---|
| idle | border 令牌 | surface | 无 |
| focus | accent | surface | 不加光晕，边框变色即够 |
| filled | border 令牌 | surface | 内容墨色，与 placeholder 的次级色拉开 |
| error | danger | surface | 下方错误文案，提交后焦点移到第一个错误字段 |
| success | border 令牌 | surface | 一般不打勾炫耀；验证码、唯一性校验通过时可给小提示 |
| disabled | border 令牌 | 浅灰底 | 文字次级色，光标 not-allowed，并说明为什么不可用 |
| readonly | 无边框或虚线 | 透明 | 可选中复制，与 disabled 区分：只读是能看不能改，禁用是暂时不能用 |

## 响应式与触屏降级

- 移动端字段全宽，标签在上不在左；桌面端双列时标签仍在上，左标签只适合后台密集表单
- 触控高度不低于 44px；相邻字段间距不低于 16px，错误文案展开时不挤压下一个字段的点击区
- inputmode 与 type 写对：手机号用 tel、邮箱用 email、金额用 decimal，键盘形态对了，错误率先降一半
- 自动填充属性 autocomplete 写全（name、email、current-password 等），让浏览器和密码管理器帮用户填

## 与相邻组件的边界

- 与搜索框：搜索是即时过滤，无标签、无错误态、带清除按钮；表单字段是提交校验，四件套齐全。混用会让用户分不清要不要按回车
- 与 AI 输入栏：多行生成式输入走 ai-composer，单行确定性填写走本条目
- 与选择器：选项少于 5 个且互斥用单选组平铺，不要藏进下拉让用户多点一次

## 实现要点

- 校验时机：失焦时校验单字段，提交时校验全表；输入过程中不实时报错，用户还没打完就被红字追赶是最差体验。例外是密码强度、字数计数这类即时反馈型
- 错误汇总：长表单提交失败时，顶部给错误清单并可点击跳转，逐字段错误同时保留
- 保留已填内容：提交失败绝不清空表单，这是信任底线
- 字段宽度暗示内容长度：验证码窄、地址宽、手机号中。等宽一排输入框是没做设计
- 分组：超过 6 个字段按主题分组加小标题，一次只让用户面对一组问题
- 无障碍：label 与 input 用 for/id 绑定；错误信息用 aria-describedby 关联并 role=alert 播报；必填只靠星号不够，要有文字或 aria-required。

## 参数阈值与已知坑

- label 常驻字段上方，placeholder 只放格式示例，永不代替 label；输入后 placeholder 消失，标签必须还在。
- 聚焦样式挂在包裹层用 focus-within 表达整组聚焦（标签、边框、说明一起响应），不要只给 input 本体描边，组合控件（前缀、后缀按钮）会露馅。
- error 与 disabled 必备：error 就地出现在字段下方并与 aria-describedby 关联，边框与文字双通道变色；disabled 保留已填内容可读，不清空。
- 开关与复选见 toggle-switch 条目：状态全集与隐藏原生 input 的正确姿势在那边写全。
- chip 单选（降维自镜头规格）：一组 chip 单选时选中项保持全色，未选中项压暗到约六成不透明度并降饱和，让选择结果一眼可扫；切换过渡 180 到 220ms ease-out，只动颜色与不透明度不缩放整组；键盘左右键移动、空格确认，焦点环独立于选中态。去全屏去辉光，压暗只作用于 chip 本身不连带整页。
- 已知坑：focus 样式绑死装饰特效（发光、展开）导致减动效下无焦点指示；错误信息只变边框色，色觉障碍用户无从判断；校验在输入中途逐字报错打断打字。

## 翻车与排查

| 症状 | 根因 | 改法 |
|---|---|---|
| 一打开表单就一片红 | 用 :invalid 而非 :user-invalid | 交互过才报错 |
| 错误只变红不说话 | 单通道表达 | 边框加文案双通道，文案给下一步 |
| 标签被 placeholder 代替 | 省事写法 | 标签常驻，placeholder 只给格式示例 |

另防：禁用字段不解释原因，用户以为页面坏了；校验在输入中途触发，邮箱还没打完就报格式错误。

