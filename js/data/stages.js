// =============================================================
// ワールド・ステージ定義
//   第1段階では 第1世界（ステージ1〜20）＋ 隠しステージを実装。
//   ステージ毎に「目的」「ギミック」「出現敵」「イベント」を変え、
//   単純な数値違いのステージにならないよう設計している。
// =============================================================
import { BigNum } from '../core/bignum.js';
import { GIANT_STAGES } from './giantBosses.js';
import { ELITE_STAGES } from './eliteMonsters.js';

export const WORLDS = [
  { id: 1, name: '始まりの森林', from: 1, to: 20, theme: 'forest', implemented: true, color: '#3aa84a', desc: '冒険の始まりの地。穏やかな森に、終焉の影が忍び寄る。' },
  { id: 2, name: '魔晶の洞窟', from: 21, to: 40, theme: 'cave', implemented: false, color: '#7a5aff' },
  { id: 3, name: '亡国の王都', from: 41, to: 60, theme: 'ruins', implemented: false, color: '#c0a070' },
  { id: 4, name: '灼熱の魔界', from: 61, to: 80, theme: 'inferno', implemented: false, color: '#ff4a1a' },
  { id: 5, name: '永久凍土', from: 81, to: 100, theme: 'tundra', implemented: false, color: '#9fe0ff' },
  { id: 6, name: '天空の浮遊島', from: 101, to: 120, theme: 'sky', implemented: false, color: '#8fd0ff' },
  { id: 7, name: '深海の古代都市', from: 121, to: 140, theme: 'deepsea', implemented: false, color: '#1a5aa8' },
  { id: 8, name: '竜族の聖域', from: 141, to: 160, theme: 'dragon', implemented: false, color: '#c04a2a' },
  { id: 9, name: '混沌の荒野', from: 161, to: 180, theme: 'chaos', implemented: false, color: '#8a6a4a' },
  { id: 10, name: '奈落の深淵', from: 181, to: 200, theme: 'abyss', implemented: false, color: '#3a0a4a' },
  { id: 11, name: '天使の楽園', from: 201, to: 220, theme: 'heaven', implemented: false, color: '#fff0c0' },
  { id: 12, name: '堕天の神殿', from: 221, to: 240, theme: 'fallen', implemented: false, color: '#6a3a6a' },
  { id: 13, name: '時空の狭間', from: 241, to: 260, theme: 'time', implemented: false, color: '#5ad8c0' },
  { id: 14, name: '星界の回廊', from: 261, to: 280, theme: 'astral', implemented: false, color: '#5a6aff' },
  { id: 15, name: '虚無の世界', from: 281, to: 300, theme: 'void', implemented: false, color: '#2a2a2a' },
  { id: 16, name: '神々の戦場', from: 301, to: 320, theme: 'godwar', implemented: false, color: '#ffcf3f' },
  { id: 17, name: '原初の宇宙', from: 321, to: 340, theme: 'cosmos', implemented: false, color: '#1a1a5a' },
  { id: 18, name: '終焉の次元', from: 341, to: 360, theme: 'end', implemented: false, color: '#8a0a1a' },
  { id: 19, name: '創世の領域', from: 361, to: 380, theme: 'genesis', implemented: false, color: '#ffffff' },
  { id: 20, name: '無限神域', from: 381, to: 400, theme: 'infinite', implemented: false, color: '#ff3df0' },
  { id: 21, name: '無限の彼方', from: 401, to: Infinity, theme: 'beyond', implemented: false, color: '#ffffff' },
];

export const GIMMICKS = {
  night: { name: '闇夜', desc: '視界が狭い。周囲が闇に包まれる。' },
  poison: { name: '毒沼', desc: '紫の毒沼に入るとダメージを受ける。' },
  treasure: { name: '黄金', desc: '宝ゴブリンが頻繁に出現する。逃がすな！' },
  swarm: { name: '大群', desc: '弱い敵が圧倒的な数で押し寄せる。' },
};

export const OBJECTIVE_TEXT = {
  survive: (o) => Math.floor(o.time / 60) + '分' + (o.time % 60 ? (o.time % 60) + '秒' : '') + '間 生き残れ',
  kills: (o) => '敵を ' + o.count + ' 体撃破せよ',
  elites: (o) => '強敵を ' + o.count + ' 体撃破せよ',
  boss: () => 'ボスを撃破せよ',
};

const W = (t, pool, rate, cap = 120) => ({ t, pool, rate, cap });

