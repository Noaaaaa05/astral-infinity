// =============================================================
// 強敵モンスター 16 体（強敵討伐）の定義
//   素材：assets/battle/elite_animations/{素材ID}_{動作}.webp と {素材ID}.motion.json（提供 ZIP astral_elite16）
//         → manifest の eanim/{素材ID}_{動作}。動作の種類・コマ数は素材ごとに違うので JSON の値を使う（コードに書かない）。
//   専用攻撃：assets/_source/motion/elite16/elite_encounter_profiles.json の 48 種（1 体 3 種）。
//     名前・形（扇形/円形/十字/直線/複数円/円弧/扇形弾/直線弾）・動作・予兆時間・硬直はプロファイルのまま（tests/unit/elite.test.mjs で照合）。
//     判定の大きさはプロファイルに無いので、ここで決める（予兆の描画と当たり判定は同じ値を使う）。
//   巨大ボス（giantBosses.js）・既存のボス（enemies.js の BOSSES）・既存の「強敵」（通常モンスターの 10 倍 HP 版。e.elite）とは別の表。
//   ゲーム内 ID は 'em_' + 素材ID（巨大ボスの hydra と区別する）。
//
//   攻撃の項目
//     prof   … プロファイルの形（日本語のまま）。kind … ゲームでの形
//       cone（扇）{ r, deg } | circle（円）{ r } | cross（十字）{ len（中心から腕の先まで）, w } | line（直線）{ len, w }
//       multi（複数円）{ n, r, dist（プレイヤーからの距離）| spacing（一列の間隔） } | arc（円弧＝扇を順番に薙ぐ回転型）{ r, deg, n（分割） }
//       fan（扇形弾）{ n, speed, r, deg } | shot（直線弾）{ n, speed, r, gap（平行に並べる間隔 px） }
//     motion / warnMs / recMs … プロファイルの動作・予兆時間・硬直。dmg … 強敵の攻撃力に掛ける倍率。cd … 再使用までの秒数
//     at     … 中心：'self'（強敵の足元）| 'target'（予兆を出した瞬間のプレイヤーの位置。以後は追わない）
//     pattern… 複数円の並べ方：'around'（プレイヤーとその周り）| 'line'（強敵からプレイヤーへ一列）| 'scatter'（プレイヤーの周りに散らばる）
//     seq    … 順番に着弾する間隔（秒）。dash … 直線の上を強敵自身が突進する。pull … 予兆の間に中心へ引く速さ（上限あり）
//     status … 当たったときの状態異常 { slow:[倍率,秒] | freeze:秒 + fkind:'ice'|'stone'|'root' | poison:[秒,毎秒倍率] | curse:[秒,毎秒倍率] }
//     floor  … 着弾後に残る床 { kind, r, life, dps（攻撃力に対する毎秒の倍率）, slow }
//     summon … 着弾した円から既存の通常モンスターを呼ぶ { id, max }
//     p2     … 第二形態（HP 50% 以下）での変化。enr … 怒り（HP 20% 以下）での変化
//     hitF   … 動作の中で「当たるコマ」が来る位置（0〜1。省略時 0.55）。予兆の終わり（判定の瞬間）をここに合わせる
// =============================================================

/** 形態の境目（HP の割合）。プロファイルの hp_ratio（どの強敵も同じ・1 回だけ） */
export const ELITE_PHASE2_AT = 0.5;
export const ELITE_ENRAGE_AT = 0.2;
/** 攻撃のあいだの間（秒）：第一形態・第二形態・怒り（怒りは控えめに頻度を上げる） */
export const ELITE_GAP = [1.05, 0.88, 0.66];
/** 予兆時間の下限（秒）。プロファイルどおり、形態が変わっても予兆は短くしない */
export const ELITE_WINDUP_MIN = 0.6;
/** 強敵の攻撃 1 発で減る HP の上限（最大 HP に対する割合）。満タンから 2 発では倒れない */
export const ELITE_HIT_CAP = 0.35;
/** よろめき（ダウン）：最大 HP の何割を短時間に与えると崩れるか・崩れている秒数・被ダメージ倍率・次にたまり始めるまで */
export const STAGGER_AT = 0.1;
export const STAGGER_TIME = 2.0;
export const STAGGER_MUL = 1.25;
export const STAGGER_LOCK = 9;
/** 出現の予告（強敵出現の表示）と登場演出の長さ（秒） */
export const ELITE_WARN_TIME = 1.8;
export const ELITE_INTRO_TIME = 1.7;
/** 前哨戦（通常モンスター）の長さ（秒） */
export const ELITE_PRELUDE = 30;

