// =============================================================
// ショップ（ゲーム内通貨のみ）
// =============================================================
import { registerScreen } from '../app.js';
import { h, onTap, toast } from '../dom.js';
import { fmt } from '../../core/format.js';
import { audio } from '../../core/audio.js';
import { SHOP_ITEMS, boughtCount, canBuy, buy, priceOf, giveOf } from '../../systems/shop.js';
import { curIcon } from '../../render/icons.js';
import { rewardChips } from '../components.js';

registerScreen('shop', {
  title: 'ショップ',
  back: 'home',
  bgm: 'home',
  navGroup: 'home',
  render(app) {
    const st = app.state;
    const root = h('div.shop');
    root.appendChild(h('div.panel-note', '商品はすべてゲーム内通貨で購入します。現実のお金を使う商品はありません。購入回数は毎日0時にリセットされます。'));
    const grid = h('div.shop-grid');
    for (const it of SHOP_ITEMS) {
      const n = boughtCount(st, it.id);
      const left = it.limit - n;
      const price = priceOf(st, it.id);
      const give = giveOf(st, it.id);
      const chk = canBuy(st, it.id);
      const b = h('button.btn' + (chk.ok ? '.gold' : ''), { type: 'button', html: price ? '<span>' + (price.diamond ? curIcon('diamond') + fmt(price.diamond) : curIcon('gold') + fmt(price.gold)) + '</span>' : '<span>無料で受け取る</span>' });
      if (!chk.ok) b.disabled = true;
      onTap(b, () => {
        const r = buy(st, it.id);
        if (!r.ok) return toast(r.error, 'error');
        audio.sfx('buy');
        toast(it.name + ' を入手しました', 'good');
        app.save(); app.updateHeader(); app.refresh();
      });
      grid.appendChild(h('div.shop-item' + (left <= 0 ? '.sold' : '') + (price ? '' : '.free'), [
        h('div.si-name', it.name),
        h('div.si-give', [rewardChips(give)]),
        h('div.si-desc', it.desc),
        h('div.si-left', left > 0 ? '本日あと ' + left + ' 回' : '本日は売り切れ'),
        b,
      ]));
    }
    root.appendChild(grid);
    root.appendChild(h('div.shop-have', { html: '所持：' + curIcon('diamond') + fmt(st.currencies.diamond) + '　' + curIcon('stone') + fmt(st.currencies.stone || 0) + '　' + curIcon('awaken') + fmt(st.currencies.awaken || 0) + '　' + curIcon('summonPt') + fmt(st.currencies.summonPt || 0) }));
    return root;
  },
});