const S = [];
S[1] = { name: '森の入口', obj: { type: 'survive', time: 150 }, gim: [], bgm: 'forest',
  waves: [W(0, { slime: 1 }, 1.4, 40), W(25, { slime: 3, bat: 1 }, 2.2, 60), W(60, { slime: 3, bat: 2, goblin: 1 }, 2.8, 80), W(100, { slime: 2, bat: 2, goblin: 2 }, 3.4, 100)],
  ev: [{ t: 45, type: 'ring', enemy: 'bat', n: 14 }, { t: 85, type: 'elite', enemy: 'goblin' }, { t: 130, type: 'elite', enemy: 'slime' }],
  desc: '旅立ちの森。仮想スティックで移動し、攻撃は自動で行われる。' };
S[2] = { name: '木漏れ日の小道', obj: { type: 'survive', time: 180 }, gim: [], bgm: 'forest',
  waves: [W(0, { slime: 2, bat: 1 }, 2.0), W(40, { slime: 2, bat: 2, goblin: 2 }, 2.8), W(80, { goblin: 3, mushroom: 1, bat: 2 }, 3.4), W(130, { goblin: 3, mushroom: 2, bat: 2, slime: 2 }, 4.0)],
  ev: [{ t: 70, type: 'elite', enemy: 'goblin' }, { t: 100, type: 'ring', enemy: 'slime', n: 18 }, { t: 150, type: 'elite', enemy: 'mushroom' }],
  desc: '光の差し込む小道。毒キノコの胞子に注意。' };
S[3] = { name: 'ゴブリンの野営地', obj: { type: 'kills', count: 260 }, gim: [], bgm: 'forest',
  waves: [W(0, { goblin: 3, bat: 1 }, 2.4), W(35, { goblin: 4, caster: 1, bat: 1 }, 3.2), W(90, { goblin: 4, caster: 2, slime: 2 }, 3.8)],
  ev: [{ t: 40, type: 'swarm', enemy: 'goblin', n: 14 }, { t: 60, type: 'elite', enemy: 'goblin' }, { t: 120, type: 'elite', enemy: 'caster' }, { t: 150, type: 'swarm', enemy: 'goblin', n: 20 }],
  desc: 'ゴブリンたちの拠点。呪術師の魔法陣は足元に出る。踏まないように。' };
S[4] = { name: '夜の森', obj: { type: 'survive', time: 180 }, gim: ['night'], bgm: 'forestNight',
  waves: [W(0, { bat: 3, slime: 1 }, 2.4), W(45, { bat: 3, wisp: 1, slime: 1 }, 3.2), W(100, { bat: 3, wisp: 2, goblin: 2 }, 3.8)],
  ev: [{ t: 60, type: 'ring', enemy: 'bat', n: 20 }, { t: 95, type: 'elite', enemy: 'wisp' }, { t: 125, type: 'ring', enemy: 'bat', n: 24 }, { t: 160, type: 'elite', enemy: 'bat' }],
  desc: '月明かりだけが頼りの夜の森。闇の中から鬼火が狙ってくる。' };
S[5] = { name: 'スライムの泉', obj: { type: 'boss', boss: 'kingSlime', at: 140 }, gim: [], bgm: 'forest',
  waves: [W(0, { slime: 4, jelly: 1 }, 2.6), W(45, { slime: 4, jelly: 2, bat: 1 }, 3.4), W(100, { slime: 3, jelly: 2, goblin: 2 }, 3.8)],
  ev: [{ t: 60, type: 'elite', enemy: 'jelly' }, { t: 100, type: 'ring', enemy: 'slime', n: 22 }],
  desc: '泉の主、キングジェリーが待ち受ける。跳躍の影から離れよう。' };
S[6] = { name: '胞子の谷', obj: { type: 'survive', time: 200 }, gim: ['poison'], bgm: 'forest',
  waves: [W(0, { mushroom: 2, slime: 2 }, 2.6), W(50, { mushroom: 3, goblin: 2, bat: 2 }, 3.4), W(120, { mushroom: 3, goblin: 3, bat: 2, caster: 1 }, 4.2)],
  ev: [{ t: 70, type: 'elite', enemy: 'mushroom' }, { t: 110, type: 'ring', enemy: 'mushroom', n: 12 }, { t: 160, type: 'elite', enemy: 'goblin' }],
  desc: '毒の胞子が満ちる谷。紫色の毒沼には入らないこと。' };
