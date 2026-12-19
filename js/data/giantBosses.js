// =============================================================
// 巨大ボス 16 体（神域討伐）の定義
//   素材：assets/battle/boss_animations/{ボスID}_{動作}.webp と {ボスID}.motion.json（提供 ZIP astral_giant16）
//   専用攻撃：assets/_source/motion/giant16/boss_encounter_profiles.json（提案値）の 64 種を、ゲームの大きさ・難しさに合わせて実装。
//     名前・形・動作・予兆時間・持続・硬直・クールダウン・倍率・解放形態はプロファイルのまま（tests/giant.test.mjs で照合）。
//     判定の大きさはプロファイルの値 × GEO（ゲームの座標に合わせる倍率）。予兆の描画と当たり判定は同じ値を使う。
//   既存のボス（js/data/enemies.js の BOSSES）・強敵・隠しボスとは別の表。既存のデータは変更しない。
//
//   攻撃の項目（プロファイルの値）
//     shape  … cone（扇）| line（直線）| circle（円）| ring（ドーナツ）| multi_circle（複数地点）| projectile（弾）| summon（召喚）
//     geo    … 大きさ（プロファイルの geometry_world_units_initial）
//     motion … 使う動作。windup / active / recovery / cd … 秒。dmg … ボスの攻撃力に掛ける倍率。phase … 解放される形態（2＝第二形態）
//   ゲーム側で足した項目（ボスの個性）
//     at     … 中心：'self'（ボスの足元）| 'target'（予兆を出した瞬間のプレイヤーの位置。以後は追わない）| 'ahead'（ボスの前方）
//     track  … 予兆の最初の 60% だけプレイヤーを追い、そこで位置を固定（追尾型）
//     seq    … 順番に着弾する間隔（秒）。複数地点・爆撃
//     floor  … 着弾後に残る床 { kind: 'fire'|'ice'|'poison'|'lava'|'curse'|'time'|'void'|'water', r, life, dps（攻撃力に対する毎秒の倍率）, slow }
//     status … 当たったときの状態異常 { slow: [倍率, 秒] | freeze: 秒 | curse: [秒, 毎秒倍率] | poison: [秒, 毎秒倍率] }
//     pull   … 予兆の間、中心へ引き寄せる速さ（px/秒。基本移動速度 150 の 45% までに制限＝必ず抜け出せる）
//     dash   … 直線攻撃でボス自身が予兆の線の上を突進する
//     curve  … 弾が曲がる速さ（rad/秒。予兆の線も同じ軌道で描く）。spin … 弾がボスの周りを回ってから飛ぶ
//     core   … 攻撃のあとに弱点（コア）が露出する秒数（第二形態以降。被ダメージ増加）
//     echo   … 同じ場所が遅れてもう一度爆発する秒数（時空の遅延攻撃）
//     after  … 主攻撃のあとに外側の輪 { ring: [内径, 外径]（プロファイルの単位）, delay, dmg }。shock / wave2 も同じ単位
//     p2     … 第二形態での変化（profile の phase2.effect）。enr … 怒り状態での必殺技の強化
//     bullet … 弾の見た目・半径の上書き。summon … 召喚する敵（既存の通常モンスター）
// =============================================================
// stages.js がこのファイルを読み込む（STAGE_BY_ID に神域討伐のステージを足す）ので、ここから stages.js は読み込まない
/** 戦場の見た目：WORLDS（stages.js）の番号 → テーマ */
const WORLD_THEME = { 3: 'ruins', 4: 'inferno', 5: 'tundra', 6: 'sky', 7: 'deepsea', 8: 'dragon', 9: 'chaos', 10: 'abyss', 11: 'heaven', 12: 'fallen', 13: 'time', 14: 'astral', 15: 'void', 17: 'cosmos' };

/** プロファイルの座標 → ゲームの座標 */
export const GEO = 1.45;
/** 形態の境目（HP の割合）。どのボスも同じ（プロファイルの hp_ratio） */
export const PHASE2_AT = 0.5;
export const ENRAGE_AT = 0.2;
/** 攻撃のあいだの最小の間（秒）：第一形態・第二形態・怒り */
export const ATTACK_GAP = [0.95, 0.7, 0.5];
/** 予兆時間の下限（秒）。怒りで短くなってもこれより短くしない（プロファイルの windup_min_ms） */
export const WINDUP_MIN = 0.65;
/** 引き寄せの上限（px/秒） */
export const PULL_MAX = 150 * 0.45;
/** 凍結の上限（秒）と、凍結のあとに凍結しない時間 */
export const FREEZE_MAX = 0.6;
export const FREEZE_IMMUNE = 4;

