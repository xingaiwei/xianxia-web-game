# 仙侠纪 MVP v0.1 · 发布说明

竖切片 MVP 封板版本。从注册到付费购宠装备再战验证，玩家循环完整跑通；服务器权威、配置驱动、事务原子、审计完整。

发布日期：2026-05-09  
工程形态：pnpm workspace monorepo（shared / server / client）  
里程碑覆盖：M0 ~ M7 全数完成

---

## 一、已实现系统

| # | 系统 | 核心能力 | 数据驱动 |
|---|---|---|---|
| 1 | 账号 | 邮箱+密码 / JWT / bcrypt / 单账号单角色 | — |
| 2 | 角色 | 3 门派初始属性 modifier（青云攻+10% / 天剑速+10% / 万花防+10% 血+5%） | — |
| 3 | 村庄 | 1 张 CSS 静态地图 + 4 个动效热区（村口 / 村正 / 商人 / 传送阵） | — |
| 4 | 背包 | 30 格栅格、slot 唯一索引、服务端 stack 写入与容量守卫 | `items.json` |
| 5 | 战斗 | 1v1 回合制，普攻 / 御剑诀（−5 灵力）/ 逃跑；服务器权威，session 持久化 | `monsters.json` |
| 6 | 主线任务 | 状态机 available → in_progress → completed → rewarded；submit 幂等 | `quests.json` / `npcs.json` |
| 7 | NPC 对话 | dialogue 状态机驱动 accept / progress / submit / rewarded 四档 UI | 同上 |
| 8 | 收藏（时装/坐骑/宠物） | 拥有 + 装备 + 属性聚合（`computeCharacterView` / `computeBattleStats` 单一入口） | `outfits.json` / `mounts.json` / `pets.json` |
| 9 | 宠物战斗附伤 | 玩家普攻/技能后追加固定伤害；玩家致死时不补刀；逃跑不触发 | 同上 |
| 10 | 商城 | 模拟充值（3 档：60 / 330 / 1200 灵玉）+ 商品购买 | `shop.json` |
| 11 | 商品事务 | 校验余额 → 校验未拥有 → 扣款 → 写 owned → 写 transaction，全在同一 DB 事务，任一步失败回滚 | — |
| 12 | 审计 | `transactions` 表记录每次 mock_topup / shop_buy 完整 payload | — |
| 13 | 全局错误处理 | API 错误中文化、网络/401/5xx 推 toast（30s 节流）、401 自动登出跳登录页 | — |

---

## 二、完整玩家流程

从全新数据库开始，一条龙跑通：

1. **注册** 邮箱+密码（≥6 位）
2. **创角** 选门派 / 性别 / 道号；自动获得三件 starter（青衣弟子袍 / 青云鹿 / 灵狐）并装备，HUD 立即显示气血/灵力双条
3. **接任务** 与村正对话 → "村口的危机"，状态 `in_progress`
4. **战斗** 村口入战，普攻 → 灵狐补刀（"灵狐 紧随出袭"）→ 怪物反扑 → 逐回合推进
5. **击杀计数** 5 次胜利后任务自动转 `completed`，村正对话出现"交 任 务"
6. **领奖** submit → exp+80 / gold+20 / 聚气丹×3（堆叠到背包原 slot 5+3=8）；HUD 同步刷新
7. **充值** 商人 → /shop → 充值 ¥100 = +1200 灵玉
8. **购宠** 玉小龙（880 灵玉）→ owned；扣款写 transaction；重复购买被服务端拒（`ALREADY_OWNED`，余额不变）
9. **装备** 道友录 → 宠物 tab → 玉小龙 → "装 备" → HUD"宠物附伤 +8"
10. **再战** 普攻日志含"玉小龙 紧随出袭，对 野狼 造成 8 点伤害"，单回合伤害从 9 升到 9+8=17
11. **登出** HUD"归 隐" → 跳登录页；F5 仍在登录页
12. **重登** 同邮箱登录 → 直入村庄，账号、角色、装备、背包、任务、灵玉余额全保留

---

## 三、技术架构摘要

```
┌──────────────────────────┐         ┌─────────────────────────────┐
│  Browser (Vite + React)  │ HTTPS   │  Node Server (Fastify + TS) │
│  - 状态: Zustand × 9     │ ◄────►  │  - 11 个 REST 路由组         │
│  - 路由: react-router    │  JSON   │  - JWT 鉴权                  │
│  - 通信: fetch + zod 校验│         │  - 战斗/任务结算（权威）     │
│  - 静态地图 + 热区       │         │  - 配置加载（启动期）         │
└──────────────────────────┘         │  - SQLite (better-sqlite3)  │
                                     └─────────────────────────────┘
                                                 │
                                     ┌───────────▼──────────────┐
                                     │ /config/*.json (8 个)    │
                                     │ /data/game.db (SQLite)   │
                                     └──────────────────────────┘
```

