// =============================================================
// 敵・ボス定義（第1世界：始まりの森林）
//   hp/atk はステージ1基準値。ステージ倍率は stages.js の stageScale で乗算。
//   ai: chase / erratic / spore / charger / ranged / orbiter / bomber / caster / flee
// =============================================================

export const ENEMIES = {
  slime: { name: '森スライム', sprite: 'slime', hp: 14, atk: 6, speed: 44, r: 13, xp: 1, ai: 'chase', elem: 'wind', kbRes: 0, c1: '#5fd86f', c2: '#2a8f3d', desc: 'ぷるぷる跳ねながら近づいてくる。森で最もありふれた魔物。' },
  bat: { name: '夜コウモリ', sprite: 'bat', hp: 9, atk: 5, speed: 96, r: 11, xp: 1, ai: 'erratic', elem: 'dark', kbRes: 0, c1: '#6b4a8f', c2: '#2a1a3f', desc: '不規則に飛び回る。群れで襲いかかる。' },
  goblin: { name: '森ゴブリン', sprite: 'goblin', hp: 28, atk: 8, speed: 60, r: 14, xp: 2, ai: 'chase', elem: 'wind', kbRes: 0.1, c1: '#7ab04a', c2: '#4a3a1a', desc: '棍棒を振り回す小鬼。数が多いと厄介。' },
  mushroom: { name: '毒キノコ', sprite: 'mushroom', hp: 32, atk: 6, speed: 30, r: 15, xp: 2, ai: 'spore', elem: 'dark', kbRes: 0.2, c1: '#d84a8a', c2: '#f4e8d0', shoot: { cd: 3.4, n: 6, speed: 105, dmg: 0.8, range: 260 }, desc: '近づくと胞子を周囲にばら撒く。' },
  boar: { name: '突進イノシシ', sprite: 'boar', hp: 46, atk: 13, speed: 52, r: 18, xp: 3, ai: 'charger', elem: 'wind', kbRes: 0.4, c1: '#8a5a3a', c2: '#e8e0d0', dash: { speed: 430, warn: 0.75, range: 300, cd: 3.2, len: 0.55 }, desc: '狙いを定めると一直線に突進する。予兆の線を見て避けよう。' },
  archer: { name: '骸骨弓兵', sprite: 'skeleton', hp: 26, atk: 7, speed: 54, r: 14, xp: 2, ai: 'ranged', elem: 'dark', kbRes: 0.1, c1: '#e8e4d8', c2: '#5a4a3a', keep: 230, shoot: { cd: 2.4, speed: 240, dmg: 1, n: 1 }, desc: '距離を取って矢を射る。近づけば脆い。' },
  wisp: { name: '鬼火', sprite: 'wisp', hp: 22, atk: 7, speed: 72, r: 12, xp: 2, ai: 'orbiter', elem: 'fire', kbRes: 0.2, c1: '#7ad8ff', c2: '#2a6bff', shoot: { cd: 2.8, speed: 170, dmg: 0.9, n: 3, spread: 0.35 }, desc: 'プレイヤーの周囲を漂い、火の玉を放つ。' },
  treant: { name: '小樹人', sprite: 'treant', hp: 170, atk: 15, speed: 30, r: 24, xp: 8, ai: 'chase', elem: 'wind', kbRes: 0.85, c1: '#6b4a2a', c2: '#4aa84a', desc: '動きは遅いが非常に硬い。押し返されない。' },
  bomber: { name: '爆弾虫', sprite: 'beetle', hp: 20, atk: 22, speed: 88, r: 13, xp: 2, ai: 'bomber', elem: 'fire', kbRes: 0, c1: '#3a2a2a', c2: '#ff6b3d', fuse: 0.85, blast: 72, desc: '接近すると点滅し、自爆する。周囲の敵も巻き込む。' },
  caster: { name: 'ゴブリン呪術師', sprite: 'caster', hp: 36, atk: 10, speed: 46, r: 14, xp: 3, ai: 'caster', elem: 'dark', kbRes: 0.1, c1: '#5a8a3a', c2: '#6b2a8f', cast: { cd: 3.6, warn: 1.0, r: 62 }, desc: '瞬間移動し、足元に呪いの魔法陣を出現させる。' },
  jelly: { name: '分裂ゼリー', sprite: 'jelly', hp: 44, atk: 8, speed: 40, r: 18, xp: 2, ai: 'chase', elem: 'ice', kbRes: 0.2, c1: '#7ab8ff', c2: '#2a5aa8', split: 'slimelet', splitN: 3, desc: '倒すと小さなゼリーに分裂する。' },
  slimelet: { name: '小ゼリー', sprite: 'slime', hp: 10, atk: 4, speed: 62, r: 9, xp: 1, ai: 'chase', elem: 'ice', kbRes: 0, c1: '#9fd0ff', c2: '#3a7ad8', desc: '分裂ゼリーから生まれた欠片。' },
  wolf: { name: '蒼牙の狼', sprite: 'wolf', hp: 32, atk: 10, speed: 104, r: 15, xp: 2, ai: 'chase', elem: 'ice', kbRes: 0.1, c1: '#7a8ab8', c2: '#dde8ff', desc: '狼王に従う俊敏な狼。' },
  goldgob: { name: '宝ゴブリン', sprite: 'goldgob', hp: 130, atk: 0, speed: 118, r: 15, xp: 12, ai: 'flee', elem: 'light', kbRes: 0.3, c1: '#ffcf3f', c2: '#8a5a1a', life: 14, treasure: true, desc: '財宝を抱えて逃げ回る。倒せばゴールドとダイヤを落とす。' },
  minislime: { name: 'ジェリー兵', sprite: 'slime', hp: 12, atk: 5, speed: 58, r: 12, xp: 1, ai: 'chase', elem: 'wind', kbRes: 0, c1: '#ffd86f', c2: '#c08a2a', desc: 'キングジェリーが生み出す分身。' },
  thornbat: { name: '茨コウモリ', sprite: 'bat', hp: 14, atk: 7, speed: 110, r: 11, xp: 1, ai: 'erratic', elem: 'dark', kbRes: 0, c1: '#8f2a4a', c2: '#2a0a1a', desc: '魔女の使い魔。' },
};

