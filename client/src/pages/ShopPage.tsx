import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ShopOffering, TopupTier } from '@xianxia/shared';
import { ApiError } from '../api/client';
import { useCharacterStore } from '../stores/characterStore';
import { useShopStore } from '../stores/shopStore';
import { useToastStore } from '../stores/toastStore';

type Tab = 'outfit' | 'mount' | 'pet' | 'topup';

const RARITY_LABEL: Record<string, string> = {
  common: '凡品',
  fine: '良品',
  rare: '精品',
  epic: '极品',
  legend: '仙品',
};

export function ShopPage(): ReactElement {
  const navigate = useNavigate();
  const character = useCharacterStore((s) => s.character);
  const shop = useShopStore((s) => s.shop);
  const status = useShopStore((s) => s.status);
  const refresh = useShopStore((s) => s.refresh);
  const topup = useShopStore((s) => s.topup);
  const buy = useShopStore((s) => s.buy);
  const pushToast = useToastStore((s) => s.push);

  const [tab, setTab] = useState<Tab>('outfit');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'idle' || status === 'error') void refresh();
  }, [status, refresh]);

  if (!character) return <></>;

  async function handleBuy(offering: ShopOffering): Promise<void> {
    if (busyId) return;
    setBusyId(offering.sku.sku);
    try {
      await buy(offering.sku.sku);
      pushToast(`购入：${offering.display.name}`);
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : '购买失败', 'warn');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTopup(tier: TopupTier): Promise<void> {
    if (busyId) return;
    setBusyId(`topup_${tier.id}`);
    try {
      await topup(tier.id);
      pushToast(`模拟充值成功：+${tier.gem + tier.bonus} 灵玉`);
    } catch (err) {
      pushToast(err instanceof ApiError ? err.message : '充值失败', 'warn');
    } finally {
      setBusyId(null);
    }
  }

  const offerings = (shop?.offerings ?? []).filter((o) =>
    tab === 'topup' ? false : o.sku.kind === tab,
  );

  return (
    <main className="xx-shop">
      <header className="xx-shop__header">
        <button type="button" className="xx-btn xx-btn--ghost" onClick={() => navigate('/village')}>
          ← 回 村
        </button>
        <h2 className="xx-title" style={{ fontSize: 20, margin: 0 }}>
          坊 市
        </h2>
        <div className="xx-shop__balance">
          <span className="xx-currency">金 {character.gold}</span>
          <span className="xx-currency">玉 {character.gem}</span>
        </div>
      </header>

      <div className="xx-tabs" role="tablist">
        {(['outfit', 'mount', 'pet', 'topup'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            className="xx-tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
          >
            {t === 'outfit' && '时 装'}
            {t === 'mount' && '坐 骑'}
            {t === 'pet' && '宠 物'}
            {t === 'topup' && '充 值'}
          </button>
        ))}
      </div>

      <section className="xx-shop__body">
        {status === 'loading' && <p className="xx-subtitle">载入中…</p>}

        {tab === 'topup' ? (
          <div className="xx-topup-grid">
            {(shop?.topupTiers ?? []).map((tier) => {
              const total = tier.gem + tier.bonus;
              const tierBusy = busyId === `topup_${tier.id}`;
              return (
                <div key={tier.id} className="xx-topup-card xx-card">
                  <div className="xx-topup-card__rmb">{tier.rmbLabel}</div>
                  <div className="xx-topup-card__gem">+{total} 灵玉</div>
                  {tier.bonus > 0 && (
                    <div className="xx-topup-card__bonus">含赠送 {tier.bonus}</div>
                  )}
                  <button
                    type="button"
                    className="xx-btn"
                    disabled={tierBusy}
                    onClick={() => handleTopup(tier)}
                  >
                    {tierBusy ? '...' : '模 拟 充 值'}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="xx-shop-grid">
            {offerings.length === 0 && status === 'ready' && (
              <p className="xx-hud__sub">暂无该分类商品。</p>
            )}
            {offerings.map((o) => {
              const enough =
                o.sku.currency === 'gem'
                  ? character.gem >= o.sku.price
                  : character.gold >= o.sku.price;
              const buyBusy = busyId === o.sku.sku;
              const disabled = o.owned || !enough || buyBusy;
              return (
                <div
                  key={o.sku.sku}
                  className={`xx-shop-card xx-rarity-${o.display.rarity}${
                    o.owned ? ' xx-shop-card--owned' : ''
                  }`}
                >
                  {o.sku.tag && <span className="xx-shop-card__tag">{o.sku.tag}</span>}
                  <div className="xx-collect-card__icon" aria-hidden>
                    {o.display.name.charAt(0)}
                  </div>
                  <div className="xx-collect-card__name">{o.display.name}</div>
                  <div className="xx-collect-card__rarity">
                    {RARITY_LABEL[o.display.rarity] ?? o.display.rarity}
                  </div>
                  <div className="xx-collect-card__desc">{o.display.description}</div>
                  <div className="xx-shop-card__price">
                    {o.sku.currency === 'gem' ? '玉' : '金'} {o.sku.price}
                  </div>
                  <div className="xx-collect-card__action">
                    {o.owned ? (
                      <span className="xx-collect-card__active">已 拥 有</span>
                    ) : (
                      <button
                        type="button"
                        className="xx-btn"
                        disabled={disabled}
                        onClick={() => handleBuy(o)}
                        style={{ padding: '6px 16px', letterSpacing: '0.1em' }}
                      >
                        {buyBusy ? '...' : enough ? '购 入' : '余 额 不 足'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
