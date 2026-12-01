import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Banknote, Coins, Briefcase, MinusCircle, RefreshCw, Info, Check } from 'lucide-react';
import { useSettings } from '../settings/useSettings';
import { useScrollLock } from '../../shared/useScrollLock';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';

// Zakat al-mal: 2.5% of zakatable wealth held for a lunar year (hawl), once it
// reaches the nisab — 85 g of gold or 595 g of silver.
const RATE = 0.025;
const NISAB_GOLD_G = 85;
const NISAB_SILVER_G = 595;
const TROY_OZ_G = 31.1034768;
const PRICE_TTL = 6 * 3600_000;

const CURRENCIES = ['EUR', 'USD', 'GBP', 'MAD', 'DZD', 'TND', 'EGP', 'SAR', 'AED', 'TRY', 'MXN', 'ARS', 'COP', 'CLP', 'PEN', 'CAD', 'CHF', 'PKR', 'INR', 'IDR', 'MYR', 'BDT', 'SEK', 'NOK', 'DKK'] as const;
const REGION_CURRENCY: Record<string, string> = {
  ES: 'EUR', FR: 'EUR', DE: 'EUR', IT: 'EUR', PT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR', FI: 'EUR', GR: 'EUR', LU: 'EUR',
  GB: 'GBP', US: 'USD', MA: 'MAD', DZ: 'DZD', TN: 'TND', EG: 'EGP', SA: 'SAR', AE: 'AED', TR: 'TRY', MX: 'MXN', AR: 'ARS',
  CO: 'COP', CL: 'CLP', PE: 'PEN', CA: 'CAD', CH: 'CHF', PK: 'PKR', IN: 'INR', ID: 'IDR', MY: 'MYR', BD: 'BDT', SE: 'SEK', NO: 'NOK', DK: 'DKK',
};

function defaultCurrency(): string {
  const region = (navigator.language.split('-')[1] || '').toUpperCase();
  return REGION_CURRENCY[region] || 'EUR';
}

type Field = 'cash' | 'bank' | 'goldG' | 'silverG' | 'shares' | 'business' | 'receivable' | 'debts';
type Saved = { currency: string; basis: 'silver' | 'gold'; values: Partial<Record<Field, string>> };
type Prices = { currency: string; gold: number; silver: number; at: number; manual?: boolean };

const SAVE_KEY = 'zakat_v1';
const PRICE_KEY = 'zakat_prices_v1';