S[7] = { name: '猪突の草原', obj: { type: 'elites', count: 5 }, gim: [], bgm: 'forest',
  waves: [W(0, { boar: 2, slime: 2, goblin: 1 }, 2.6), W(50, { boar: 3, goblin: 2, bat: 2 }, 3.4), W(110, { boar: 3, goblin: 3, bat: 2 }, 4.0)],
  ev: [{ t: 20, type: 'elite', enemy: 'boar' }, { t: 50, type: 'elite', enemy: 'goblin' }, { t: 80, type: 'elite', enemy: 'boar' }, { t: 110, type: 'elite', enemy: 'boar' }, { t: 140, type: 'elite', enemy: 'goblin' }, { t: 165, type: 'elite', enemy: 'boar' }, { t: 190, type: 'elite', enemy: 'boar' }, { t: 220, type: 'elite', enemy: 'boar' }],
  desc: '見通しの良い草原。突進の予兆線から横に逃げよう。' };
S[8] = { name: '骸骨の古戦場', obj: { type: 'kills', count: 400 }, gim: [], bgm: 'forestNight',
  waves: [W(0, { archer: 2, goblin: 2, bat: 1 }, 2.8), W(40, { archer: 3, goblin: 2, boar: 1, bat: 2 }, 3.6), W(100, { archer: 3, goblin: 3, boar: 2, bat: 2 }, 4.4)],
  ev: [{ t: 50, type: 'elite', enemy: 'archer' }, { t: 90, type: 'ring', enemy: 'archer', n: 10 }, { t: 130, type: 'elite', enemy: 'boar' }],
  desc: 'かつての戦場跡。骸骨弓兵は近づけば脆い。' };
S[9] = { name: '黄金の森', obj: { type: 'survive', time: 180 }, gim: ['treasure'], bgm: 'gold',
  waves: [W(0, { slime: 2, goblin: 2, bat: 2 }, 2.8), W(50, { goblin: 3, boar: 1, mushroom: 1, bat: 2 }, 3.6), W(110, { goblin: 3, boar: 2, caster: 1, bat: 2 }, 4.2)],
  ev: [{ t: 15, type: 'treasure' }, { t: 45, type: 'treasure' }, { t: 75, type: 'treasure' }, { t: 90, type: 'elite', enemy: 'goblin' }, { t: 105, type: 'treasure' }, { t: 135, type: 'treasure' }, { t: 160, type: 'treasure' }],
  desc: '金色に輝く森。宝ゴブリンを逃がすな！' };
S[10] = { name: '蒼牙の丘', obj: { type: 'boss', boss: 'wolfKing', at: 150 }, gim: [], bgm: 'forest',
  waves: [W(0, { wolf: 2, bat: 2, slime: 1 }, 2.8), W(50, { wolf: 3, boar: 1, bat: 2 }, 3.6), W(100, { wolf: 3, boar: 2, goblin: 2 }, 4.2)],
  ev: [{ t: 40, type: 'ring', enemy: 'wolf', n: 12 }, { t: 80, type: 'elite', enemy: 'wolf' }, { t: 120, type: 'elite', enemy: 'boar' }],
  desc: '狼王ガルヴォルグの縄張り。突進は横に避けよう。' };
S[11] = { name: '爆虫の巣', obj: { type: 'survive', time: 210 }, gim: [], bgm: 'forest',
  waves: [W(0, { bomber: 2, slime: 2 }, 2.8), W(50, { bomber: 3, goblin: 2, bat: 1 }, 3.6), W(120, { bomber: 4, goblin: 3, boar: 1 }, 4.4)],
  ev: [{ t: 60, type: 'swarm', enemy: 'bomber', n: 12 }, { t: 100, type: 'elite', enemy: 'bomber' }, { t: 150, type: 'swarm', enemy: 'bomber', n: 18 }, { t: 180, type: 'elite', enemy: 'goblin' }],
  desc: '爆弾虫の巣窟。爆発は敵も巻き込む。上手く利用しよう。' };
S[12] = { name: '迷いの霧', obj: { type: 'kills', count: 520 }, gim: ['night'], bgm: 'forestNight',
  waves: [W(0, { caster: 1, wisp: 2, bat: 2 }, 3.0), W(40, { caster: 2, wisp: 2, archer: 2, bat: 2 }, 3.8), W(100, { caster: 2, wisp: 3, archer: 2, goblin: 2 }, 4.6)],
  ev: [{ t: 60, type: 'elite', enemy: 'caster' }, { t: 100, type: 'ring', enemy: 'wisp', n: 14 }, { t: 140, type: 'elite', enemy: 'wisp' }],
  desc: '深い霧が視界を奪う。魔法陣と火の玉に気をつけて。' };
