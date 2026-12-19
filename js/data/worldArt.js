// =============================================================
// 戦闘フィールドの見た目（ワールドごとの地面・配置物）。純粋なデータ。
//   ground   : 地面テクスチャ（assets manifest の ground/{ワールドID}）
//   tall     : 立っている配置物 [prop 名, 出現比率, 長辺の大きさ(ワールド単位)] … キャラと前後関係を持つ
//   flat     : 地面に貼り付く配置物（草・花・水たまり等）… 常にキャラより下
//   tallN    : 1 区画（320×320）あたりの立ち物の最大数、flatN は地面の装飾数
//   tint     : 地面に重ねる色（[色, 濃さ]）。dim（暗幕）は素材の明るさから自動計算した値を使う
//   配置物は当たり判定を持たない（見た目のみ。ゲームバランスは変えない）。
// =============================================================

const T = (name, w, size) => [name, w, size];

export const WORLD_ART = {
  1: { name: '始まりの森林', tallN: 3, flatN: 9,
    tall: [T('tree', 22, 118), T('pine', 10, 118), T('bush', 26, 44), T('mushroom', 10, 34), T('large_rock', 8, 60), T('small_rock', 12, 30), T('log', 8, 58), T('broken_pillar', 3, 66), T('magic_tree', 1, 128), T('wood_fence', 3, 54)],
    flat: [T('grass', 46, 26), T('flowers', 30, 28), T('puddle', 1, 72)] },
  2: { name: '魔晶の洞窟', tallN: 4, flatN: 6,
    tall: [T('blue_crystal', 20, 58), T('dark_crystal', 10, 58), T('large_rock', 18, 64), T('small_rock', 16, 30), T('alien_plant', 8, 52), T('mushroom', 6, 34), T('mana_device', 2, 60)],
    flat: [T('puddle', 10, 70), T('fissure', 8, 80), T('rubble', 10, 40)] },
  3: { name: '亡国の王都', tallN: 4, flatN: 6,
    tall: [T('pillar', 16, 92), T('broken_pillar', 20, 66), T('ruins', 8, 110), T('wall', 6, 92), T('broken_statue', 8, 72), T('crate', 8, 34), T('barrel', 8, 32), T('bush', 6, 44)],
    flat: [T('rubble', 20, 42), T('grass', 14, 26), T('bones', 6, 34)] },
  4: { name: '灼熱の魔界', tallN: 4, flatN: 6,
    tall: [T('dead_tree', 16, 104), T('fire_crystal', 14, 56), T('large_rock', 12, 64), T('spikes', 10, 40), T('lava_vent', 8, 52), T('demon_gate', 2, 140), T('chains', 6, 42)],
    flat: [T('lava_pool', 6, 92), T('bones', 12, 34), T('fissure', 10, 80)] },
  5: { name: '永久凍土', tallN: 4, flatN: 5,
    tall: [T('snow_tree', 28, 120), T('ice_crystal', 16, 56), T('icicle', 12, 52), T('large_rock', 8, 62), T('small_rock', 10, 30)],
    flat: [T('ice_pool', 8, 92), T('puddle', 4, 70)] },
  6: { name: '天空の浮遊島', tallN: 3, flatN: 8,
    tall: [T('tree', 14, 116), T('floating_rock', 14, 74), T('bush', 14, 44), T('pillar', 8, 92), T('light_crystal', 6, 56), T('sky_island', 2, 140)],
    flat: [T('flowers', 26, 28), T('grass', 30, 26)] },
  7: { name: '深海の古代都市', tallN: 4, flatN: 6,
    tall: [T('broken_pillar', 18, 66), T('pillar', 10, 92), T('blue_crystal', 10, 56), T('alien_plant', 14, 52), T('ruins', 4, 110), T('floating_relic', 3, 60)],
    flat: [T('puddle', 16, 70), T('rubble', 10, 42)] },
  8: { name: '竜族の聖域', tallN: 4, flatN: 5,
    tall: [T('dragon_statue', 6, 110), T('large_rock', 16, 64), T('fire_crystal', 10, 56), T('dead_tree', 12, 104), T('pillar', 8, 92), T('altar', 3, 72)],
    flat: [T('bones', 14, 36), T('fissure', 8, 80), T('rubble', 8, 42)] },
  9: { name: '混沌の荒野', tallN: 4, flatN: 6,
    tall: [T('dead_tree', 18, 104), T('large_rock', 18, 64), T('spikes', 10, 40), T('iron_fence', 6, 56), T('broken_statue', 6, 72), T('chains', 6, 42), T('barrel', 4, 32)],
    flat: [T('bones', 14, 36), T('fissure', 12, 80), T('rubble', 12, 42)] },
  10: { name: '奈落の深淵', tallN: 3, flatN: 5,
    tall: [T('dark_crystal', 18, 58), T('void_crystal', 10, 58), T('dead_tree', 12, 104), T('dark_portal', 2, 96), T('chains', 8, 42), T('spikes', 8, 40)],
    flat: [T('abyss_hole', 5, 92), T('fissure', 12, 80), T('bones', 8, 34)] },
  11: { name: '天使の楽園', tallN: 3, flatN: 8,
    tall: [T('pillar', 16, 92), T('light_crystal', 14, 56), T('god_statue', 4, 118), T('heaven_gate', 1, 140), T('magic_tree', 6, 128), T('bush', 10, 44), T('halo', 4, 60)],
    flat: [T('flowers', 30, 28), T('grass', 20, 26), T('heal_circle', 1, 80)] },
  12: { name: '堕天の神殿', tallN: 4, flatN: 5,
    tall: [T('broken_pillar', 18, 66), T('pillar', 10, 92), T('temple', 2, 150), T('broken_statue', 8, 72), T('dark_crystal', 10, 56), T('altar', 4, 72)],
    flat: [T('rubble', 16, 42), T('seal', 3, 72), T('fissure', 8, 80)] },
  13: { name: '時空の狭間', tallN: 3, flatN: 4,
    tall: [T('ancient_clock', 8, 84), T('giant_gear', 10, 92), T('floating_rock', 12, 74), T('floating_relic', 8, 60), T('time_portal', 2, 96), T('floating_book', 8, 42)],
    flat: [T('fissure', 10, 80), T('rubble', 10, 42)] },
  14: { name: '星界の回廊', tallN: 3, flatN: 4,
    tall: [T('astral_crystal', 16, 58), T('floating_rock', 12, 74), T('planet', 4, 92), T('pillar', 10, 92), T('light_crystal', 8, 56)],
    flat: [T('fissure', 8, 80), T('rubble', 8, 42)] },
  15: { name: '虚無の世界', tallN: 3, flatN: 4,
    tall: [T('void_crystal', 18, 58), T('dimensional_crack', 6, 84), T('floating_rock', 10, 74), T('dimensional_rift', 3, 92), T('black_hole', 1, 100)],
    flat: [T('abyss_hole', 6, 92), T('fissure', 12, 80)] },
  16: { name: '神々の戦場', tallN: 4, flatN: 5,
    tall: [T('god_statue', 6, 118), T('divine_pillar', 8, 110), T('broken_pillar', 16, 66), T('broken_statue', 10, 72), T('light_crystal', 8, 56), T('spikes', 6, 40)],
    flat: [T('rubble', 16, 42), T('bones', 8, 36), T('fissure', 8, 80)] },
  17: { name: '原初の宇宙', tallN: 3, flatN: 3,
    tall: [T('planet', 10, 92), T('galaxy', 4, 120), T('astral_crystal', 14, 58), T('floating_rock', 14, 74), T('creation_crystal', 3, 84)],
    flat: [T('fissure', 6, 80)] },
  18: { name: '終焉の次元', tallN: 3, flatN: 4,
    tall: [T('void_crystal', 12, 58), T('dimensional_crack', 10, 84), T('dead_tree', 10, 104), T('dark_crystal', 10, 58), T('black_hole', 2, 100), T('spikes', 8, 40)],
    flat: [T('abyss_hole', 6, 92), T('fissure', 14, 80), T('bones', 6, 34)] },
  19: { name: '創世の領域', tallN: 3, flatN: 6,
    tall: [T('creation_crystal', 10, 84), T('light_crystal', 14, 56), T('magic_tree', 8, 128), T('divine_pillar', 6, 110), T('halo', 6, 60), T('floating_relic', 6, 60)],
    flat: [T('flowers', 20, 28), T('heal_circle', 2, 80)] },
  20: { name: '無限神域', tallN: 3, flatN: 4,
    tall: [T('divine_pillar', 12, 110), T('divine_gate', 2, 140), T('creation_crystal', 8, 84), T('astral_crystal', 10, 58), T('galaxy', 3, 120), T('halo', 8, 60)],
    flat: [T('seal', 4, 72), T('heal_circle', 2, 80), T('fissure', 6, 80)] },
};

