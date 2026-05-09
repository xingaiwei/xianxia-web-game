# 仙侠纪 · 网页游戏

仙侠题材 2D 网页游戏的 MVP 工程，monorepo（pnpm workspace）。前端 React 19 + Vite，后端 Fastify + SQLite + Drizzle，全栈 TypeScript。

**所有 7 个里程碑（M0~M7）已完成**：账号 / 角色 / 村庄 / 配置加载器 / 背包 / 回合制战斗 / 主线任务 / 收藏系统（时装·坐骑·宠物） / 商城（模拟充值）。打磨封板：API 错误中文化、网络/401 全局 toast、disabled 防双击、端到端冒烟脚本。

---

## 快速开始

### 前置

- Node.js ≥ 20（已在 22.22 上验证）
- pnpm ≥ 10
- macOS / Linux（Windows 未验证）

### 安装

```bash
cd <项目根目录>
pnpm install
```

首次安装会编译 better-sqlite3 原生模块；如果失败检查 Xcode CLI 是否就位（`xcode-select --install`）。

### 启动

```bash
pnpm dev
```

一条命令同时起前后端。控制台关键输出：

```
[db] migrations applied
[config] all configs loaded
server ready at http://127.0.0.1:3101
VITE v7.x ready
  ➜  Local:   http://localhost:5174/
```

打开浏览器访问 **http://localhost:5174**。

> 端口选用 5174 / 3101 是为了避开本机其它项目占用的 5173 / 3001。改端口编辑 `client/vite.config.ts` 与 `server/src/index.ts`。

### 测试

```bash
pnpm typecheck     # 三包 (shared / server / client) 类型检查
pnpm test          # 后端 vitest，22 个用例（battleEngine 12 + questEngine 10）
pnpm smoke         # 端到端冒烟脚本，需要 dev server 在跑
```

---

## 完整体验路径（手动）

每一步都已经过 smoke 脚本自动验证，但建议第一次手动走一遍体会 UI 流。

1. **注册**：访问 `http://localhost:5174` → 切到 **注册** tab → 邮箱 + ≥6 位密码 → **立 派**
2. **创角**：选门派（青云宗攻 / 天剑门速 / 万花谷防） / 性别 / 取道号 → **入 门**
3. **村庄**：HUD 顶栏出现，4 个发光热区
   - 点 **村正**（金色）→ 接主线"村口的危机"
   - 点 **道友录**（右下）→ 看属性，starter 三件已自动装备：青衣弟子袍 / 青云鹿（速 +5）/ 灵狐（战附伤 +4）
4. **战斗**：点 **村口**（赤色）→ 战斗页 → 普攻或御剑诀击杀野狼，胜利后回村 HUD 经验/金币更新
5. **重复 5 次** → 任务面板自动转 "可交付"
6. **交任务**：再点村正 → **交 任 务** → 奖励 toast；背包里聚气丹堆叠到 8（5 starter + 3 任务）
7. **商城**：点 **商人**（碧色）→ `/shop`
   - **充值** tab → 模拟充值 ¥100 档 → 灵玉 +1200
   - **宠物** tab → 购入玉小龙（880 灵玉）
   - 回村 HUD 灵玉 -880
8. **装备**：道友录 → 宠物 tab → 玉小龙 → **装 备** → HUD"宠物附伤"显示 +8
9. **再战**：村口入战，普攻日志多一行"玉小龙 紧随出袭，对 野狼 造成 8 点伤害"
10. **登出**：HUD **归 隐** → 跳登录页；F5 刷新仍在登录页
11. **重新登录**：用同邮箱 → 直接进村庄，所有装备/背包/任务状态全部沿用

---

## 已实现系统

| 系统 | 实现要点 | 数据驱动配置 |
|---|---|---|
| 账号 | 邮箱+密码注册/登录，JWT，bcrypt | — |
| 角色 | 单账号单角色；3 门派初始属性 modifier | — |
| 村庄 | 1 张 CSS 静态地图 + 4 个动效热区 | — |
| 背包 | 30 格栅格，按 slot 唯一索引；服务端 stack 写入 | `items.json` |
| 战斗 | 1v1 回合制；普攻 / 御剑诀（−5 灵力）/ 逃跑；服务器权威，battle_sessions 持久化 | `monsters.json` |
| 主线任务 | 状态机 available→in_progress→completed→rewarded；submit 幂等 | `quests.json` / `npcs.json` |
| 时装 / 坐骑 / 宠物 | 拥有 + 装备 + 属性聚合（`computeCharacterView` / `computeBattleStats` 单一入口）；宠物每回合追加固定附伤 | `outfits.json` / `mounts.json` / `pets.json` |
| 商城 | 模拟充值 + 商品购买；扣款 / 发货 / 审计在同一 DB 事务，重复购买拒绝 | `shop.json` |
| 审计 | `transactions` 表记录每次 mock_topup / shop_buy 完整 payload | — |

