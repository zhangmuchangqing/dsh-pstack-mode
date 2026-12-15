# DESIGN.md 模板

用法：选定风格后，把本文件复制到项目根目录改名为 `DESIGN.md`，逐项填实。之后所有页面和组件生成以它为准；要改风格先改这里并说明原因。YAML 令牌是机器可读的唯一事实来源，正文解释为什么。跨会话只认令牌名、值以本文件为准，不现编变量名。令牌值必须具体，不许留「待定」进入实现阶段，确实未定的写进「已知缺口」。

与 Google 开源 DESIGN.md 规范（google-labs-code/design.md，Apache 2.0，alpha 版，核于 2026-12）的关系：front matter 字段与正文十节定序对齐该规范，可被 Stitch 导入、被 @google/design.md lint 检查；标注「扩展」的字段（meta、knobs、motion_brief、reference、agent_freedom、token_layers、modes、token_registry）规范消费方保留不报错，删掉仍是合法规范文件。motion 是规范字段不是扩展，人格简报在 motion_brief。升级时先对照规范 docs/spec.md。
读入外部 DESIGN.md 容忍节名别名（Brand & Style 等同 Overview、Layout & Spacing 等同 Layout、Elevation 等同 Elevation & Depth、Motion 等同 Motion & Micro-interaction；Composition 归 Overview 与 Layout，WebGL & Effects 归 Motion）；节可省略；对方字阶 9 到 15 档不按本 skill 档数判不合格。令牌可散布在各节 yaml 块与 front matter 混用，但同一顶层键全文档只定义一次，重复键与重复节标题是 error。导出可与一页 HTML 参照页成对交付，外部引用行内代码段写 `@components/button.html` 一类路径，从 DESIGN.md 所在目录解析，越出目录是 error，目标缺失是 warning。

---

