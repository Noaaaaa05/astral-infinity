// =============================================================
// レベルアップ時の3択・宝箱の中身・進化判定
// =============================================================
import { WEAPONS, PASSIVES, EVOLUTIONS, WEAPON_MAX_LV, MAX_WEAPON_SLOTS, MAX_PASSIVE_SLOTS, evolutionFor } from '../data/battleSkills.js';

export function availableOptions(b) {
  const opts = [];
  for (const w of b.weapons) {
    if (w.evolved) continue;
    if (w.lv < WEAPON_MAX_LV) opts.push({ type: 'weapon', id: w.id, lv: w.lv + 1, w: 3 });
  }
  for (const id in b.passives) if (b.passives[id] < PASSIVES[id].max) opts.push({ type: 'passive', id, lv: b.passives[id] + 1, w: 2.2 });
  if (b.weapons.length < MAX_WEAPON_SLOTS) {
    for (const id in WEAPONS) if (!b.hasWeapon(id)) opts.push({ type: 'weapon', id, lv: 1, isNew: true, w: b.weapons.length >= 4 ? 0.7 : 1.4 });
  }
  if (Object.keys(b.passives).length < MAX_PASSIVE_SLOTS) {
    for (const id in PASSIVES) if (!(id in b.passives)) opts.push({ type: 'passive', id, lv: 1, isNew: true, w: 1.1 });
  }
  return opts;
}

/** 進化素材になるパッシブか（所持武器の進化条件） */
function evoHint(b, opt) {
  if (!b.evolutionUnlocked) return null;
  if (opt.type === 'passive') {
    for (const w of b.weapons) {
      if (w.evolved) continue;
      const e = evolutionFor(w.id);
      if (e && EVOLUTIONS[e].req === opt.id) return EVOLUTIONS[e].name;
    }
  }
  if (opt.type === 'weapon') {
    const e = evolutionFor(opt.id);
    if (e && b.passives[EVOLUTIONS[e].req] !== undefined) return EVOLUTIONS[e].name;
  }
  return null;
}

export function rollChoices(b, n = 3) {
  const pool = availableOptions(b);
  const out = [];
  while (out.length < n && pool.length) {
    let total = 0;
    for (const o of pool) total += o.w;
    let r = b.rng() * total;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r < 0) { idx = i; break; } }
    out.push(pool.splice(idx, 1)[0]);
  }
  if (!out.length) out.push({ type: 'heal' }, { type: 'gold' });
  for (const o of out) o.evo = evoHint(b, o);
  return out;
}

export function applyChoice(b, c) {
  if (c.type === 'weapon') b.addWeapon(c.id);
  else if (c.type === 'passive') b.addPassive(c.id);
  else if (c.type === 'heal') b.healPct(0.3);
  else if (c.type === 'gold') b.goldCollected += 30;
}

/** 進化可能な武器を探す */
export function findEvolution(b) {
  if (!b.evolutionUnlocked) return null;
  for (const w of b.weapons) {
    if (w.evolved || w.lv < WEAPON_MAX_LV) continue;
    const e = evolutionFor(w.id);
    if (e && b.passives[EVOLUTIONS[e].req] !== undefined) return { from: w.id, to: e };
  }
  return null;
}

/** 宝箱を開ける：進化 > ランダム強化（1/3/5個） */
export function openChest(b, big = false) {
  const evo = findEvolution(b);
  if (evo) {
    b.evolveWeapon(evo.from, evo.to);
    return { type: 'evolution', from: evo.from, to: evo.to, gold: big ? 60 : 20 };
  }
  const luck = b.st.luck;
  const r = b.rng();
  let count = r < 0.04 * (1 + luck) + (big ? 0.15 : 0) ? 5 : r < 0.16 * (1 + luck) + (big ? 0.3 : 0) ? 3 : 1;
  const got = [];
  for (let i = 0; i < count; i++) {
    const pool = availableOptions(b).filter((o) => !o.isNew || b.rng() < 0.3);
    if (!pool.length) break;
    const o = pool[Math.floor(b.rng() * pool.length)];
    applyChoice(b, o);
    got.push(o);
  }
  const gold = (big ? 50 : 15) * count;
  b.goldCollected += gold;
  return { type: 'upgrades', items: got, gold, count };
}