### 配置文件

`server/config/*.json` 由 `server/src/config/loader.ts` 在启动时加载并 zod 校验，校验失败直接 exit 1 并打印路径。

| key | 文件 | 说明 |
|---|---|---|
| items | items.json | 道具：品阶、堆叠、起始数量 |
| monsters | monsters.json | 怪物：属性、奖励 |
| npcs | npcs.json | NPC：关联任务 ID |
| quests | quests.json | 任务：多步骤、奖励、前置 |
| outfits | outfits.json | 时装：atk/def/spd 加成；恰好 1 个 starter |
| mounts | mounts.json | 坐骑：spd 加成；恰好 1 个 starter |
| pets | pets.json | 宠物：每回合附伤；恰好 1 个 starter |
| shop | shop.json | 商品 SKU：跨表引用启动期校验 |

### 技术栈

| 层 | 选型 |
|---|---|
| 包管理 | pnpm 10 workspace（hoisted node-linker） |
| 前端 | React 19 + Vite 7 + Zustand + react-router |
| 后端 | Fastify 5 + @fastify/jwt + Drizzle ORM 0.36 + better-sqlite3 |
| 类型 / 校验 | TypeScript 5.9 + zod 3.x（前后端共享 schema） |
| 测试 | Vitest 2.x（仅 server 端纯函数 engine） |

---

## 端到端冒烟脚本

```bash
pnpm dev    # 终端 A：启动服务（保留运行）
pnpm smoke  # 终端 B：跑 13 步冒烟
```

脚本路径：`scripts/smoke.mjs`，纯 Node fetch 实现，无浏览器自动化依赖。每次随机邮箱避免与历史数据冲突。

13 步覆盖：注册 → 创角 → 对话(accept) → 接任务 → 5 战胜利 → 对话(submit) → 提交 → 提交幂等 → 充值 → 购宠 → 重复购买拒绝 → 装备 → 再战验证宠物伤害日志。

任何一步失败立刻 exit 1 并打印诊断信息。可用 `SMOKE_BASE=http://...` 环境变量改目标地址。

---

## 明确未实现 / 不在范围

- 真实支付 / 订单回调 / 第三方 SDK
- 多人 / 实时 PvP / 公会 / 聊天 / 邮件 / 好友 / 师徒 / 交易
- 自动寻路 / 走路移动 / 碰撞
- 防沉迷 / 风控 / 实名 / 排行榜 / 活动 / 折扣 / 首充
- 升星 / 升级 / 洗练 / 强化 / 宠物技能
- 其他门派的专属技能（门派当前只是初始属性 modifier）
- 装备进入战斗影响速度先后手（spd 仅显示用，回合采用「玩家先动 → 怪物反击」固定顺序）
- 美术资源（全部 CSS 渐变 + 文字占位；UI 按品阶发光区分）
- 战斗的暴击 / 命中 / 闪避 / buff / 回合长 buff
- 后台管理 GUI（用 SQLite GUI 工具直连 + JSON 配置文件）

---

## 数据库与迁移

- 数据库文件：`server/data/game.db`（SQLite，自动创建）
- 迁移目录：`server/drizzle/`，6 个迁移按序：
  1. 0000 — accounts / characters
  2. 0001 — inventory_items
  3. 0002 — battle_sessions
  4. 0003 — quest_progress
  5. 0004 — owned_outfits / mounts / pets
  6. 0005 — characters 加 equipped_outfit_id / mount_id / pet_id（ALTER ADD COLUMN）
  7. 0006 — transactions
- 启动时自动按 `_journal.json` 顺序应用未跑过的迁移
- 想清空：删 `server/data/game.db*` 即可，下次启动重建

> 注：当前因 pnpm 严格模式 + 长 Chinese path + drizzle-kit 内嵌 esbuild 偶发 partial-extract，0003/0005/0006 是手写 SQL + 手编 `_journal.json` entry。drizzle-kit 重新可用时可用 `pnpm db:generate` 重建 snapshot。

---

## Future Work（M7 期间识别但未实现）

> 这些是 polish 时浮现的"如果再做一版会改进的地方"。**不在 M0~M7 交付范围**。