/** 動作が素材に無いときの代わり（左から順に探す）。spawn / despawn / hurt などが無いボスもいる */
export const GIANT_ACT_FALLBACK = {
  telegraph: ['cast', 'roar', 'enrage', 'idle'],
  cast: ['ranged', 'roar', 'breath', 'attack'],
  ranged: ['cast', 'breath', 'beam', 'attack'],
  area: ['cast', 'ultimate', 'slam', 'roar'],
  beam: ['ranged', 'breath', 'cast'],
  breath: ['ranged', 'cast', 'attack'],
  sweep: ['combo', 'attack'],
  combo: ['attack', 'sweep'],
  slam: ['area', 'attack'],
  charge: ['run', 'move'],
  run: ['move', 'idle'],
  move: ['run', 'idle'],
  roar: ['enrage', 'cast', 'idle'],
  enrage: ['roar', 'cast', 'idle'],
  recover: ['idle'],
  guard: ['hurt', 'idle'],
  hurt: ['guard', 'idle'],
  stagger: ['hurt', 'down', 'idle'],
  down: ['stagger', 'hurt', 'idle'],
  ultimate: ['area', 'cast', 'attack'],
  spawn: ['idle'],
  despawn: ['death'],
  death: ['hurt', 'idle'],
};

// ---- 攻撃の書き方を短くする ----
const cone = (r, deg) => ({ shape: 'cone', geo: { radius: r, angle_deg: deg } });
const line = (len, w) => ({ shape: 'line', geo: { length: len, width: w } });
const circle = (r) => ({ shape: 'circle', geo: { radius: r } });
const ring = (r1, r2) => ({ shape: 'ring', geo: { inner_radius: r1, outer_radius: r2 } });
const multi = (n, r, sp) => ({ shape: 'multi_circle', geo: { count: n, radius: r, spacing: sp } });
const proj = (n, speed, r, deg) => ({ shape: 'projectile', geo: { count: n, speed, radius: r, spread_deg: deg } });
const summon = (n, max, r) => ({ shape: 'summon', geo: { count: n, max_alive: max, radius: r } });
const STD = { active: 0.4, recovery: 0.55, cd: 2.6, dmg: 0.85, phase: 1 };
const ULT = { active: 0.4, recovery: 0.85, cd: 6.5, dmg: 1.5, phase: 2, ult: true };
/** 攻撃 1 つ。base：形と大きさ、o：プロファイルの値＋個性 */
function A(id, name, base, motion, windup, o = {}) {
  const d = o.ult ? ULT : STD;
  const a = Object.assign({ id, name, motion, windup }, d, base, o);
  if (a.shape === 'projectile') a.active = 0.8;
  return a;
}

/**
 * id … 提供素材のボス ID（ファイル名の先頭）。art … 戦闘用 1 枚絵（bgiant / igiant）の ID
 * name … ボス名（プロファイルの name）。title … 二つ名。elem … 属性（ELEMENTS）
 * hp / atk … ステージ 1 基準の値（stageScale の倍率を掛ける）。stage（相当ステージ）は GIANT_STAGES で決める
 * size … 待機の体の高さ（ワールド座標）。r … 当たり判定の半径。speed … 歩く速さ
 * c1 / c2 … 本体色・属性色。aura … 第二形態のオーラ色。world … 戦場の見た目（WORLDS の番号）
 * phase2 / enrage / intro / defeat … プロファイルの値（演出の文言）。fx … 演出の種類（render/giantFx）
 * bgm … 戦闘曲（core/audio.js BGM_THEMES）。prelude … ボス出現までに出る通常モンスター
 */