export const BOSSES = {
  kingSlime: {
    name: 'キングジェリー', title: '泉の暴君', sprite: 'kingslime', hp: 2600, atk: 14, speed: 55, r: 46, elem: 'wind', c1: '#ffd34f', c2: '#c08a2a',
    phases: [
      { at: 1.0, patterns: ['slam', 'summonSlimes', 'ring'], cd: 2.2 },
      { at: 0.5, patterns: ['slam2', 'summonSlimes', 'ring', 'slam'], cd: 1.6, msg: 'キングジェリーが激昂した！' },
    ],
    desc: '泉に棲む巨大なゼリーの王。跳躍して押し潰してくる。影の位置をよく見よう。',
  },
  wolfKing: {
    name: 'ガルヴォルグ', title: '蒼牙の狼王', sprite: 'wolfking', hp: 5200, atk: 18, speed: 85, r: 40, elem: 'ice', c1: '#5a7ab8', c2: '#e0f0ff',
    phases: [
      { at: 1.0, patterns: ['dash', 'howl', 'iceBreath'], cd: 1.9 },
      { at: 0.5, patterns: ['tripleDash', 'howl', 'iceBreath', 'iceRing'], cd: 1.4, msg: '狼王の瞳が蒼く燃え上がる！' },
    ],
    desc: '丘を統べる狼の王。一直線の突進と氷の息で獲物を追い詰める。',
  },
  witch: {
    name: 'メルティア', title: '茨の魔女', sprite: 'witch', hp: 8200, atk: 20, speed: 60, r: 34, elem: 'dark', c1: '#4a1a5a', c2: '#ff5a9a',
    phases: [
      { at: 1.0, patterns: ['spiral', 'thornLines', 'teleport', 'summonBats'], cd: 1.8 },
      { at: 0.5, patterns: ['spiral2', 'thornCross', 'teleport', 'thornRing', 'summonBats'], cd: 1.3, msg: '茨の魔女が本気を出した！' },
    ],
    desc: '館に棲む茨の魔女。弾幕と茨の罠で侵入者を絡め取る。',
  },
  treeKing: {
    name: 'オルドヴァイン', title: '千年樹王', sprite: 'treeking', hp: 15000, atk: 24, speed: 26, r: 58, elem: 'wind', c1: '#5a3a1a', c2: '#3aa84a',
    phases: [
      { at: 1.0, patterns: ['rootLines', 'sporeRing', 'summonTreants'], cd: 2.0 },
      { at: 0.6, patterns: ['rootLines', 'rootRing', 'sporeRing', 'summonTreants'], cd: 1.6, msg: '大地が震え、根が蠢き出す！' },
      { at: 0.25, patterns: ['leafRain', 'rootRing', 'rootLines', 'sporeSpiral'], cd: 1.1, msg: '千年樹王が最後の力を解き放つ！' },
    ],
    desc: '森の最奥に座す千年を生きた樹の王。根と胞子で森そのものを武器にする。',
  },
  mimic: {
    name: 'グリードミミック', title: '強欲の宝箱', sprite: 'mimic', hp: 4000, atk: 16, speed: 95, r: 36, elem: 'light', c1: '#c08a2a', c2: '#ffcf3f', hidden: true,
    phases: [
      { at: 1.0, patterns: ['chomp', 'coinSpit', 'chomp'], cd: 1.5 },
      { at: 0.5, patterns: ['chomp', 'coinRing', 'tripleChomp'], cd: 1.1, msg: 'ミミックが財宝を撒き散らし始めた！' },
    ],
    desc: '宝箱に化けた強欲の魔物。まれにどこかのステージに現れる。倒すと大量のダイヤを吐き出す。',
  },
};