```yaml
# 项目设计系统。生成任何界面前先读本文件。
version: alpha           # 规范版本，当前 alpha；规范升级时先对照 docs/spec.md 再改
name: ""                 # 产品名
description: ""          # 一段定调：画布底色、强调色及配额、字体性格、构图节奏；只写形容词不合格

omitted: []              # 有意省略的节，如 - {section: rounded, reason: "品牌手册无圆角"}；无省略写空数组
colors:                  # 按角色命名映射 Radix 色阶，primary 必填；深浅可用 light/dark 分组，扁平名与分组名撞名是 error，二选一
  primary: ""            # 唯一强调色
  on-primary: ""         # 强调色上的文字
  background: ""         # 页面背景
  surface: ""            # 卡片与容器表面
  surface-variant: ""    # 次级表面、悬停底色
  on-background: ""      # 主文字
  on-surface: ""         # 表面上的文字，通常同主文字
  on-surface-variant: "" # 次级文字
  outline: ""            # 边框与分隔线
  success: ""
  warning: ""
  error: ""

typography:              # 对象式字阶 3 到 4 档，数值口径见 references/typography.md；用不到的档删掉
  display:
    fontFamily: ""       # 首屏大标题字体族与替代
    fontSize: ""
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: ""
  headline:
    fontFamily: ""       # 区块标题
    fontSize: ""
    fontWeight: 600
    lineHeight: 1.3
  title:
    fontFamily: ""       # 卡片与列表标题
    fontSize: ""
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: ""       # 正文
    fontSize: ""
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: ""       # 按钮、标签、标注，最小 12px
    fontSize: ""
    fontWeight: 500
    lineHeight: 1.4
  # 可选：fontFeature、fontVariation，用不到不写
  mono:                  # 扩展档：等宽，只用于代码与数据
    fontFamily: ""
    fontSize: ""
    fontWeight: 400
    lineHeight: 1.6

rounded:                 # 圆角三档，嵌套同心见 references/layout.md
  sm: ""                 # 控件：按钮、输入、标签
  md: ""                 # 卡片
  lg: ""                 # 大容器、弹窗

spacing:                 # 间距阶，基准单位 4
  xs: 4
  sm: 8
  md: 16
  lg: 24
  xl: 32
  xxl: 48
  section: ""            # 区块间距
  card-padding: ""       # 卡片内边距
  content-max-width: ""  # 内容最大宽度

components:              # 属性只引用令牌；合法属性八个（backgroundColor、textColor、typography、rounded、padding、size、height、width），其余写正文 Components 节；变体独立条目
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: ""
    height: ""
  button-primary-hover:  # 变体独立条目，只写变化的属性
    backgroundColor: ""
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: ""
    height: ""
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.card-padding}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: ""
    height: ""
  nav:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label}"

# 以下为扩展字段（motion 除外）
meta:
  style_id: ""           # 选定的风格原型 id，如 warm-paper-editorial
  style_name: ""         # 风格中文名
  page_types: []         # 覆盖的页面类型
  mode: light            # light / dark / both
  radix_scale: ""        # 主色阶名，如 sand + amber
  palette_name: ""       # 方向配色名，后续页面用名字回指
  browser_support: ""    # 浏览器支持策略与 Baseline 分级结论
  updated: ""            # 最后更新日期

knobs:                   # 三旋钮 1 到 10（与面板五项、语气五拨盘是三套，不混称）
  density: 3             # 信息密度
  variance: 4            # 布局变化程度
  motion: 2              # 动效强度

motion:                  # 规范字段：动效令牌，数值对齐 references/motion.md 时长表
  state-change:          # 小而局部的状态变化，最快
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:         # 表面入场，减速落点
    duration: 250ms
    delay: 0ms
    timingFunction: ease-out
  surface-exit:          # 表面出场，短于入场，仍 ease-out（产品界面不用 ease-in，见 motion.md）
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out

motion_brief:            # 扩展：动效简报，先定人格再换算参数，全站效果引用本节不逐个发明
  personality: ""        # 人格：一句通俗话加一个例子，如「稳重克制，像银行 App 的确认反馈」
  base_duration: 180     # ms，状态过渡基线，口径见 references/motion.md
  enter_duration: ""     # 入场时长区间，如 200-280ms
  exit_duration: ""      # 出场时长区间，通常比入场短约 20%
  easing: ease-out       # 缓动性格
  overshoot: ""          # 过冲与否及上限，如 none / 不超过行程 10%
  stagger: ""            # 错峰松紧，如每档 50ms、最多编排 5 个
  ambient: ""            # 常驻动画有无，如 none / 骨架呼吸一种
  atmosphere_budget: 0   # 一页氛围效果数量上限
  border_width: 0.5      # px，例外需在正文声明
  shadow: ""             # 阴影策略，如 none / float-only
  notes: ""              # 本项目动效边界

reference:               # 参照来源与差异点
  sources: []            # 每条参照一个对象，字段见下；无参照写空数组并在正文声明
  # - type: ""           # 参照类型：真实产品截图 / 生成图 / 风格库条目，三选一必填
  #   origin: ""         # 出处：品牌、来源站或工具、生成模型
  #   extracted_at: ""   # 提取日期，必填；无日期或超过一年未复核的参照数值只作方向不作依据
  #   surface: ""        # 表面类型：营销站 / 产品内，必填；营销站提取的密度与状态不许直接套到工具界面
  #   extracted: []      # 提取了什么：气质词、配色温度、密度、圆角性格等，只写借走的纪律
  #   not_copied: []     # 明确没抄什么：骨架、文案、数据、皮肤长相，逐项写清
  differences: []        # 主动改掉的差异，至少两处，如字体性格、中性色温度、圆角密度、构图锚点

agent_freedom:           # 自由度边界，五维写全
  goal: ""               # 目标：这一页要用户完成的核心动作，一句话
  free: []               # 自由度：可自由发挥处，如插图选型、次要区块排布
  must_follow: []        # 自由度：必须照做处，如令牌、主 CTA 文案、区块顺序
  workflow: ""           # 工作流：先落 DESIGN.md 再实现 / 先出方向候选确认再实现 / 直接实现后自检报告
  confirm_first: []      # 审批点：需先确认处，如换风格方向、加新区块、改价格呈现
  save_design_md: true   # 是否把本文件存入项目仓库随代码走，默认 true

token_layers:            # 扩展：三层令牌，下层只引用上层
  primitive: 原始色阶与数值，如 Radix sand-2、amber-11、间距 16、圆角 10；只登记不直接用在界面上
  semantic: 按角色命名的令牌，上面 colors/typography/rounded/spacing 各表就是语义层视图，界面与组件只许引用这一层
  component: 组件级令牌，如 components.button-primary 的属性引用；只在组件需偏离语义层时才建，建了必须登记别名来源

modes:                   # 扩展：模式清单与策略；具体数值用规范分组令牌落盘，本表不重复记数值
  light: 默认模式，语义层取值以本文件各表为准
  dark: ""               # 支持深色则逐角色登记映射；不支持写 none 并在已知缺口声明，不许逐页改色凑深色
  density: ""            # 密度模式，如 comfortable / compact 两档的间距与控件高差异；单档写 single
  locale: ""             # 语言模式：长文案语言下的截断与换行策略；无写 single

token_registry:          # 扩展：逐令牌登记，示例两行填实后删
  - token: colors.primary
    alias: ""            # 别名来源，如 amber-11；直接定值的写 value 并注明理由
    scope: [fill, text, border]   # 允许用在哪类属性上，防强调色被拿去铺背景
    code_syntax: {css: --color-primary, tailwind: bg-primary, figma: color/primary}
  - token: spacing.md
    alias: "16"
    scope: [gap, padding]
    code_syntax: {css: --spacing-md, tailwind: gap-md, figma: spacing/md}
```