export const GIANT_BOSSES = {
  fire_dragon: {
    no: 1, art: '001_fire_dragon', name: '灼熱の魔龍', title: '紅蓮の空を統べる者', elem: 'fire',
    hp: 15600, atk: 120, size: 250, r: 62, speed: 62, c1: '#c8321e', c2: '#ff8a2a', aura: '#ff3a1a', world: 8, bgm: 'giantFire',
    phase2: { name: '灼熱の翼', effect: '炎床の追加・ブレス二連', ms: 1200 }, intro: '炎の輪から降臨', defeat: '炎と煙になって崩落',
    fx: { part: 'ember', circle: '#ff6a2a', dissolve: ['#ff7a2a', '#ffd24a', '#5a3a3a'] },
    prelude: { wisp: 3, bomber: 2, bat: 2 },
    attacks: [
      A('fd_claw', '灼熱爪撃', cone(125, 80), 'attack', 0.8, { at: 'self', next: 'fd_breath' }),
      A('fd_breath', '獄炎ブレス', cone(125, 80), 'breath', 1.1, { at: 'self', geoMul: 1.35, floor: { kind: 'fire', r: 46, life: 4, dps: 0.12 }, p2: { repeat: 2 } }),
      A('fd_rush', '火龍突進', line(290, 72), 'charge', 1.0, { dash: true, floor: { kind: 'fire', r: 40, life: 3.5, dps: 0.12, along: 3 }, p2: { floorP2: true } }),
      A('fd_ult', '煉獄大爆炎', circle(110), 'ultimate', 1.5, { ult: true, at: 'self', geoMul: 1.3, after: { ring: [200, 300], delay: 0.55, dmg: 0.6 }, enr: { echo: 0.9 } }),
    ],
  },
  ice_dragon: {
    no: 2, art: '002_ice_dragon', name: '絶零の氷龍', title: '永久凍土の守護龍', elem: 'ice',
    hp: 21800, atk: 124, size: 245, r: 60, speed: 60, c1: '#3a7ad8', c2: '#9fe8ff', aura: '#5ad0ff', world: 5, bgm: 'giantIce',
    phase2: { name: '絶対零度', effect: '氷柱追加・凍結は短時間上限', ms: 1200 }, intro: '氷結晶から出現', defeat: '氷の破片へ崩壊',
    fx: { part: 'snow', circle: '#7ad8ff', dissolve: ['#bff4ff', '#5ab8ff', '#ffffff'] },
    prelude: { wolf: 3, jelly: 2, bat: 1 },
    attacks: [
      A('id_claw', '氷爪', cone(125, 80), 'attack', 0.8, { at: 'self', p2: { icicles: 3 } }),
      A('id_breath', '凍結ブレス', cone(125, 80), 'breath', 1.15, { at: 'self', geoMul: 1.35, status: { slow: [0.55, 2.2] } }),
      A('id_field', '氷結地帯', circle(110), 'area', 1.2, { at: 'target', floor: { kind: 'ice', r: 1, life: 4.5, dps: 0, slow: 0.6 } }),
      A('id_ult', '絶零氷獄', ring(62, 165), 'ultimate', 1.6, { ult: true, at: 'target', status: { freeze: 0.6 }, enr: { echo: 1.0 } }),
    ],
  },
  gold_dragon: {
    no: 3, art: '003_gold_dragon', name: '黄金の神龍', title: '天光を纏う聖龍', elem: 'light',
    hp: 18000, atk: 128, size: 250, r: 62, speed: 60, c1: '#d8a020', c2: '#fff0a0', aura: '#ffe46a', world: 11, bgm: 'giantLight',
    phase2: { name: '神光覚醒', effect: '光弾の追加・光柱の連続化', ms: 1200 }, intro: '金色の光輪から降臨', defeat: '金色の粒子へ消滅',
    fx: { part: 'sparkle', circle: '#ffe46a', dissolve: ['#fff6c0', '#ffd24a', '#ffffff'] },
    prelude: { wisp: 2, goblin: 2, caster: 1 },
    attacks: [
      A('gd_slash', '神龍斬', cone(125, 80), 'attack', 0.85, { at: 'self' }),
      A('gd_laser', '神光ブレス', line(290, 72), 'breath', 1.1, { geoMul: 1.4 }),
      A('gd_orbs', '聖光弾', proj(3, 210, 12, 35), 'cast', 0.9, { bullet: { kind: 'holy' }, p2: { count: 5 } }),
      A('gd_ult', '天罰光柱', multi(3, 58, 135), 'ultimate', 1.6, { ult: true, at: 'target', seq: 0.18, p2: { waves: 2 }, enr: { waves: 3 } }),
    ],
  },
  sea_god: {
    no: 4, art: '004_sea_god', name: '深海の邪神', title: '深淵より這い出る者', elem: 'ice',
    hp: 22100, atk: 132, size: 245, r: 64, speed: 52, c1: '#1a7a8a', c2: '#5ae0d0', aura: '#3affd8', world: 7, bgm: 'giantDeep',
    phase2: { name: '深海の覚醒', effect: '渦潮拡大・触手追撃', ms: 1200 }, intro: '水面の渦から浮上', defeat: '水泡と水しぶきに分解',
    fx: { part: 'bubble', circle: '#3ad8c8', dissolve: ['#7affe8', '#2a9aa8', '#ffffff'] },
    prelude: { jelly: 3, slime: 2, wisp: 1 },
    attacks: [
      A('sg_tentacle', '触手叩き', line(290, 72), 'attack', 0.85, { p2: { follow: 1 } }),
      A('sg_bolts', '深海魔弾', proj(3, 210, 12, 35), 'ranged', 0.95, { bullet: { kind: 'water' }, curve: 0.35 }),
      A('sg_whirl', '大渦潮', ring(62, 165), 'sweep', 1.25, { at: 'self', pull: 40, p2: { geoMul: 1.15 } }),
      A('sg_ult', '深海奈落', circle(110), 'ultimate', 1.6, { ult: true, at: 'target', geoMul: 1.1, floor: { kind: 'water', r: 1, life: 3.5, dps: 0, slow: 0.7 }, enr: { echo: 1.0 } }),
    ],
  },
  hydra: {
    no: 5, art: '005_hydra', name: 'ヒュドラ', title: '九頭の毒蛇王', elem: 'wind',
    hp: 20400, atk: 136, size: 255, r: 64, speed: 56, c1: '#3a8a3a', c2: '#a0ff5a', aura: '#8aff3a', world: 9, bgm: 'giantWind',
    phase2: { name: '多頭暴走', effect: '左右の頭が交互攻撃・毒床追加', ms: 1200 }, intro: '毒霧から頭が現れる', defeat: '頭が垂れ毒霧へ消滅',
    fx: { part: 'poison', circle: '#8aff3a', dissolve: ['#9aff6a', '#4a8a2a', '#c06bff'] },
    prelude: { mushroom: 3, goblin: 2, bat: 1 },
    attacks: [
      A('hy_bite', '三連噛撃', cone(125, 80), 'attack', 0.85, { at: 'self', bites: 3, biteGap: 0.32, p2: { bites: 4 } }),
      A('hy_spit', '毒液射撃', proj(3, 210, 12, 35), 'ranged', 1.0, { bullet: { kind: 'poison' }, status: { poison: [3, 0.06] }, p2: { floorEnd: { kind: 'poison', r: 44, life: 4, dps: 0.1 } } }),
      A('hy_tail', '蛇尾薙ぎ', ring(62, 165), 'combo', 1.1, { at: 'self' }),
      A('hy_ult', '猛毒地獄', multi(3, 58, 135), 'area', 1.5, { ult: true, at: 'target', seq: 0.25, floor: { kind: 'poison', r: 1, life: 5, dps: 0.1 }, enr: { waves: 2 } }),
    ],
  },
  ancient_golem: {
    no: 6, art: '006_ancient_golem', name: '古代超巨大ゴーレム', title: '眠れる古代炉の巨兵', elem: 'thunder',
    hp: 31100, atk: 140, size: 280, r: 72, speed: 40, c1: '#8a7a5a', c2: '#5ae8ff', aura: '#5ae8ff', world: 3, bgm: 'giantThunder',
    phase2: { name: '古代炉解放', effect: 'コア露出中のみ被ダメージ増加・衝撃波追加', ms: 1200 }, intro: '石塊が組み上がる', defeat: 'コアが砕け岩石に崩壊',
    fx: { part: 'rock', circle: '#5ae8ff', dissolve: ['#a89878', '#5ae8ff', '#6a5a4a'] },
    prelude: { treant: 1, goblin: 3, boar: 1 },
    attacks: [
      A('ag_fist', '巨岩拳', cone(125, 80), 'attack', 1.0, { at: 'self' }),
      A('ag_quake', '大地震', circle(110), 'slam', 1.25, { at: 'self', geoMul: 1.25, p2: { shock: [150, 250] } }),
      A('ag_beam', 'コア光線', line(290, 72), 'cast', 1.2, { geoMul: 1.45, core: 3.5 }),
      A('ag_ult', '古代炉爆発', ring(62, 165), 'area', 1.6, { ult: true, at: 'self', core: 4.5, enr: { echo: 1.0 } }),
    ],
  },
  undead_king: {
    no: 7, art: '007_undead_king', name: '不死王', title: '冥府の玉座に座す王', elem: 'dark',
    hp: 23400, atk: 144, size: 240, r: 62, speed: 44, c1: '#4a2a6a', c2: '#c07aff', aura: '#b05aff', world: 10, bgm: 'giantDark',
    phase2: { name: '死霊王覚醒', effect: '召喚上限内で骸骨追加・呪詛連発', ms: 1200 }, intro: '紫の霊炎と玉座が出現', defeat: '玉座と骨が霊炎に散る',
    fx: { part: 'soul', circle: '#b05aff', dissolve: ['#c07aff', '#5a2a8a', '#e8e4d8'] },
    prelude: { archer: 3, bat: 2, wisp: 1 },
    attacks: [
      A('uk_slash', '冥界斬', cone(125, 80), 'attack', 0.9, { at: 'self', status: { curse: [3, 0.05] } }),
      A('uk_bolts', '死霊魔弾', proj(3, 210, 12, 35), 'cast', 1.0, { bullet: { kind: 'soul' }, curve: 0.5, status: { curse: [3, 0.05] }, p2: { volleys: 2 } }),
      A('uk_summon', '骸骨召喚', summon(3, 6, 110), 'cast', 1.4, { summon: 'archer', p2: { count: 4 } }),
      A('uk_ult', '冥府の審判', multi(3, 58, 135), 'ultimate', 1.6, { ult: true, at: 'target', seq: 0.2, status: { curse: [4, 0.06] }, enr: { waves: 2 } }),
    ],
  },
  fallen_angel: {
    no: 8, art: '008_fallen_angel', name: '堕天使', title: '光を捨てた熾天使', elem: 'dark',
    hp: 24600, atk: 148, size: 235, r: 56, speed: 80, c1: '#6a3a9a', c2: '#e0c0ff', aura: '#d080ff', world: 12, bgm: 'giantDark',
    phase2: { name: '堕天解放', effect: '羽弾追加・突進二連', ms: 1200 }, intro: '羽根と光輪から降臨', defeat: '翼が紫の羽根へ崩壊',
    fx: { part: 'feather', circle: '#d080ff', dissolve: ['#d8b0ff', '#7a3aaa', '#fff0c0'] },
    prelude: { bat: 3, wisp: 2, caster: 1 },
    attacks: [
      A('fa_sword', '堕天剣', cone(125, 80), 'attack', 0.8, { at: 'self', dual: true }),
      A('fa_dash', '堕天突進', line(290, 72), 'run', 1.0, { dash: true, geoMul: 1.5, p2: { dashes: 2 } }),
      A('fa_feathers', '呪羽弾幕', proj(3, 210, 12, 35), 'cast', 1.0, { bullet: { kind: 'feather', r: 9 }, p2: { count: 5 } }),
      A('fa_ult', '逆天の審判', multi(3, 58, 135), 'ultimate', 1.5, { ult: true, at: 'target', seq: 0.15, dual: true, enr: { waves: 2 } }),
    ],
  },
  inferno_king: {
    no: 9, art: '009_inferno_king', name: '魔王', title: '煉獄を統べる覇者', elem: 'fire',
    hp: 31700, atk: 152, size: 250, r: 62, speed: 58, c1: '#8a1a1a', c2: '#ff5a2a', aura: '#ff2a2a', world: 4, bgm: 'giantFire',
    phase2: { name: '魔王顕現', effect: '炎の斬撃追加・爆炎範囲拡大', ms: 1200 }, intro: '炎の門から出現', defeat: '赤い火の粉へ消滅',
    fx: { part: 'ember', circle: '#ff3a2a', dissolve: ['#ff5a2a', '#2a0a0a', '#ffb04a'] },
    prelude: { bomber: 2, goblin: 3, caster: 1 },
    attacks: [
      A('ik_sword', '魔剣斬', cone(125, 80), 'attack', 0.8, { at: 'self', p2: { wave: true } }),
      A('ik_spin', '紅蓮回転斬', ring(62, 165), 'sweep', 1.05, { at: 'self' }),
      A('ik_fire', '魔王火弾', proj(3, 210, 12, 35), 'ranged', 0.95, { bullet: { kind: 'fire', r: 14 } }),
      A('ik_ult', '地獄の王域', circle(110), 'ultimate', 1.6, { ult: true, at: 'target', geoMul: 1.15, floor: { kind: 'fire', r: 1, life: 4, dps: 0.12 }, p2: { geoMul: 1.35 }, enr: { echo: 0.9 } }),
    ],
  },
  time_lord: {
    no: 10, art: '010_time_lord', name: '時空の支配者', title: '刻を喰らう時計王', elem: 'thunder',
    hp: 28200, atk: 156, size: 240, r: 58, speed: 54, c1: '#2a6a7a', c2: '#7af0d8', aura: '#5af0ff', world: 13, bgm: 'giantTime',
    phase2: { name: '時空崩壊', effect: '予告した位置への追撃・減速上限あり', ms: 1200 }, intro: '巨大時計が現れ時空が開く', defeat: '時計が割れ時の粒子になる',
    fx: { part: 'clock', circle: '#5af0d8', dissolve: ['#7af0d8', '#ffe46a', '#2a4a6a'] },
    prelude: { wisp: 2, caster: 2, bat: 2 },
    attacks: [
      A('tl_slash', '時空斬', cone(125, 80), 'attack', 0.9, { at: 'self' }),
      A('tl_rift', '時間断裂', line(290, 72), 'ranged', 1.1, { geoMul: 1.4, p2: { echo: 1.1 } }),
      A('tl_slow', '遅延領域', circle(110), 'area', 1.3, { at: 'target', floor: { kind: 'time', r: 1, life: 4.5, dps: 0, slow: 0.55 }, status: { slow: [0.6, 2] } }),
      A('tl_ult', '時空終焉', multi(3, 58, 135), 'ultimate', 1.7, { ult: true, at: 'target', seq: 0.35, echo: 1.2, enr: { waves: 2 } }),
    ],
  },
  leviathan: {
    no: 11, art: '011_leviathan', name: '深淵海獣', title: '大海嘯を呼ぶ古き獣', elem: 'ice',
    hp: 30000, atk: 160, size: 250, r: 66, speed: 56, c1: '#1a3a8a', c2: '#5ab8ff', aura: '#3a9aff', world: 7, bgm: 'giantDeep',
    phase2: { name: '深淵暴走', effect: '波が二段化・突進追加', ms: 1200 }, intro: '巨大波から浮上', defeat: '水柱になって沈む',
    fx: { part: 'bubble', circle: '#3a9aff', dissolve: ['#9ad8ff', '#1a4a9a', '#ffffff'] },
    prelude: { jelly: 3, wolf: 2, slime: 2 },
    attacks: [
      A('lv_bite', '深淵噛撃', cone(125, 80), 'attack', 0.85, { at: 'self' }),
      A('lv_rush', '津波突進', line(290, 72), 'run', 1.1, { dash: true, geoMul: 1.4, phase: 1, p2: { dashes: 2 } }),
      A('lv_beam', '深海光線', line(290, 72), 'ranged', 1.15, { geoMul: 1.6, status: { slow: [0.7, 1.5] } }),
      A('lv_ult', '大海嘯', ring(62, 165), 'ultimate', 1.6, { ult: true, at: 'self', p2: { wave2: [165, 255] }, enr: { echo: 1.0 } }),
    ],
  },
  astral_dragon: {
    no: 12, art: '012_astral_dragon', name: '星界龍', title: '星環を巡る天龍', elem: 'light',
    hp: 31800, atk: 164, size: 250, r: 62, speed: 60, c1: '#5a3aaa', c2: '#c8b8ff', aura: '#a08aff', world: 14, bgm: 'giantAstral',
    phase2: { name: '星界覚醒', effect: '隕石追加・軌道弾増加', ms: 1200 }, intro: '星環から降臨', defeat: '星屑へ分解',
    fx: { part: 'star', circle: '#a08aff', dissolve: ['#c8b8ff', '#ffffff', '#5a3aaa'] },
    prelude: { wisp: 3, bat: 2, caster: 1 },
    attacks: [
      A('ad_claw', '星龍爪', cone(125, 80), 'attack', 0.85, { at: 'self' }),
      A('ad_ring', '星界斬', ring(62, 165), 'combo', 1.05, { at: 'self' }),
      A('ad_orbit', '星核弾', proj(3, 210, 12, 35), 'ranged', 0.95, { bullet: { kind: 'star' }, spin: 0.9, p2: { count: 5 } }),
      A('ad_ult', '星界崩落', multi(3, 58, 135), 'ultimate', 1.6, { ult: true, at: 'target', seq: 0.22, p2: { meteors: 3 }, enr: { waves: 2 } }),
    ],
  },
  void_god: {
    no: 13, art: '013_void_god', name: '虚無の魔神', title: '万象を呑む黒き神', elem: 'dark',
    hp: 29100, atk: 168, size: 245, r: 60, speed: 50, c1: '#2a1a4a', c2: '#8a5aff', aura: '#6a2aff', world: 15, bgm: 'giantVoid',
    phase2: { name: '虚無拡張', effect: '吸引強化は上限付き・安全地帯必須', ms: 1200 }, intro: '虚無の裂け目から出現', defeat: 'ブラックホールに収縮',
    fx: { part: 'void', circle: '#6a2aff', dissolve: ['#8a5aff', '#0a0010', '#d8c8ff'] },
    prelude: { bat: 3, caster: 2, wisp: 1 },
    attacks: [
      A('vg_slash', '虚無斬', cone(125, 80), 'attack', 0.85, { at: 'self' }),
      A('vg_orbs', '虚無球', proj(3, 210, 12, 35), 'ranged', 1.0, { bullet: { kind: 'void', r: 15 }, accel: 0.9 }),
      A('vg_well', '重力井戸', circle(110), 'area', 1.3, { at: 'target', track: true, pull: 45, p2: { pull: 60 } }),
      A('vg_ult', '虚無消滅', ring(62, 165), 'ultimate', 1.7, { ult: true, at: 'self', pull: 45, geoMul: 1.1, enr: { echo: 1.0 } }),
    ],
  },
  lava_titan: {
    no: 14, art: '014_lava_titan', name: '溶岩巨神', title: '火山を背負う巨人', elem: 'fire',
    hp: 36600, atk: 172, size: 280, r: 72, speed: 40, c1: '#5a2a1a', c2: '#ff7a1a', aura: '#ff5a0a', world: 4, bgm: 'giantFire',
    phase2: { name: '溶岩炉暴走', effect: '溶岩床追加・爆発二段', ms: 1200 }, intro: '溶岩が固まって出現', defeat: '溶岩と火山灰へ崩壊',
    fx: { part: 'ember', circle: '#ff5a0a', dissolve: ['#ff7a1a', '#3a2a2a', '#ffd24a'] },
    prelude: { bomber: 3, treant: 1, goblin: 2 },
    attacks: [
      A('lt_fist', '溶岩拳', cone(125, 80), 'attack', 0.9, { at: 'self', p2: { floorP2: { kind: 'lava', r: 52, life: 4, dps: 0.14 } } }),
      A('lt_sweep', '溶岩薙ぎ', ring(62, 165), 'combo', 1.1, { at: 'self' }),
      A('lt_bombs', '火山弾', proj(3, 210, 12, 35), 'ranged', 1.0, { bullet: { kind: 'lava', r: 15 }, floorEnd: { kind: 'lava', r: 40, life: 3.5, dps: 0.14 } }),
      A('lt_ult', '大噴火', multi(3, 58, 135), 'ultimate', 1.6, { ult: true, at: 'target', seq: 0.3, floor: { kind: 'lava', r: 1, life: 4, dps: 0.14 }, p2: { waves: 2 }, enr: { waves: 3 } }),
    ],
  },
  cosmic_lord: {
    no: 15, art: '015_cosmic_lord', name: '宇宙の支配者', title: '星々を従える創造主', elem: 'thunder',
    hp: 39000, atk: 176, size: 255, r: 64, speed: 52, c1: '#1a1a5a', c2: '#ffcf5a', aura: '#ffcf5a', world: 17, bgm: 'giantCosmos',
    phase2: { name: '宇宙法則解放', effect: '惑星弾追加・重力領域連動', ms: 1200 }, intro: '惑星軌道と星雲から出現', defeat: '星雲と光に解体',
    fx: { part: 'star', circle: '#ffcf5a', dissolve: ['#ffe46a', '#5a6aff', '#ffffff'] },
    prelude: { wisp: 3, caster: 1, bat: 2 },
    attacks: [
      A('cl_ring', '星環斬', ring(62, 165), 'attack', 0.95, { at: 'self' }),
      A('cl_planets', '惑星弾', proj(3, 210, 12, 35), 'ranged', 1.0, { bullet: { kind: 'planet', r: 20 }, p2: { count: 4 } }),
      A('cl_collapse', '重力崩壊', circle(110), 'area', 1.3, { at: 'target', pull: 40, p2: { pull: 55 } }),
      A('cl_ult', '超新星爆発', multi(3, 58, 135), 'ultimate', 1.7, { ult: true, at: 'target', seq: 0.25, after: { ring: [135, 205], delay: 0.6, dmg: 0.7, self: true }, enr: { waves: 2 } }),
    ],
  },
  sky_citadel: {
    no: 16, art: '016_sky_citadel', name: '天空の神城', title: '神々の最終兵装', elem: 'wind',
    hp: 33600, atk: 180, size: 290, r: 76, speed: 36, c1: '#8a9ab8', c2: '#fff0c0', aura: '#bfe8ff', world: 6, bgm: 'giantSky',
    phase2: { name: '神城最終兵装', effect: '砲撃二連・衛星弾追加', ms: 1200 }, intro: '雲が割れ神城が降下', defeat: '城が光と瓦礫に分解',
    fx: { part: 'sparkle', circle: '#bfe8ff', dissolve: ['#ffffff', '#fff0c0', '#8a9ab8'] },
    prelude: { bat: 3, archer: 2, wisp: 1 },
    attacks: [
      A('sc_cannon', '神聖魔導砲', proj(3, 210, 12, 35), 'ranged', 1.05, { bullet: { kind: 'holy', r: 14 }, p2: { volleys: 2 } }),
      A('sc_laser', '天空レーザー', line(290, 72), 'beam', 1.2, { geoMul: 1.7, p2: { follow: true } }), // 第二形態：途中で狙い直して角度をずらしたもう 1 本
      A('sc_punish', '神罰の光', multi(3, 58, 135), 'area', 1.4, { at: 'target', track: true, seq: 0.2, p2: { satellites: 2 } }),
      A('sc_ult', '天界殲滅砲', line(290, 72), 'ultimate', 1.8, { ult: true, geoMul: 2.2, widthMul: 1.4, enr: { echo: 1.0 } }),
    ],
  },
};