| 层 | 选型 |
|---|---|
| 包管理 | pnpm 10 workspace（hoisted node-linker） |
| 共享 | shared 包导出 zod schema，前后端编译期共享类型 + 运行时校验 |
| 前端 | React 19 / Vite 7 / Zustand 5 / react-router 6 / TypeScript 5.9 |
| 后端 | Fastify 5 / @fastify/jwt / Drizzle ORM 0.36 / better-sqlite3 / zod 3.x |
| 测试 | Vitest 2.x（纯函数 engine 层）+ Node smoke script（端到端） |

**关键设计原则**

- 所有写操作走后端，前端 store 只 fetch + 渲染快照
- 战斗 / 任务 / 商城三套核心规则提取为纯函数 engine（无 DB / 无随机 / 无时间），可单测
- 装备属性聚合集中于 `computeCharacterView` / `computeBattleStats`，HUD / API / battle 全部从这里取，不在 routes 内散写
- 配置驱动：8 个 JSON 配置在启动期由 `configRegistry.loadAll()` zod 校验，失败 exit 1 + 打印路径
- 商城 buy 整段 6 步在 `db.transaction(() => {...})` 内：余额校验 → 拥有校验 → 扣款 → 写 owned → 写 transaction，任一抛错全回滚

**API 路由清单（11 组）**

```
POST   /api/auth/register          POST   /api/auth/login
GET    /api/character/me           POST   /api/character           POST   /api/character/equip
GET    /api/inventory
GET    /api/meta/items
POST   /api/battle/start           GET    /api/battle/:id          POST   /api/battle/:id/action
GET    /api/quests                 POST   /api/quest/:id/accept    POST   /api/quest/:id/submit
GET    /api/npc/:id/dialogue
GET    /api/collection
GET    /api/shop                   POST   /api/shop/mock-topup     POST   /api/shop/buy
GET    /api/health
```

**数据库表（10 张）**

`accounts` / `characters` / `inventory_items` / `battle_sessions` / `quest_progress` / `owned_outfits` / `owned_mounts` / `owned_pets` / `transactions`，加 7 个 drizzle 迁移按序应用（0000 ~ 0006）。

---

## 四、运行和测试命令

### 安装

```bash
pnpm install
```

### 启动

```bash
pnpm dev
```

一条命令并行起前后端。前端 http://localhost:5174，后端 127.0.0.1:3101，Vite 已配 `/api → 3101` 反代。

### 测试

```bash
pnpm typecheck          # 三包类型检查
pnpm test               # vitest 22 用例
pnpm smoke              # 端到端冒烟（需 dev server 在跑）
```

### 数据库管理

```bash
rm -f server/data/game.db*    # 清库重建
```

启动时按 `_journal.json` 顺序自动应用迁移，老库平滑升级。

---

## 五、已知限制

明确**不在** v0.1 范围、当前未实现：

**功能缺失**
- 真实支付 / 第三方 SDK / 订单回调 / 防沉迷 / 实名 / 风控
- 多人 / 实时 PvP / 公会 / 聊天 / 邮件 / 好友 / 师徒 / 交易
- 自动寻路 / 走路移动 / 碰撞
- 排行榜 / 活动 / 折扣 / 首充 / 签到
- 升星 / 升级 / 洗练 / 强化 / 宠物技能
- 副本 / Boss / 多怪同屏 / 多回合 buff / 暴击命中闪避

**实现取舍**
- 美术：全部 CSS 渐变 + 文字占位，按品阶五色发光区分，无位图资源
- 速度（spd）字段仅在角色面板显示，**不影响**战斗回合先后手；战斗永远"玩家先动 → 怪物反击"
- 时装属性加成进入战斗有效，但门派无专属技能（仅初始属性 modifier）
- 充值档位硬绑定在 `server/services/shop.ts::TOPUP_TIERS`，热更需重启
- 战斗胜利的 hp/mp 不自动满血回复（除败北自动复活满血外），新手低血连战易死
- 任务一旦接取无放弃按钮

