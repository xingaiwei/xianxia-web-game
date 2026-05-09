#!/usr/bin/env node
/**
 * 端到端冒烟脚本：直接调 REST API 跑通完整玩家循环。
 *
 *   pnpm smoke               # 默认连本地 http://localhost:3101
 *   SMOKE_BASE=http://... pnpm smoke
 *
 * 不依赖浏览器，只用 Node 内置 fetch（要求 Node >= 18）。
 * 每次随机邮箱，旧数据不会冲突；脚本结束后会留下一个测试账号
 * 在 SQLite，可以删 server/data/game.db 全清。
 */

const BASE = process.env.SMOKE_BASE ?? 'http://localhost:3101';
const SUFFIX = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const EMAIL = `smoke_${SUFFIX}@test.local`;
const PASSWORD = `smoke_${Math.random().toString(36).slice(2, 12)}`;
const CHARACTER_NAME = `烟客${SUFFIX.slice(-4)}`;

let token = null;
let stepNo = 0;

function step(name) {
  stepNo += 1;
  console.log(`\n[${stepNo}] ${name}`);
}
function ok(msg) {
  console.log(`  ✓ ${msg}`);
}
function fail(msg) {
  console.error(`  ✗ ${msg}`);
  process.exit(1);
}

async function rawApi(method, path, body) {
  let res;
  const headers = {};
  if (body !== undefined && body !== null) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    fail(`网络错误，无法连接 ${BASE}：${err?.message ?? err}`);
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, ok: res.ok, data, text };
}

async function api(method, path, body) {
  const r = await rawApi(method, path, body);
  if (!r.ok) {
    const msg = r.data?.error?.message ?? r.text;
    fail(`HTTP ${r.status} ${method} ${path}: ${msg}`);
  }
  return r.data;
}

/** 用于「预期失败」步骤；返回错误码字符串，2xx 时算 fail。 */
async function apiExpectFail(method, path, body) {
  const r = await rawApi(method, path, body);
  if (r.ok) fail(`预期失败但成功了 ${method} ${path}`);
  return r.data?.error?.code ?? `HTTP_${r.status}`;
}

async function fightToEnd(monsterId) {
  const startRes = await api('POST', '/api/battle/start', { monsterId });
  let snapshot = startRes.battle;
  const initialHp = snapshot.state.monster.hp;
  let turns = 0;
  while (snapshot.state.status === 'active') {
    const r = await api('POST', `/api/battle/${snapshot.sessionId}/action`, { action: 'attack' });
    snapshot = r.battle;
    turns += 1;
    if (turns > 50) fail('回合数超过 50，可能死循环');
  }
  return { snapshot, turns, initialHp };
}