/** 動作が素材に無いときの代わり（左から順に探す）。どれも無ければ idle */
export const ELITE_ACT_FALLBACK = {
  phase2: ['enrage', 'cast', 'special'],
  enrage: ['phase2', 'cast', 'special'],
  cast: ['special', 'attack'],
  telegraph: ['cast', 'special'],
  combo: ['special', 'attack'],
  ultimate: ['special', 'cast', 'attack'],
  slam: ['special', 'attack'],
  projectile: ['cast', 'special', 'attack'],
  special: ['ultimate', 'attack'],
  run: ['move'],
  move: ['run'],
  hurt: ['down'],
  down: ['hurt'],
  guard: ['down', 'hurt'],
  recover: ['idle'],
  teleport: ['cast', 'despawn'],
  death: ['down', 'despawn', 'hurt'],
  despawn: ['death'],
  spawn: ['enrage', 'cast'],
};

const DEG = Math.PI / 180;
/** 攻撃の定義（プロファイルの値 → ゲームの値） */
const A = (id, name, prof, motion, warnMs, recMs, kind, geo, dmg, cd, x = {}) => Object.assign({
  id, name, prof, motion, warnMs, recMs, windup: warnMs / 1000, recovery: recMs / 1000, kind, geo, dmg, cd, active: 0.22,
}, x);

/** 戦場の見た目：WORLDS（stages.js）の番号 → テーマ（themes.js。無いテーマは THEME_ALIAS で近いものに） */
const WORLD_THEME = { 1: 'forest', 2: 'cave', 3: 'ruins', 4: 'inferno', 5: 'tundra', 6: 'sky', 7: 'deepsea', 8: 'dragon', 9: 'chaos', 10: 'abyss', 11: 'heaven', 12: 'fallen', 13: 'time', 14: 'astral', 15: 'void', 16: 'godwar', 17: 'cosmos', 18: 'end' };

/**
 * 強敵の項目
 *   art   … 素材 ID（eanim/{art}_{動作}・belite/{art}）。face … 素材の向き 'left'|'right'|'front'（front は左右反転しない）
 *   arch  … 行動の型 melee（近接）| fast（高速）| heavy（重装・鈍足）| charger（突進）| guard（防御型）| ranged（遠距離・間合いを保つ）| magic（魔法・距離を取る）| summoner（召喚）| flying（飛行）
 *   keep  … 距離を取る型が保つ距離。fly … 飛行の高さ（px）。size … 体の高さ（ゲーム座標 px）。r … 判定の半径
 *   body  … 素材の待機 1 コマ目の体の高さ（px。160×160 のコマの中）。size ÷ body が描く倍率（全動作で同じ倍率＝攻撃で体を伸ばしても大きさが変わらない）
 *   order … 動作のコマの再生順の上書き（素材の並びが不自然なもの）
 *   prelude … 出現までに出る通常モンスター（js/data/enemies.js の ID と重み）
 */
