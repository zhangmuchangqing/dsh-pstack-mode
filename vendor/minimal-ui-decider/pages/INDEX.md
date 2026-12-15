# 页面配方索引

页面配方回答「这一页由哪些区块、按什么顺序构成」，风格回答「长什么气质」，组件回答「每块用什么」。检索顺序：先命中页面配方定结构，再按配方的兼容风格过滤 `styles/INDEX.md`，最后按配方末尾的组件清单逐块检索 `components/INDEX.md`。

判定规则：

- 一页只有一个主任务。任务说不清，先回到 SKILL.md 的定任务步骤，不许用装饰掩盖。
- 命中「禁用风格」直接排除，不因用户点名就硬凑；用户坚持时说明代价并记录例外。
- 工具型、高频、数据型页面（仪表盘、认证、AI 对话）禁止 hero 大标题式开场，第一屏直接进入任务。
- 配方里的数字约束（字数、CTA 数量、区块上限）是上限不是目标，能少则少。

| id | 名称 | 任务 | 适用风格 | 禁用风格 |
|---|---|---|---|---|
| landing-page | 落地页 | 让陌生访客在 10 秒内懂主张，并完成一个行动 | warm-paper-editorial、midnight-precision、soft-consumer、glass-layered、magazine-bold、neo-brutalist、natural-organic、luxury-whitespace、retro-nostalgia、ai-native | data-dense、white-terminal、enterprise-clean |
| dashboard | 仪表盘 | 让回访用户扫一眼就知道状态，并处理异常 | white-terminal、enterprise-clean、data-dense、midnight-precision、ai-native | luxury-whitespace、magazine-bold、neo-brutalist、retro-nostalgia、glass-layered |
| pricing | 定价页 | 让已感兴趣的人选对档位并下单 | warm-paper-editorial、enterprise-clean、soft-consumer、midnight-precision、natural-organic | neo-brutalist、retro-nostalgia、glass-layered、data-dense |
| auth | 认证页 | 让用户零摩擦进门，失败时知道怎么补救 | enterprise-clean、white-terminal、soft-consumer、ai-native、warm-paper-editorial | magazine-bold、neo-brutalist、luxury-whitespace、retro-nostalgia、glass-layered |
| blog-docs | 博客与文档 | 让读者读完并找到下一篇或答案 | warm-paper-editorial、magazine-bold、white-terminal、midnight-precision | glass-layered、neo-brutalist、playful-mobile、data-dense |
| ecommerce-product | 电商商品页 | 让买家确认「就是它」并完成购买 | soft-consumer、natural-organic、luxury-whitespace、magazine-bold、retro-nostalgia | data-dense、white-terminal、midnight-precision |
| mobile-home | 移动 App 首页 | 让用户在 3 秒内找到下一步动作 | soft-consumer、playful-mobile、ai-native、glass-layered、natural-organic | data-dense、white-terminal、enterprise-clean、magazine-bold |
| admin-list | 中后台查询列表页 | 让用户按条件找到一批记录并批量处理 | white-terminal、enterprise-clean、data-dense、midnight-precision | luxury-whitespace、magazine-bold、neo-brutalist、retro-nostalgia、glass-layered、playful-mobile |
| ai-chat | AI 对话主界面 | 让用户发出任务并看懂生成过程与结果 | ai-native、midnight-precision、white-terminal、warm-paper-editorial | luxury-whitespace、magazine-bold、neo-brutalist、retro-nostalgia、playful-mobile |

版式骨架（垂直时间线、瀑布流、分屏、固定侧边栏、杂志网格、F/Z 型、圣杯、仪表盘布局、全屏滚动、卡片堆叠、全屏英雄区、非对称网格、视差滚动、便当格）不是风格母题：骨架配原型使用，便当格见 `../components/bento-features.md`，仪表盘骨架见 dashboard 配方，其余按本页配方区块顺序选，不单独检索。
各配方状态完整性与响应式节只记本页清单，通用态定义见 `../references/components.md`，勾选见 `../references/checklist.md` 第六、二组。
B 端后台先认骨架再选配方，选型顺序：查询列表（admin-list）、分组或分步表单、单据详情、指标工作台（dashboard）、设置、异常结果。表单、详情、设置、异常先按 admin-list 变体表做。项目已用 B2B 设计系统时先读 `../references/existing-systems.md` 适配协议，风格原型让位。

## 关键流程页（配方变体入口）

页面类型之下还有一层关键流程页，场景粒度更细。它们不是独立配方，按下表归到母配方，再叠加该流程页的专属约束：

| 关键流程页 | 归到配方 | 专属约束 |
|---|---|---|
| 启动页 | mobile-home | 只做品牌识别与加载交代，不放功能入口，不超过 2 秒可跳过 |
| 引导页 | mobile-home | 一屏一个价值点，可跳过且跳过入口常驻，步数不超过 4 |
| 登录注册 | auth | 见 auth 配方；第三方登录与验证码路径同等完整 |
| 个人中心 | mobile-home | 账号与设置分组，退出登录不藏深，注销入口可达但不诱导 |
| 搜索与筛选 | dashboard 或 ecommerce-product | 筛选状态可见可清除，空结果给放宽条件入口 |
| 结算与支付 | ecommerce-product | 金额全程可见，支付失败保留订单与已填信息 |
| 小程序原型 | mobile-home | 横排评审板加胶囊与安全区预留，约束清单逐项标注，见 mobile-home 小程序原型交付节 |
