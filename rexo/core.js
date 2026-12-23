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
  const EXPENSES = ['Ish haqi', 'Ijara', 'Transport', 'Reklama', 'Kommunal', 'Soliq', 'Boshqa'];
  const MOVES = { boshlangich: 'Boshlang‘ich qoldiq', kirim: 'Kirim', sotuv: 'Sotuv', kochirish: 'Ko‘chirish', qaytarish: 'Qaytarish', hisobdan: 'Hisobdan chiqarish', inventar: 'Inventarizatsiya' };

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
  const round10 = n => Math.round(n / 10) * 10;
  const r3 = n => Math.round(n * 1000) / 1000;

  const empty = () => ({
    products: {}, suppliers: {}, customers: {}, stock: {}, prices: {}, orders: [], sales: [], returns: [], moves: [], losses: [],
    payIn: [], payOut: [], expenses: [], closes: [], climate: [], counts: [], promos: [], priceOrders: [], audit: [], cash: 0, seq: {},
    settings: {
      company: '“REXO” MChJ', stir: '', address: '', director: '', accountant: '', rate: 12000,
      markW: Object.fromEntries(GROUPS.map(g => [g, 15])), markR: Object.fromEntries(GROUPS.map(g => [g, 20])),
      tiers: [{ from: 5e6, pct: 2 }, { from: 2e7, pct: 4 }, { from: 5e7, pct: 6 }],
      storagePct: 1, returnDays: 10, reviewPct: 3, slowDays: 90, tempMin: 16, tempMax: 25, humMin: 40, humMax: 60,
      kpiMargin: 20, kpiTurn: 60, kpiOverdue: 10,
    },
  });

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

  /* Narx */
  const suggest = (s, id) => { const p = prod(s, id), w = round10(cost(s, id) * (1 + (s.settings.markW[p.group] || 0) / 100)); return { w, r: round10(w * (1 + (s.settings.markR[p.group] || 0) / 100)) }; };
  const stale = (s, id) => {
    const p = s.prices[id]; if (!p) return qty(s, id) > 0 ? 'Narx tasdiqlanmagan' : '';
    const lim = s.settings.reviewPct / 100, c = cost(s, id);
    if (c && p.cost && Math.abs(c / p.cost - 1) > lim) return `Tannarx ${c > p.cost ? 'oshgan' : 'tushgan'}: ${(100 * (c / p.cost - 1)).toFixed(1).replace('.', ',')}%`;
    if (Math.abs(s.settings.rate / p.rate - 1) > lim) return 'Valyuta kursi o‘zgargan';
    return '';
  };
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

  /* Qarzlar: to‘lovlar eng eski hujjatdan boshlab yopiladi. */
  const settle = (docs, credit, today, days) => {
    const open = []; let left = credit;
    for (const d of docs) { const use = Math.max(0, Math.min(left, d.sum)); left -= use; if (d.sum - use > 0) { const due = addDays(day(d.at), days); open.push({ id: d.id, at: d.at, sum: d.sum - use, due, late: Math.max(0, daysBetween(due, today)) }); } }
    return { open, advance: Math.max(0, left), balance: sum(open, x => x.sum) - Math.max(0, left), overdue: sum(open.filter(x => x.late > 0), x => x.sum), late: Math.max(0, ...open.map(x => x.late)) };
  };
  const upTo = (a, d, k = 'at') => (d ? a.filter(x => x[k] && day(x[k]) <= d) : a);
  const custDebt = (s, id, today, asOf) => settle(
    upTo(s.sales.filter(x => x.kind === 'u' && x.customerId === id && x.status === 'jonatildi'), asOf, 'shipAt').map(x => ({ id: x.id, at: x.shipAt, sum: x.total })).sort((a, b) => a.at < b.at ? -1 : 1),
    sum(upTo(s.payIn.filter(x => x.customerId === id), asOf), x => x.sum) + sum(upTo(s.returns.filter(x => x.kind === 'u' && x.customerId === id), asOf), x => x.total), today, s.customers[id].payDays || 0);
  const suppDebt = (s, id, today, asOf) => settle(
    upTo(s.orders.filter(x => x.supplierId === id && x.status === 'qabul'), asOf, 'gotAt').map(x => ({ id: x.id, at: x.gotAt, sum: x.payable })).sort((a, b) => a.at < b.at ? -1 : 1),
    sum(upTo(s.payOut.filter(x => x.supplierId === id), asOf), x => x.sum), today, s.suppliers[id].payDays || 0);

  /* Zaxira: minimal darajadan past tovarlar, yo‘ldagi buyurtmani hisobga olib. */
  const reorder = s => Object.values(s.products).filter(p => !p.off).map(p => {
    const way = sum(s.orders.filter(o => ['yangi', 'tasdiq'].includes(o.status)), o => sum(o.lines.filter(l => l.pid === p.id), l => l.qty)), have = qty(s, p.id);
    return { p, have, way, need: Math.max(0, Math.ceil(p.min * 2 - have - way)) };
  }).filter(x => x.have < x.p.min).sort((a, b) => a.have / (a.p.min || 1) - b.have / (b.p.min || 1));
  const lastSale = s => { const m = {}; for (const x of s.sales) if (x.shipAt) for (const l of x.lines) if (!m[l.pid] || m[l.pid] < x.shipAt) m[l.pid] = x.shipAt; return m; };
  const slow = (s, today) => { const ls = lastSale(s), first = {}; for (const m of s.moves) for (const l of m.lines) if (l.q > 0 && !first[l.pid]) first[l.pid] = m.at;
    return Object.values(s.products).filter(p => qty(s, p.id) > 0).map(p => ({ p, qty: qty(s, p.id), v: st(s, p.id).v, days: daysBetween(day(ls[p.id] || first[p.id]), today), never: !ls[p.id] })).filter(x => x.days >= s.settings.slowDays).sort((a, b) => b.days - a.days); };
  const priceHistory = (s, pid) => s.orders.filter(o => o.status === 'qabul').flatMap(o => o.lines.filter(l => l.pid === pid).map(l => ({ at: o.gotAt, supplierId: o.supplierId, price: l.price, currency: o.currency, rate: o.rate, landed: l.landed })));

  /* Amallar */
  const D = 'direktor', T = 'taminotchi', O = 'omborchi', M = 'menejer', K = 'kassir', B = 'buxgalter';
  const OPS = {};
  const op = (type, roles, label, run) => { OPS[type] = { roles, label, run }; };

  const cleanProduct = (s, p, id) => {
    const o = { sku: text(p.sku, 40), barcode: text(p.barcode, 20), name: text(p.name, 120), group: p.group, unit: p.unit, format: text(p.format, 40), density: text(p.density, 12), maker: text(p.maker, 80), cert: text(p.cert, 60), certTo: text(p.certTo, 10), min: num(p.min || 0, 'Minimal zaxira noto‘g‘ri'), minShop: num(p.minShop || 0, 'Do‘kon minimali noto‘g‘ri'), supplierId: Object.hasOwn(s.suppliers, p.supplierId || '') ? p.supplierId : '', off: !!p.off };
    need(o.name, 'Tovar nomini yozing'); need(o.sku, `${o.name}: artikul (SKU) yozing`);
    need(GROUPS.includes(o.group), `${o.name}: tovar guruhi noto‘g‘ri`); need(UNITS.includes(o.unit), `${o.name}: o‘lchov birligi noto‘g‘ri`);
    need(!o.certTo || /^\d{4}-\d\d-\d\d$/.test(o.certTo), 'Sertifikat muddati noto‘g‘ri');
    for (const x of Object.values(s.products)) if (x.id !== id) { need(x.sku.toLowerCase() !== o.sku.toLowerCase(), `${o.sku} artikuli band`); need(!o.barcode || x.barcode !== o.barcode, `${o.barcode} shtrix-kodi band`); }
    return o;
  };
  op('product.save', [D, T, B], 'Tovar kartasi saqlandi', (s, p) => {
    if (p.id) prod(s, p.id); const o = cleanProduct(s, p, p.id), id = p.id || next(s, 'T');
    s.products[id] = { ...o, id }; return id;
  });
  op('product.import', [D, B], 'Tovarlar ro‘yxati yuklandi', (s, p, c) => {
    need(Array.isArray(p.rows) && p.rows.length && p.rows.length <= 5000, 'Ro‘yxat bo‘sh yoki juda katta');
    const seen = new Set(), bars = new Set();
    const rows = p.rows.map((r, i) => {
      const o = cleanProduct(s, r), at = `${i + 1}-qator`;
      need(!seen.has(o.sku.toLowerCase()), `${at}: ${o.sku} takrorlangan`); seen.add(o.sku.toLowerCase());
      need(!o.barcode || !bars.has(o.barcode), `${at}: ${o.barcode} shtrix-kodi takrorlangan`); bars.add(o.barcode);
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
  op('supplier.save', [D, T], 'Yetkazib beruvchi saqlandi', (s, p) => {
    if (p.id) pick(s.suppliers, p.id, 'Yetkazib beruvchi topilmadi');
    const o = { name: text(p.name), stir: stir(p.stir), phone: text(p.phone, 40), contract: text(p.contract), terms: text(p.terms, 400), payDays: num(p.payDays || 0, 'To‘lov muddati noto‘g‘ri'), leadDays: num(p.leadDays || 0, 'Yetkazish muddati noto‘g‘ri'), currency: p.currency === 'USD' ? 'USD' : 'UZS' };
    need(o.name, 'Nomini yozing'); const id = p.id || next(s, 'Y', 3); s.suppliers[id] = { ...o, id }; return id;
  });
  op('customer.save', [D, M], 'Mijoz kartasi saqlandi', (s, p, c) => {
    const old = p.id ? pick(s.customers, p.id, 'Mijoz topilmadi') : { creditLimit: 0, discount: 0, prices: {} };
    const o = { name: text(p.name), stir: stir(p.stir), phone: text(p.phone, 40), address: text(p.address), type: CTYPES.includes(p.type) ? p.type : CTYPES[0], payDays: num(p.payDays || 0, 'To‘lov muddati noto‘g‘ri'), creditLimit: num(p.creditLimit ?? old.creditLimit, 'Kredit limiti noto‘g‘ri'), discount: num(p.discount ?? old.discount, 'Chegirma noto‘g‘ri'), prices: {} };
    need(o.name, 'Mijoz nomini yozing'); need(o.discount < 100, 'Chegirma 100% dan kichik bo‘lsin');
    for (const [k, v] of Object.entries(p.prices ?? old.prices)) { prod(s, k); o.prices[k] = num(v, 'Shartnomaviy narx noto‘g‘ri', 1); }
    if (c.role !== D) need(o.creditLimit === old.creditLimit && o.discount === old.discount && JSON.stringify(o.prices) === JSON.stringify(old.prices) && (!p.id || o.payDays === old.payDays), 'Kredit limiti, muddat va narxlarni faqat direktor o‘zgartiradi');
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
      return { l, g, b, ok: r3(g - b), val: Math.round((g - b) * l.price * o.rate) };
    });
    const total = sum(got, x => x.val); need(total > 0, 'Yaroqli tovar qabul qilinmadi');
    // Qo‘shimcha xarajat qiymat ulushi bo‘yicha taqsimlanadi, yaxlitlash qoldig‘i oxirgi satrga tushadi.
    const extra = Math.round(transport + customs), ok = got.filter(x => x.ok > 0), ls = []; let left = extra;
    ok.forEach((x, i) => { const e = i === ok.length - 1 ? left : Math.round(extra * x.val / total); left -= e; const v = x.val + e + Math.round(x.val * s.settings.storagePct / 100); x.l.landed = v / x.ok; ls.push(stockIn(s, x.l.pid, 'main', x.ok, v)); });
    got.forEach(x => { x.l.got = x.g; x.l.bad = x.b; });
    Object.assign(o, { status: 'qabul', gotAt: c.at, gotBy: c.user, payable: total, transport, customs, storage: sum(ok, x => Math.round(x.val * s.settings.storagePct / 100)), quality: text(p.quality) });
    o.moveId = move(s, c, 'kirim', ls, o.id).id; return o.id;
  });
  const takeCash = (s, m, v) => { if (m === 'naqd') need(s.cash >= v, 'Kassada buncha naqd pul yo‘q'); };
  const meth = m => (Object.hasOwn(METHODS, m || '') ? m : fail('To‘lov turini tanlang'));
  op('pay.supplier', [D, B], 'Yetkazib beruvchiga to‘lov', (s, p, c) => { pick(s.suppliers, p.supplierId, 'Yetkazib beruvchini tanlang'); const v = Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), m = meth(p.method); takeCash(s, m, v); if (m === 'naqd') s.cash -= v; const id = next(s, 'CH'); s.payOut.push({ id, supplierId: p.supplierId, sum: v, method: m, at: c.at, user: c.user, note: text(p.note) }); return id; });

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
    if (c.role !== D) for (const l of o.lines) need(l.price >= cost(s, l.pid), `${prod(s, l.pid).name}: narx juda past, direktor tasdiqlashi kerak`);
    o.status = 'tasdiq'; o.contract = n; o.okAt = c.at; return o.id;
  });
  op('order.cancel', [D, M], 'Buyurtma bekor qilindi', (s, p) => { const o = ord(s, p.id); need(['yangi', 'tasdiq'].includes(o.status), 'Jo‘natilgan buyurtma bekor qilinmaydi, qaytarish qiling'); o.status = 'bekor'; return o.id; });
  op('order.ship', [D, M, O], 'Tovar jo‘natildi', (s, p, c) => {
    const o = ord(s, p.id); need(o.status === 'tasdiq', 'Avval shartnomani tasdiqlang');
    const esf = text(p.esf, 60), proxy = text(p.proxy, 60); need(esf, 'ESF raqamini yozing'); need(proxy || o.delivery === 'yetkazish', 'Ishonchnoma raqamini yozing');
    has(s, 'main', o.lines); guard(s, 'main', o.lines, o.id);
    const cu = s.customers[o.customerId], d = custDebt(s, o.customerId, day(c.at)), after = d.balance + o.total;
    if (!(p.override && c.role === D)) { need(after <= cu.creditLimit, `Kredit limiti yetmaydi: qarz ${fmt(after)} bo‘ladi, limit ${fmt(cu.creditLimit)}. To‘lov qabul qiling yoki direktor ruxsat bersin`); need(!d.overdue, `${cu.name}ning ${fmt(d.overdue)} muddati o‘tgan qarzi bor. Avval to‘lov qabul qiling yoki direktor ruxsat bersin`); }
    const out = o.lines.map(l => { const x = stockOut(s, l.pid, 'main', l.qty); l.cogs = -x.v; return x; });
    Object.assign(o, { status: 'jonatildi', shipAt: c.at, shipBy: c.user, esf, proxy, override: !!(p.override && c.role === D) }); move(s, c, 'sotuv', out, o.id); return o.id;
  });
  op('pay.customer', [D, M, K, B], 'Mijozdan to‘lov olindi', (s, p, c) => { pick(s.customers, p.customerId, 'Mijozni tanlang'); const v = Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), m = meth(p.method); if (m === 'naqd') s.cash += v; const id = next(s, 'KR'); s.payIn.push({ id, customerId: p.customerId, sum: v, method: m, at: c.at, user: c.user, note: text(p.note) }); return id; });

  op('sale.retail', [D, K], 'Chakana sotuv', (s, p, c) => {
    const m = meth(p.method), ch = Object.hasOwn(CHANNELS, p.channel || '') ? p.channel : 'dokon', ls = lines(s, p.lines), d = day(c.at);
    const pr = ls.map(l => retailPrice(s, l.pid, d) || fail(`${prod(s, l.pid).name}: narx hali tasdiqlanmagan`)); has(s, 'shop', ls);
    const total = sum(ls, (l) => Math.round(l.qty * pr[ls.indexOf(l)].price));
    if (p.expect != null) need(p.expect === total, 'Narx o‘zgargan, savatni qayta tekshiring');
    const id = next(s, 'C', 5), out = [], sl = ls.map((l, i) => { const x = stockOut(s, l.pid, 'shop', l.qty); out.push(x); return { pid: l.pid, qty: l.qty, base: pr[i].base, price: pr[i].price, promo: pr[i].promo, cogs: -x.v }; });
    s.sales.push({ id, kind: 'c', channel: ch, method: m, fiscal: text(p.fiscal, 40), lines: sl, total, status: 'jonatildi', at: c.at, shipAt: c.at, user: c.user }); move(s, c, 'sotuv', out, id); if (m === 'naqd') s.cash += total; return id;
  });
  const returned = (s, saleId, pid) => sum(s.returns.filter(r => r.saleId === saleId), r => sum(r.lines.filter(l => l.pid === pid), l => l.qty));
  op('sale.return', [D, K, M], 'Tovar qaytarildi', (s, p, c) => {
    const o = find(s.sales, p.saleId, 'Sotuv topilmadi'); need(o.status === 'jonatildi', 'Bu sotuv hali yakunlanmagan');
    const why = text(p.reason); need(why, 'Qaytarish sababini yozing'); const age = daysBetween(day(o.shipAt), day(c.at));
    need(age <= s.settings.returnDays || c.role === D, `Qaytarish muddati (${s.settings.returnDays} kun) o‘tgan. Direktor ruxsati kerak`);
    const ls = lines(s, p.lines).map(l => { const x = o.lines.find(y => y.pid === l.pid) || fail('Bu tovar sotuvda yo‘q'), was = returned(s, o.id, l.pid), left = r3(x.qty - was); need(l.qty <= left, `${prod(s, l.pid).name}: ko‘pi bilan ${left} qaytariladi`);
      const all = l.qty === left, prev = (k) => sum(s.returns.filter(r => r.saleId === o.id), r => sum(r.lines.filter(y => y.pid === l.pid), y => y[k]));
      return { pid: l.pid, qty: l.qty, bad: !!l.bad, sum: all ? Math.round(x.qty * x.price) - prev('sum') : Math.round(l.qty * x.price), cogs: all ? x.cogs - prev('cogs') : Math.round(x.cogs * l.qty / x.qty) }; });
    const total = sum(ls, l => l.sum); if (o.kind === 'c') { takeCash(s, o.method, total); if (o.method === 'naqd') s.cash -= total; }
    const id = next(s, 'Q'), wh = o.kind === 'c' ? 'shop' : 'main', good = ls.filter(l => !l.bad).map(l => stockIn(s, l.pid, wh, l.qty, l.cogs)), bad = sum(ls.filter(l => l.bad), l => l.cogs);
    s.returns.push({ id, saleId: o.id, kind: o.kind, customerId: o.customerId || '', method: o.method || '', lines: ls, total, reason: why, at: c.at, user: c.user });
    if (good.length) move(s, c, 'qaytarish', good, id, why); if (bad) s.losses.push({ at: c.at, sum: bad, kind: 'Nuqsonli qaytgan tovar', ref: id }); return id;
  });
  const shift = s => { const from = s.closes.at(-1)?.at || '', f = a => a.filter(x => x.at > from), sl = f(s.sales.filter(x => x.kind === 'c')), by = m => sum(sl.filter(x => x.method === m), x => x.total), rt = f(s.returns.filter(x => x.kind === 'c')); const cashIn = sum(f(s.payIn).filter(x => x.method === 'naqd'), x => x.sum), cashOut = sum(f(s.payOut).filter(x => x.method === 'naqd'), x => x.sum) + sum(f(s.expenses).filter(x => x.method === 'naqd'), x => x.sum), refunds = sum(rt.filter(x => x.method === 'naqd'), x => x.total);
    return { from, count: sl.length, naqd: by('naqd'), karta: by('karta'), otkazma: by('otkazma'), refunds, cashIn, cashOut, expected: s.cash, open: s.cash - by('naqd') - cashIn + cashOut + refunds }; };
  op('cash.close', [D, K], 'Kunlik kassa yopildi', (s, p, c) => { const counted = Math.round(num(p.counted, 'Sanalgan naqd pulni yozing')), handed = Math.round(num(p.handed || 0, 'Topshirilgan summa noto‘g‘ri')); need(handed <= counted, 'Topshirilgan summa sanalganidan ko‘p'); const x = shift(s), id = next(s, 'KS'); const diff = counted - x.expected; s.closes.push({ id, ...x, counted, handed, diff, at: c.at, user: c.user, note: text(p.note) }); s.cash = counted - handed; if (diff) s.losses.push({ at: c.at, sum: -diff, kind: diff < 0 ? 'Kassa kamomadi' : 'Kassa ortiqchasi', ref: id }); return id; });
  op('expense.add', [D, B], 'Xarajat yozildi', (s, p, c) => { need(EXPENSES.includes(p.cat), 'Xarajat turini tanlang'); const v = Math.round(num(p.sum, 'Summa noto‘g‘ri', 1)), m = meth(p.method); takeCash(s, m, v); if (m === 'naqd') s.cash -= v; const id = next(s, 'XR'); s.expenses.push({ id, cat: p.cat, sum: v, method: m, note: text(p.note), at: c.at, user: c.user }); return id; });

  op('price.approve', [D], 'Prays-list tasdiqlandi', (s, p, c) => { const no = text(p.order, 40); need(no, 'Buyruq raqamini yozing'); const e = Object.entries(p.prices || {}); need(e.length, 'Tovar tanlanmagan'); const ok = e.map(([id, x]) => { const n = prod(s, id).name, w = num(x.w, `${n}: ulgurji narx noto‘g‘ri`, 1), r = num(x.r, `${n}: chakana narx noto‘g‘ri`, 1); need(r >= w, `${n}: chakana narx ulgurjidan past`); return [id, { w, r, cost: cost(s, id), rate: s.settings.rate, order: no, at: c.at }]; }); for (const [id, x] of ok) s.prices[id] = x; s.priceOrders.push({ no, at: c.at, user: c.user, n: ok.length }); return no; });
  op('promo.save', [D, M], 'Aksiya taklif qilindi', (s, p, c) => { const o = { name: text(p.name, 80), pct: num(p.pct, 'Chegirma noto‘g‘ri', 1), from: text(p.from, 10), to: text(p.to, 10), group: GROUPS.includes(p.group) ? p.group : '' }; need(o.name, 'Aksiya nomini yozing'); need(o.pct <= 70, 'Chegirma 70% dan oshmasin'); need(/^\d{4}-\d\d-\d\d$/.test(o.from) && /^\d{4}-\d\d-\d\d$/.test(o.to) && o.from <= o.to, 'Sanalarni to‘g‘ri kiriting'); const id = next(s, 'A', 3); s.promos.push({ id, ...o, status: 'kutmoqda', at: c.at, user: c.user }); return id; });
  op('promo.approve', [D], 'Aksiya tasdiqlandi', (s, p) => { const o = find(s.promos, p.id, 'Aksiya topilmadi'); need(o.status === 'kutmoqda', 'Aksiya ko‘rib chiqilgan'); o.status = 'faol'; return o.id; });
  op('promo.stop', [D], 'Aksiya to‘xtatildi', (s, p) => { const o = find(s.promos, p.id, 'Aksiya topilmadi'); o.status = 'toxtatildi'; return o.id; });
  op('rate.set', [D, B], 'Valyuta kursi yangilandi', (s, p) => { s.settings.rate = num(p.rate, 'Kurs noto‘g‘ri', 1); return String(s.settings.rate); });
  op('settings.save', [D], 'Sozlamalar saqlandi', (s, p) => {
    const o = { ...s.settings }; for (const k of ['company', 'stir', 'address', 'director', 'accountant']) if (k in p) o[k] = text(p[k]);
    for (const k of ['storagePct', 'returnDays', 'reviewPct', 'slowDays', 'tempMin', 'tempMax', 'humMin', 'humMax', 'kpiMargin', 'kpiTurn', 'kpiOverdue']) if (k in p) o[k] = num(p[k], 'Sozlamadagi son noto‘g‘ri');
    for (const k of ['markW', 'markR']) if (p[k]) o[k] = Object.fromEntries(GROUPS.map(g => [g, num(p[k][g], `${g}: ustama noto‘g‘ri`)]));
    if (p.tiers) o.tiers = p.tiers.map(t => ({ from: num(t.from, 'Pog‘ona summasi noto‘g‘ri'), pct: num(t.pct, 'Pog‘ona foizi noto‘g‘ri') })).sort((a, b) => a.from - b.from);
    need(o.tiers.every(t => t.pct < 100), 'Chegirma 100% dan kichik bo‘lsin'); need(o.tempMin < o.tempMax && o.humMin < o.humMax, 'Harorat yoki namlik chegarasi noto‘g‘ri'); s.settings = o; return '';
  });

  const can = (role, type) => !!OPS[type]?.roles.includes(role);
  const apply = (s, type, p, c) => { need(Object.hasOwn(OPS, type), 'Noma’lum amal'); need(can(c.role, type), `Bu amal uchun ruxsat yo‘q (${ROLES[c.role] || c.role})`); const ref = OPS[type].run(s, p || {}, c); s.audit.push({ at: c.at, user: c.user, role: c.role, type, ref: String(ref ?? '') }); return ref; };

  /* Hisobot: from..to kunlari kiradi. */
  const stockValueAt = (s, d) => sum(s.moves.filter(m => day(m.at) <= d), m => sum(m.lines, l => l.v));
  const report = (s, from, to) => {
    const inn = at => { const d = day(at); return d >= from && d <= to; }, rows = [];
    for (const x of s.sales) if (x.shipAt && inn(x.shipAt)) for (const l of x.lines) rows.push({ doc: x.id, at: x.shipAt, kind: x.kind, channel: x.channel || '', customerId: x.customerId || '', pid: l.pid, qty: l.qty, sum: Math.round(l.qty * l.price), cogs: l.cogs });
    for (const x of s.returns) if (inn(x.at)) for (const l of x.lines) { const o = s.sales.find(y => y.id === x.saleId); rows.push({ doc: x.id, at: x.at, kind: x.kind, channel: o.channel || '', customerId: x.customerId, pid: l.pid, qty: -l.qty, sum: -l.sum, cogs: -l.cogs }); }
    const by = key => { const m = {}; for (const r of rows) { const k = key(r); if (k === '') continue; const o = m[k] ||= { key: k, sum: 0, cogs: 0 }; o.sum += r.sum; o.cogs += r.cogs; } return Object.values(m).sort((a, b) => b.sum - a.sum); };
    const revenue = sum(rows, r => r.sum), cogs = sum(rows, r => r.cogs), gross = revenue - cogs;
    const ex = EXPENSES.map(k => ({ key: k, sum: sum(s.expenses.filter(x => x.cat === k && inn(x.at)), x => x.sum) })).filter(x => x.sum), lk = {}; for (const l of s.losses) if (inn(l.at)) lk[l.kind] = (lk[l.kind] || 0) + l.sum;
    const losses = Object.entries(lk).map(([key, v]) => ({ key, sum: v })), opex = sum(ex, x => x.sum), loss = sum(losses, x => x.sum);
    const open = stockValueAt(s, addDays(from, -1)), close = stockValueAt(s, to), n = daysBetween(from, to) + 1;
    const deb = Object.values(s.customers).map(c => ({ c, ...custDebt(s, c.id, to, to) })).filter(x => x.balance), kred = Object.values(s.suppliers).map(c => ({ c, ...suppDebt(s, c.id, to, to) })).filter(x => x.balance);
    const debt = sum(deb, x => Math.max(0, x.balance)), overdue = sum(deb, x => x.overdue);
    return { from, to, days: n, rows, revenue, cogs, gross, margin: revenue ? 100 * gross / revenue : 0, u: sum(rows.filter(r => r.kind === 'u'), r => r.sum), c: sum(rows.filter(r => r.kind === 'c'), r => r.sum), byGroup: by(r => s.products[r.pid].group), byCustomer: by(r => r.customerId), byChannel: by(r => r.channel), byProduct: by(r => r.pid), expenses: ex, losses, opex, loss, net: gross - opex - loss, open, close, turn: cogs > 0 ? (open + close) / 2 / (cogs / n) : null, purchases: sum(s.orders.filter(o => o.gotAt && inn(o.gotAt)), o => o.payable + o.transport + o.customs), deb, kred, debt, overdue, owed: sum(kred, x => Math.max(0, x.balance)), overduePct: debt ? 100 * overdue / debt : 0 };
  };

  const COST_ROLES = [D, B, T];
  // Tannarxni ko‘rmaydigan rollarga server uni umuman yubormaydi.
  const redact = (s, role) => {
    if (COST_ROLES.includes(role)) return s;
    const o = { ...s, stock: {}, prices: {}, losses: [], expenses: [], payOut: [], audit: [] };
    for (const [k, v] of Object.entries(s.stock)) o.stock[k] = { main: v.main, shop: v.shop, v: 0 };
    for (const [k, v] of Object.entries(s.prices)) o.prices[k] = { w: v.w, r: v.r, order: v.order, at: v.at };
    const { markW, markR, ...set } = s.settings; o.settings = set;
    o.sales = s.sales.map(x => ({ ...x, lines: x.lines.map(({ cogs, ...l }) => l) })); o.returns = s.returns.map(x => ({ ...x, lines: x.lines.map(({ cogs, ...l }) => l) }));
    o.moves = s.moves.map(x => ({ ...x, lines: x.lines.map(l => ({ ...l, v: 0 })) })); o.counts = s.counts.map(x => ({ ...x, short: 0, plus: 0, bad: 0, lines: x.lines.map(({ cost, v, badV, ...l }) => l) }));
    o.orders = role === O ? s.orders.map(x => ({ ...x, payable: 0, rate: 0, transport: 0, customs: 0, storage: 0, lines: x.lines.map(({ price, landed, ...l }) => l) })) : [];
    if (role === O || role === K) o.customers = Object.fromEntries(Object.entries(s.customers).map(([k, v]) => [k, { ...v, prices: {}, discount: 0 }]));
    return o;
  };
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';

  return { GROUPS, UNITS, WH, ROLES, METHODS, CHANNELS, CTYPES, EXPENSES, MOVES, OPS, COST_ROLES, empty, apply, can, redact, day, addDays, daysBetween, sum, num, st, qty, cost, reserved, free, suggest, stale, retailPrice, quote, custDebt, suppDebt, reorder, slow, lastSale, priceHistory, climateBad, returned, shift, report, stockValueAt, fmt, round10 };
})();
if (typeof module !== 'undefined') module.exports = REXO;