export const ELITE_MONSTERS = {
  em_dark_knight: {
    no: 1, art: 'dark_knight', name: '闇騎士', title: '亡国の黒き剣聖', elem: 'dark', arch: 'melee', face: 'front',
    hp: 12000, atk: 125, size: 138, body: 113, r: 32, speed: 72, c1: '#2a1a3a', c2: '#b06bff', aura: '#8a3aff', world: 3,
    phase2: { name: '魔剣解放', effect: '斬撃が二連に・十字の後に斜め十字' }, intro: '闇の霧から剣を抜いて現れる', defeat: '鎧が崩れ闇に溶ける',
    fx: { circle: '#b06bff', dissolve: ['#b06bff', '#3a0d66', '#ffffff'], spawn: 'dark_pillar', defeat: 'abyss_burst' },
    prelude: { archer: 3, goblin: 2, bat: 2 },
    attacks: [
      A('dk_slash', '闇斬り', '扇形', 'attack', 650, 550, 'cone', { r: 140, deg: 100 }, 1.0, 2.2, { art: 'dark_slash', p2: { hits: 2 } }),
      A('dk_spin', '回転斬り', '円形', 'special', 850, 750, 'circle', { r: 96 }, 1.2, 4.6, { at: 'self', art: 'circular_slash', p2: { ring: [96, 170], delay: 0.45 } }),
      A('dk_cross', '十字魔剣', '十字', 'ultimate', 1100, 950, 'cross', { len: 300, w: 56 }, 1.5, 8.5, { ult: true, at: 'self', art: 'cross_slash', p2: { xcross: 0.55 }, enr: { xcross: 0.5, echo: 0.9 } }),
    ],
  },
  em_frost_werewolf: {
    no: 2, art: 'frost_werewolf', name: '氷狼獣人', title: '凍てつく牙の狩人', elem: 'ice', arch: 'fast', face: 'left',
    hp: 10200, atk: 119, size: 140, body: 119, r: 30, speed: 98, c1: '#3a6ab8', c2: '#bfefff', aura: '#5ad0ff', world: 5,
    phase2: { name: '氷狼の狂奔', effect: '突進が二連に・氷爪が連撃に' }, intro: '吹雪の中から跳び出す', defeat: '氷の欠片となって散る',
    fx: { circle: '#9fe8ff', dissolve: ['#bfefff', '#5ad0ff', '#ffffff'], spawn: 'ice_burst', defeat: 'ice_burst' },
    prelude: { wolf: 3, jelly: 1, slime: 2 },
    attacks: [
      A('fw_claw', '氷爪', '扇形', 'attack', 650, 550, 'cone', { r: 122, deg: 90 }, 0.9, 1.6, { art: 'ice_spear', status: { slow: [0.7, 1.2] }, p2: { hits: 2 } }),
      A('fw_dash', '氷狼突進', '直線', 'special', 850, 750, 'line', { len: 340, w: 54 }, 1.2, 4.0, { dash: true, floor: { kind: 'ice', r: 34, life: 3.2, slow: 0.7, along: 2 }, p2: { dashes: 2 }, enr: { dashes: 3 } }),
      A('fw_storm', '氷牙嵐', '円形', 'ultimate', 1100, 950, 'circle', { r: 125 }, 1.4, 8.0, { ult: true, at: 'self', art: 'ice_tornado', status: { slow: [0.65, 1.6] }, p2: { extra: { n: 3, r: 42, dist: 90 } }, enr: { extra: { n: 5, r: 42, dist: 100 } } }),
    ],
  },
  em_lava_golem: {
    no: 3, art: 'lava_golem', name: '溶岩ゴーレム', title: '灼熱の岩巨兵', elem: 'fire', arch: 'heavy', face: 'front',
    hp: 10300, atk: 137, size: 142, body: 115, r: 38, speed: 44, c1: '#5a2a1a', c2: '#ff7a2a', aura: '#ff4a1a', world: 4, armor: 0.82,
    phase2: { name: '溶鉱炉の心臓', effect: '粉砕の後に衝撃の輪・噴出が二波に' }, intro: '溶岩の噴き上がりとともに組み上がる', defeat: '冷えて砕け、溶岩に還る',
    fx: { circle: '#ff7a2a', dissolve: ['#ff7a2a', '#ffd060', '#3a1a10'], spawn: 'lava_eruption', defeat: 'fire_burst' },
    prelude: { bomber: 3, wisp: 2, goblin: 2 },
    attacks: [
      A('lg_fist', '溶岩拳', '扇形', 'attack', 650, 550, 'cone', { r: 132, deg: 80 }, 1.2, 2.4, { art: 'heavy_hit', p2: { floor: { kind: 'lava', r: 40, life: 3, dps: 0.12 } } }),
      A('lg_smash', '大地粉砕', '円形', 'special', 850, 750, 'circle', { r: 98 }, 1.3, 5.0, { at: 'self', art: 'ground_smash', p2: { ring: [98, 176], delay: 0.5 } }),
      A('lg_erupt', '溶岩噴出', '複数円', 'ultimate', 1100, 950, 'multi', { n: 5, r: 54, dist: 110 }, 1.3, 9.0, { ult: true, pattern: 'around', seq: 0.16, art: 'lava_eruption', floor: { kind: 'lava', r: 44, life: 3.4, dps: 0.12 }, vuln: 2.6, p2: { waves: 2 }, enr: { waves: 3 } }),
    ],
  },
  em_hydra: {
    no: 4, art: 'hydra', name: '三頭蛇', title: '毒沼の三つ首', elem: 'wind', arch: 'melee', face: 'left',
    hp: 11500, atk: 125, size: 132, body: 105, r: 34, speed: 56, c1: '#2a5a2a', c2: '#8aff3a', aura: '#5aff3a', world: 9,
    phase2: { name: '三首覚醒', effect: '毒弾が五方向に・薙ぎ払いが往復に' }, intro: '毒の沼から三つの首が這い出る', defeat: '毒霧となって溶ける',
    fx: { circle: '#8aff3a', dissolve: ['#8aff3a', '#2a5a2a', '#e8ffb0'], spawn: 'poison_mist', defeat: 'poison_mist' },
    prelude: { mushroom: 3, slime: 2, bat: 1 },
    attacks: [
      A('hy_bite', '三頭噛みつき', '扇形', 'attack', 650, 550, 'cone', { r: 128, deg: 60 }, 0.75, 2.4, { art: 'combo_slash', hits: 3, hitGap: 0.28, offs: [0, -0.45, 0.45] }),
      A('hy_tail', '毒尾薙ぎ', '円弧', 'special', 850, 750, 'arc', { r: 150, deg: 200, n: 4 }, 1.0, 5.0, { art: 'sweep', status: { poison: [3, 0.06] }, p2: { back: true } }),
      A('hy_spit', '三連毒弾', '扇形弾', 'ultimate', 1100, 950, 'fan', { n: 3, speed: 230, r: 12, deg: 40 }, 1.2, 7.5, { ult: true, bullet: 'poison', status: { poison: [3, 0.07] }, floorEnd: { kind: 'poison', r: 36, life: 3, dps: 0.1 }, p2: { n: 5 }, enr: { volleys: 2 } }),
    ],
  },
  em_medusa: {
    no: 5, art: 'medusa', name: 'メデューサ', title: '石化の魔眼', elem: 'dark', arch: 'magic', face: 'front', keep: 210,
    hp: 11700, atk: 99, size: 140, body: 125, r: 30, speed: 62, c1: '#3a5a3a', c2: '#c8ff6a', aura: '#9aff5a', world: 12,
    phase2: { name: '魔眼解放', effect: '視線が二度・毒蛇が五か所に' }, intro: '蛇の群れの中から姿を現す', defeat: '自らの魔眼で石と化し崩れる',
    fx: { circle: '#c8ff6a', dissolve: ['#c8ff6a', '#8a8a8a', '#ffffff'], spawn: 'poison_pool', defeat: 'crystal_burst' },
    prelude: { mushroom: 2, caster: 2, bat: 2 },
    attacks: [
      A('me_tail', '蛇尾薙ぎ', '円弧', 'attack', 650, 550, 'arc', { r: 138, deg: 160, n: 3 }, 1.0, 2.8, { art: 'sweep' }),
      A('me_gaze', '石化の視線', '扇形', 'special', 850, 750, 'cone', { r: 260, deg: 50 }, 0.8, 6.0, { art: 'heavenly_light', status: { freeze: 0.55, fkind: 'stone' }, p2: { hits: 2, hitGap: 0.55 } }),
      A('me_snakes', '毒蛇召喚', '複数円', 'ultimate', 1100, 950, 'multi', { n: 3, r: 54, dist: 120 }, 1.1, 8.0, { ult: true, pattern: 'around', seq: 0.2, art: 'poison_mist', status: { poison: [3, 0.07] }, floor: { kind: 'poison', r: 40, life: 3.2, dps: 0.1 }, p2: { n: 5 }, enr: { waves: 2 } }),
    ],
  },
  em_minotaur: {
    no: 6, art: 'minotaur', name: 'ミノタウロス', title: '迷宮の猛牛', elem: 'thunder', arch: 'charger', face: 'front',
    hp: 16000, atk: 114, size: 132, body: 104, r: 36, speed: 62, c1: '#5a3a2a', c2: '#ffcf5a', aura: '#ff8a3a', world: 16,
    phase2: { name: '猛牛の怒号', effect: '突進が二連に・地割れが四方へ走る' }, intro: '地響きとともに大斧を担いで現れる', defeat: '膝をつき土煙に消える',
    fx: { circle: '#ffcf5a', dissolve: ['#ffcf5a', '#8a5a3a', '#ffffff'], spawn: 'earthquake', defeat: 'ground_smash' },
    prelude: { boar: 2, goblin: 3, treant: 1 },
    attacks: [
      A('mi_axe', '大斧斬り', '扇形', 'attack', 650, 550, 'cone', { r: 150, deg: 110 }, 1.3, 2.5, { art: 'giant_slash', p2: { follow: { r: 70, dist: 95 } } }),
      A('mi_charge', '猛牛突進', '直線', 'special', 850, 750, 'line', { len: 400, w: 60 }, 1.4, 4.5, { dash: true, dizzy: 1.2, p2: { dashes: 2 }, enr: { cracks: 0.7 } }),
      A('mi_quake', '地割れ衝撃波', '円形', 'ultimate', 1100, 950, 'circle', { r: 130 }, 1.5, 9.0, { ult: true, at: 'self', art: 'earthquake', p2: { cracks: { n: 4, len: 280, w: 40, delay: 0.4 } }, enr: { ring: [130, 205], delay: 0.6 } }),
    ],
  },
  em_lich: {
    no: 7, art: 'lich', name: 'リッチ', title: '不死の大魔導師', elem: 'dark', arch: 'summoner', face: 'right', keep: 250,
    hp: 9900, atk: 99, size: 140, body: 123, r: 30, speed: 58, c1: '#2a2a4a', c2: '#7affd0', aura: '#5affc0', world: 10, teleport: true,
    phase2: { name: '死霊の宴', effect: '魂弾が三方向に・亡者が増える' }, intro: '墓所の霧に髑髏の杖が浮かぶ', defeat: '骨が崩れ魂が抜けていく',
    fx: { circle: '#7affd0', dissolve: ['#7affd0', '#2a2a4a', '#ffffff'], spawn: 'summon_circle', defeat: 'curse' },
    prelude: { archer: 3, bat: 2, wisp: 1 },
    attacks: [
      A('li_staff', '死霊杖撃', '扇形', 'attack', 650, 550, 'cone', { r: 120, deg: 90 }, 0.9, 2.4, { art: 'dark_slash', status: { curse: [3, 0.05] } }),
      A('li_soul', '魂弾', '直線弾', 'special', 850, 750, 'shot', { n: 1, speed: 250, r: 13, gap: 0 }, 1.1, 4.0, { bullet: 'soul', volleys: 3, volleyGap: 0.35, status: { curse: [3, 0.06] }, p2: { n: 3, gap: 46 } }),
      A('li_raise', '亡者召喚', '複数円', 'ultimate', 1100, 950, 'multi', { n: 3, r: 46, dist: 140 }, 1.0, 9.0, { ult: true, pattern: 'around', seq: 0.15, art: 'summon_circle', summon: { id: 'archer', max: 3 }, color: '#c07aff', p2: { n: 4, summon: { id: 'archer', max: 4 } } }),
    ],
  },
  em_angel_knight: {
    no: 8, art: 'angel_knight', name: '天使騎士', title: '光翼の聖騎士', elem: 'light', arch: 'flying', face: 'front', fly: 22,
    hp: 8500, atk: 104, size: 146, body: 123, r: 32, speed: 78, c1: '#d8c890', c2: '#fff0a0', aura: '#ffe46a', world: 11,
    phase2: { name: '聖翼展開', effect: '急降下の着地で聖光が弾け・十字が斜めにも' }, intro: '天から光の羽根とともに舞い降りる', defeat: '羽根が光の粒となって昇る',
    fx: { circle: '#fff0a0', dissolve: ['#fff0a0', '#ffffff', '#ffd860'], spawn: 'light_pillar', defeat: 'holy_burst' },
    prelude: { wisp: 3, bat: 2, caster: 1 },
    attacks: [
      A('an_slash', '聖剣斬り', '扇形', 'attack', 650, 550, 'cone', { r: 140, deg: 95 }, 1.0, 2.2, { art: 'vertical_slash' }),
      A('an_dive', '翼の急降下', '直線', 'special', 850, 750, 'line', { len: 360, w: 58 }, 1.3, 4.5, { dash: true, dive: true, p2: { endBurst: 72 } }),
      A('an_cross', '聖光十字', '十字', 'ultimate', 1100, 950, 'cross', { len: 280, w: 60 }, 1.5, 9.0, { ult: true, at: 'target', art: 'judgment', color: '#ffd84a', p2: { xcross: 0.55 }, enr: { xcross: 0.45, echo: 0.9 } }),
    ],
  },
  em_crystal_scorpion: {
    no: 9, art: 'crystal_scorpion', name: '紫晶サソリ', title: '結晶洞の毒針', elem: 'thunder', arch: 'fast', face: 'left',
    hp: 11700, atk: 99, size: 128, body: 121, r: 32, speed: 90, c1: '#4a2a6a', c2: '#d08aff', aura: '#b05aff', world: 2,
    phase2: { name: '結晶硬化', effect: '鋏が二連に・結晶が二筋に走る' }, intro: '結晶を砕いて地中から現れる', defeat: '紫晶となって砕け散る',
    fx: { circle: '#d08aff', dissolve: ['#d08aff', '#ffffff', '#6a3aa8'], spawn: 'crystal_burst', defeat: 'crystal_burst' },
    prelude: { jelly: 2, bat: 3, mushroom: 1 },
    attacks: [
      A('cs_claw', '結晶鋏', '扇形', 'attack', 650, 550, 'cone', { r: 116, deg: 80 }, 0.9, 1.7, { art: 'slash', p2: { hits: 2 } }),
      A('cs_sting', '毒針突き', '直線', 'special', 850, 750, 'line', { len: 260, w: 44 }, 1.2, 3.6, { art: 'thrust', status: { poison: [3, 0.07] }, p2: { twin: 0.32 } }),
      A('cs_burst', '紫晶噴出', '複数円', 'ultimate', 1100, 950, 'multi', { n: 6, r: 46, spacing: 68 }, 1.3, 8.0, { ult: true, pattern: 'line', seq: 0.12, art: 'crystal_burst', p2: { lines: 2 }, enr: { lines: 3 } }),
    ],
  },
  em_ice_golem: {
    no: 10, art: 'ice_golem', name: '氷晶ゴーレム', title: '永久凍土の守護像', elem: 'ice', arch: 'heavy', face: 'right',
    hp: 13400, atk: 103, size: 144, body: 124, r: 38, speed: 42, c1: '#3a6a9a', c2: '#bff4ff', aura: '#7ae0ff', world: 5, armor: 0.82,
    phase2: { name: '絶対零度', effect: '地震が凍る床を残し・氷晶砲が薙ぎ払う' }, intro: '氷柱が組み上がって動き出す', defeat: '凍りついて粉々に砕ける',
    fx: { circle: '#bff4ff', dissolve: ['#bff4ff', '#5ad0ff', '#ffffff'], spawn: 'icicle', defeat: 'absolute_zero' },
    prelude: { jelly: 3, wolf: 2, slime: 1 },
    attacks: [
      A('ig_fist', '氷晶拳', '扇形', 'attack', 650, 550, 'cone', { r: 130, deg: 80 }, 1.2, 2.5, { art: 'heavy_hit', status: { slow: [0.7, 1.2] } }),
      A('ig_quake', '凍結地震', '円形', 'special', 850, 750, 'circle', { r: 98 }, 1.2, 5.0, { at: 'self', art: 'area_freeze', status: { freeze: 0.5, fkind: 'ice' }, p2: { floor: { kind: 'ice', r: 1, life: 3.5, slow: 0.7 } } }),
      A('ig_cannon', '氷晶砲', '直線', 'ultimate', 1100, 950, 'line', { len: 420, w: 64 }, 1.5, 9.0, { ult: true, art: 'ice_spear', p2: { sweep: { n: 3, step: 0.42 } }, enr: { sweep: { n: 5, step: 0.38 } } }),
    ],
  },
  em_phoenix: {
    no: 11, art: 'phoenix', name: 'フェニックス', title: '不滅の火の鳥', elem: 'fire', arch: 'flying', face: 'right', fly: 28,
    hp: 7600, atk: 88, size: 136, body: 113, r: 32, speed: 84, c1: '#c8321e', c2: '#ffcf5a', aura: '#ff8a2a', world: 6,
    phase2: { name: '転生の炎', effect: '急襲が二度・炎球の周りに火の粉が落ちる' }, intro: '炎の柱の中から羽ばたいて現れる', defeat: '灰となって舞い散る',
    fx: { circle: '#ffcf5a', dissolve: ['#ffcf5a', '#ff5a1a', '#ffffff'], spawn: 'fire_pillar', defeat: 'inferno' },
    prelude: { wisp: 3, bomber: 2, bat: 1 },
    attacks: [
      A('ph_wing', '火翼斬り', '扇形', 'attack', 650, 550, 'cone', { r: 140, deg: 120 }, 1.0, 2.2, { art: 'fire_burst' }),
      A('ph_dive', '火鳥急襲', '直線', 'special', 850, 750, 'line', { len: 380, w: 56 }, 1.3, 4.5, { dash: true, dive: true, floor: { kind: 'fire', r: 34, life: 3, dps: 0.1, along: 3 }, p2: { dashes: 2 } }),
      A('ph_ball', '炎球爆発', '円形', 'ultimate', 1100, 950, 'circle', { r: 120 }, 1.5, 9.0, { ult: true, at: 'target', art: 'inferno', floor: { kind: 'fire', r: 0.6, life: 3.2, dps: 0.1 }, p2: { extra: { n: 3, r: 46, dist: 150 } }, enr: { echo: 1.0 } }),
    ],
  },
  em_abyss_octopus: {
    no: 12, art: 'abyss_octopus', name: '深淵触手獣', title: '深海の捕食者', elem: 'ice', arch: 'ranged', face: 'front', keep: 200,
    hp: 10400, atk: 87, size: 138, body: 116, r: 36, speed: 46, c1: '#2a3a6a', c2: '#5ad0ff', aura: '#3a8aff', world: 7,
    phase2: { name: '深淵の渦', effect: '旋回が二重の渦に・水弾が三筋に' }, intro: '渦潮の中から触手が伸びる', defeat: '泡となって海に還る',
    fx: { circle: '#5ad0ff', dissolve: ['#5ad0ff', '#2a3a6a', '#ffffff'], spawn: 'water_wave', defeat: 'water_wave' },
    prelude: { jelly: 3, slime: 2, wisp: 1 },
    attacks: [
      A('oc_slap', '触手打撃', '扇形', 'attack', 650, 550, 'cone', { r: 146, deg: 70 }, 1.0, 2.3, { art: 'water_wave' }),
      A('oc_whirl', '触手旋回', '円形', 'special', 850, 750, 'circle', { r: 98 }, 1.2, 5.0, { at: 'self', art: 'water_wave', pull: 42, p2: { ring: [98, 178], delay: 0.5 } }),
      A('oc_shot', '深淵水弾', '直線弾', 'ultimate', 1100, 950, 'shot', { n: 1, speed: 240, r: 14, gap: 0 }, 1.2, 8.0, { ult: true, bullet: 'water', volleys: 3, volleyGap: 0.4, status: { slow: [0.7, 1.4] }, p2: { n: 3, gap: 50 }, enr: { volleys: 4 } }),
    ],
  },
  em_mechanical_golem: {
    no: 13, art: 'mechanical_golem', name: '魔導機兵', title: '古代文明の守護機', elem: 'thunder', arch: 'guard', face: 'right',
    hp: 13100, atk: 86, size: 144, body: 125, r: 38, speed: 44, c1: '#5a5a6a', c2: '#5af0ff', aura: '#3ad8ff', world: 13, guardMul: 0.45,
    phase2: { name: '魔導炉全開', effect: '衝撃波が二段に・魔導砲が二連射' }, intro: '魔法陣から起動音とともに立ち上がる', defeat: '回路が焼き切れ爆散する',
    fx: { circle: '#5af0ff', dissolve: ['#5af0ff', '#ffe14d', '#5a5a6a'], spawn: 'summon_circle', defeat: 'chain_lightning' },
    prelude: { caster: 2, bomber: 2, wisp: 2 },
    attacks: [
      A('mg_fist', '機械拳', '扇形', 'attack', 650, 550, 'cone', { r: 136, deg: 85 }, 1.1, 2.4, { art: 'impact' }),
      A('mg_shock', '衝撃波', '円形', 'slam', 850, 750, 'circle', { r: 98 }, 1.2, 5.0, { at: 'self', art: 'ground_smash', p2: { ring: [98, 176], delay: 0.5 } }),
      A('mg_cannon', '魔導砲', '直線', 'projectile', 1100, 950, 'line', { len: 440, w: 62 }, 1.5, 9.0, { ult: true, art: 'lightning_spear', p2: { again: 0.55 }, enr: { sweep: { n: 3, step: 0.45 } } }),
    ],
  },
  em_ancient_treant: {
    no: 14, art: 'ancient_treant', name: '古代樹', title: '千年の森の主', elem: 'wind', arch: 'heavy', face: 'front',
    hp: 11700, atk: 76, size: 140, body: 103, r: 40, speed: 32, c1: '#4a3a1a', c2: '#8aff6a', aura: '#5ad83a', world: 1, armor: 0.85,
    order: { spawn: [0, 1, 7, 6, 5, 2, 3, 4] },
    phase2: { name: '森の怒り', effect: '根が六か所に・波動の外に二波目' }, intro: '大地から根が伸び大樹となる', defeat: '枯れて大地に還る',
    fx: { circle: '#8aff6a', dissolve: ['#8aff6a', '#4a3a1a', '#fff0a0'], spawn: 'vines', defeat: 'flower_storm' },
    prelude: { treant: 1, mushroom: 3, slime: 2 },
    attacks: [
      A('tr_sweep', '根の薙ぎ払い', '円弧', 'attack', 650, 550, 'arc', { r: 140, deg: 220, n: 4 }, 1.0, 3.0, { art: 'vines' }),
      A('tr_bind', '根の拘束', '複数円', 'slam', 850, 750, 'multi', { n: 4, r: 50, dist: 105 }, 0.8, 6.0, { pattern: 'around', seq: 0.1, art: 'vines', status: { freeze: 0.55, fkind: 'root' }, p2: { n: 6 } }),
      A('tr_wave', '自然波動', '円形', 'special', 1100, 950, 'circle', { r: 130 }, 1.4, 9.0, { ult: true, at: 'self', art: 'flower_storm', p2: { ring: [130, 205], delay: 0.6 }, enr: { echo: 1.0 } }),
    ],
  },
  em_purple_dragon: {
    no: 15, art: 'purple_dragon', name: '紫炎魔竜', title: '紫焔を吐く飛竜', elem: 'fire', arch: 'flying', face: 'right', fly: 24,
    hp: 9000, atk: 71, size: 128, body: 99, r: 34, speed: 76, c1: '#4a1a6a', c2: '#d05aff', aura: '#b03aff', world: 8,
    phase2: { name: '魔竜の逆鱗', effect: '突進が二連に・ブレスが二度' }, intro: '紫の炎を纏って舞い降りる', defeat: '紫炎に包まれ燃え尽きる',
    fx: { circle: '#d05aff', dissolve: ['#d05aff', '#ff5aa8', '#ffffff'], spawn: 'fire_tornado', defeat: 'fire_burst' },
    prelude: { bomber: 2, wisp: 2, bat: 3 },
    attacks: [
      A('pd_claw', '紫炎爪', '扇形', 'attack', 650, 550, 'cone', { r: 130, deg: 90 }, 1.0, 2.2, { art: 'slash' }),
      A('pd_rush', '魔竜突進', '直線', 'run', 850, 750, 'line', { len: 380, w: 62 }, 1.3, 4.5, { dash: true, p2: { dashes: 2 } }),
      A('pd_breath', '紫炎ブレス', '扇形', 'projectile', 1100, 950, 'cone', { r: 240, deg: 60 }, 1.4, 8.0, { ult: true, art: 'flame_thrower', active: 0.35, color: '#d05aff', p2: { hits: 2, hitGap: 0.7 }, enr: { floor: { kind: 'fire', r: 46, life: 3, dps: 0.1 } } }),
    ],
  },
  em_crimson_lord: {
    no: 16, art: 'crimson_lord', name: '深紅の魔王', title: '虚空を統べる王', elem: 'dark', arch: 'magic', face: 'left', keep: 150,
    hp: 12200, atk: 68, size: 142, body: 121, r: 32, speed: 74, c1: '#5a0a1a', c2: '#ff3a5a', aura: '#ff1a3a', world: 18, teleport: true,
    phase2: { name: '深紅覚醒', effect: '連続魔剣が往復に・魔弾が七つに' }, intro: '虚空の裂け目から歩み出る', defeat: '深紅の霧となって消える',
    fx: { circle: '#ff3a5a', dissolve: ['#ff3a5a', '#5a0a1a', '#ffffff'], spawn: 'dimension_rift', defeat: 'void_erase' },
    prelude: { caster: 2, archer: 2, bat: 3 },
    attacks: [
      A('cl_slash', '深紅斬り', '扇形', 'attack', 650, 550, 'cone', { r: 140, deg: 100 }, 1.1, 2.2, { art: 'dark_slash' }),
      A('cl_combo', '連続魔剣', '円弧', 'combo', 850, 750, 'arc', { r: 150, deg: 240, n: 3 }, 1.2, 4.6, { art: 'combo_slash', p2: { back: true } }),
      A('cl_void', '虚空魔弾', '複数円', 'projectile', 1100, 950, 'multi', { n: 5, r: 52 }, 1.3, 8.5, { ult: true, pattern: 'scatter', seq: 0.15, art: 'void_erase', color: '#ff2a7a', p2: { n: 7 }, enr: { ring: [70, 150] } }),
    ],
  },
};