S[13] = { name: '分裂の沼', obj: { type: 'survive', time: 210 }, gim: ['poison'], bgm: 'forest',
  waves: [W(0, { jelly: 2, slime: 2 }, 2.6), W(50, { jelly: 3, mushroom: 1, slime: 2 }, 3.4), W(120, { jelly: 3, mushroom: 2, bat: 2, goblin: 1 }, 4.2)],
  ev: [{ t: 70, type: 'elite', enemy: 'jelly' }, { t: 120, type: 'ring', enemy: 'jelly', n: 12 }, { t: 170, type: 'elite', enemy: 'jelly' }],
  desc: '分裂するゼリーが群れる沼地。範囲攻撃が有効。' };
S[14] = { name: '樹人の行軍', obj: { type: 'elites', count: 6 }, gim: [], bgm: 'forest',
  waves: [W(0, { treant: 1, goblin: 2, slime: 2 }, 2.6), W(50, { treant: 1, goblin: 2, boar: 1, caster: 1 }, 3.4), W(110, { treant: 2, goblin: 3, boar: 2, caster: 1 }, 4.0)],
  ev: [{ t: 20, type: 'elite', enemy: 'treant' }, { t: 50, type: 'elite', enemy: 'goblin' }, { t: 80, type: 'elite', enemy: 'treant' }, { t: 110, type: 'elite', enemy: 'boar' }, { t: 140, type: 'elite', enemy: 'treant' }, { t: 165, type: 'elite', enemy: 'caster' }, { t: 190, type: 'elite', enemy: 'treant' }, { t: 215, type: 'elite', enemy: 'treant' }],
  desc: '樹人の群れが森を行進する。硬い樹人の強敵を倒せ。' };
S[15] = { name: '茨の館', obj: { type: 'boss', boss: 'witch', at: 160 }, gim: [], bgm: 'forestNight',
  waves: [W(0, { thornbat: 2, caster: 1, bat: 1 }, 3.0), W(50, { thornbat: 3, caster: 1, wisp: 2 }, 3.8), W(110, { thornbat: 3, caster: 2, wisp: 2, archer: 1 }, 4.4)],
  ev: [{ t: 60, type: 'elite', enemy: 'caster' }, { t: 100, type: 'ring', enemy: 'thornbat', n: 24 }, { t: 130, type: 'elite', enemy: 'wisp' }],
  desc: '茨に覆われた魔女の館。弾幕の隙間を見極めよう。' };
S[16] = { name: '大群の夜', obj: { type: 'survive', time: 240 }, gim: ['night', 'swarm'], bgm: 'forestNight',
  waves: [W(0, { bat: 3, slime: 3 }, 4.5, 160), W(60, { bat: 3, slime: 3, goblin: 2 }, 6.0, 200), W(140, { bat: 3, slime: 2, goblin: 3, wolf: 2 }, 7.5, 240)],
  ev: [{ t: 50, type: 'ring', enemy: 'bat', n: 30 }, { t: 100, type: 'swarm', enemy: 'slime', n: 40 }, { t: 130, type: 'elite', enemy: 'wolf' }, { t: 170, type: 'ring', enemy: 'goblin', n: 30 }, { t: 210, type: 'swarm', enemy: 'bat', n: 50 }],
  desc: '夜の闇から無数の魔物が押し寄せる。範囲攻撃で一掃せよ！' };
S[17] = { name: '鬼火の墓所', obj: { type: 'kills', count: 750 }, gim: [], bgm: 'forestNight',
  waves: [W(0, { wisp: 2, archer: 2, bat: 2 }, 3.4), W(40, { wisp: 3, archer: 2, caster: 1, bat: 2 }, 4.4), W(100, { wisp: 3, archer: 3, caster: 2, goblin: 2 }, 5.2)],
  ev: [{ t: 50, type: 'elite', enemy: 'wisp' }, { t: 90, type: 'ring', enemy: 'wisp', n: 16 }, { t: 130, type: 'elite', enemy: 'archer' }, { t: 170, type: 'ring', enemy: 'archer', n: 14 }],
  desc: '鬼火が漂う古い墓所。遠距離攻撃の雨をかいくぐれ。' };
S[18] = { name: '精鋭の試練', obj: { type: 'elites', count: 10 }, gim: [], bgm: 'forest',
  waves: [W(0, { goblin: 2, boar: 1, wisp: 1, archer: 1 }, 3.2), W(60, { goblin: 2, boar: 2, wisp: 1, caster: 1, bomber: 1 }, 4.0), W(130, { goblin: 2, boar: 2, treant: 1, caster: 1, bomber: 2 }, 4.8)],
  ev: Array.from({ length: 16 }, (_, i) => ({ t: 12 + i * 16, type: 'elite', enemy: ['goblin', 'boar', 'wisp', 'caster', 'treant', 'archer', 'bomber', 'jelly'][i % 8] })),
  desc: '森の精鋭たちが次々と挑んでくる。強敵を10体撃破せよ。' };