function load<T>(key: string): T | null {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : null; } catch { return null; }
}
function save(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch {}
}
const num = (s: string | undefined) => {
  const n = parseFloat((s || '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Spot prices in USD per troy ounce, converted to the chosen currency per gram.
async function fetchPrices(currency: string): Promise<Prices> {
  const [xau, xag, fx] = await Promise.all([
    fetch('https://api.gold-api.com/price/XAU').then(r => r.json()),
    fetch('https://api.gold-api.com/price/XAG').then(r => r.json()),
    currency === 'USD' ? Promise.resolve(null) : fetch('https://open.er-api.com/v6/latest/USD').then(r => r.json()),
  ]);
  const rate = currency === 'USD' ? 1 : fx?.rates?.[currency];
  if (!xau?.price || !xag?.price || !rate) throw new Error('prices unavailable');
  return { currency, gold: (xau.price / TROY_OZ_G) * rate, silver: (xag.price / TROY_OZ_G) * rate, at: Date.now() };
}

const T = {
  es: {
    title: 'Calculadora de Zakat', due: 'Zakat a pagar', below: 'No llegas al nisab: este año no tienes que pagar Zakat.',
    total: 'Riqueza sujeta', nisab: 'Nisab', basis: 'Calcular el nisab con', silver: 'Plata', gold: 'Oro',
    silverNote: 'Umbral más bajo; la opción más prudente y la que más beneficia a los pobres.',
    goldNote: 'Umbral más alto; lo usan muchas instituciones para el dinero.',
    prices: 'Precio por gramo', updated: 'Actualizado', manual: 'Precio manual', refresh: 'Actualizar', offline: 'Sin conexión: introduce los precios a mano.',
    money: 'Dinero', cash: 'Efectivo', bank: 'Cuentas bancarias y ahorros',
    metals: 'Oro y plata', goldG: 'Oro (gramos)', silverG: 'Plata (gramos)',
    assets: 'Inversiones y negocio', shares: 'Acciones, fondos y cripto', business: 'Mercancía para vender', receivable: 'Dinero que te deben y esperas cobrar',
    minus: 'Se resta', debts: 'Deudas que vencen ahora',
    grams: 'g', currency: 'Moneda',
    howTitle: 'Cómo funciona',
    how: [
      'Se paga el 2,5 % de tu riqueza cuando supera el nisab y ha pasado un año lunar completo (hawl) desde que lo alcanzaste.',
      'No cuentan tu casa, tu coche ni lo que usas a diario: solo el dinero, el oro y la plata, las inversiones y lo que tienes para vender.',
      'Sobre las joyas de oro de uso personal hay diferencia de opinión entre los sabios; si tienes dudas, consulta a tu imam.',
      'Se entrega a quienes menciona el Corán (9:60): los pobres, los necesitados, los endeudados y los demás destinatarios.',
    ],
    clear: 'Borrar todo', saved: 'Se guarda solo en tu dispositivo',
  },
  en: {
    title: 'Zakat Calculator', due: 'Zakat due', below: 'You are below the nisab: no Zakat is due this year.',
    total: 'Zakatable wealth', nisab: 'Nisab', basis: 'Nisab based on', silver: 'Silver', gold: 'Gold',
    silverNote: 'Lower threshold; the more cautious view and the one that benefits the poor most.',
    goldNote: 'Higher threshold; used by many institutions for cash.',
    prices: 'Price per gram', updated: 'Updated', manual: 'Manual price', refresh: 'Refresh', offline: 'Offline: enter the prices by hand.',
    money: 'Money', cash: 'Cash', bank: 'Bank accounts and savings',
    metals: 'Gold and silver', goldG: 'Gold (grams)', silverG: 'Silver (grams)',
    assets: 'Investments and business', shares: 'Shares, funds and crypto', business: 'Goods held for sale', receivable: 'Money owed to you that you expect back',
    minus: 'Subtract', debts: 'Debts due now',
    grams: 'g', currency: 'Currency',
    howTitle: 'How it works',
    how: [
      'You pay 2.5% of your wealth once it is above the nisab and a full lunar year (hawl) has passed since you reached it.',
      'Your home, car and everyday belongings do not count: only money, gold and silver, investments and goods for sale.',
      'Scholars differ on gold jewellery worn personally; if unsure, ask your imam.',
      'It is given to those named in the Quran (9:60): the poor, the needy, those in debt and the other recipients.',
    ],
    clear: 'Clear all', saved: 'Saved only on your device',
  },
  ar: {
    title: 'حاسبة الزكاة', due: 'الزكاة الواجبة', below: 'لم تبلغ النصاب: لا زكاة عليك هذا العام.',
    total: 'المال الزكوي', nisab: 'النصاب', basis: 'حساب النصاب بـ', silver: 'الفضة', gold: 'الذهب',
    silverNote: 'النصاب الأدنى؛ الأحوط والأنفع للفقراء.',
    goldNote: 'النصاب الأعلى؛ تعتمده مؤسسات كثيرة للنقود.',
    prices: 'سعر الغرام', updated: 'آخر تحديث', manual: 'سعر يدوي', refresh: 'تحديث', offline: 'لا يوجد اتصال: أدخل الأسعار يدويًا.',
    money: 'النقود', cash: 'النقد', bank: 'الحسابات المصرفية والمدخرات',
    metals: 'الذهب والفضة', goldG: 'الذهب (غرام)', silverG: 'الفضة (غرام)',
    assets: 'الاستثمارات والتجارة', shares: 'الأسهم والصناديق والعملات الرقمية', business: 'عروض التجارة', receivable: 'ديون لك ترجو تحصيلها',
    minus: 'يُطرح', debts: 'ديون حالّة عليك',
    grams: 'غ', currency: 'العملة',
    howTitle: 'كيف تُحسب',
    how: [
      'تجب الزكاة بنسبة 2.5% إذا بلغ المال النصاب وحال عليه الحول القمري.',
      'لا زكاة في المسكن والسيارة وما تستعمله يوميًا، وإنما في النقود والذهب والفضة والاستثمارات وعروض التجارة.',
      'في زكاة حُليّ الذهب المستعمل خلاف بين العلماء؛ استشر إمامك إن شككت.',
      'تُصرف في الأصناف الثمانية المذكورة في سورة التوبة (9:60).',
    ],
    clear: 'مسح الكل', saved: 'تُحفظ على جهازك فقط',
  },
};

export function ZakatScreen({ onClose }: { onClose: () => void }) {
  useScrollLock();
  const { settings } = useSettings();
  const lang = settings.language || 'es';
  const t = T[lang as keyof typeof T] || T.en;
  const loc = lang === 'ar' ? 'ar' : lang;

  const [state, setState] = useState<Saved>(() => load<Saved>(SAVE_KEY) || { currency: defaultCurrency(), basis: 'silver', values: {} });
  const [prices, setPrices] = useState<Prices | null>(() => load<Prices>(PRICE_KEY));
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [priceError, setPriceError] = useState(false);

  useEffect(() => save(SAVE_KEY, state), [state]);

  const refresh = async () => {
    setLoadingPrices(true);
    setPriceError(false);
    try {
      const p = await fetchPrices(state.currency);
      setPrices(p);
      save(PRICE_KEY, p);
    } catch {
      setPriceError(true);
    } finally {
      setLoadingPrices(false);
    }
  };

  // Fetch when the currency changes or the cached prices are stale (manual prices are kept).
  useEffect(() => {
    if (prices && prices.currency === state.currency && (prices.manual || Date.now() - prices.at < PRICE_TTL)) return;
    refresh();
  }, [state.currency]);

  const setValue = (f: Field, v: string) => setState(s => ({ ...s, values: { ...s.values, [f]: v.replace(/[^\d.,]/g, '') } }));
  const setManualPrice = (metal: 'gold' | 'silver', v: string) => {
    const n = num(v);
    const next: Prices = { currency: state.currency, gold: prices?.gold || 0, silver: prices?.silver || 0, at: Date.now(), manual: true, [metal]: n };
    setPrices(next);
    save(PRICE_KEY, next);
  };

  const fmt = useMemo(() => {
    try {
      const f = new Intl.NumberFormat(loc, { style: 'currency', currency: state.currency, maximumFractionDigits: 2 });
      return (n: number) => f.format(n);
    } catch {
      return (n: number) => `${n.toFixed(2)} ${state.currency}`;
    }
  }, [loc, state.currency]);

  const v = state.values;
  const goldPrice = prices?.currency === state.currency ? prices.gold : 0;
  const silverPrice = prices?.currency === state.currency ? prices.silver : 0;
  const wealth =
    num(v.cash) + num(v.bank) + num(v.shares) + num(v.business) + num(v.receivable) +
    num(v.goldG) * goldPrice + num(v.silverG) * silverPrice - num(v.debts);
  const nisab = state.basis === 'gold' ? NISAB_GOLD_G * goldPrice : NISAB_SILVER_G * silverPrice;
  const hasPrices = nisab > 0;
  const reaches = hasPrices && wealth >= nisab;
  const due = reaches ? wealth * RATE : 0;
  const anyInput = (Object.values(v) as string[]).some(x => num(x) > 0);

  const sections: { title: string; Icon: typeof Banknote; fields: [Field, string, 'money' | 'grams'][]; minus?: boolean }[] = [
    { title: t.money, Icon: Banknote, fields: [['cash', t.cash, 'money'], ['bank', t.bank, 'money']] },
    { title: t.metals, Icon: Coins, fields: [['goldG', t.goldG, 'grams'], ['silverG', t.silverG, 'grams']] },
    { title: t.assets, Icon: Briefcase, fields: [['shares', t.shares, 'money'], ['business', t.business, 'money'], ['receivable', t.receivable, 'money']] },
    { title: t.minus, Icon: MinusCircle, fields: [['debts', t.debts, 'money']], minus: true },
  ];

  const updated = prices?.at
    ? new Date(prices.at).toLocaleString(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      className={`${ui.overlay} overscroll-contain`}
    >
      <ScreenHeader title={t.title} onBack={onClose} />

      <div className="max-w-lg mx-auto px-4 pb-28 space-y-4">
        {/* Result */}
        <div className={`${ui.hero} p-5`}>
          <p className="text-[13px] text-white/75">{t.due}</p>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.p
              key={reaches ? Math.round(due * 100) : 'none'}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="text-[40px] leading-tight font-semibold tabular-nums mt-0.5"
            >
              {fmt(due)}
            </motion.p>
          </AnimatePresence>
          {anyInput && hasPrices && !reaches && <p className="text-[13px] text-white/85 mt-1">{t.below}</p>}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/12 px-3 py-2.5">
              <p className="text-[11px] text-white/70">{t.total}</p>
              <p className="text-[15px] font-semibold tabular-nums truncate">{fmt(Math.max(0, wealth))}</p>
            </div>
            <div className="rounded-2xl bg-white/12 px-3 py-2.5">
              <p className="text-[11px] text-white/70">{t.nisab} · {state.basis === 'gold' ? `${NISAB_GOLD_G} g` : `${NISAB_SILVER_G} g`}</p>
              <p className="text-[15px] font-semibold tabular-nums truncate">{hasPrices ? fmt(nisab) : '—'}</p>
            </div>
          </div>
          {hasPrices && (
            <div className="mt-3 h-1.5 rounded-full bg-white/20 overflow-hidden" aria-hidden>
              <motion.div
                className="h-full rounded-full bg-white"
                animate={{ width: `${Math.min(100, (Math.max(0, wealth) / nisab) * 100)}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </div>
          )}
        </div>

        {/* Currency, nisab basis and metal prices */}
        <div className={`${ui.card} p-4 space-y-4`}>
          <label className="flex items-center justify-between gap-3">
            <span className="text-[14px] font-medium text-fg">{t.currency}</span>
            <select
              value={state.currency}
              onChange={e => setState(s => ({ ...s, currency: e.target.value }))}
              className="bg-fg/[0.05] rounded-xl px-3 py-2 text-[14px] font-semibold text-fg focus:outline-none"
            >
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>

          <div>
            <p className="text-[12px] text-sage mb-2">{t.basis}</p>
            <div role="radiogroup" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-fg/[0.05]">
              {(['silver', 'gold'] as const).map(b => (
                <button
                  key={b}
                  role="radio"
                  aria-checked={state.basis === b}
                  onClick={() => setState(s => ({ ...s, basis: b }))}
                  className={`py-2 rounded-xl text-[13px] font-semibold transition-colors ${state.basis === b ? 'bg-surface text-gold shadow-sm' : 'text-sage'}`}
                >
                  {b === 'silver' ? `${t.silver} · ${NISAB_SILVER_G} g` : `${t.gold} · ${NISAB_GOLD_G} g`}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-sage mt-2 leading-snug">{state.basis === 'silver' ? t.silverNote : t.goldNote}</p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[12px] text-sage">{t.prices}</p>
              <button
                onClick={refresh}
                disabled={loadingPrices}
                className="flex items-center gap-1.5 text-[12px] font-semibold text-gold disabled:opacity-50"
              >
                <RefreshCw size={13} className={loadingPrices ? 'animate-spin' : ''} /> {t.refresh}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['gold', 'silver'] as const).map(m => (
                <React.Fragment key={`${m}-${prices?.at}-${state.currency}`}>
                  <PriceInput
                    label={m === 'gold' ? t.gold : t.silver}
                    value={m === 'gold' ? goldPrice : silverPrice}
                    currency={state.currency}
                    onCommit={val => setManualPrice(m, val)}
                  />
                </React.Fragment>
              ))}
            </div>
            <p className="text-[11px] text-sage mt-2">
              {priceError ? t.offline : prices?.manual ? t.manual : updated ? `${t.updated}: ${updated}` : ''}
            </p>
          </div>
        </div>

        {/* Inputs */}
        {sections.map(({ title, Icon, fields, minus }) => (
          <div key={title} className={`${ui.card} p-4`}>
            <p className={`flex items-center gap-2 text-[13px] font-semibold mb-3 ${minus ? 'text-sage' : 'text-fg'}`}>
              <Icon size={16} className={minus ? 'text-sage' : 'text-gold'} /> {title}
            </p>
            <div className="space-y-2.5">
              {fields.map(([f, label, unit]) => (
                <label key={f} className="flex items-center gap-3">
                  <span className="flex-1 text-[14px] text-fg leading-snug">{label}</span>
                  <span className="relative w-[44%] shrink-0">
                    <input
                      inputMode="decimal"
                      value={v[f] || ''}
                      onChange={e => setValue(f, e.target.value)}
                      placeholder="0"
                      aria-label={label}
                      className="w-full bg-fg/[0.05] rounded-xl py-2.5 pl-3 pr-12 text-right text-[15px] font-semibold tabular-nums text-fg placeholder:text-sage/40 focus:outline-none focus:ring-2 focus:ring-gold/30"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-sage pointer-events-none">
                      {unit === 'grams' ? t.grams : state.currency}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}

        {/* Explanation */}
        <div className={`${ui.card} p-4`}>
          <p className="flex items-center gap-2 text-[13px] font-semibold text-fg mb-3">
            <Info size={16} className="text-gold" /> {t.howTitle}
          </p>
          <ul className="space-y-2.5">
            {t.how.map(line => (
              <li key={line} className="flex gap-2.5 text-[13px] text-sage leading-relaxed">
                <Check size={14} className="text-gold shrink-0 mt-1" /> {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-between px-1">
          <p className="text-[11px] text-sage">{t.saved}</p>
          {anyInput && (
            <button onClick={() => setState(s => ({ ...s, values: {} }))} className="text-[13px] font-semibold text-gold">
              {t.clear}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// Editable price: shows the live value, and keeps whatever the user types once they leave the field.
function PriceInput({ label, value, currency, onCommit }: { label: string; value: number; currency: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value ? value.toFixed(2) : '');
  return (
    <label className="rounded-2xl bg-fg/[0.05] px-3 py-2 block">
      <span className="block text-[11px] text-sage">{label}</span>
      <span className="flex items-baseline gap-1">
        <input
          inputMode="decimal"
          value={text}
          onChange={e => setText(e.target.value.replace(/[^\d.,]/g, ''))}
          onBlur={() => { if (num(text) !== Number(value.toFixed(2))) onCommit(text); }}
          placeholder="0"
          aria-label={label}
          className="w-full min-w-0 bg-transparent text-[16px] font-semibold tabular-nums text-fg focus:outline-none"
        />
        <span className="text-[11px] text-sage shrink-0">{currency}/g</span>
      </span>
    </label>
  );
}