export const ELITE_IDS = Object.keys(ELITE_MONSTERS);
/** 素材 ID → ゲーム内 ID */
export const ELITE_BY_ART = Object.fromEntries(ELITE_IDS.map((id) => [ELITE_MONSTERS[id].art, id]));
export function isEliteMon(id) { return !!ELITE_MONSTERS[id]; }
export const ELITE_DEG = DEG;

// ---- 強敵討伐（強敵モンスターのステージ）----
//   1 体ずつ順番に挑む。k 体目（1〜16）の強さはメインのステージ k+2 相当（stageScale）。
//   解放：「k−1 体目を討伐済み」かつ「メインのステージ max(3, k+1) をクリア済み」。メインの進行（maxStage）・10 連解放などには影響しない。
//   前哨戦（ELITE_PRELUDE 秒）のあと「強敵出現」の予告 → 登場 → 討伐でクリア。
const W = (t, pool, rate, cap = 90) => ({ t, pool, rate, cap });
export const ELITE_STAGES = ELITE_IDS.map((id, i) => {
  const d = ELITE_MONSTERS[id];
  const n = i + 3; // 相当ステージ（3〜18）
  const pool = Object.assign({}, d.prelude);
  const first = Object.keys(pool)[0];
  return {
    id: 'e' + (i + 1), num: n, eliteNo: i + 1, eliteMon: true, eliteBoss: id, world: d.world, theme: WORLD_THEME[d.world] || 'forest',
    name: d.name + '討伐', objective: { type: 'boss', boss: id, at: ELITE_PRELUDE }, gimmicks: [], bgm: 'boss',
    waves: [W(0, pool, 2.2 + i * 0.07), W(16, pool, 2.9 + i * 0.08)],
    events: [{ t: 18, type: 'ring', enemy: first, n: 10 }],
    boss: id, desc: d.title + '「' + d.name + '」との一騎打ち。' + d.intro + '。',
    unlockStage: Math.max(3, n - 1),
  };
});
export const ELITE_STAGE_BY_ID = Object.fromEntries(ELITE_STAGES.map((s) => [s.id, s]));

/** 強敵討伐のステージが解放されているか（セーブデータ state.progress から判定） */
export function eliteStageUnlocked(state, s) {
  const pr = state.progress || {};
  if ((pr.maxStage || 0) < s.unlockStage) return false;
  if (s.eliteNo === 1) return true;
  const prev = ELITE_STAGES[s.eliteNo - 2];
  return !!(pr.cleared && pr.cleared[prev.id]);
}
/** 強敵討伐そのものが見えるか（ステージ 3 をクリアしたら） */
export function eliteModeOpen(state) { return ((state.progress && state.progress.maxStage) || 0) >= 3; }
