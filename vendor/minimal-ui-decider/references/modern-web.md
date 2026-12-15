# 平台实现层：现代 Web 能力

本 skill 管设计判断（选什么），本文件管落地实现（怎么正确实现）。每项能力写清三件事：设计上什么时候用、实现上用什么原生能力、兼容与降级。深度实现细节查 Modern Web Guidance 本身（Google Chrome 团队主导的官方 agent skill，guide 内容 CC BY 4.0），本文件是索引加要点，不复制其 guide 全文。项目装有 modern-web-guidance skill 时，两者搭配使用：我们定设计，它管实现。

## 兼容分级纪律（Baseline）

所有原生能力按 Baseline 状态分三级使用，项目的浏览器支持策略写进 DESIGN.md：

- **Widely available**（主流浏览器普遍支持 30 个月以上）：直接用，不写降级。
- **Newly available**（刚进主流浏览器）：可以用，必须带降级。纯增量增强（不支持只是少个效果）可静默忽略；关键行为（不支持就坏）必须手写轻量 fallback，优先手写而非引重 polyfill，polyfill 必须特性检测后条件加载。
- **实验特性**（单引擎、Origin Trial、近 3 个月内发布）：默认不用，确需使用先问用户并在 DESIGN.md 登记。

判断一个特性属于哪级，查 Baseline 数据，不凭印象（本文件分级核于 2026-12，复用前复核）。写降级时先想清：不支持的浏览器里，用户看到的是什么、还能不能完成任务。

## 1. 容器查询：组件级响应式

- **什么时候用**：卡片、侧栏模块、表格行、媒体对象等会被放进不同宽度容器的组件。组件按自己分到的空间变布局，不按视口猜。
- **怎么实现**：容器声明 `container-type: inline-size`，组件内部用 `@container (min-width: ...)` 写变体。页面级骨架（侧栏折叠、栅格列数）仍用媒体查询，双层分工见 layout.md。
- **兼容**：容器查询（尺寸型）已是 Widely available，直接用。样式型容器查询（style queries）仍较新，按 Newly 分级带降级。

## 2. Popover 加锚点定位：浮层交给浏览器

- **什么时候用**：下拉菜单、tooltip、日期选择、上下文菜单等一切锚定在触发元素旁的浮层。
- **怎么实现**：`popover` 属性管顶层渲染、light dismiss（点外部关闭）、Esc 关闭；CSS 锚点定位（`anchor-name`、`position-anchor`、`position-area`、`position-try-fallbacks`）管贴靠与边缘自动翻转。不要再用 JS 定位库算坐标，不要用滚动监听追位置。
- **语义纪律**：popover 只是容器，不自带菜单语义。没实现方向键导航、焦点管理等键盘契约，就不许写 `role="menu"` 和 `aria-haspopup="menu"`，写了就是对读屏用户撒谎。
- **兼容**：Popover API 为 Widely available；锚点定位为 Newly available，降级用固定定位加手动翻转，或条件加载 polyfill（注意 polyfill 不支持隐式锚点）。

## 3. dialog 原生模态

- **什么时候用**：确认弹窗、短表单、抽屉。模态是打断，判据见 components.md 弹窗与浮层一节。
- **怎么实现**：`<dialog>` 加 `showModal()`，焦点陷阱、Esc、背景 inert、关闭后焦点恢复全部免费，不要手写焦点陷阱。抽屉分两条路：永远只是抽屉的用 modal dialog；宽屏时要变侧栏的用 popover manual 加手动模态。移动端抽屉的手势拖动用 scroll-snap 让手指直接驱动位置，backdrop 透明度用滚动驱动动画绑定，不用 JS transform 跟手。
- **兼容**：dialog 为 Widely available，直接用。

## 4. View Transitions：状态与页面过渡

- **什么时候用**：列表重排、筛选后布局变化、详情页共享元素 morph、跨文档页面切换的连续感。
- **怎么实现**：同文档用 `document.startViewTransition()` 包住 DOM 更新，给共享元素命名 `view-transition-name`；跨文档用 `@view-transition { navigation: auto }`。替代手写 FLIP 动画。
- **兼容**：同文档版为 Newly available，不支持时直接切换状态即可（纯增量增强）；跨文档版更新，按 Newly 带静默降级。减动效开启时必须关闭或瞬时完成。
- **边界**：View Transitions 是状态快照模型（旧状态截图与新状态之间过渡），不是时间线编排；双页同挂载逐元素编排的转场原生做不到，确需时按品牌档高成本处理并登记，纪律见 `motion.md` 页面转场纪律。

## 5. 滚动驱动动画替代滚动监听

- **什么时候用**：视差、滚动揭示、阅读进度、粘性头滚动后加边框、抽屉 backdrop 渐变。
- **怎么实现**：`animation-timeline: scroll()` 或 `view()` 声明式绑定，动画跑在合成器线程，不占主线程。禁止用 scroll 事件监听逐帧改样式。滚动驱动动画必须包在 `@supports (animation-timeline: scroll())` 里，否则不支持的浏览器可能把元素锁在动画终态（如 backdrop 永久不透明）。
- **兼容**：Newly available。降级是静默的：不支持就静态呈现，内容完整可读，不为降级再写一套 JS。
- **边界**：滚动驱动动画覆盖进度映射类效果（揭示、进度、状态切换）；改写滚动手感的平滑滚动劫持不属于原生能力，默认禁止，品牌档例外须可关闭且不影响键盘滚动、页内查找定位与锚点跳转。超出进度映射的滚动编排（pin 加内部时间线等）才升级 JS 时间线库，准入判据与生命周期纪律见 `motion.md`「JS 时间线库准入与纪律」，不因库免费或流行跳过准入。

