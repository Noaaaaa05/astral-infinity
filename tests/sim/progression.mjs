// 進行バランス・シミュレーション：ステージ1→20 を「普通のプレイヤー」の育成行動込みで進める
//   node tests/sim/progression.mjs [seed]
import { createDefaultState, migrate } from '../../js/state/state.js';
import { applyBattleResult } from '../../js/systems/rewards.js';
import { levelUp, limitBreak, selectChar } from '../../js/systems/characters.js';
import { autoEquip, enhance, dismantle, bulkTargets } from '../../js/systems/equipment.js';
import { pull, canPull } from '../../js/systems/gacha.js';
import { buy, refreshShop } from '../../js/systems/shop.js';
import { charPower } from '../../js/systems/stats.js';
import { recommendedPower } from '../../js/data/stages.js';
import { makeRng } from '../../js/core/rng.js';
import { fmt } from '../../js/core/format.js';
import { runBattle } from './bot.mjs';

const seed = Number(process.argv[2] || 1);
const NOGACHA = process.argv.includes('--nogacha');
const rng = makeRng(seed);
const st = migrate(createDefaultState());
let battles = 0, fails = 0, lastMinHp = 1;
const log = [];

function develop() {
  // ガチャ（ダイヤがあれば）→ 最強キャラを選択 → 強化 → 装備
  if (!NOGACHA) {
  while (canPull(st, 'char', 10).ok) pull(st, 'char', 10, rng);
  while (st.currencies.diamond >= 300 + 0 && canPull(st, 'char', 1).ok && st.progress.maxStage < 10) pull(st, 'char', 1, rng);
  if (canPull(st, 'weapon', 1).ok && st.currencies.diamond >= 600) pull(st, 'weapon', 1, rng);
  }
  for (const id in st.characters) while (limitBreak(st, id).ok) { /* 欠片を消費 */ }
  let best = st.selectedChar, bp = charPower(st, best);
  for (const id in st.characters) { const p = charPower(st, id); if (p.gt(bp)) { bp = p; best = id; } }
  selectChar(st, best);
  levelUp(st, best, 999);
  if (st.progress.maxStage >= 3) {
    autoEquip(st, best);
    for (const slot in st.equipment.equipped) { const uid = st.equipment.equipped[slot]; if (uid) enhance(st, uid, 3, rng); }
    levelUp(st, best, 999);
    const junk = bulkTargets(st, 1).map((i) => i.uid);
    if (st.equipment.items.length > 60) dismantle(st, junk);
  }
}

for (let stage = 1; stage <= 20; stage++) {
  let tries = 0;
  for (;;) {
    refreshShop(st); buy(st, 'free_dia'); buy(st, 'free_gold');
    develop();
    const { r } = runBattle(st, stage, { seed: seed * 1000 + battles, maxTime: 900 });
    battles++; tries++;
    applyBattleResult(st, r, rng);
    lastMinHp = r.minHp;
    if (r.cleared) break;
    fails++;
    if (tries > 15) { log.push(`STAGE ${stage}: 15回失敗で打ち切り`); break; }
  }
  log.push(`stage ${String(stage).padStart(2)}  tries ${tries}  minHp ${lastMinHp.toFixed(2)}  power ${fmt(charPower(st, st.selectedChar))} / rec ${fmt(recommendedPower(stage))}  char ${st.selectedChar} Lv${st.characters[st.selectedChar].lv}  dia ${st.currencies.diamond}  chars ${Object.keys(st.characters).length}`);
  if (tries > 15) break;
}
console.log(log.join('\n'));
console.log(`total battles ${battles}, fails ${fails}, maxStage ${st.progress.maxStage}`);