**工程缺口**
- drizzle-kit 0.28 在 pnpm 10 strict + 长 Chinese path 下偶发 partial-extract，0003/0005/0006 是手写 SQL；snapshot 文件未同步（不影响运行，仅影响下次 `pnpm db:generate` diff）
- M5 之前创建的角色升级到 0005 后 `equipped_*` 字段为 NULL，没有 backfill 脚本
- 仅纯函数 engine 层有单测，缺 routes + DB 集成测试
- `transactions` 审计表存在但无查询/可视化界面，玩家投诉只能直查 SQLite
- 无任何运行时指标（登录数 / 战斗数 / 充值数等）
- Windows 未验证

---

## 六、下一阶段建议路线图

按可交付难度由低到高分组。**每一项均为建议，不构成承诺**。

### v0.2 — 体验补完（1~2 周）

- [ ] 充值档位移到 `shop.json`，配合运营调整
- [ ] 商城卡片"余额不足"时点击跳充值 tab
- [ ] 任务面板加"放弃任务"按钮
- [ ] 战斗胜利后小幅恢复 hp/mp（如 +20%）；或在村庄热区加"打坐回血"
- [ ] 战斗动画：伤害飘字 + hp 条 transition + 击中震动
- [ ] 战斗页骨架屏，避免刷新看到一瞬"沙场聚气中"
- [ ] M5 之前老角色 backfill starter 三件的一次性脚本
- [ ] 集成测试覆盖 routes（supertest 风格 + 内存 SQLite）

### v0.3 — 规模化前的工程加固（2~4 周）

- [ ] 切 PostgreSQL（保留 SQLite 作为 dev 默认）
- [ ] drizzle-kit 在受控环境重生成所有 migration snapshot
- [ ] 内部 admin 接口：玩家查询、交易日志检索、配置热重载、角色封禁
- [ ] 简单观测：登录数 / 战斗胜率 / 付费转化等基本指标
- [ ] 真实速率限制（按 IP / 按账号）
- [ ] 单元测试覆盖率门槛（engine 层 ≥80%）
- [ ] 错误监控接入（Sentry 或自托管）

### v1.0 — 功能扩展（按市场反馈定）

候选模块（依优先级）：
1. **签到 + 任务系统扩展**（日常 / 周常 / 成就）
2. **副本与 Boss**（多回合战斗 + buff/debuff + 战利品掉落表）
3. **门派专属技能**（青云宗御剑流 / 万花谷治疗流 / 天剑门连击流）
4. **真实支付接入**（微信 / 支付宝 / Apple IAP）+ 防沉迷
5. **简单社交**（聊天 / 好友 / 邮件）
6. **PvP 切磋台**（异步 / 实时取一）

> 战斗 / 经济双系统应在扩展前先做平衡 pass：当前野狼数值是直觉值，不是数值表推出的。建议在 v0.2 末或 v1.0 初引入 Excel 驱动的数值配置流。

---

## 七、本版本验收结果

发布日 2026-05-09 在 macOS 25.4.0 / Node 22.22.2 / pnpm 10.33.0 环境下：

| 验收项 | 结果 | 详情 |
|---|---|---|
| **类型检查** | ✅ 通过 | `pnpm typecheck` — shared / server / client 三包全部 `Done`，无 ts error |
| **单元测试** | ✅ 22/22 通过 | `pnpm test` — `battleEngine` 12 用例 + `questEngine` 10 用例，2 个 test file，3 ms 跑完 |
| **端到端冒烟** | ✅ 13/13 通过 | `pnpm smoke` — 完整玩家循环：注册→创角→对话(accept)→接任务→5 战胜利→对话(submit)→提交→提交幂等→充值→购宠→重复购买拒绝→装备→再战验证宠物伤害日志 |
| **配置加载** | ✅ 通过 | 启动日志 `[config] all configs loaded`，8 个 JSON 全部 zod 通过，跨表引用（shop SKU → outfit/mount/pet）启动期校验通过 |
| **数据库迁移** | ✅ 通过 | 启动日志 `[db] migrations applied`，0000~0006 共 7 个迁移按序应用 |

**vitest 输出节选**
```
 ✓ tests/questEngine.test.ts (10 tests) 2ms
 ✓ tests/battleEngine.test.ts (12 tests) 2ms

 Test Files  2 passed (2)
      Tests  22 passed (22)
```

**smoke 输出节选**
```
[12] 装备玉小龙
  ✓ petDamage=8

[13] 再战一场 验证宠物伤害切换生效
  ✓ 日志含「玉小龙 紧随出袭」

🟢 smoke passed.
```

---

**仙侠纪 MVP v0.1 封板。** 下一阶段路线图见 §六，推进新模块前建议先按 v0.2 体验补完。