## 6. 进出场动画原生化

- **什么时候用**：dialog、popover、toast、菜单的出现与消失过渡，包括 `display`、`overlay` 这类离散状态的切换。
- **怎么实现**：`@starting-style` 定义入场起始态，`transition-behavior: allow-discrete` 让离散属性参与过渡，`overlay` 属性保证离场期间元素留在顶层。不要靠 JS 加 class 加 setTimeout 拼时序。
- **兼容**：Newly available。降级为无过渡的瞬时出现消失，功能不受影响。

## 7. 现代色彩：派生与系统适配

- **什么时候用**：令牌派生（hover 档、禁用档）、深浅双模式、与浏览器 UI 同步、Windows 高对比度适配。细则见 color.md。
- **怎么实现**：色值用 oklch 表达感知均匀；派生色用 `color-mix(in oklab, ...)`，混中性色不要用 `in oklch`（Chromium 低色度色相有已知偏差）；深浅双值用 `light-dark()`；`color-scheme` 声明与页面一致，让滚动条、表单控件、浏览器 UI 跟随；Forced Colors Mode 下用系统色关键字（Canvas、CanvasText、ButtonText 等）给边界和焦点兜底。
- **兼容**：oklch、color-mix、light-dark() 均为 Widely available；Forced Colors 媒体查询 Widely available。

## 8. 表单原生化

- **什么时候用**：一切表单。原生控件优先于 div 仿造，判据与状态规范见 components.md。
- **怎么实现**：校验样式用 `:user-invalid`（用户交互后才报错），不用 `:invalid` 一打开就红；自适应高度字段用 `field-sizing: content`；`autocomplete` 取值写对（name、email、current-password 等），让浏览器自动填充替用户打字；复选、单选、进度条用 `accent-color` 品牌化；下拉优先原生 select 加样式，需要富内容选项时再升级自定义并补齐键盘契约。
- **键盘语义逐字段给**：数字串（手机号、验证码、单号）用文本输入加 numeric 键盘模式，不用 number 类型（number 会带步进器、吞前导零、把单号当数值）；验证码声明 one-time-code 自动填充；移动表单配 enterkeyhint，回车键文案说清动作（搜索、发送、下一项）。
- **RTL 与国际化膨胀**：左右相关样式用逻辑属性（见 layout.md），镜像自动成立；但进度条、电话号码、数字串保持左到右，不随镜像翻转。短词译成欧系语言可膨胀 2 到 3 倍，按钮与标签不写死像素宽；出海表单标签置顶，多语言行高至少 1.5，慎用 overflow hidden 裁字，音标与下伸部会被削顶。
- **兼容**：:user-invalid、accent-color、autocomplete 为 Widely available；field-sizing 为 Newly available，降级为固定高度加内部滚动。

## 9. 排版细节

- **什么时候用**：标题换行、正文孤行、行高裁剪、字体加载跳动。
- **怎么实现**：标题 `text-wrap: balance` 防单字孤行，正文 `text-wrap: pretty` 防末行孤词；`text-box` 裁掉行高多余留白做光学对齐；`@font-face` 的 `size-adjust`、`ascent-override` 让回退字体与目标字体占位接近，加载完成不跳版。
- **兼容**：text-wrap balance/pretty 为 Newly available，静默降级；text-box 更新，按 Newly 处理；字体度量覆盖为 Widely available。

## 10. 性能与体验下限

- **什么时候用**：长列表、长页面、图片多的页面。设计定完之后，性能下限决定设计能不能成立。
- **怎么实现**：屏外区块 `content-visibility: auto` 加 `contain-intrinsic-size` 占位，延迟渲染不跳版；首屏关键图片 `fetchpriority="high"`，其余懒加载；骨架屏保留真实尺寸防 CLS；交互响应意识 INP，长任务拆分让出主线程。动画只动 transform 和 opacity（见 motion.md 性能红线）。
- **兼容**：content-visibility 为 Newly available（Safari 已跟进），不支持时正常渲染，无功能损失；fetchpriority 为 Widely available。
- **性能预算起始护栏**：页面总重约 1.5MB、JS 压缩后约 300KB、CSS 压缩后约 100KB、首屏图片合计约 500KB、字体约 100KB、第三方约 200KB。这是起始值不是普适阈值，按目标设备、网络、页面类型与用户旅程重新定并写进 DESIGN.md；超限要么修要么登记豁免，不沉默超支。
- **指标口径不混报**：Core Web Vitals 三项是 LCP（加载）、INP（响应）、CLS（视觉稳定），现场数据按第 75 百分位评估，单次实验室运行不与现场口径直接比大小，修完同条件复测、现场改善写待现场验证。TBT 是主线程阻塞的实验室诊断量与 INP 的粗代理，FCP 是加载诊断量，两者都不是 CWV，不拿代理指标当正指标报。诊断纪律：INP 拆输入延迟、处理时长、呈现延迟三段分别定位；CLS 先找被移动的节点与触发者，不假设受害者就是元凶；LCP 先认清最大元素是主图、大文本还是背景图再谈优化。

## 11. 过时模式清单（见到就改）

- JS 定位库算浮层坐标、滚动监听追浮层位置：改 Popover 加锚点定位。
- scroll 事件监听做视差和揭示：改滚动驱动动画。
- resize 监听或媒体查询硬扛组件响应式：改容器查询。
- 手写焦点陷阱：改 dialog。
- div 仿造 select、开关、滑杆：改原生控件加品牌化。
- 全局 `animation-duration: 0.01ms` 糊弄减动效：按 motion.md 的两种写法正确处理。
- 用 JS 测文本高度做自适应输入框：改 field-sizing。