async function main() {
  console.log(`smoke@${BASE}`);
  console.log(`  email=${EMAIL}`);

  step('注册新账号');
  const reg = await api('POST', '/api/auth/register', { email: EMAIL, password: PASSWORD });
  token = reg.token;
  if (!token) fail('未拿到 token');
  ok(`accountId=${reg.accountId} hasCharacter=${reg.hasCharacter}`);

  step('创建角色（青云宗 男）');
  const create = await api('POST', '/api/character', {
    name: CHARACTER_NAME,
    gender: 'male',
    sect: 'qingyun',
  });
  const c0 = create.character;
  ok(`name=${c0.name} attrAtk=${c0.attrAtk} finalAtk=${c0.finalAtk}`);
  if (c0.equippedOutfitId !== 'outfit_qingyi') fail('starter 时装应为 outfit_qingyi');
  if (c0.equippedMountId !== 'mount_qingyun_deer') fail('starter 坐骑应为 mount_qingyun_deer');
  if (c0.equippedPetId !== 'pet_ling_hu') fail('starter 宠物应为 pet_ling_hu');
  if (c0.petDamage !== 4) fail(`灵狐 petDamage 应 4，实际 ${c0.petDamage}`);
  ok(`已自动装备三件 starter（青衣/青云鹿/灵狐），finalSpd=${c0.finalSpd}`);

  step('与村正对话（应有 accept offer）');
  const dia0 = await api('GET', '/api/npc/village_chief/dialogue');
  if (dia0.dialogue.offers[0]?.kind !== 'accept') fail('对话首项应为 accept');
  ok('对话状态: accept');

  step('接主线任务 MAIN_001_wolf_hunt');
  const accept = await api('POST', '/api/quest/MAIN_001_wolf_hunt/accept');
  if (accept.quest.progress.status !== 'in_progress') fail('接任务后状态非 in_progress');
  ok(`stepIndex=${accept.quest.progress.stepIndex} counter=${accept.quest.progress.counter}`);

  step('击败 5 只野狼（每场普攻打到死）');
  for (let i = 1; i <= 5; i += 1) {
    const { snapshot, turns } = await fightToEnd('wild_wolf');
    if (snapshot.state.status !== 'won') fail(`第 ${i} 场未胜：${snapshot.state.status}`);
    if (!snapshot.reward) fail('won 后应有 reward');
    ok(`第 ${i}/5 场胜（${turns} 回合）exp+${snapshot.reward.exp} gold+${snapshot.reward.gold}`);
  }

  step('再与村正对话（应可 submit）');
  const dia1 = await api('GET', '/api/npc/village_chief/dialogue');
  if (dia1.dialogue.offers[0]?.kind !== 'submit') fail('5 杀后对话应转 submit');
  ok('对话状态: submit');

  step('提交主线任务');
  const submit = await api('POST', '/api/quest/MAIN_001_wolf_hunt/submit');
  if (!submit.granted) fail('首次 submit granted 应 true');
  if (!submit.reward) fail('首次 submit 应返回 reward');
  ok(`奖励 exp+${submit.reward.exp} gold+${submit.reward.gold} 道具+${submit.reward.items.length}`);

  step('再次提交（幂等：granted=false，不重复发奖）');
  const submit2 = await api('POST', '/api/quest/MAIN_001_wolf_hunt/submit');
  if (submit2.granted !== false) fail('重复 submit granted 应 false');
  if (submit2.reward !== null) fail('重复 submit reward 应 null');
  ok('幂等通过');

  step('模拟充值 ¥100 档');
  const top = await api('POST', '/api/shop/mock-topup', { tierId: 'tier_large' });
  if (top.character.gem < 1200) fail(`gem 应 >= 1200，实际 ${top.character.gem}`);
  ok(`充值后 gem=${top.character.gem}`);

  step('购买玉小龙宠物（880 灵玉）');
  const buy = await api('POST', '/api/shop/buy', { sku: 'shop_pet_yu_xiao_long' });
  if (buy.granted?.configId !== 'pet_yu_xiao_long') fail('granted 不对');
  ok(`购入；扣款后 gem=${buy.character.gem}`);

  step('重复购买（应 ALREADY_OWNED，余额不变）');
  const before = buy.character.gem;
  const dupCode = await apiExpectFail('POST', '/api/shop/buy', {
    sku: 'shop_pet_yu_xiao_long',
  });
  if (dupCode !== 'ALREADY_OWNED') fail(`期望 ALREADY_OWNED，得到 ${dupCode}`);
  const after = (await api('GET', '/api/character/me')).character;
  if (after.gem !== before) fail(`重复购买扣了款！before=${before} after=${after.gem}`);
  ok(`被拒(${dupCode})，余额未变 gem=${after.gem}`);

  step('装备玉小龙');
  const equip = await api('POST', '/api/character/equip', {
    kind: 'pet',
    configId: 'pet_yu_xiao_long',
  });
  if (equip.character.equippedPetId !== 'pet_yu_xiao_long') fail('装备未生效');
  if (equip.character.petDamage !== 8) fail(`玉小龙 petDamage 应 8，实际 ${equip.character.petDamage}`);
  ok(`petDamage=${equip.character.petDamage}`);

  step('再战一场 验证宠物伤害切换生效');
  const startRes = await api('POST', '/api/battle/start', { monsterId: 'wild_wolf' });
  const sid = startRes.battle.sessionId;
  if (startRes.battle.state.player.petDamage !== 8) {
    fail(`战斗 player.petDamage 应 8，实际 ${startRes.battle.state.player.petDamage}`);
  }
  const r = await api('POST', `/api/battle/${sid}/action`, { action: 'attack' });
  const log = r.battle.state.log.join(' / ');
  if (!log.includes('玉小龙') || !log.includes('紧随出袭')) {
    fail(`战斗日志缺少玉小龙补刀记录\nlog=${log}`);
  }
  ok('日志含「玉小龙 紧随出袭」');

  console.log('\n🟢 smoke passed.');
  console.log(`  ↳ test account ${EMAIL} 已留库，如需清理删 server/data/game.db 即可。`);
}

main().catch((err) => {
  console.error('\n💥 smoke crashed:', err);
  process.exit(1);
});