export const GIANT_IDS = Object.keys(GIANT_BOSSES);

// ---- 神域討伐（巨大ボスのステージ）----
//   1 体ずつ順番に挑む。i 体目（1〜16）は「i−1 体目を討伐済み」かつ「メインのステージ 4+i をクリア済み」で解放。
//   強さはメインのステージ 4+i 相当（stageScale）。メインのステージ進行（maxStage）・10 連解放などには影響しない。
//   ボス出現までの前哨戦（prelude 秒）で通常モンスターを倒して育ってから、巨大ボスと戦う。
export const GIANT_PRELUDE = 55;
const W = (t, pool, rate, cap = 110) => ({ t, pool, rate, cap });
export const GIANT_STAGES = GIANT_IDS.map((id, i) => {
  const d = GIANT_BOSSES[id];
  const n = i + 5; // 相当ステージ（5〜20）
  const pool = Object.assign({}, d.prelude);
  return {
    id: 'g' + (i + 1), num: n, giantNo: i + 1, giant: true, giantBoss: id, world: d.world, theme: WORLD_THEME[d.world] || 'forest',
    name: d.name + '討伐', objective: { type: 'boss', boss: id, at: GIANT_PRELUDE }, gimmicks: [], bgm: 'boss',
    waves: [W(0, pool, 2.6 + i * 0.08), W(25, pool, 3.4 + i * 0.1)],
    events: [{ t: 20, type: 'elite', enemy: Object.keys(pool)[0] }, { t: 38, type: 'ring', enemy: Object.keys(pool)[0], n: 12 }],
    boss: id, desc: d.title + '「' + d.name + '」との決戦。' + d.intro + '。',
    unlockStage: n - 1 >= 5 ? n - 1 : 5,
  };
});
export const GIANT_STAGE_BY_ID = Object.fromEntries(GIANT_STAGES.map((s) => [s.id, s]));

/** 神域討伐のステージが解放されているか（セーブデータ state.progress から判定） */
export function giantStageUnlocked(state, s) {
  const pr = state.progress || {};
  if ((pr.maxStage || 0) < s.unlockStage) return false;
  if (s.giantNo === 1) return true;
  const prev = GIANT_STAGES[s.giantNo - 2];
  return !!(pr.cleared && pr.cleared[prev.id]);
}
/** 神域討伐そのものが見えるか（最初のボスのステージをクリアしたら） */
export function giantModeOpen(state) { return ((state.progress && state.progress.maxStage) || 0) >= 5; }