**架构 / 可靠性**
- snapshot 文件与手写迁移不同步 — 等 drizzle-kit 在 pnpm 10 strict 下稳定后整体重建 `meta/*.snapshot.json`
- 缺少集成测试（覆盖 routes + DB），目前测试只在纯函数 engine 层
- 老角色缺 starter 三件 backfill：M5 之前创建的角色升级到 0005 后 equipped_* 都是 NULL；当前没自动补，建议加一次性脚本 `scripts/backfill-starter.mjs`

**可观测**
- 服务端 transactions 表有审计日志，但没有任何 query 工具/页面；遇到玩家投诉只能直查 SQLite
- 没有任何指标：登录数 / 战斗数 / 充值数等，可加简单 `/api/admin/stats` 内部接口

**前端 UX**
- 战斗动作没有动画，伤害是瞬间数字，可加一个简单的 hp 条 transition 已用 CSS 200ms（见 `xx-bar__fill`），但缺击中飘字 / 屏幕震动等细节
- 战斗页若刷新虽然能恢复，但 React 组件挂载时没有 skeleton，看到一瞬"沙场聚气中…"
- 充值档位 hardcoded 在 `services/shop.ts::TOPUP_TIERS`，不像其它配置可热更——若运营要调可移到 shop.json

**玩法**
- 商城前端缺 "余额不足时引导去充值" 链接
- 任务面板没有"放弃任务"按钮（一旦接了无法回退）
- 战斗胜利的 hp/mp 不会自动满血回复（除败北外）；新手期玩家容易低 hp 状态下 chained 战斗

**配置**
- 所有 starter 配置硬绑定为 starter:true，没有按门派区分；若要做"青云宗送青云剑"等差异化需要扩展

---

## 项目结构

```
xianxia-web-game/
├── package.json                  # workspace root + 顶层脚本
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── .npmrc                        # node-linker=hoisted
├── README.md
│
├── shared/                       # 前后端共享 zod schema 与常量
│   └── src/
│       ├── index.ts
│       ├── constants.ts
│       └── schemas/              # auth/character/api/item/monster/battle/npc/quest/outfit/mount/pet/collection/shop
│
├── server/
│   ├── package.json
│   ├── drizzle.config.ts
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── index.ts              # Fastify 启动；注册 11 个 route + config 加载 + 跨表引用校验
│   │   ├── db/                   # schema / client / migrate / runMigrations
│   │   ├── config/               # loader（通用 registry 模式）+ registry（注册 + finder）
│   │   ├── middleware/auth.ts
│   │   ├── services/             # 业务核心
│   │   │   ├── battleEngine.ts   # 纯函数（vitest 12 用例）
│   │   │   ├── battle.ts         # DB 包装；调 questService.dispatchEvent
│   │   │   ├── questEngine.ts    # 纯函数（vitest 10 用例）
│   │   │   ├── quest.ts          # DB 包装；submit 调 inventory.addItem 发奖
│   │   │   ├── inventory.ts      # 容量守卫 + 堆叠
│   │   │   ├── characterStats.ts # computeCharacterView + computeBattleStats（属性加成单一入口）
│   │   │   ├── collection.ts     # 拥有 / 装备 / starter seed
│   │   │   ├── shop.ts           # 充值 + 购买（同事务 6 步）
│   │   │   └── sectStats.ts      # 门派初始属性 modifier
│   │   └── routes/               # auth / character / inventory / meta / battle / quest / npc / collection / shop
│   ├── config/                   # 8 个 JSON 配置
│   ├── data/                     # SQLite 文件（gitignore）
│   ├── drizzle/                  # 7 个迁移 SQL + meta/_journal.json
│   └── tests/                    # battleEngine.test.ts / questEngine.test.ts
│
├── client/
│   ├── package.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── main.tsx / App.tsx    # 路由 + 鉴权守卫
│       ├── api/                  # fetch 封装（网络/401 全局 toast）+ auth/inventory/meta/battle/quest/collection/shop
│       ├── stores/               # Zustand 按域分（auth/character/inventory/config/quest/battle/collection/shop/toast）
│       ├── pages/                # LoginPage/CharacterCreatePage/VillagePage/BattlePage/ShopPage
│       ├── components/           # Hud/MapHotspot/InventoryPanel/QuestPanel/CharacterPanel/DialogueModal/Toaster
│       └── styles/global.css     # CSS 仙侠风占位主题
│
└── scripts/
    └── smoke.mjs                 # 端到端冒烟脚本
```

---

## 反馈与开发

发现问题或想推进 Future Work，欢迎 issue / PR。开发期请：

1. 先 `pnpm typecheck` 三包全过
2. 改 engine 类纯函数务必加 vitest 用例
3. PR 前 `pnpm smoke` 跑一次端到端
4. 修动 schema 时务必加新的 drizzle 迁移文件，不要改老迁移