## 令牌治理与精简层

令牌治理（只增不静默改值、单点持有、组件层按需、采纳指标趋势）见 `references/figma.md` 互操作章。精简层：给不支持注入完整 DESIGN.md 的工具抽 50 到 75 行投影（最高频 10 到 15 个令牌、字体与圆角档、五条最硬禁令、字体/风格/明暗约束卡），与全文冲突以全文为准，改全文的人同步精简层。整页或模板化交付另登记变量表（变量、默认值、改动影响范围、可否替换及理由），文案收进单一内容文件，换变量后重验对比度、截断、状态覆盖。完整性对照十一层：身份、令牌、排印、布局、表面与层级、组件、交互与状态、动效、文案语气、反模式、无障碍，缺层登记进已知缺口；交付勾选走 `references/checklist.md` 第三组。

## 令牌导出

优先用官方 CLI：先 `npx @google/design.md lint DESIGN.md`（Windows 用 `npx -p @google/design.md designmd lint DESIGN.md`）后 export（css-tailwind、json-tailwind、dtcg 三格式），改版跑 diff；warning 登记口径与裸值审计见 `references/figma.md`。无 CLI 时才手工同步导出块，改一处改全部，手工 @theme 只覆盖 color 与 radius 须声明不全。变量名用语义角色。

```css
:root {
  --color-primary: ;
  --color-on-primary: ;
  --color-background: ;
  --color-surface: ;
  --color-surface-variant: ;
  --color-on-background: ;
  --color-on-surface: ;
  --color-on-surface-variant: ;
  --color-outline: ;
  --color-success: ;
  --color-warning: ;
  --color-error: ;
  --radius-sm: ;
  --radius-md: ;
  --radius-lg: ;
}
```

（Tailwind @theme 版同名变量换命名空间，由 CLI 生成，不手工维护第二份。）

DTCG JSON 版（W3C Design Tokens 格式，`$value`/`$type`，别名用 `{组.名}` 引用；模式差异用同名令牌在不同文件或 `$extensions` 登记，不塞进同一值）：

```json
{
  "color": {
    "primary":    { "$value": "", "$type": "color" },
    "background": { "$value": "", "$type": "color" },
    "surface":    { "$value": "", "$type": "color" },
    "outline":    { "$value": "", "$type": "color" }
  },
  "spacing": {
    "md": { "$value": "16px", "$type": "dimension" }
  },
  "radius": {
    "sm": { "$value": "", "$type": "dimension" },
    "md": { "$value": "", "$type": "dimension" },
    "lg": { "$value": "", "$type": "dimension" }
  },
  "component": {
    "button-primary-bg": { "$value": "{color.primary}", "$type": "color" }
  }
}
```

不可无损进 Figma 的令牌（复合阴影、整组排印、动效、断点、color-mix 派生色）单独登记，见 `references/figma.md`。

以下正文十节按 Google 规范定序，节名保留英文原名便于工具与跨 Agent 对照，内容用中文写。十节之后是本 skill 的扩展节。

## Overview（总览）

一句话说清这个产品长什么样、为什么，与 front matter 的 description 一致。点名一个具体参照物（某年代某场景的实物、某种印刷品、某类器物），用材质和光线打比方，不用形容词堆砌：具体参照自带完整的世界与负约束，形容词只圈一片区域，落点必在区域中心即通用脸。例：「像印在米色纸上的杂志，界面退后，内容站到前面。」再补一句边界：什么一旦出现气质就破裂。令牌缺失或冲突时以本节意图兜底，不停工等令牌。

## Colors（色彩）

- 每个角色令牌的取值理由，primary 用在哪、面积上限多少。
- 状态色与 primary 如何区分，避免成功色和品牌色打架。
- 深色模式的映射规则（若有）：逐角色对应，不简单反色。

## Typography（字体）

- 标题与正文的性格分工，字阶每一档用在哪。
- 层级不够时用什么拉开（字重、颜色、间距），明确不加新字号。
- 数字与英文的字体处理，表格数字是否等宽。
- 专有或付费字体登记免费近似替代与重校项（字距、行高、字阶），替代方案真实页面验过再定稿；无授权不许只写名字。

## Layout（布局）

- 密度档位与理由，区块间距、卡片内边距的固定值。
- 栅格与最大宽度，响应式断点（建议 1440、1024、768、390 四档核查）与每档的布局变化。每档起一个模式名并写该档独有规则（如宽屏三栏、窄屏单栏加底栏），模式名进全站词汇，验收逐档点名核对，不只报宽度数字。
- 对齐规则：光学对齐的例外点（如图标与文字的基线微调）写明数值。

