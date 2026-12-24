/* REXO hisob yadrosi. Brauzerda ham, serverda ham aynan shu fayl ishlaydi.
   Har bir amal avval to‘liq tekshiriladi, keyin holatni o‘zgartiradi. */
const REXO = (() => {
  const GROUPS = ['Qog‘oz va karton', 'Yopishuvchi qog‘oz', 'Bloknot va daftar', 'Kalendar', 'Konvert va papka', 'Blanka va jurnal', 'Etiketka', 'Qadoqlash', 'Bosma sarf materiali'];
  const UNITS = ['dona', 'pachka', 'list', 'kg', 'rulon'];
  const WH = { main: 'Asosiy ombor', shop: 'Savdo nuqtasi' };
  const ROLES = { direktor: 'Direktor', taminotchi: 'Ta’minotchi', omborchi: 'Omborchi', menejer: 'Sotuv menejeri', kassir: 'Kassir', buxgalter: 'Buxgalter' };
  const METHODS = { naqd: 'Naqd', karta: 'Plastik karta', otkazma: 'O‘tkazma' };
  const CHANNELS = { dokon: 'Do‘kon', telegram: 'Telegram', market: 'Marketpleys' };
  const CTYPES = ['Bosmaxona', 'Tashkilot', 'Do‘kon'];
  const EXPENSES = ['Ish haqi', 'Ijara', 'Transport', 'Reklama', 'Kommunal', 'Soliq', 'Boshqa'], VATPAY = 'QQS to‘lovi', DECISIONS = ['Chegirma bilan sotish', 'Yetkazib beruvchiga qaytarish', 'Hisobdan chiqarish', 'Qoldirish'];
  const MOVES = { boshlangich: 'Boshlang‘ich qoldiq', kirim: 'Kirim', sotuv: 'Sotuv', kochirish: 'Ko‘chirish', qaytarish: 'Qaytarish', hisobdan: 'Hisobdan chiqarish', inventar: 'Inventarizatsiya', beruvchiga: 'Yetkazib beruvchiga qaytarish' };

  const DAY = 864e5;
  // O‘zbekiston vaqti UTC+5, yozgi vaqt yo‘q.
  const day = at => new Date(+new Date(at) + 5 * 36e5).toISOString().slice(0, 10);
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
  const sum = (a, f = x => x) => a.reduce((t, x) => t + f(x), 0);
  const fail = m => { const e = new Error(m); e.rexo = true; throw e; };
  const need = (ok, m) => { if (!ok) fail(m); };
  const num = (v, m, min = 0) => { const n = typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : Number(v); need(v !== '' && v != null && Number.isFinite(n) && n >= min, m); return n; };
  const text = (v, max = 200) => String(v ?? '').trim().slice(0, max);
  const okDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  // Butunning bo‘lagi: bo‘laklar yig‘indisi har doim butunga aniq teng chiqadi (qaytarishlar bir necha marta bo‘lsa ham).
  const part = (total, was, q, all, rnd = Math.round) => rnd(rnd(total * (was + q) / all) - rnd(total * was / all));
  const netOf = (gross, vat) => Math.round(gross / (1 + (vat || 0) / 100));
  const key = v => String(v).toLowerCase().replace(/[‘’'`ʻʼ"“”«»]/g, '').replace(/\s+/g, ' ').trim();
  const round10 = n => Math.round(n / 10) * 10;
  const r3 = n => Math.round(n * 1000) / 1000;

  const empty = () => ({
    products: {}, suppliers: {}, customers: {}, stock: {}, prices: {}, orders: [], sales: [], returns: [], moves: [], losses: [],
    payIn: [], payOut: [], expenses: [], closes: [], climate: [], counts: [], promos: [], priceOrders: [], audit: [], cash: 0, seq: {}, rates: [], openings: [], poReturns: [], reviews: [], signs: [],
    settings: {
      company: '“REXO” MChJ', stir: '', address: '', director: '', accountant: '', rate: 12000,
      markW: Object.fromEntries(GROUPS.map(g => [g, 15])), markR: Object.fromEntries(GROUPS.map(g => [g, 20])),
      tiers: [{ from: 5e6, pct: 2 }, { from: 2e7, pct: 4 }, { from: 5e7, pct: 6 }],
      vat: 0, storagePct: 1, returnDays: 10, badDays: 180, oldDays: 180, reviewPct: 3, slowDays: 90, tempMin: 16, tempMax: 25, humMin: 40, humMax: 60,
      kpiMargin: 20, kpiTurn: 60, kpiOverdue: 10,
    },
  });

  // Eski nusxadagi bazaga yangi maydonlarni qo‘shadi.
  const upgrade = s => {
    const e = empty(); for (const k in e) if (!(k in s)) s[k] = e[k]; for (const k in e.settings) if (!(k in s.settings)) s.settings[k] = e.settings[k];
    for (const o of s.orders) if (o.status === 'qabul' && o.payableCur == null) { for (const l of o.lines) { const q = r3((l.got || 0) - (l.bad || 0)); l.ok = q; l.val = Math.round(q * l.price * o.rate); l.vatV = 0; l.cur = o.currency === 'USD' ? r2(q * l.price) : l.val; } o.payableCur = o.currency === 'USD' ? r2(sum(o.lines, l => l.cur)) : o.payable; o.vatIn = o.importVat = 0; }
    for (const x of s.payOut) if (x.cur == null) { const u = s.suppliers[x.supplierId].currency === 'USD'; x.rate = u ? s.settings.rate : 1; x.cur = u ? r2(x.sum / x.rate) : x.sum; }
    for (const x of [...s.sales, ...s.returns]) for (const l of x.lines) if (l.net == null) l.net = l.sum ?? Math.round(l.qty * l.price); return s;
  };
  const next = (s, k, pad = 4) => { s.seq[k] = (s.seq[k] || 0) + 1; return k + '-' + String(s.seq[k]).padStart(pad, '0'); };
  const st = (s, id) => s.stock[id] || { main: 0, shop: 0, v: 0 };
  const qty = (s, id) => r3(st(s, id).main + st(s, id).shop);
  const cost = (s, id) => { const q = qty(s, id); return q > 0 ? st(s, id).v / q : st(s, id).last || 0; };
  const prod = (s, id) => (Object.hasOwn(s.products, id) ? s.products[id] : fail('Tovar topilmadi'));
  const pick = (o, id, m) => (typeof id === 'string' && Object.hasOwn(o, id) ? o[id] : fail(m));
  const find = (a, id, m) => a.find(x => x.id === id) || fail(m);
  const whole = u => u !== 'kg';

  // Kirim va chiqim: qiymat butun so‘mda, qoldiq nolga tushganda qiymat ham nolga tushadi.
  const stockIn = (s, id, wh, q, v) => { const x = s.stock[id] ||= { main: 0, shop: 0, v: 0 }; x[wh] = r3(x[wh] + q); x.v += v; x.last = x.v / r3(x.main + x.shop); return { pid: id, wh, q, v }; };
  const stockOut = (s, id, wh, q) => { const x = s.stock[id], Q = qty(s, id), v = q >= Q ? x.v : Math.round(x.v * q / Q); x.last = x.v / Q; x[wh] = r3(x[wh] - q); x.v -= v; return { pid: id, wh, q: -q, v: -v }; };
  const move = (s, c, type, lines, ref, note) => { const m = { id: next(s, 'H'), type, at: c.at, user: c.user, lines, ref: ref || '', note: note || '' }; s.moves.push(m); return m; };

  // Satrlarni tekshiradi va bir xil tovarlarni birlashtiradi.
  const lines = (s, raw) => {
    need(Array.isArray(raw) && raw.length, 'Kamida bitta tovar qo‘shing');
    const m = new Map();
    for (const l of raw) {
      const p = prod(s, l.pid), q = num(l.qty, `${p.name}: miqdor noto‘g‘ri`);
      need(q > 0, `${p.name}: miqdor 0 dan katta bo‘lsin`);
      need(!whole(p.unit) || Number.isInteger(q), `${p.name}: miqdor butun son bo‘lsin`);
      need(!m.has(l.pid), `${p.name} ikki marta kiritilgan`);
      m.set(l.pid, { ...l, qty: r3(q) });
    }
    return [...m.values()];
  };
  const reserved = (s, id, except) => sum(s.sales.filter(x => x.status === 'tasdiq' && x.id !== except), x => sum(x.lines.filter(l => l.pid === id), l => l.qty));
  const free = (s, id, except) => r3(st(s, id).main - reserved(s, id, except));

  /* Narx. Ustama tannarxga, QQS esa ustama qo‘shilgan narxga qo‘yiladi; prays-list QQS bilan. */
  const suggest = (s, id) => { const p = prod(s, id), w = round10(cost(s, id) * (1 + (s.settings.markW[p.group] || 0) / 100) * (1 + s.settings.vat / 100)); return { w, r: round10(w * (1 + (s.settings.markR[p.group] || 0) / 100)) }; };
  const stale = (s, id) => {
    const p = s.prices[id]; if (!p) return qty(s, id) > 0 ? 'Narx tasdiqlanmagan' : '';
    if (p.cost === undefined) return ''; // tannarx ko‘rsatilmaydigan rol
    const lim = s.settings.reviewPct / 100, c = cost(s, id), sp = s.suppliers[s.products[id].supplierId];
    if (c && p.w / (1 + s.settings.vat / 100) < c) return 'Ulgurji narx tannarxdan past';
    if ((p.vat || 0) !== s.settings.vat) return 'QQS stavkasi o‘zgargan';
    if (c && !p.cost) return 'Tannarx endi ma’lum bo‘ldi';
    if (c && Math.abs(c / p.cost - 1) > lim) return `Tannarx ${c > p.cost ? 'oshgan' : 'tushgan'}: ${(100 * (c / p.cost - 1)).toFixed(1).replace('.', ',')}%`;
    if ((!sp || sp.currency === 'USD') && Math.abs(s.settings.rate / p.rate - 1) > lim) return 'Valyuta kursi o‘zgargan';
    return '';
  };
  // Aksiya narxi (QQSsiz) tannarxdan past tushadigan tovarlar.
  const promoBelow = (s, x) => Object.values(s.products).filter(p => !p.off && s.prices[p.id] && (!x.group || p.group === x.group)).map(p => ({ p, cost: cost(s, p.id), price: Math.round(s.prices[p.id].r * (1 - x.pct / 100)) })).filter(y => y.price / (1 + s.settings.vat / 100) < y.cost);
  const promoFor = (s, p, d) => s.promos.filter(x => x.status === 'faol' && x.from <= d && x.to >= d && (!x.group || x.group === p.group)).sort((a, b) => b.pct - a.pct)[0];
  const retailPrice = (s, id, d) => { const p = prod(s, id), pr = s.prices[id]; if (!pr) return null; const a = promoFor(s, p, d); return { price: a ? round10(pr.r * (1 - a.pct / 100)) : pr.r, base: pr.r, promo: a?.name || '' }; };
  const tier = (s, total) => s.settings.tiers.filter(t => total >= t.from).sort((a, b) => b.pct - a.pct)[0]?.pct || 0;
  // Shartnomaviy narx birinchi o‘rinda; aks holda hajm va mijoz chegirmasidan kattasi olinadi, ular qo‘shilmaydi.
  const quote = (s, custId, ls) => {
    const c = pick(s.customers, custId, 'Mijozni tanlang');
    for (const l of ls) need(s.prices[l.pid], `${prod(s, l.pid).name}: narx hali tasdiqlanmagan`);
    const base = sum(ls, l => Math.round(l.qty * s.prices[l.pid].w)), t = tier(s, base), pct = Math.max(t, c.discount || 0);
    const out = ls.map(l => { const b = s.prices[l.pid].w, k = c.prices?.[l.pid]; return { pid: l.pid, qty: l.qty, base: b, price: k || round10(b * (1 - pct / 100)), contract: !!k }; });
    return { lines: out, base, pct, by: t >= (c.discount || 0) ? 'hajm' : 'mijoz', total: sum(out, l => Math.round(l.qty * l.price)) };
  };

  /* Qarzlar. Qaytarilgan tovar o‘z hujjatini kamaytiradi, to‘lovlar esa eng eski hujjatdan boshlab yopadi.
     To‘lov muddati jo‘natish yoki qabul paytida hujjatga yozib qo‘yiladi, keyin karta o‘zgarsa ham o‘zgarmaydi. */
  const settle = (docs, credit, today, rnd = Math.round) => {
    const open = []; let left = rnd(credit - sum(docs.filter(d => d.sum < 0), d => d.sum));
    for (const d of docs.sort((a, b) => a.at < b.at ? -1 : 1)) { if (d.sum <= 0) continue; const use = Math.max(0, Math.min(left, d.sum)); left = rnd(left - use); const rest = rnd(d.sum - use); if (rest > 0) open.push({ id: d.id, at: d.at, sum: rest, due: d.due, late: Math.max(0, daysBetween(d.due, today)) }); }
    const adv = Math.max(0, left); return { open, advance: adv, balance: rnd(sum(open, x => x.sum) - adv), overdue: rnd(sum(open.filter(x => x.late > 0), x => x.sum)), late: Math.max(0, ...open.map(x => x.late)) };
  };
  const upTo = (a, d, k = 'at') => (d ? a.filter(x => x[k] && day(x[k]) <= d) : a);
  const rateAt = (s, d) => { let x = s.rates[0]?.rate ?? s.settings.rate; for (const y of s.rates) if (!d || day(y.at) <= d) x = y.rate; return x; };
  const openDocs = (s, kind, id, asOf, f) => upTo(s.openings.filter(x => x.kind === kind && x.party === id), asOf).map(x => ({ id: x.id, at: x.at, sum: x[f], due: x.due }));
  const custDebt = (s, id, today, asOf) => settle([
    ...openDocs(s, 'mijoz', id, asOf, 'sum'),
    ...upTo(s.sales.filter(x => x.kind === 'u' && x.customerId === id && x.status === 'jonatildi'), asOf, 'shipAt').map(x => ({ id: x.id, at: x.shipAt, sum: x.total - sum(upTo(s.returns.filter(r => r.saleId === x.id), asOf), r => r.total), due: addDays(day(x.shipAt), x.payDays ?? s.customers[id].payDays ?? 0) })),
  ], sum(upTo(s.payIn.filter(x => x.customerId === id), asOf), x => x.sum), today);
  // Dollarli yetkazib beruvchi qarzi dollarda yuritiladi, so‘mdagi qiymati kun kursi bilan olinadi.
  const suppDebt = (s, id, today, asOf) => {
    const usd = s.suppliers[id].currency === 'USD', k = usd ? rateAt(s, asOf) : 1, x = settle([
      ...openDocs(s, 'taminotchi', id, asOf, 'cur'),
      ...upTo(s.orders.filter(o => o.supplierId === id && o.status === 'qabul'), asOf, 'gotAt').map(o => ({ id: o.id, at: o.gotAt, sum: r2(o.payableCur - sum(upTo(s.poReturns.filter(r => r.poId === o.id), asOf), r => r.cur)), due: addDays(day(o.gotAt), o.payDays ?? s.suppliers[id].payDays ?? 0) })),
    ], r2(sum(upTo(s.payOut.filter(p => p.supplierId === id), asOf), p => p.cur)), today, usd ? r2 : Math.round), v = n => Math.round(n * k);
    return { usd, rate: k, balanceCur: x.balance, late: x.late, open: x.open.map(o => ({ ...o, cur: o.sum, sum: v(o.sum) })), advance: v(x.advance), balance: v(x.balance), overdue: v(x.overdue) };
  };

  /* Zaxira tahlili: band qilingani ayrilgan qoldiq, yo‘ldagi tovar va oxirgi 30 kunlik sotuv tezligi. */
  const soldPerDay = (s, today) => { const from = addDays(today, -29), m = {}; for (const x of s.sales) if (x.shipAt && day(x.shipAt) >= from) for (const l of x.lines) m[l.pid] = (m[l.pid] || 0) + l.qty; for (const x of s.returns) if (day(x.at) >= from) for (const l of x.lines) m[l.pid] = (m[l.pid] || 0) - l.qty; for (const k in m) m[k] = Math.max(0, m[k] / 30); return m; };
  const reorder = (s, today) => { const speed = soldPerDay(s, today); return Object.values(s.products).filter(p => !p.off).map(p => {
    const way = r3(sum(s.orders.filter(o => ['yangi', 'tasdiq'].includes(o.status)), o => sum(o.lines.filter(l => l.pid === p.id), l => l.qty))), have = r3(qty(s, p.id) - reserved(s, p.id)), v = speed[p.id] || 0, lead = s.suppliers[p.supplierId]?.leadDays || 0;
    return { p, have, way, speed: v, cover: v ? Math.floor(Math.max(0, have) / v) : null, need: have + way < p.min ? Math.ceil(Math.max(p.min * 2, p.min + v * (lead + 30)) - have - way) : 0 };
  }).filter(x => x.have < x.p.min).sort((a, b) => a.have / (a.p.min || 1) - b.have / (b.p.min || 1)); };
  const lastSale = (s, asOf) => { const m = {}; for (const x of s.sales) if (x.shipAt && (!asOf || day(x.shipAt) <= asOf)) for (const l of x.lines) if (!m[l.pid] || m[l.pid] < x.shipAt) m[l.pid] = x.shipAt; return m; };
  // Istalgan kun oxiridagi qoldiq va qiymat, harakat hujjatlaridan qayta yig‘iladi.
  const stockAt = (s, d) => { const o = {}; for (const m of s.moves) if (day(m.at) <= d) for (const l of m.lines) { const x = o[l.pid] ||= { main: 0, shop: 0, v: 0, inn: '' }; x[l.wh] = r3(x[l.wh] + l.q); x.v += l.v; if (['kirim', 'boshlangich'].includes(m.type)) x.inn = m.at; if (!x.first) x.first = m.at; } return o; };
  // Kam aylanadigan: uzoq sotilmagan. Eskirgan: oxirgi kirimdan beri uzoq turgan yoki sertifikati tugagan.
  const slow = (s, today) => { const ls = lastSale(s, today), at = stockAt(s, today);
    return Object.entries(at).map(([id, x]) => ({ p: s.products[id], qty: r3(x.main + x.shop), v: x.v, days: daysBetween(day(ls[id] || x.first), today), age: daysBetween(day(x.inn || x.first), today), never: !ls[id] })).filter(x => x.qty > 0).map(x => ({ ...x, slow: x.days >= s.settings.slowDays, old: x.age >= s.settings.oldDays || (!!x.p.certTo && x.p.certTo < today) })).filter(x => x.slow || x.old).sort((a, b) => b.days - a.days); };
  const quarter = d => `${d.slice(0, 4)}-${Math.ceil(+d.slice(5, 7) / 3)}`;
  const countDue = (s, today) => Object.keys(WH).filter(w => Object.keys(s.stock).length && !s.counts.some(c => c.wh === w && daysBetween(day(c.at), today) <= 31));
  // Oylik hisobot muddati: oy tugagach 5 ish kuni (dushanba-juma).
  const signBy = m => { let d = addDays(m + '-28', 4).slice(0, 8) + '01', n = 0; for (;;) { const w = new Date(d + 'T00:00:00Z').getUTCDay(); if (w && w < 6 && ++n === 5) return d; d = addDays(d, 1); } };
  const priceHistory = (s, pid) => s.orders.filter(o => o.status === 'qabul').flatMap(o => o.lines.filter(l => l.pid === pid).map(l => ({ at: o.gotAt, orderId: o.id, supplierId: o.supplierId, price: l.price, currency: o.currency, rate: o.rate, landed: l.landed })));

  const takeCash = (s, m, v) => { if (m === 'naqd') need(s.cash >= v, 'Kassada buncha naqd pul yo‘q'); };
  const meth = m => (Object.hasOwn(METHODS, m || '') ? m : fail('To‘lov turini tanlang'));

  /* Amallar */
  const D = 'direktor', T = 'taminotchi', O = 'omborchi', M = 'menejer', K = 'kassir', B = 'buxgalter';
  const OPS = {};
  const op = (type, roles, label, run) => { OPS[type] = { roles, label, run }; };

  const cleanProduct = (s, p, id) => {
    const o = { sku: text(p.sku, 40), barcode: text(p.barcode, 20), name: text(p.name, 120), group: p.group, unit: p.unit, format: text(p.format, 40), density: text(p.density, 12), maker: text(p.maker, 80), mxik: text(p.mxik, 17), cert: text(p.cert, 60), certTo: text(p.certTo, 10), min: num(p.min || 0, 'Minimal zaxira noto‘g‘ri'), minShop: num(p.minShop || 0, 'Do‘kon minimali noto‘g‘ri'), supplierId: Object.hasOwn(s.suppliers, p.supplierId || '') ? p.supplierId : '', off: !!p.off };
    need(o.name, 'Tovar nomini yozing'); need(o.sku, `${o.name}: artikul (SKU) yozing`);
    need(GROUPS.includes(o.group), `${o.name}: tovar guruhi noto‘g‘ri`); need(UNITS.includes(o.unit), `${o.name}: o‘lchov birligi noto‘g‘ri`);
    need(!o.certTo || okDate(o.certTo), 'Sertifikat muddati noto‘g‘ri'); need(!o.mxik || /^\d{17}$/.test(o.mxik), `${o.name}: MXIK kodi 17 ta raqam bo‘lsin`);
    for (const x of Object.values(s.products)) if (x.id !== id) { need(x.sku.toLowerCase() !== o.sku.toLowerCase(), `${o.sku} artikuli band`); need(!o.barcode || x.barcode !== o.barcode, `${o.barcode} shtrix-kodi band`); need(key(x.name) !== key(o.name) || key(x.format) !== key(o.format), `“${o.name}” nomli tovar bor (${x.sku})`); }
    return o;
  };
  op('product.save', [D, T, B], 'Tovar kartasi saqlandi', (s, p) => {
    if (p.id) prod(s, p.id); const o = cleanProduct(s, p, p.id); need(!p.id || !s.stock[p.id] || s.products[p.id].unit === o.unit, 'Harakati bor tovarning o‘lchov birligi o‘zgarmaydi. Yangi karta oching'); const id = p.id || next(s, 'T');
    s.products[id] = { ...o, id }; return id;
  });
  op('product.import', [D, B], 'Tovarlar ro‘yxati yuklandi', (s, p, c) => {
    need(Array.isArray(p.rows) && p.rows.length && p.rows.length <= 5000, 'Ro‘yxat bo‘sh yoki juda katta');
    const seen = new Set(), bars = new Set(), names = new Set();
    const rows = p.rows.map((r, i) => {
      const o = cleanProduct(s, r), at = `${i + 1}-qator`;
      need(!seen.has(o.sku.toLowerCase()), `${at}: ${o.sku} takrorlangan`); seen.add(o.sku.toLowerCase());
      need(!o.barcode || !bars.has(o.barcode), `${at}: ${o.barcode} shtrix-kodi takrorlangan`); bars.add(o.barcode);
      const nk = key(o.name) + '|' + key(o.format); need(!names.has(nk), `${at}: “${o.name}” takrorlangan`); names.add(nk);
      const main = num(r.main || 0, `${at}: ombor qoldig‘i noto‘g‘ri`), shop = num(r.shop || 0, `${at}: do‘kon qoldig‘i noto‘g‘ri`), cst = num(r.cost || 0, `${at}: tannarx noto‘g‘ri`);
      need(!whole(o.unit) || (Number.isInteger(main) && Number.isInteger(shop)), `${at}: qoldiq butun son bo‘lsin`);
      need(!(main + shop) || cst > 0, `${at}: qoldiq bor, tannarxni ham yozing`);
      return { o, main, shop, cst };
    });
    const ls = [];
    for (const r of rows) { const id = next(s, 'T'); s.products[id] = { ...r.o, id }; if (r.main) ls.push(stockIn(s, id, 'main', r.main, Math.round(r.main * r.cst))); if (r.shop) ls.push(stockIn(s, id, 'shop', r.shop, Math.round(r.shop * r.cst))); }
    if (ls.length) move(s, c, 'boshlangich', ls); return rows.length;
  });
  const stir = v => { const x = text(v, 14); need(!x || /^\d{9}(\d{5})?$/.test(x), 'STIR 9 ta (JShShIR 14 ta) raqamdan iborat bo‘lsin'); return x; };
  const unique = (all, o, id) => { for (const x of Object.values(all)) if (x.id !== id) { need(key(x.name) !== key(o.name), `“${o.name}” ro‘yxatda bor`); need(!o.stir || x.stir !== o.stir, `Bu STIR ${x.name}ga yozilgan`); } };
  op('supplier.save', [D, T], 'Yetkazib beruvchi saqlandi', (s, p) => {
    if (p.id) pick(s.suppliers, p.id, 'Yetkazib beruvchi topilmadi');
    const o = { name: text(p.name), stir: stir(p.stir), phone: text(p.phone, 40), contract: text(p.contract), terms: text(p.terms, 400), payDays: num(p.payDays || 0, 'To‘lov muddati noto‘g‘ri'), leadDays: num(p.leadDays || 0, 'Yetkazish muddati noto‘g‘ri'), currency: p.currency === 'USD' ? 'USD' : 'UZS', vat: num(p.vat || 0, 'QQS stavkasi noto‘g‘ri') };
    need(o.name, 'Nomini yozing'); need([0, 6, 12].includes(o.vat), 'QQS stavkasi 0, 6 yoki 12 bo‘ladi'); unique(s.suppliers, o, p.id);
    need(!p.id || s.suppliers[p.id].currency === o.currency || !(s.orders.some(x => x.supplierId === p.id) || s.payOut.some(x => x.supplierId === p.id) || s.openings.some(x => x.party === p.id)), 'Hujjati bor yetkazib beruvchining valyutasi o‘zgarmaydi'); const id = p.id || next(s, 'Y', 3); s.suppliers[id] = { ...o, id }; return id;
  });
  op('customer.save', [D, M], 'Mijoz kartasi saqlandi', (s, p, c) => {
    const old = p.id ? pick(s.customers, p.id, 'Mijoz topilmadi') : { creditLimit: 0, discount: 0, prices: {} };
    const o = { name: text(p.name), stir: stir(p.stir), phone: text(p.phone, 40), address: text(p.address), type: CTYPES.includes(p.type) ? p.type : CTYPES[0], payDays: num(p.payDays || 0, 'To‘lov muddati noto‘g‘ri'), creditLimit: num(p.creditLimit ?? old.creditLimit, 'Kredit limiti noto‘g‘ri'), discount: num(p.discount ?? old.discount, 'Chegirma noto‘g‘ri'), prices: {} };
    need(o.name, 'Mijoz nomini yozing'); unique(s.customers, o, p.id); need(o.discount < 100, 'Chegirma 100% dan kichik bo‘lsin');
    for (const [k, v] of Object.entries(p.prices ?? old.prices)) { prod(s, k); o.prices[k] = num(v, 'Shartnomaviy narx noto‘g‘ri', 1); }
    if (c.role !== D) need(o.creditLimit === old.creditLimit && o.discount === old.discount && JSON.stringify(o.prices) === JSON.stringify(old.prices) && (p.id ? o.payDays === old.payDays : o.payDays <= 30), 'Kredit limiti, chegirma, shartnomaviy narx va to‘lov muddatini faqat direktor o‘zgartiradi');
    const id = p.id || next(s, 'M', 3); s.customers[id] = { ...o, id }; return id;
  });

  op('po.create', [D, T], 'Xarid buyurtmasi ochildi', (s, p, c) => {
    const sp = pick(s.suppliers, p.supplierId, 'Yetkazib beruvchini tanlang');
    const ls = lines(s, p.lines).map(l => ({ pid: l.pid, qty: l.qty, price: num(l.price, `${prod(s, l.pid).name}: narx noto‘g‘ri`, 0.0001) }));
    const id = next(s, 'X'); s.orders.push({ id, supplierId: sp.id, currency: sp.currency, rate: sp.currency === 'USD' ? s.settings.rate : 1, lines: ls, status: 'yangi', at: c.at, user: c.user, eta: addDays(day(c.at), sp.leadDays), note: text(p.note) }); return id;
  });
  op('po.approve', [D], 'Xarid tasdiqlandi', (s, p, c) => { const o = find(s.orders, p.id, 'Buyurtma topilmadi'); need(o.status === 'yangi', 'Buyurtma allaqachon ko‘rib chiqilgan'); o.status = 'tasdiq'; o.okAt = c.at; o.okBy = c.user; return o.id; });
  op('po.cancel', [D, T], 'Xarid bekor qilindi', (s, p, c) => { const o = find(s.orders, p.id, 'Buyurtma topilmadi'); need(o.status === 'yangi' || (o.status === 'tasdiq' && c.role === D), 'Bu buyurtmani bekor qilib bo‘lmaydi'); o.status = 'bekor'; return o.id; });
  op('po.receive', [D, O], 'Tovar omborga qabul qilindi', (s, p, c) => {
    const o = find(s.orders, p.id, 'Buyurtma topilmadi'); need(o.status === 'tasdiq', 'Avval direktor tasdiqlashi kerak');
    const transport = num(p.transport || 0, 'Transport xarajati noto‘g‘ri'), customs = num(p.customs || 0, 'Bojxona xarajati noto‘g‘ri');
    const got = o.lines.map(l => {
      const x = (p.lines || []).find(y => y.pid === l.pid) || { got: l.qty, bad: 0 }, pr = prod(s, l.pid), g = num(x.got, `${pr.name}: kelgan soni noto‘g‘ri`), b = num(x.bad || 0, `${pr.name}: nuqsonli soni noto‘g‘ri`);
      need(b <= g, `${pr.name}: nuqsonli soni kelganidan ko‘p`); need(!whole(pr.unit) || (Number.isInteger(g) && Number.isInteger(b)), `${pr.name}: son butun bo‘lsin`);
      return { l, g, b, ok: r3(g - b) };
    });
    const importVat = Math.round(num(p.importVat || 0, 'Import QQS noto‘g‘ri')), usd = o.currency === 'USD', rate = usd ? num(p.rate || s.settings.rate, 'Kurs noto‘g‘ri', 1) : 1, sv = s.suppliers[o.supplierId].vat || 0, offset = s.settings.vat === 12, how = meth(p.method || 'otkazma');
    // Tannarx buyurtma kunidagi emas, qabul kunidagi kurs bilan hisoblanadi.
    for (const x of got) { x.val = Math.round(x.ok * x.l.price * rate); x.vatV = Math.round(x.val * sv / 100); x.cur = usd ? r2(x.ok * x.l.price * (1 + sv / 100)) : x.val + x.vatV; }
    const total = sum(got, x => x.val); need(total > 0, 'Yaroqli tovar qabul qilinmadi'); const paid = Math.round(transport + customs) + importVat; takeCash(s, how, paid);
    // Qo‘shimcha xarajat qiymat ulushi bo‘yicha taqsimlanadi, yaxlitlash qoldig‘i oxirgi satrga tushadi.
    // Chegirib olinmaydigan QQS (6% yoki to‘lovchi emas) tannarxga kiradi, 12% rejimda esa alohida hisobga olinadi.
    const extra = Math.round(transport + customs) + (offset ? 0 : importVat), ok = got.filter(x => x.ok > 0), ls = []; let left = extra, storage = 0;
    ok.forEach((x, i) => { const e = i === ok.length - 1 ? left : Math.round(extra * x.val / total), k = Math.round(x.val * s.settings.storagePct / 100); left -= e; storage += k; const v = x.val + e + k + (offset ? 0 : x.vatV); x.l.landed = v / x.ok; ls.push(stockIn(s, x.l.pid, 'main', x.ok, v)); });
    got.forEach(x => { Object.assign(x.l, { got: x.g, bad: x.b, ok: x.ok, val: x.val, vatV: x.vatV, cur: x.cur }); });
    if (how === 'naqd') s.cash -= paid;
    Object.assign(o, { status: 'qabul', gotAt: c.at, gotBy: c.user, rate, payDays: s.suppliers[o.supplierId].payDays, payable: sum(got, x => x.val + x.vatV), payableCur: usd ? r2(sum(got, x => x.cur)) : sum(got, x => x.cur), goods: total, transport: Math.round(transport), customs: Math.round(customs), importVat, extraMethod: how, vatIn: offset ? importVat + sum(got, x => x.vatV) : 0, storage, quality: text(p.quality) });
    o.moveId = move(s, c, 'kirim', ls, o.id).id; return o.id;
  });
  const poReturned = (s, id, pid) => sum(s.poReturns.filter(r => r.poId === id), r => sum(r.lines.filter(l => l.pid === pid), l => l.qty));
  op('po.return', [D, T, O], 'Tovar yetkazib beruvchiga qaytarildi', (s, p, c) => {
    const o = find(s.orders, p.id, 'Buyurtma topilmadi'); need(o.status === 'qabul', 'Bu buyurtma hali qabul qilinmagan'); const why = text(p.reason); need(why, 'Sababini yozing'); const ls = lines(s, p.lines); has(s, 'main', ls); guard(s, 'main', ls);
    const x = ls.map(l => { const q = o.lines.find(y => y.pid === l.pid) || fail('Bu tovar buyurtmada yo‘q'), was = poReturned(s, o.id, l.pid); need(l.qty <= r3(q.ok - was), `${prod(s, l.pid).name}: ko‘pi bilan ${r3(q.ok - was)} qaytariladi`); return { pid: l.pid, qty: l.qty, val: part(q.val, was, l.qty, q.ok), vatV: part(q.vatV, was, l.qty, q.ok), cur: part(q.cur, was, l.qty, q.ok, o.currency === 'USD' ? r2 : Math.round) }; });
    const out = x.map(l => stockOut(s, l.pid, 'main', l.qty)), offset = o.vatIn > 0, vatIn = offset ? sum(x, l => l.vatV) : 0, credit = sum(x, l => l.val + l.vatV), id = next(s, 'YQ');
    s.poReturns.push({ id, poId: o.id, supplierId: o.supplierId, lines: x, cur: r2(sum(x, l => l.cur)), credit, vatIn, reason: why, at: c.at, user: c.user }); move(s, c, 'beruvchiga', out, id, why);
    // Transport, bojxona va saqlash qaytmaydi: ombordan chiqqan qiymat bilan qaytgan pul farqi yo‘qotishga yoziladi.
    const loss = -sum(out, l => l.v) - (credit - vatIn); if (loss) s.losses.push({ at: c.at, sum: loss, kind: 'Yetkazib beruvchiga qaytarish farqi', ref: id }); return id;
  });
  op('pay.supplier', [D, B], 'Yetkazib beruvchiga to‘lov', (s, p, c) => {
    const sp = pick(s.suppliers, p.supplierId, 'Yetkazib beruvchini tanlang'), usd = sp.currency === 'USD', rate = usd ? num(p.rate || s.settings.rate, 'Kurs noto‘g‘ri', 1) : 1, cur = usd ? r2(num(p.cur, 'Dollardagi summa noto‘g‘ri', 0.01)) : Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), v = Math.round(cur * rate), m = meth(p.method);
    takeCash(s, m, v); if (m === 'naqd') s.cash -= v; const id = next(s, 'CH'); s.payOut.push({ id, supplierId: p.supplierId, sum: v, cur, rate, method: m, at: c.at, user: c.user, note: text(p.note) }); return id;
  });
  // Dastur ishga tushgan kundagi qarz va pul qoldiqlari. Qarz musbat, avans manfiy yoziladi.
  op('opening.save', [D, B], 'Boshlang‘ich qoldiq yozildi', (s, p, c) => {
    const k = p.kind; need(['mijoz', 'taminotchi', 'kassa', 'bank'].includes(k), 'Qoldiq turini tanlang'); const pa = k === 'mijoz' ? pick(s.customers, p.party, 'Mijozni tanlang') : k === 'taminotchi' ? pick(s.suppliers, p.party, 'Yetkazib beruvchini tanlang') : null;
    const usd = pa?.currency === 'USD', cur = usd ? r2(num(p.sum, 'Summa noto‘g‘ri', -1e15)) : Math.round(num(p.sum, 'Summa noto‘g‘ri', k === 'kassa' ? 1 : -1e15)); need(cur, 'Summa noto‘g‘ri'); const due = p.due || day(c.at); need(okDate(due), 'To‘lov muddati noto‘g‘ri');
    const id = next(s, 'BQ', 3), v = usd ? Math.round(cur * s.settings.rate) : cur; if (k === 'kassa') s.cash += v; s.openings.push({ id, kind: k, party: pa?.id || '', sum: v, cur, due, at: c.at, user: c.user }); return id;
  });

  const has = (s, wh, ls) => { for (const l of ls) { const p = prod(s, l.pid), h = st(s, l.pid)[wh]; need(h >= l.qty, `${p.name}: ${WH[wh].toLowerCase()}da ${h} ${p.unit} bor, ${l.qty} kerak`); } };
  const guard = (s, wh, ls, except) => { if (wh === 'main') for (const l of ls) { const p = prod(s, l.pid); need(free(s, l.pid, except) >= l.qty, `${p.name}: ${free(s, l.pid, except)} ${p.unit} bo‘sh, qolgani mijozlarga band qilingan`); } };
  const whs = w => (Object.hasOwn(WH, w || '') ? w : fail('Omborni tanlang'));
  op('stock.transfer', [D, O], 'Tovar ko‘chirildi', (s, p, c) => {
    const from = whs(p.from), to = from === 'main' ? 'shop' : 'main', ls = lines(s, p.lines); has(s, from, ls); guard(s, from, ls);
    const out = ls.flatMap(l => { const x = s.stock[l.pid]; x[from] = r3(x[from] - l.qty); x[to] = r3(x[to] + l.qty); return [{ pid: l.pid, wh: from, q: -l.qty, v: 0 }, { pid: l.pid, wh: to, q: l.qty, v: 0 }]; });
    return move(s, c, 'kochirish', out, '', text(p.note)).id;
  });
  op('stock.writeoff', [D, B, O], 'Tovar hisobdan chiqarildi', (s, p, c) => {
    const wh = whs(p.wh), ls = lines(s, p.lines), why = text(p.reason); need(why, 'Sababini yozing'); has(s, wh, ls); guard(s, wh, ls);
    const out = ls.map(l => stockOut(s, l.pid, wh, l.qty)), m = move(s, c, 'hisobdan', out, '', why);
    s.losses.push({ at: c.at, sum: -sum(out, x => x.v), kind: 'Hisobdan chiqarish', ref: m.id }); return m.id;
  });
  op('stock.count', [D, B, O], 'Inventarizatsiya o‘tkazildi', (s, p, c) => {
    const wh = whs(p.wh); need(Array.isArray(p.lines) && p.lines.length, 'Sanalgan tovarlarni kiriting');
    const seen = new Set(), ls = p.lines.map(l => { const x = prod(s, l.pid), fact = num(l.fact, `${x.name}: sanalgan son noto‘g‘ri`), bad = num(l.bad || 0, `${x.name}: shikastlangan son noto‘g‘ri`); need(!seen.has(l.pid), `${x.name} ikki marta kiritilgan`); seen.add(l.pid); need(bad <= fact, `${x.name}: shikastlangan soni sanalganidan ko‘p`); need(!whole(x.unit) || (Number.isInteger(fact) && Number.isInteger(bad)), `${x.name}: son butun bo‘lsin`); return { pid: l.pid, book: st(s, l.pid)[wh], fact, bad, cost: cost(s, l.pid) }; });
    for (const l of ls) need(l.cost > 0 || l.fact <= l.book, `${prod(s, l.pid).name}: tannarxi yo‘q, avval kirim qiling`);
    const out = []; let short = 0, plus = 0, bad = 0;
    for (const l of ls) { l.diff = r3(l.fact - l.book); l.v = 0;
      if (l.diff > 0) { const x = stockIn(s, l.pid, wh, l.diff, Math.round(l.diff * l.cost)); out.push(x); plus += x.v; l.v = x.v; }
      if (l.diff < 0) { const x = stockOut(s, l.pid, wh, -l.diff); out.push(x); short -= x.v; l.v = x.v; }
      if (l.bad) { const x = stockOut(s, l.pid, wh, l.bad); out.push(x); bad -= x.v; l.badV = x.v; } }
    const id = next(s, 'IN'); s.counts.push({ id, wh, at: c.at, user: c.user, lines: ls, short, plus, bad, note: text(p.note) });
    if (out.length) move(s, c, 'inventar', out, id);
    if (short) s.losses.push({ at: c.at, sum: short, kind: 'Inventar kamomadi', ref: id }); if (plus) s.losses.push({ at: c.at, sum: -plus, kind: 'Inventar ortiqchasi', ref: id }); if (bad) s.losses.push({ at: c.at, sum: bad, kind: 'Shikastlangan tovar', ref: id });
    return id;
  });
  op('climate.add', [D, O], 'Saqlash sharoiti yozildi', (s, p, c) => { const wh = whs(p.wh), t = num(p.temp, 'Harorat noto‘g‘ri', -40), h = num(p.hum, 'Namlik noto‘g‘ri'); need(t <= 60 && h <= 100, 'Qiymat chegaradan tashqarida'); s.climate.push({ wh, temp: t, hum: h, at: c.at, user: c.user }); return WH[wh]; });
  const climateBad = (s, x) => x.temp < s.settings.tempMin || x.temp > s.settings.tempMax || x.hum < s.settings.humMin || x.hum > s.settings.humMax;

  op('order.create', [D, M], 'Ulgurji buyurtma ochildi', (s, p, c) => {
    const q = quote(s, p.customerId, lines(s, p.lines)), id = next(s, 'U');
    s.sales.push({ id, kind: 'u', customerId: p.customerId, lines: q.lines.map(l => ({ pid: l.pid, qty: l.qty, base: l.base, price: l.price })), total: q.total, pct: q.pct, status: 'yangi', at: c.at, user: c.user, delivery: p.delivery === 'yetkazish' ? 'yetkazish' : 'olib ketish', note: text(p.note) }); return id;
  });
  const ord = (s, id) => { const o = find(s.sales, id, 'Buyurtma topilmadi'); need(o.kind === 'u', 'Bu ulgurji buyurtma emas'); return o; };
  op('order.confirm', [D, M], 'Shartnoma tasdiqlandi, tovar band qilindi', (s, p, c) => {
    const o = ord(s, p.id); need(o.status === 'yangi', 'Buyurtma holati mos emas'); const n = text(p.contract, 60); need(n, 'Shartnoma yoki spetsifikatsiya raqamini yozing');
    guard(s, 'main', o.lines);
    if (c.role !== D) for (const l of o.lines) need(l.price / (1 + s.settings.vat / 100) >= cost(s, l.pid), `${prod(s, l.pid).name}: narx juda past, direktor tasdiqlashi kerak`);
    o.status = 'tasdiq'; o.contract = n; o.okAt = c.at; return o.id;
  });
  op('order.cancel', [D, M], 'Buyurtma bekor qilindi', (s, p) => { const o = ord(s, p.id); need(['yangi', 'tasdiq'].includes(o.status), 'Jo‘natilgan buyurtma bekor qilinmaydi, qaytarish qiling'); o.status = 'bekor'; return o.id; });
  op('order.ship', [D, M, O], 'Tovar jo‘natildi', (s, p, c) => {
    const o = ord(s, p.id); need(o.status === 'tasdiq', 'Avval shartnomani tasdiqlang');
    const esf = text(p.esf, 60), proxy = text(p.proxy, 60); need(esf, 'ESF raqamini yozing'); need(proxy || o.delivery === 'yetkazish', 'Ishonchnoma raqamini yozing');
    has(s, 'main', o.lines); guard(s, 'main', o.lines, o.id);
    const cu = s.customers[o.customerId], d = custDebt(s, o.customerId, day(c.at)), after = d.balance + o.total;
    if (!(p.override && c.role === D)) { need(after <= cu.creditLimit, `Kredit limiti yetmaydi: qarz ${fmt(after)} bo‘ladi, limit ${fmt(cu.creditLimit)}. To‘lov qabul qiling yoki direktor ruxsat bersin`); need(!d.overdue, `${cu.name}ning ${fmt(d.overdue)} muddati o‘tgan qarzi bor. Avval to‘lov qabul qiling yoki direktor ruxsat bersin`); }
    const out = o.lines.map(l => { const x = stockOut(s, l.pid, 'main', l.qty); l.cogs = -x.v; l.net = netOf(Math.round(l.qty * l.price), s.settings.vat); return x; });
    Object.assign(o, { vat: s.settings.vat, payDays: cu.payDays, status: 'jonatildi', shipAt: c.at, shipBy: c.user, esf, proxy, override: !!(p.override && c.role === D) }); move(s, c, 'sotuv', out, o.id); return o.id;
  });
  op('pay.customer', [D, M, K, B], 'Mijozdan to‘lov olindi', (s, p, c) => { pick(s.customers, p.customerId, 'Mijozni tanlang'); const v = Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), m = meth(p.method); if (m === 'naqd') s.cash += v; const id = next(s, 'KR'); s.payIn.push({ id, customerId: p.customerId, sum: v, method: m, at: c.at, user: c.user, note: text(p.note) }); return id; });

  op('pay.back', [D, B], 'Mijozga avans qaytarildi', (s, p, c) => { pick(s.customers, p.customerId, 'Mijozni tanlang'); const v = Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), m = meth(p.method), adv = -custDebt(s, p.customerId, day(c.at)).balance; need(v <= adv, `Mijozning avansi ${fmt(Math.max(0, adv))}, undan ko‘p qaytarib bo‘lmaydi`); takeCash(s, m, v); if (m === 'naqd') s.cash -= v; const id = next(s, 'KQ'); s.payIn.push({ id, customerId: p.customerId, sum: -v, method: m, at: c.at, user: c.user, note: text(p.note) }); return id; });

  op('sale.retail', [D, K], 'Chakana sotuv', (s, p, c) => {
    const m = meth(p.method), ch = Object.hasOwn(CHANNELS, p.channel || '') ? p.channel : 'dokon', ls = lines(s, p.lines), d = day(c.at);
    const pr = ls.map(l => retailPrice(s, l.pid, d) || fail(`${prod(s, l.pid).name}: narx hali tasdiqlanmagan`)); has(s, 'shop', ls);
    const total = sum(ls, (l) => Math.round(l.qty * pr[ls.indexOf(l)].price));
    if (p.expect != null) need(p.expect === total, 'Narx o‘zgargan, savatni qayta tekshiring');
    const id = next(s, 'C', 5), out = [], sl = ls.map((l, i) => { const x = stockOut(s, l.pid, 'shop', l.qty); out.push(x); return { pid: l.pid, qty: l.qty, base: pr[i].base, price: pr[i].price, promo: pr[i].promo, net: netOf(Math.round(l.qty * pr[i].price), s.settings.vat), cogs: -x.v }; });
    s.sales.push({ id, kind: 'c', vat: s.settings.vat, channel: ch, method: m, fiscal: text(p.fiscal, 40), lines: sl, total, status: 'jonatildi', at: c.at, shipAt: c.at, user: c.user }); move(s, c, 'sotuv', out, id); if (m === 'naqd') s.cash += total; return id;
  });
  const returned = (s, saleId, pid) => sum(s.returns.filter(r => r.saleId === saleId), r => sum(r.lines.filter(l => l.pid === pid), l => l.qty));
  op('sale.return', [D, K, M], 'Tovar qaytarildi', (s, p, c) => {
    const o = find(s.sales, p.saleId, 'Sotuv topilmadi'); need(o.status === 'jonatildi', 'Bu sotuv hali yakunlanmagan');
    const why = text(p.reason); need(why, 'Qaytarish sababini yozing'); const age = daysBetween(day(o.shipAt), day(c.at));
    const ls = lines(s, p.lines).map(l => { const x = o.lines.find(y => y.pid === l.pid) || fail('Bu tovar sotuvda yo‘q'), was = returned(s, o.id, l.pid), left = r3(x.qty - was); need(l.qty <= left, `${prod(s, l.pid).name}: ko‘pi bilan ${left} qaytariladi`);
      const max = l.bad ? s.settings.badDays : s.settings.returnDays; need(age <= max || c.role === D, `${l.bad ? 'Nuqsonli' : 'Yaroqli'} tovarni qaytarish muddati (${max} kun) o‘tgan. Direktor ruxsati kerak`);
      return { pid: l.pid, qty: l.qty, bad: !!l.bad, sum: part(Math.round(x.qty * x.price), was, l.qty, x.qty), net: part(x.net, was, l.qty, x.qty), cogs: part(x.cogs, was, l.qty, x.qty) }; });
    const total = sum(ls, l => l.sum); if (o.kind === 'c') { takeCash(s, o.method, total); if (o.method === 'naqd') s.cash -= total; }
    const id = next(s, 'Q'), wh = o.kind === 'c' ? 'shop' : 'main', good = ls.filter(l => !l.bad).map(l => stockIn(s, l.pid, wh, l.qty, l.cogs)), bad = sum(ls.filter(l => l.bad), l => l.cogs);
    s.returns.push({ id, saleId: o.id, kind: o.kind, customerId: o.customerId || '', method: o.method || '', lines: ls, total, reason: why, at: c.at, user: c.user });
    if (good.length) move(s, c, 'qaytarish', good, id, why); if (bad) s.losses.push({ at: c.at, sum: bad, kind: 'Nuqsonli qaytgan tovar', ref: id }); return id;
  });
  const shift = s => { const from = s.closes.at(-1)?.at || '', f = a => a.filter(x => x.at > from), sl = f(s.sales.filter(x => x.kind === 'c')), by = m => sum(sl.filter(x => x.method === m), x => x.total), rt = f(s.returns.filter(x => x.kind === 'c')); const cashIn = sum(f(s.payIn).filter(x => x.method === 'naqd'), x => x.sum) + sum(f(s.openings).filter(x => x.kind === 'kassa'), x => x.sum), cashOut = sum(s.orders.filter(x => x.gotAt > from && x.extraMethod === 'naqd'), x => x.transport + x.customs + x.importVat) + sum(f(s.payOut).filter(x => x.method === 'naqd'), x => x.sum) + sum(f(s.expenses).filter(x => x.method === 'naqd'), x => x.sum), refunds = sum(rt.filter(x => x.method === 'naqd'), x => x.total);
    return { from, count: sl.length, naqd: by('naqd'), karta: by('karta'), otkazma: by('otkazma'), refunds, cashIn, cashOut, expected: s.cash, open: s.cash - by('naqd') - cashIn + cashOut + refunds }; };
  op('cash.close', [D, K], 'Kunlik kassa yopildi', (s, p, c) => { const counted = Math.round(num(p.counted, 'Sanalgan naqd pulni yozing')), handed = Math.round(num(p.handed || 0, 'Topshirilgan summa noto‘g‘ri')); need(handed <= counted, 'Topshirilgan summa sanalganidan ko‘p'); const x = shift(s), id = next(s, 'KS'); const diff = counted - x.expected; s.closes.push({ id, ...x, counted, handed, diff, at: c.at, user: c.user, note: text(p.note) }); s.cash = counted - handed; if (diff) s.losses.push({ at: c.at, sum: -diff, kind: diff < 0 ? 'Kassa kamomadi' : 'Kassa ortiqchasi', ref: id }); return id; });
  op('expense.add', [D, B], 'Xarajat yozildi', (s, p, c) => { need(EXPENSES.includes(p.cat) || p.cat === VATPAY, 'Xarajat turini tanlang'); const v = Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), m = meth(p.method); takeCash(s, m, v); if (m === 'naqd') s.cash -= v; const id = next(s, 'XR'); s.expenses.push({ id, cat: p.cat, sum: v, method: m, note: text(p.note), at: c.at, user: c.user }); return id; });

  op('price.approve', [D], 'Prays-list tasdiqlandi', (s, p, c) => { const no = text(p.order, 40); need(no, 'Buyruq raqamini yozing'); const e = Object.entries(p.prices || {}); need(e.length, 'Tovar tanlanmagan'); const ok = e.map(([id, x]) => { const n = prod(s, id).name, w = num(x.w, `${n}: ulgurji narx noto‘g‘ri`, 1), r = num(x.r, `${n}: chakana narx noto‘g‘ri`, 1); need(r >= w, `${n}: chakana narx ulgurjidan past`); return [id, { w, r, cost: cost(s, id), rate: s.settings.rate, vat: s.settings.vat, order: no, at: c.at }]; }); for (const [id, x] of ok) s.prices[id] = x; s.priceOrders.push({ no, at: c.at, user: c.user, n: ok.length }); return no; });
  op('promo.save', [D, M], 'Aksiya taklif qilindi', (s, p, c) => { const o = { name: text(p.name, 80), pct: num(p.pct, 'Chegirma noto‘g‘ri', 1), from: text(p.from, 10), to: text(p.to, 10), group: GROUPS.includes(p.group) ? p.group : '' }; need(o.name, 'Aksiya nomini yozing'); need(o.pct <= 70, 'Chegirma 70% dan oshmasin'); need(okDate(o.from) && okDate(o.to) && o.from <= o.to, 'Sanalarni to‘g‘ri kiriting'); const id = next(s, 'A', 3); s.promos.push({ id, ...o, status: 'kutmoqda', at: c.at, user: c.user }); return id; });
  op('promo.approve', [D], 'Aksiya tasdiqlandi', (s, p) => { const o = find(s.promos, p.id, 'Aksiya topilmadi'); need(o.status === 'kutmoqda', 'Aksiya ko‘rib chiqilgan'); o.status = 'faol'; return o.id; });
  op('promo.stop', [D], 'Aksiya to‘xtatildi', (s, p) => { const o = find(s.promos, p.id, 'Aksiya topilmadi'); o.status = 'toxtatildi'; return o.id; });
  op('rate.set', [D, B], 'Valyuta kursi yangilandi', (s, p, c) => { const v = num(p.rate, 'Kurs noto‘g‘ri', 1); if (!s.rates.length) s.rates.push({ at: '2000-01-01T00:00:00.000Z', rate: s.settings.rate }); s.rates.push({ at: c.at, rate: v }); s.settings.rate = v; return String(s.settings.rate); });
  op('settings.save', [D], 'Sozlamalar saqlandi', (s, p) => {
    const o = { ...s.settings }; for (const k of ['company', 'stir', 'address', 'director', 'accountant']) if (k in p) o[k] = text(p[k]);
    for (const k of ['vat', 'storagePct', 'returnDays', 'badDays', 'oldDays', 'reviewPct', 'slowDays', 'tempMin', 'tempMax', 'humMin', 'humMax', 'kpiMargin', 'kpiTurn', 'kpiOverdue']) if (k in p) o[k] = num(p[k], 'Sozlamadagi son noto‘g‘ri');
    for (const k of ['markW', 'markR']) if (p[k]) o[k] = Object.fromEntries(GROUPS.map(g => [g, num(p[k][g], `${g}: ustama noto‘g‘ri`)]));
    if (p.tiers) o.tiers = p.tiers.map(t => ({ from: num(t.from, 'Pog‘ona summasi noto‘g‘ri'), pct: num(t.pct, 'Pog‘ona foizi noto‘g‘ri') })).sort((a, b) => a.from - b.from);
    need([0, 6, 12].includes(o.vat), 'QQS stavkasi 0, 6 yoki 12 bo‘ladi'); need(o.tiers.every(t => t.pct < 100), 'Chegirma 100% dan kichik bo‘lsin'); need(o.tempMin < o.tempMax && o.humMin < o.humMax, 'Harorat yoki namlik chegarasi noto‘g‘ri'); s.settings = o; return '';
  });

  op('slow.review', [D, T, O], 'Choraklik tovar tahlili yozildi', (s, p, c) => { const d = day(c.at), q = quarter(d); need(!s.reviews.some(x => x.quarter === q), `${q.slice(5)}-chorak tahlili allaqachon yozilgan`); const ls = (p.lines || []).map(l => { const x = prod(s, l.pid); need(DECISIONS.includes(l.decision), `${x.name}: qarorni tanlang`); return { pid: x.id, decision: l.decision, qty: qty(s, x.id) }; }), id = next(s, 'KT', 3); s.reviews.push({ id, quarter: q, lines: ls, note: text(p.note), at: c.at, user: c.user }); return id; });
  op('report.sign', [D, B], 'Oylik hisobot topshirildi', (s, p, c) => { const m = text(p.month, 7), d = day(c.at); need(/^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m < d.slice(0, 7), 'Faqat tugagan oy hisoboti topshiriladi'); need(!s.signs.some(x => x.month === m), 'Bu oy hisoboti topshirilgan'); const to = addDays(addDays(m + '-28', 4).slice(0, 8) + '01', -1), r = report(s, m + '-01', to), due = signBy(m); s.signs.push({ month: m, at: c.at, user: c.user, due, late: Math.max(0, daysBetween(due, d)), revenue: r.revenue, gross: r.gross, net: r.net, close: r.close, debt: r.debt, owed: r.owed }); return m; });

  const can = (role, type) => !!OPS[type]?.roles.includes(role);
  const apply = (s, type, p, c) => { need(Object.hasOwn(OPS, type), 'Noma’lum amal'); need(can(c.role, type), `Bu amal uchun ruxsat yo‘q (${ROLES[c.role] || c.role})`); const ref = OPS[type].run(s, p || {}, c); s.audit.push({ at: c.at, user: c.user, role: c.role, type, ref: String(ref ?? '') }); return ref; };

  /* Hisobot: from..to kunlari kiradi. */
  const stockValueAt = (s, d) => sum(s.moves.filter(m => day(m.at) <= d), m => sum(m.lines, l => l.v));
  const report = (s, from, to) => {
    const inn = at => { const d = day(at); return d >= from && d <= to; }, rows = [];
    for (const x of s.sales) if (x.shipAt && inn(x.shipAt)) for (const l of x.lines) rows.push({ doc: x.id, at: x.shipAt, kind: x.kind, channel: x.channel || '', customerId: x.customerId || '', user: x.user, pid: l.pid, qty: l.qty, total: Math.round(l.qty * l.price), sum: l.net, cogs: l.cogs });
    for (const x of s.returns) if (inn(x.at)) for (const l of x.lines) { const o = s.sales.find(y => y.id === x.saleId); rows.push({ doc: x.id, at: x.at, kind: x.kind, channel: o.channel || '', customerId: x.customerId, user: o.user, pid: l.pid, qty: -l.qty, total: -l.sum, sum: -l.net, cogs: -l.cogs }); }
    const by = key => { const m = {}; for (const r of rows) { const k = key(r); if (k === '') continue; const o = m[k] ||= { key: k, sum: 0, cogs: 0 }; o.sum += r.sum; o.cogs += r.cogs; } return Object.values(m).sort((a, b) => b.sum - a.sum); };
    const revenue = sum(rows, r => r.sum), cogs = sum(rows, r => r.cogs), gross = revenue - cogs, prev = addDays(from, -1), per = (a, k = 'at') => a.filter(x => x[k] && inn(x[k]));
    const ex = EXPENSES.map(k => ({ key: k, sum: sum(s.expenses.filter(x => x.cat === k && inn(x.at)), x => x.sum) })).filter(x => x.sum), lk = {}; for (const l of s.losses) if (inn(l.at)) lk[l.kind] = (lk[l.kind] || 0) + l.sum;
    const losses = Object.entries(lk).map(([key, v]) => ({ key, sum: v })), opex = sum(ex, x => x.sum), loss = sum(losses, x => x.sum);
    // Tannarxga qo‘shilgan saqlash xarajati ijara va ish haqi ichida allaqachon bor, ikki marta ayrilmasligi uchun qaytariladi.
    const absorbed = sum(per(s.orders, 'gotAt'), o => o.storage);
    // Kurs farqi: dollarli qarzning so‘mdagi o‘zgarishidan xarid va to‘lovlar ta’siri chiqarib tashlangani.
    const fx = sum(Object.values(s.suppliers).filter(x => x.currency === 'USD'), y => { const f = a => a.filter(x => x.supplierId === y.id); return suppDebt(s, y.id, to, to).balance - suppDebt(s, y.id, prev, prev).balance - sum(f(per(s.orders, 'gotAt')), x => x.payable) + sum(f(per(s.payOut)), x => x.sum) + sum(f(per(s.poReturns)), x => x.credit) - sum(per(s.openings).filter(x => x.party === y.id), x => x.sum); });
    const vatOut = sum(rows, r => r.total - r.sum), vatIn = sum(per(s.orders, 'gotAt'), o => o.vatIn) - sum(per(s.poReturns), x => x.vatIn), vatPaid = sum(per(s.expenses).filter(x => x.cat === VATPAY), x => x.sum);
    const open = stockValueAt(s, prev), close = stockValueAt(s, to), n = daysBetween(from, to) + 1;
    const deb = Object.values(s.customers).map(c => ({ c, ...custDebt(s, c.id, to, to) })).filter(x => x.balance), kred = Object.values(s.suppliers).map(c => ({ c, ...suppDebt(s, c.id, to, to) })).filter(x => x.balance);
    const debt = sum(deb, x => Math.max(0, x.balance)), overdue = sum(deb, x => x.overdue);
    return { from, to, days: n, rows, revenue, cogs, gross, margin: revenue ? 100 * gross / revenue : 0, u: sum(rows.filter(r => r.kind === 'u'), r => r.sum), c: sum(rows.filter(r => r.kind === 'c'), r => r.sum), byGroup: by(r => s.products[r.pid].group), byCustomer: by(r => r.customerId), byChannel: by(r => r.channel), byProduct: by(r => r.pid), byUser: by(r => r.user), absorbed, fx, vatOut, vatIn, vatPaid, vat: vatOut - vatIn, expenses: ex, losses, opex, loss, net: gross - opex - loss + absorbed - fx, open, close, turn: cogs > 0 ? (open + close) / 2 / (cogs / n) : null, purchases: sum(s.orders.filter(o => o.gotAt && inn(o.gotAt)), o => o.payable - o.vatIn + o.importVat + o.transport + o.customs) - sum(per(s.poReturns), x => x.credit - x.vatIn), deb, kred, debt, overdue, owed: sum(kred, x => Math.max(0, x.balance)), overduePct: debt ? 100 * overdue / debt : 0 };
  };

  /* Butun hisobning isboti: mulk = qarz + kapital. Har bir so‘m ikki tomonda ham chiqishi shart, farq doim 0. */
  const balance = (s, today) => {
    const nc = (a, f = x => x.sum) => sum(a.filter(x => x.method !== 'naqd'), f), r = report(s, '1990-01-01', '2999-12-31'), op = k => sum(s.openings.filter(x => x.kind === k), x => x.sum), got = s.orders.filter(o => o.gotAt);
    const stock = sum(Object.values(s.stock), x => x.v), bank = op('bank') + nc(s.payIn) + nc(s.sales.filter(x => x.kind === 'c'), x => x.total) - nc(s.returns.filter(x => x.kind === 'c'), x => x.total) - nc(s.payOut) - nc(s.expenses) - sum(got.filter(o => o.extraMethod !== 'naqd'), o => o.transport + o.customs + (o.importVat || 0)) + sum(s.closes, x => x.handed);
    const cd = Object.keys(s.customers).map(id => custDebt(s, id, today).balance), sd = Object.keys(s.suppliers).map(id => suppDebt(s, id, today).balance), pos = a => sum(a.filter(x => x > 0)), neg = a => -sum(a.filter(x => x < 0)), vat = r.vat - r.vatPaid;
    const start = sum(s.moves.filter(m => m.type === 'boshlangich'), m => sum(m.lines, l => l.v)) + op('kassa') + op('bank') + op('mijoz') - op('taminotchi'), profit = r.net;
    const assets = { stock, cash: s.cash, bank, debt: pos(cd), prepaid: neg(sd), vat: Math.max(0, -vat) }, liab = { owed: pos(sd), advance: neg(cd), vat: Math.max(0, vat) };
    const a = sum(Object.values(assets)), l = sum(Object.values(liab)); return { assets, liab, start, profit, total: a, diff: Math.round(a - l - start - profit), ledger: stock - stockValueAt(s, '2999-12-31') };
  };

  const COST_ROLES = [D, B, T];
  // Tannarxni ko‘rmaydigan rollarga server uni umuman yubormaydi.
  const redact = (s, role) => {
    if (COST_ROLES.includes(role)) return s;
    const o = { ...s, stock: {}, prices: {}, losses: [], expenses: [], payOut: [], audit: [], signs: [], openings: s.openings.filter(x => x.kind === 'mijoz') };
    o.poReturns = s.poReturns.map(({ cur, credit, vatIn, ...x }) => ({ ...x, lines: x.lines.map(l => ({ pid: l.pid, qty: l.qty })) }));
    for (const [k, v] of Object.entries(s.stock)) o.stock[k] = { main: v.main, shop: v.shop, v: 0 };
    for (const [k, v] of Object.entries(s.prices)) o.prices[k] = { w: v.w, r: v.r, order: v.order, at: v.at };
    const { markW, markR, ...set } = s.settings; o.settings = set;
    o.sales = s.sales.map(x => ({ ...x, lines: x.lines.map(({ cogs, ...l }) => l) })); o.returns = s.returns.map(x => ({ ...x, lines: x.lines.map(({ cogs, ...l }) => l) }));
    o.moves = s.moves.map(x => ({ ...x, lines: x.lines.map(l => ({ ...l, v: 0 })) })); o.counts = s.counts.map(x => ({ ...x, short: 0, plus: 0, bad: 0, lines: x.lines.map(({ cost, v, badV, ...l }) => l) }));
    o.orders = role === O ? s.orders.map(x => ({ ...x, payable: 0, payableCur: 0, goods: 0, importVat: 0, vatIn: 0, rate: 0, transport: 0, customs: 0, storage: 0, lines: x.lines.map(({ price, landed, val, vatV, cur, ...l }) => l) })) : [];
    if (role === O || role === K) o.customers = Object.fromEntries(Object.entries(s.customers).map(([k, v]) => [k, { ...v, prices: {}, discount: 0 }]));
    return o;
  };
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';

  return { promoBelow, VATPAY, DECISIONS, upgrade, balance, stockAt, quarter, countDue, signBy, rateAt, poReturned, netOf, soldPerDay, GROUPS, UNITS, WH, ROLES, METHODS, CHANNELS, CTYPES, EXPENSES, MOVES, OPS, COST_ROLES, empty, apply, can, redact, day, addDays, daysBetween, sum, num, st, qty, cost, reserved, free, suggest, stale, retailPrice, quote, custDebt, suppDebt, reorder, slow, lastSale, priceHistory, climateBad, returned, shift, report, stockValueAt, fmt, round10 };
})();
if (typeof module !== 'undefined') module.exports = REXO;
