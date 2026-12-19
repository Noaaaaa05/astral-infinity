// =============================================================
// ミッション・実績・ログインボーナス・称号
// =============================================================

// デイリー：6種 × 50 = 300 ダイヤ / 日
export const DAILY_MISSIONS = [
  { id: 'd_login', name: 'ログインする', key: 'login', target: 1, reward: { diamond: 50, gold: 500 } },
  { id: 'd_kills', name: '敵を300体倒す', key: 'kills', target: 300, reward: { diamond: 50, gold: 800 } },
  { id: 'd_clears', name: 'ステージを3回クリアする', key: 'clears', target: 3, reward: { diamond: 50, stone: 20 } },
  { id: 'd_gacha', name: 'ガチャを1回引く', key: 'gacha', target: 1, reward: { diamond: 50 } },
  { id: 'd_upgrade', name: 'キャラか装備を1回強化する', key: 'upgrade', target: 1, reward: { diamond: 50, gold: 500 } },
  { id: 'd_ult', name: '必殺技を3回使う', key: 'ults', target: 3, reward: { diamond: 50, stone: 10 } },
];

// ウィークリー：5種 × 300 = 1,500 ダイヤ / 週
export const WEEKLY_MISSIONS = [
  { id: 'w_kills', name: '敵を5,000体倒す', key: 'kills', target: 5000, reward: { diamond: 300, gold: 8000 } },
  { id: 'w_clears', name: 'ステージを20回クリアする', key: 'clears', target: 20, reward: { diamond: 300, stone: 150 } },
  { id: 'w_boss', name: 'ボスを5体倒す', key: 'boss', target: 5, reward: { diamond: 300, awaken: 5 } },
  { id: 'w_gacha', name: 'ガチャを10回引く', key: 'gacha', target: 10, reward: { diamond: 300 } },
  { id: 'w_daily', name: 'デイリーミッションを5日分すべて達成', key: 'dailyAll', target: 5, reward: { diamond: 300, stone: 100 } },
];

// ログインボーナス（7日周期）
export const LOGIN_REWARDS = [
  { diamond: 100, gold: 1000 },
  { diamond: 150, stone: 30 },
  { diamond: 200, gold: 3000 },
  { diamond: 250, stone: 60 },
  { diamond: 300, awaken: 5 },
  { diamond: 400, gold: 10000 },
  { diamond: 1000, stone: 150, awaken: 10 },
];