## Elevation & Depth（层级与深度）

- 分层手段优先级：底色差、细线、阴影，各用在什么层级。
- 阴影策略的具体数值或禁用声明；浮层（弹窗、下拉、抽屉）与页面内容的层级关系。

## Shapes（形状）

- 圆角词汇表与嵌套同心规则的实际数值。
- 边框规格与例外声明。

## Motion & Micro-interaction（动效与微交互）

- 动效档位、配额与简报（人格加换算参数，与 YAML `motion_brief` 一致，推导见 `references/motion.md`）；偏离简报逐个登记。
- 元素生命周期三段齐全：入场、静息、出场各有规格；常驻元素只有入场与静息，并写明离屏暂停与减动效终态。
- 什么动、什么故意不动逐项写清；时长节奏小而局部的变化快于大结构转场；缓动意图：入场与出场都 ease-out、出场更短，原地变化对称曲线，口径见 `references/motion.md`。与 YAML `motion` 三令牌对齐，只动 transform 与 opacity，不动触发重排的属性。
- 关键动效的一句话时序规格（起始、路径、时长缓动、落点，带数值），格式见 `references/motion.md`。

## Voice & Content Strategy（文案语气）

六件套写全，缺哪件登记进已知缺口：

- 语气：两三个词加实际样子与排除项（听起来像什么、绝不像什么），主 CTA 的固定文案。
- 大小写：英文标题、按钮、标签、菜单统一 sentence case 或 title case，全站一种。
- 术语表：一个概念一个词，统一叫法与禁止的同义词逐对登记。
- 按钮文案语法：动词短语命名结果，不用「确定」「提交」一类空词，细则见 `references/typography.md`。
- 空、加载、错误状态文案：各自说什么、给不给下一步动作。
- 数字、日期、单位：格式、相对与绝对时间的分工、单位与数字的间距。

## Components（组件）

逐个写本项目实际用到的组件配方：按钮三档、卡片、输入、导航、标签、表格、弹窗、空状态。每个写参数和状态差异，通用规范引用 `references/components.md`，这里只写本项目的偏离和选择。

## Do's and Don'ts（要与不要）

成对写，Don't 专门封堵本项目最容易犯的错。至少各 5 条，具体到可判定，不写「保持简洁」一类口号。Don't 越写越长先回头 sharpen Overview 的具体参照：参照够具体时大半负约束自动成立，长而散的 Don't 清单通常是参照太含糊的症状。

## 参照来源与差异点（扩展）

借鉴品牌、预设或截图的登记参照与至少两处可感知差异（字体性格、中性色温度、强调色、圆角密度、构图锚点任选两项）；只换 Logo 和文案判品牌克隆不交付。无参照写明「无参照，原型检索生成」。外部风格示例另记来源、生成模型、日期，示例不等于风格定义，冲突以本文件令牌为准。每条参照的五件事（类型、提取日期、表面类型、提取了什么、没抄什么）登记在 YAML reference 字段；生成图参照标类型，图内文字与数据不作内容依据。参数带证据档标注：每个关键数值标来源档（源码、量测、推断、未验证），未验证不许冒充通过；参照取舍写 Keep、Change、Do-Not-Copy 三栏，保留什么、改什么、绝不抄什么逐项落字。资料包渐进挂载：普通单页只用本文件一份，重度 3D 或着色器才挂子规范、多路由整站才挂路由与数据子规范，复杂度按需付费不预先膨胀；缺项统一写进 omitted，不留空白冒充齐全。

## Agent 自由度与审批检查点（扩展）

按 YAML agent_freedom 五维写全：目标、自由发挥、必须照做、需先确认、工作流与是否随仓库保存。每类至少两条，确实无限制写明「无」。计费、凭证、第三方代码、外部发送数据四类永远是审批点，口径见 `SKILL.md` 实现步，不因写进自由发挥清单而豁免。

## 决策日志（扩展）

令牌说定成什么，日志说为什么、什么时候定的；推翻时新写一行注明取代哪行，不删旧行。

| 决定 | 理由 | 淘汰的备选及淘汰理由 | 日期 |
|---|---|---|---|
| 例：深度只用边框不用阴影 | 工具类高密度，阴影加视觉重量不加信息 | 阴影分层：高密度下加重量不加信息 | YYYY-MM-DD |
| 例：间距基准 4px | 够密给数据表，又能整除常见控件高 | 8px 基准：数据表密度不够 | YYYY-MM-DD |

模式只记用过两次以上、可复用或测量值值得记住的；收尾提议写入、用户点头才写。

## 已知缺口（扩展）

没定的事诚实写在这里：缺什么、影响什么、什么时候定。例：「深色模式未设计，当前只交付浅色；图标库未选，暂用线性图标占位。」缺口不是失败，假装没有才是。
