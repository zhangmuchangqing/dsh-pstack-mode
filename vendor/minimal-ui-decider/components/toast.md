---
id: toast
name_zh: 轻提示
name_en: Toast
category: 反馈与状态/提示
effect: 微交互
styles: [中性]
cost: low
deps: []
props:
  variant: [success, error, info]
  boolean: [with_action, persistent]
  text: [message, action_label]
layout_contract: 固定定位于视口角落，宽 hug 内容、max-width 400；padding 12 16；多条纵向堆叠 gap 8，新条在上；移动端左右留边 16、fill 可用宽
token_bindings: {bg: surface, border: border, text: text, action: accent, success_icon: success, error_icon: danger, radius: radius_card}
code_mapping: Toast 由命令式 API 触发（toast.success 等），不手写 DOM；with_action 时停留延长且键盘可达；persistent 仅用于必须处理的错误
---

# 轻提示

Toast 是礼貌的告知：事情办完了，告诉你一声，你可以继续手头的事。它不索取注意力，所以内容必须短、时机必须对。

## 结构拆解

- 文案：一行说清结果，如「已保存」「链接已复制」「已删除 3 条记录」。不用「操作成功！」这种没信息量的话
- 状态图标可选：成功、失败、信息三类，线性小图标 16px，颜色取状态令牌
- 动作按钮可选：撤销、查看、重试。只放一个动作，多了就该用弹窗或页面
- 关闭按钮：带动作或停留较久的 toast 给手动关闭；纯告知型可不给

## 状态矩阵

| 状态 | 表现 |
|---|---|
| enter | 滑入淡入 200ms，不遮挡主操作区 |
| visible | 停留 3s（纯告知）到 5s（带动作）；同屏最多叠 3 条，新的顶掉最旧的告知型 |
| hover-pause | 指针悬停或键盘聚焦时暂停倒计时，移开继续 |
| exit | 淡出 150ms，队列上移补位不跳动 |
| action-clicked | 执行动作后 toast 立即消失，结果再给一条新告知，如「已撤销删除」 |

## 响应式与触屏降级

- 桌面端右下或右上，全站统一一个位置；移动端底部上方，避开底部导航和主按钮
- 移动端支持滑动关闭；宽度不超屏宽减 32px
- 触控目标：动作按钮和关闭按钮不低于 44px 高（`references/details.md` §五口径）

## 与相邻组件的边界

- 与弹窗：toast 告知结果，弹窗索取决策。删除前确认是弹窗，删除后告知加撤销是 toast
- 与横幅：持续存在、影响全站的状态（维护通知、额度告警）用横幅，不用 toast 一闪而过
- 与字段错误：错误定位到字段就地显示，toast 只做汇总提示如「有 2 处需要修改」

## 实现要点

- 可撤销操作优先用 toast 撤销代替事前确认弹窗：删除、归档、标记完成都是。少一次打断，多一次反悔机会
- 失败 toast 停留更久并给重试，不自动消失让用户错过失败原因
- 同一操作连点不刷屏：相同文案合并或重置计时
- 文案写结果不写过程：「已发送」优于「正在为您发送成功」
- 无障碍：role=status 或 aria-live=polite 播报；带动作按钮的 toast 键盘可达且停留更久；不抢焦点。

## 翻车与排查

| 症状 | 根因 | 改法 |
|---|---|---|
| 提示一闪而过看不清 | 停留时长不分档 | 按信息量分档，重要结果停留更久或常驻 |
| 撤销入口来不及点 | 悬停不暂停 | 悬停暂停计时，撤销优先于事前确认 |
| 多条提示叠罗汉 | 无队列管理 | 同屏至多一条模态级提示，其余排队或合并 |

另防：重要错误只给 toast，用户没看见就消失了；toast 盖住主按钮或底部导航，告知变阻挡；抢焦点打断输入，用户打字打到一半焦点被偷走。