// ---- 実績（段階式で自動生成） ----
const GROUPS = [
  { stat: 'totalKills', name: '討伐者', fmt: (t) => '敵を累計' + t.toLocaleString() + '体倒す', tiers: [100, 500, 1000, 3000, 5000, 10000, 30000, 50000, 100000, 300000, 1000000], base: 30, titles: { 10000: '千軍斬り', 100000: '万夫不当', 1000000: '殲滅の化身' } },
  { stat: 'maxStage', name: '開拓者', fmt: (t) => 'ステージ' + t + 'をクリアする', tiers: [1, 3, 5, 8, 10, 12, 15, 18, 20], base: 50, titles: { 10: '丘を越えし者', 20: '森林の覇者' } },
  { stat: 'bossKills', name: 'ボスハンター', fmt: (t) => 'ボスを累計' + t + '体倒す', tiers: [1, 5, 10, 25, 50, 100, 250], base: 60, titles: { 50: '王殺し' } },
  { stat: 'gachaPulls', name: '召喚士', fmt: (t) => 'ガチャを累計' + t + '回引く', tiers: [1, 10, 30, 50, 100, 200, 300, 500, 1000], base: 40, titles: { 100: '星を手繰る者', 1000: '運命の寵児' } },
  { stat: 'charsOwned', name: '収集家', fmt: (t) => 'キャラクターを' + t + '種類集める', tiers: [3, 5, 8, 10, 15, 20, 25, 31], base: 60, titles: { 31: '英雄譜の綴り手' } },
  { stat: 'maxDamageLog', name: '破壊者', fmt: (t) => '1撃で10^' + t + '以上のダメージを与える', tiers: [3, 4, 5, 6, 7, 8, 9, 10, 12, 16], base: 40, titles: { 8: '億撃', 16: '京撃の覇者' } },
  { stat: 'maxBattleLevel', name: '成長', fmt: (t) => '戦闘中にLv' + t + 'に到達する', tiers: [10, 20, 30, 40, 50], base: 40 },
  { stat: 'evolutions', name: '進化', fmt: (t) => '武器を累計' + t + '回進化させる', tiers: [1, 5, 10, 25, 50], base: 80, titles: { 1: '進化の兆し' } },
  { stat: 'godCrits', name: '神会心', fmt: (t) => '神会心を累計' + t + '回発生させる', tiers: [1, 10, 50, 100], base: 100, titles: { 1: '神に愛されし者' } },
  { stat: 'totalBattles', name: '歴戦', fmt: (t) => '累計' + t + '回出撃する', tiers: [1, 10, 50, 100, 300], base: 30 },
  { stat: 'eliteKills', name: '強敵討伐', fmt: (t) => '強敵を累計' + t + '体倒す', tiers: [10, 50, 100, 500, 1000], base: 50 },
  { stat: 'goldgobKills', name: '宝探し', fmt: (t) => '宝ゴブリンを累計' + t + '体倒す', tiers: [1, 5, 20, 50], base: 60, titles: { 20: '黄金の狩人' } },
  { stat: 'hiddenKills', name: '隠しボス', fmt: (t) => '隠しボスを累計' + t + '体倒す', tiers: [1, 5, 10], base: 200, titles: { 1: '強欲を砕く者' } },
  { stat: 'maxEnhance', name: '鍛冶師', fmt: (t) => '装備を+' + t + 'まで強化する', tiers: [5, 10, 15, 20, 25], base: 50 },
  { stat: 'dashes', name: '回避の達人', fmt: (t) => '累計' + t + '回回避する', tiers: [100, 1000, 5000], base: 40 },
  { stat: 'ultsUsed', name: '必殺', fmt: (t) => '必殺技を累計' + t + '回使う', tiers: [10, 50, 100, 500], base: 40 },
  { stat: 'limitBreaks', name: '限界突破', fmt: (t) => '限界突破を累計' + t + '回行う', tiers: [1, 5, 10, 25], base: 60 },
  { stat: 'dismantled', name: '分解', fmt: (t) => '装備を累計' + t + '個分解する', tiers: [10, 50, 100, 500], base: 30 },
  { stat: 'loginDays', name: '皆勤', fmt: (t) => '累計' + t + '日ログインする', tiers: [1, 3, 7, 14, 30, 60, 100], base: 50, titles: { 30: '常連冒険者', 100: '神域の住人' } },
  { stat: 'maxLbChars', name: '極み', fmt: (t) => '限界突破MAXのキャラを' + t + '体育てる', tiers: [1, 3, 5], base: 150 },
];

export const ACHIEVEMENTS = [];
for (const g of GROUPS) {
  g.tiers.forEach((t, i) => {
    const diamond = Math.round(g.base * (1 + i * 0.8) / 10) * 10;
    ACHIEVEMENTS.push({
      id: 'a_' + g.stat + '_' + t, group: g.name, stat: g.stat, target: t, name: g.name + ' ' + toRoman(i + 1),
      desc: g.fmt(t), reward: { diamond, gold: 200 * (i + 1) }, title: g.titles && g.titles[t] ? g.titles[t] : null,
    });
  });
}
function toRoman(n) { return ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ', 'Ⅺ', 'Ⅻ'][n - 1] || String(n); }

export const TITLES = ACHIEVEMENTS.filter((a) => a.title).map((a) => ({ id: 't_' + a.id, name: a.title, from: a.id }));