S[19] = { name: '古樹の根', obj: { type: 'survive', time: 240 }, gim: ['poison'], bgm: 'forest',
  waves: [W(0, { treant: 1, mushroom: 2, jelly: 1, slime: 2 }, 3.2), W(60, { treant: 1, mushroom: 2, bomber: 2, boar: 1, jelly: 1 }, 4.2), W(140, { treant: 2, mushroom: 2, bomber: 2, boar: 2, caster: 1 }, 5.0)],
  ev: [{ t: 60, type: 'elite', enemy: 'treant' }, { t: 110, type: 'swarm', enemy: 'bomber', n: 16 }, { t: 160, type: 'elite', enemy: 'boar' }, { t: 200, type: 'ring', enemy: 'treant', n: 10 }],
  desc: '千年樹の根が張り巡らされた地。毒と硬い敵が行く手を阻む。' };
S[20] = { name: '千年樹の玉座', obj: { type: 'boss', boss: 'treeKing', at: 170 }, gim: [], bgm: 'forest',
  waves: [W(0, { goblin: 2, slime: 2, bat: 2, wisp: 1 }, 3.4), W(50, { goblin: 2, boar: 2, caster: 1, wisp: 2, treant: 1 }, 4.2), W(110, { goblin: 3, boar: 2, caster: 2, wisp: 2, treant: 1, bomber: 1 }, 5.0)],
  ev: [{ t: 50, type: 'elite', enemy: 'treant' }, { t: 90, type: 'ring', enemy: 'goblin', n: 24 }, { t: 130, type: 'elite', enemy: 'caster' }],
  desc: '第1世界の最奥。千年樹王オルドヴァインとの決戦。' };

export const STAGES = [];
for (let i = 1; i <= 20; i++) {
  const s = S[i];
  STAGES.push({
    id: i, num: i, world: 1, name: s.name, objective: s.obj, gimmicks: s.gim, bgm: s.bgm, waves: s.waves, events: s.ev, desc: s.desc,
    theme: s.gim.includes('treasure') ? 'gold' : 'forest', boss: s.obj.type === 'boss' ? s.obj.boss : null,
  });
}
// 隠しステージ
export const HIDDEN_STAGES = [{
  id: 'h1', num: 9.5, world: 1, hidden: true, name: '強欲の宝物庫', objective: { type: 'boss', boss: 'mimic', at: 45 }, gimmicks: ['treasure'], bgm: 'gold',
  waves: [W(0, { goldgob: 1, goblin: 3, bat: 2 }, 3.0), W(30, { goblin: 3, boar: 1, bat: 2, caster: 1 }, 3.8)],
  events: [{ t: 10, type: 'treasure' }, { t: 25, type: 'treasure' }, { t: 40, type: 'treasure' }], theme: 'gold', boss: 'mimic',
  desc: '財宝の山に潜む強欲の宝箱。宝ゴブリンを5体倒すか、ミミックを撃破すると発見できる。',
  unlockHint: '宝ゴブリンを5体倒す、または隠しボスを撃破する',
}];

export const ALL_STAGES = STAGES.concat(HIDDEN_STAGES);
// 神域討伐（巨大ボス。js/data/giantBosses.js）・強敵討伐（強敵モンスター。js/data/eliteMonsters.js）も ID で引けるようにする
//   （ALL_STAGES＝メインと隠しには含めない）
export const STAGE_BY_ID = Object.fromEntries(ALL_STAGES.concat(GIANT_STAGES, ELITE_STAGES).map((s) => [String(s.id), s]));
export const MAX_IMPLEMENTED_STAGE = 20;

/** ステージ倍率（BigNum）。無限ステージまで破綻しない指数関数。 */
export function stageScale(n) {
  const k = Math.max(0, n - 1);
  return {
    hp: BigNum.fromNumber(1.2).pow(k).mul(1 + k * 0.03),
    atk: BigNum.fromNumber(1.115).pow(k),
    gold: BigNum.fromNumber(1.14).pow(k),
  };
}
/** 推奨戦闘力（進行シミュレーション tests/sim/progression.mjs の結果から較正） */
export function recommendedPower(n) {
  return BigNum.fromNumber(260).mul(BigNum.fromNumber(1.225).pow(Math.max(0, n - 1))).floor();
}
export function worldOf(n) { return WORLDS.find((w) => n >= w.from && n <= w.to) || WORLDS[0]; }