/** ステージのテーマが世界と異なるもの（黄金の森・宝物庫） */
export const THEME_ART = {
  gold: { world: 1, tint: ['#ffc840', 0.13], tallN: 4, flatN: 9,
    tall: [T('tree', 26, 118), T('lightning_crystal', 10, 56), T('light_crystal', 8, 56), T('chest', 8, 36), T('rare_chest', 3, 40), T('mythic_chest', 1, 44), T('bush', 14, 44), T('pillar', 4, 92), T('god_statue', 1, 118)],
    flat: [T('flowers', 34, 28), T('grass', 30, 26)] },
};

/** ステージ → 見た目の設定 { key, world, tint, tallN, flatN, tall, flat } */
export function fieldArtOf(stage) {
  const theme = (stage && stage.theme) || 'forest';
  const t = THEME_ART[theme];
  // ワールド 21「無限の彼方」（未実装）には専用素材が無いので、無限神域（20）の素材を使う
  const worldId = t ? t.world : Math.min(20, (stage && stage.world) || 1);
  const w = WORLD_ART[worldId] || WORLD_ART[1];
  const src = t || w;
  return {
    key: worldId + ':' + theme, world: worldId, tint: src.tint || null,
    tallN: src.tallN, flatN: src.flatN, tall: src.tall, flat: src.flat,
  };
}

/** 配置物の名前の一覧（テスト・先読み用） */
export function fieldPropNames(art) { return [...new Set([...art.tall, ...art.flat].map((p) => p[0]))]; }
