/* Namuna ma’lumot: o‘ylab topilgan tovar, mijoz va narxlar. 6 oylik savdo haqiqiy amallar orqali yuritiladi,
   shuning uchun undagi har bir qoldiq va foyda dasturning o‘z hisobidan chiqadi. */
const REXO_SEED = (() => {
  const C = typeof module !== 'undefined' ? require('./core.js') : REXO;
  const G = C.GROUPS;
  // nomi, guruh, birlik, format, zichlik, ishlab chiqaruvchi, yetkazib beruvchi, narx (valyutada), min, kunlik talab
  const P = [
    ['Ofset qog‘oz 80 g/m²', 0, 'pachka', '60×90 sm', 80, 'Volga Bumaga', 0, 21.5, 60, 4], ['Ofset qog‘oz 120 g/m²', 0, 'pachka', '62×94 sm', 120, 'Volga Bumaga', 0, 31, 30, 1.8],
    ['Mellovka 115 g/m² yaltiroq', 0, 'pachka', '64×90 sm', 115, 'Hansa Papier', 1, 36, 40, 2.4], ['Mellovka 150 g/m² mat', 0, 'pachka', '64×90 sm', 150, 'Hansa Papier', 1, 44, 35, 2],
    ['Mellovka 300 g/m² mat', 0, 'pachka', '64×90 sm', 300, 'Hansa Papier', 1, 47, 25, 1.4], ['Karton 250 g/m² bir tomoni oq', 0, 'pachka', '70×100 sm', 250, 'Volga Bumaga', 0, 52, 20, 1.1],
    ['A4 ofis qog‘ozi 80 g/m²', 0, 'pachka', 'A4, 500 list', 80, 'Volga Bumaga', 0, 3.1, 200, 26], ['Dizayner karton “Len” 280 g/m²', 0, 'list', '70×100 sm', 280, 'Hansa Papier', 1, 1.45, 100, 0.3],
    ['O‘zi yopishuvchi qog‘oz yaltiroq', 1, 'list', '50×70 sm', 80, 'Lipkon', 2, 0.42, 1000, 70], ['O‘zi yopishuvchi qog‘oz mat', 1, 'list', '50×70 sm', 80, 'Lipkon', 2, 0.44, 800, 48], ['O‘zi yopishuvchi shaffof plyonka', 1, 'list', '50×70 sm', 60, 'Lipkon', 2, 0.71, 400, 14],
    ['Bloknot A5 prujinali, 60 varaq', 2, 'dona', 'A5', 70, 'REXO sex', 3, 7200, 120, 14], ['Bloknot A6 qattiq muqova', 2, 'dona', 'A6', 70, 'REXO sex', 3, 9800, 80, 8], ['Daftar 48 varaq katak', 2, 'dona', 'A5', 60, 'REXO sex', 3, 3100, 500, 62], ['Daftar 96 varaq chiziqli', 2, 'dona', 'A5', 60, 'REXO sex', 3, 5900, 300, 30],
    ['Devor kalendari 2027', 3, 'dona', 'A3, 12 varaq', 150, 'REXO sex', 3, 21000, 100, 9], ['Stol kalendari 2027', 3, 'dona', '10×21 sm', 250, 'REXO sex', 3, 11500, 120, 12], ['Kvartal kalendar 2027', 3, 'dona', '30×80 sm', 130, 'REXO sex', 3, 27500, 80, 7],
    ['Konvert C5 oq', 4, 'dona', '162×229 mm', 80, 'Sharq Konvert', 4, 420, 1500, 130], ['Konvert C4 jigarrang', 4, 'dona', '229×324 mm', 90, 'Sharq Konvert', 4, 780, 800, 60], ['Konvert DL (E65) oq', 4, 'dona', '110×220 mm', 80, 'Sharq Konvert', 4, 360, 1000, 85], ['Papka karton bog‘ichli', 4, 'dona', 'A4', 280, 'Sharq Konvert', 4, 2300, 300, 24], ['Papka registrator 75 mm', 4, 'dona', 'A4', '', 'Sharq Konvert', 4, 19500, 80, 7],
    ['Yuk xati blankasi, 2 nusxali', 5, 'dona', 'A5, 50 to‘plam', 60, 'REXO sex', 3, 11200, 80, 6], ['Kassa kirim-chiqim jurnali', 5, 'dona', 'A4, 96 varaq', 65, 'REXO sex', 3, 16800, 50, 3], ['Ombor hisobi kitobi', 5, 'dona', 'A4, 96 varaq', 65, 'REXO sex', 3, 17400, 40, 2.4],
    ['Termo etiketka 58×40 mm', 6, 'rulon', '700 dona', '', 'Lipkon', 2, 1.15, 300, 30], ['Termo etiketka 100×150 mm', 6, 'rulon', '500 dona', '', 'Lipkon', 2, 3.6, 120, 9], ['Narx etiketkasi 30×20 mm', 6, 'rulon', '2000 dona', '', 'Lipkon', 2, 1.6, 150, 11],
    ['Gofrokarton quti 40×30×30', 7, 'dona', '3 qavatli', '', 'Sharq Konvert', 4, 6400, 250, 22], ['Kraft paket 32×12×40', 7, 'dona', 'tutqichli', 90, 'Sharq Konvert', 4, 1750, 600, 52], ['Streych plyonka 500 mm', 7, 'rulon', '17 mkm, 2 kg', '', 'Tian Pack', 5, 4.1, 60, 5], ['Qadoqlash qog‘ozi kraft', 7, 'kg', 'rulonda', 70, 'Volga Bumaga', 0, 1.05, 150, 11],
    ['Ofset bo‘yoq qora', 8, 'kg', '2,5 kg banka', '', 'Tian Ink', 5, 7.9, 40, 2.4], ['Ofset bo‘yoq CMY to‘plami', 8, 'kg', '2,5 kg banka', '', 'Tian Ink', 5, 9.6, 40, 2.2], ['CTP plastina 745×605', 8, 'dona', '0,3 mm', '', 'Tian Ink', 5, 3.7, 200, 13], ['Laminatsiya plyonkasi mat 320 mm', 8, 'rulon', '200 m', '', 'Tian Pack', 5, 11.8, 30, 1.8], ['Laminatsiya plyonkasi “soft touch”', 8, 'rulon', '200 m', '', 'Tian Pack', 5, 24, 8, 0],
  ];
  const S = [['Volga Bumaga savdo uyi', 'USD', 30, 14, '40% oldindan, qolgani 30 kunda'], ['Hansa Papier Vertrieb', 'USD', 45, 21, 'Yetkazilgandan keyin 45 kunda'], ['Lipkon Osiyo', 'USD', 20, 10, '20 kun kechiktirib'], ['REXO ishlab chiqarish sexi', 'UZS', 15, 4, 'Holding ichida, 15 kun'], ['Sharq Konvert', 'UZS', 14, 5, '14 kun kechiktirib'], ['Tian Ink & Pack', 'USD', 0, 28, '100% oldindan to‘lov']];
  const U = [['Nur Bosma', 0, 9e7, 20, 5], ['Ziyo Print Servis', 0, 7e7, 15, 3], ['Offset Markaz', 0, 6e7, 20, 3], ['Registon Poligraf', 0, 4e7, 15, 0], ['Rangin Reklama', 0, 3e7, 10, 0], ['Bilim Kitob do‘koni', 2, 25e6, 15, 2], ['Kanstovar Plyus', 2, 3e7, 15, 4], ['Maktab Bozori', 2, 25e6, 10, 2], ['Oq Yo‘l Logistika', 1, 2e7, 20, 0], ['Shifo Med klinikasi', 1, 15e6, 20, 0], ['Barakali Savdo', 1, 2e7, 15, 0], ['Yangi Avlod maktabi', 1, 1e7, 30, 0], ['Chinor Mebel', 1, 0, 0, 0]];
  const USERS = { direktor: 'Direktor', taminotchi: 'S. Rahimov', omborchi: 'B. Tursunov', menejer: 'D. Karimova', kassir: 'N. Aliyeva', buxgalter: 'M. Yusupova' };
  const ean = n => { const s = '200' + String(n).padStart(9, '0'), t = [...s].reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0); return s + (10 - t % 10) % 10; };

  function build(now) {
    let r = 20261; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const s = C.empty(), today = C.day(now), start = C.addDays(today, -182); let minute = 0, cur = start;
    const run = (role, type, p, h = 9) => { const at = new Date(Date.parse(cur + 'T00:00:00Z') + h * 36e5 - 5 * 36e5 + (minute++ % 3000) * 1000).toISOString(); return C.apply(s, type, p, { at: at > now ? now : at, user: USERS[role], role }); };
    const tryRun = (...a) => { try { return run(...a); } catch (e) { if (!e.rexo) throw e; return null; } };
    let q = []; const later = (d, f) => q.push([d, f]);

    run('direktor', 'settings.save', { address: 'Toshkent shahri', stir: '300000001', kpiMargin: 16, vat: 12, markW: Object.fromEntries(G.map((g, i) => [g, [14, 19, 26, 32, 27, 28, 22, 21, 17][i]])), markR: Object.fromEntries(G.map((g, i) => [g, [16, 25, 30, 35, 32, 30, 24, 26, 18][i]])) });
    run('direktor', 'rate.set', { rate: 11950 });
    S.forEach((x, i) => run('taminotchi', 'supplier.save', { name: x[0], currency: x[1], payDays: x[2], leadDays: x[3], terms: x[4], vat: x[1] === 'UZS' ? 12 : 0, contract: `Sh-${11 + i}/26`, phone: `+998 71 555 0${i + 1} 0${i + 1}`, stir: x[1] === 'UZS' ? String(300000010 + i) : '' }));
    const sid = Object.keys(s.suppliers);
    run('direktor', 'product.import', { rows: P.map((x, i) => ({ name: x[0], group: G[x[1]], unit: x[2], format: x[3], density: x[4], maker: x[5], supplierId: sid[x[6]], sku: `${['QK', 'YQ', 'BD', 'KL', 'KP', 'BJ', 'ET', 'QD', 'SM'][x[1]]}-${String(101 + i)}`, barcode: ean(i + 1), cert: x[1] === 0 || x[1] === 8 ? `UZ.SMT.${1200 + i}` : '', certTo: x[1] === 0 || x[1] === 8 ? C.addDays(today, i === 2 ? 18 : 120 + i * 9) : '', min: x[8], minShop: Math.ceil(x[8] / 5), main: Math.round(x[8] * 2.4), shop: Math.ceil(x[8] / 2.2), cost: Math.round(x[7] * (x[7] < 60 && x[6] !== 3 && x[6] !== 4 ? 11950 * 1.07 : 1.02)) })) });
    const pid = Object.keys(s.products), dem = Object.fromEntries(pid.map((id, i) => [id, P[i][9]]));
    U.forEach((x, i) => run('direktor', 'customer.save', { name: x[0], type: C.CTYPES[x[1]], creditLimit: x[2], payDays: x[3], discount: x[4], stir: String(300000100 + i * 7), phone: `+998 90 555 ${String(10 + i)} ${String(20 + i * 3)}`, address: ['Chilonzor', 'Yunusobod', 'Sergeli', 'Yakkasaroy'][i % 4] + ' tumani' }));
    const cid = Object.keys(s.customers); let ord = 40;
    run('buxgalter', 'opening.save', { kind: 'bank', sum: 25e7 }); run('buxgalter', 'opening.save', { kind: 'kassa', sum: 2e6 }); run('buxgalter', 'opening.save', { kind: 'mijoz', party: cid[2], sum: 84e5, due: C.addDays(start, 9) });
    const approve = (ids) => ids.length && run('direktor', 'price.approve', { order: `${++ord}-P`, prices: Object.fromEntries(ids.map(id => [id, C.suggest(s, id)])) }, 10);
    approve(pid);
    run('direktor', 'customer.save', { ...s.customers[cid[0]], prices: { [pid[0]]: Math.round(s.prices[pid[0]].w * 0.93 / 100) * 100 } });
    const bump = (g, m) => (g === G[3] ? { 9: .5, 10: 1.1, 11: 2.4, 12: 3.4 }[m] || .08 : g === G[2] ? { 8: 2.1, 9: 1.9 }[m] || .8 : 1);

    for (let i = 0; cur < today; i++) {
      const left = C.daysBetween(cur, today), m = +cur.slice(5, 7), wd = new Date(cur + 'T00:00:00Z').getUTCDay(), grow = 0.85 + i / 182 * .4;
      const due = q.filter(x => x[0] <= cur); q = q.filter(x => x[0] > cur); due.forEach(x => x[1]());
      if (i === 70) run('buxgalter', 'rate.set', { rate: 12080 }); if (i === 171) run('buxgalter', 'rate.set', { rate: 12210 });
      if (wd) {
        // do‘kon zaxirasi
        const low = pid.filter(id => C.st(s, id).shop < s.products[id].minShop * 1.6).map(id => ({ pid: id, qty: Math.min(Math.floor(C.free(s, id)), Math.ceil(s.products[id].minShop * 1.8)) })).filter(l => l.qty > 0);
        if (low.length && (i % 2 || low.length > 5)) tryRun('omborchi', 'stock.transfer', { from: 'main', lines: low }, 9);
        for (let k = ri(4, 8) + (wd === 6 ? 2 : 0); k--;) {
          const pick = [...new Set(Array.from({ length: ri(1, 4) }, () => pid[ri(0, pid.length - 1)]))].map(id => ({ pid: id, qty: Math.max(1, Math.round(dem[id] * bump(s.products[id].group, m) * grow * (.35 + rnd() * .8))) })).filter(l => dem[l.pid] && C.st(s, l.pid).shop >= l.qty);
          if (pick.length) { const z = rnd(); tryRun('kassir', 'sale.retail', { lines: pick, method: z < .45 ? 'naqd' : z < .93 ? 'karta' : 'otkazma', channel: rnd() < .78 ? 'dokon' : rnd() < .7 ? 'telegram' : 'market' }, 10 + k * .7); }
        }
        // ulgurji
        for (let k = rnd() < .45 * grow ? 2 : 1; k--;) {
          const c = s.customers[cid[Math.floor(Math.pow(rnd(), 1.5) * cid.length)]], pool = pid.filter(id => dem[id] && (c.type !== C.CTYPES[0] || [0, 1, 8].includes(G.indexOf(s.products[id].group))) && (c.type === C.CTYPES[0] || ![0, 8].includes(G.indexOf(s.products[id].group)) || id === pid[6]));
          const ls = [...new Set(Array.from({ length: ri(2, 5) }, () => pool[ri(0, pool.length - 1)]))].map(id => ({ pid: id, qty: Math.min(Math.floor(C.free(s, id) * .7), Math.max(1, Math.round(dem[id] * bump(s.products[id].group, m) * grow * (2.2 + rnd() * 5)))) })).filter(l => l.qty > 0);
          if (!ls.length) continue;
          const id = tryRun('menejer', 'order.create', { customerId: c.id, lines: ls, delivery: rnd() < .5 ? 'yetkazish' : 'olib ketish' }, 11); if (!id) continue;
          if (left <= 1) continue; const no = `SH-${100 + s.sales.length}`; if (!tryRun('menejer', 'order.confirm', { id, contract: no }, 11)) { tryRun('menejer', 'order.cancel', { id }, 12); continue; }
          if (left <= 3 && rnd() < .6) continue;
          const o = s.sales.find(x => x.id === id), pre = C.custDebt(s, c.id, cur); if (!c.creditLimit || pre.balance + o.total > c.creditLimit || pre.overdue) tryRun('buxgalter', 'pay.customer', { customerId: c.id, sum: Math.max(o.total, Math.max(0, C.custDebt(s, c.id, cur).balance) + (c.creditLimit ? 0 : o.total)), method: 'otkazma' }, 13);
          if (tryRun('omborchi', 'order.ship', { id, esf: `ESF-${70000 + s.sales.length}`, proxy: `I-${300 + s.sales.length}` }, 15)) { const late = [1, 4, 7].includes(cid.indexOf(c.id)); if (late && left < 34 && left > 13) continue; later(C.addDays(cur, Math.max(1, c.payDays + (late ? ri(8, 22) : ri(-8, 1)))), () => { const d = C.custDebt(s, c.id, cur).balance; if (d > 0) tryRun('buxgalter', 'pay.customer', { customerId: c.id, sum: Math.min(d, o.total), method: rnd() < .9 ? 'otkazma' : 'naqd' }, 12); }); }
        }
        if (rnd() < .05) { const o = s.sales.filter(x => x.shipAt && C.daysBetween(C.day(x.shipAt), cur) < 8 && x.kind === 'c').at(-3); if (o) tryRun('kassir', 'sale.return', { saleId: o.id, reason: rnd() < .5 ? 'Bosma nuqsoni' : 'Format mos kelmadi', lines: [{ pid: o.lines[0].pid, qty: 1, bad: rnd() < .5 }] }, 17); }
      }
      // xarid: haftada ikki marta zaxira tahlili
      if ((wd === 1 || wd === 4) && left > 6) {
        const by = {}; for (const id of pid) { if (!dem[id] || (left < 45 && [10, 19, 27].includes(pid.indexOf(id)))) continue; const p = s.products[id], way = C.sum(s.orders.filter(o => ['yangi', 'tasdiq'].includes(o.status)), o => C.sum(o.lines.filter(l => l.pid === id), l => l.qty)), want = p.min + dem[id] * bump(p.group, m) * 3.2 * s.suppliers[p.supplierId].leadDays; if (C.qty(s, id) + way < want && !(p.group === G[3] && m < 9)) (by[p.supplierId] ||= []).push({ pid: id, qty: Math.ceil((want * 1.35 - C.qty(s, id) - way) / 10) * 10, price: +(P[pid.indexOf(id)][7] * (1 + i / 182 * .05) * (.985 + rnd() * .03)).toFixed(s.suppliers[p.supplierId].currency === 'USD' ? 2 : 0) }); }
        for (const [sup, ls] of Object.entries(by)) {
          const id = run('taminotchi', 'po.create', { supplierId: sup, lines: ls }, 10), sp = s.suppliers[sup]; run('direktor', 'po.approve', { id }, 16);
          later(C.addDays(cur, sp.leadDays + ri(-1, 2)), () => { const o = s.orders.find(x => x.id === id), val = C.sum(o.lines, l => l.qty * l.price * o.rate), imp = sp.currency === 'USD';
            tryRun('omborchi', 'po.receive', { id, transport: Math.round(val * (imp ? .025 : .01) / 1e3) * 1e3, customs: imp ? Math.round(val * .045 / 1e3) * 1e3 : 0, importVat: imp ? Math.round(val * 1.045 * .12) : 0, lines: o.lines.map(l => ({ pid: l.pid, got: l.qty, bad: rnd() < .06 ? Math.min(3, l.qty) : 0 })), quality: 'Qadoq butun, soni mos' }, 14);
            const pay = () => { const d = C.suppDebt(s, sup, cur).balanceCur, x = Math.min(d, o.payableCur || d); if (d > 0) tryRun('buxgalter', 'pay.supplier', { supplierId: sup, sum: x, cur: x, method: 'otkazma' }, 12); }; if (sp.payDays) later(C.addDays(cur, sp.payDays + ri(-3, 1)), pay); else pay(); });
        }
      }
      if (i % 2 === 0) for (const wh of ['main', 'shop']) run('omborchi', 'climate.add', { wh, temp: 18 + ri(0, 5), hum: left < 2 && wh === 'main' ? 64 : ri(43, 57) }, 9);
      if (cur.slice(8) === '28') { const ids = pid.filter(() => rnd() < .5); for (const wh of ['main', 'shop']) run('omborchi', 'stock.count', { wh, note: 'Oylik inventarizatsiya', lines: ids.map(id => ({ pid: id, fact: Math.max(0, C.st(s, id)[wh] - (rnd() < .07 && C.free(s, id) > 3 ? ri(1, 2) : 0)), bad: 0 })) }, 18); }
      if (cur.slice(8) === '20') { const v = C.balance(s, cur).liab.vat; if (v > 0) run('buxgalter', 'expense.add', { cat: C.VATPAY, sum: v, method: 'otkazma' }, 11); }
      if (cur.slice(8) === '04' && i > 30) { const m = C.addDays(cur, -10).slice(0, 7); if (left > 25) run('buxgalter', 'report.sign', { month: m }, 16); }
      if (i === 95) { const o = s.orders.filter(x => x.status === 'qabul').at(-2), l = o.lines[0]; tryRun('omborchi', 'po.return', { id: o.id, reason: 'Qadoq ichida nam tortgan', lines: [{ pid: l.pid, qty: 2 }] }, 15); }
      if (cur.slice(8) === '05') { for (const [cat, v] of [['Ish haqi', 23e6], ['Ijara', 8e6], ['Kommunal', 21e5], ['Reklama', 3e6], ['Soliq', 46e5]]) run('buxgalter', 'expense.add', { cat, sum: Math.round(v * (.96 + rnd() * .1) / 1e4) * 1e4, method: 'otkazma' }, 11); }
      if (wd === 5) run('buxgalter', 'expense.add', { cat: 'Transport', sum: ri(5, 9) * 1e5, method: 'otkazma', note: 'Mijozlarga yetkazish' }, 16);
      if (wd && left > 1) { const e = s.cash, d = rnd() < .06 ? -ri(1, 6) * 1000 : 0; run('kassir', 'cash.close', { counted: Math.max(0, e + d), handed: Math.max(0, Math.floor((e + d - 5e5) / 1e4) * 1e4) }, 19); }
      if (cur.slice(8) === '02' && left > 12) approve(pid.filter(id => C.stale(s, id)));
      cur = C.addDays(cur, 1);
    }
    cur = today; minute = 0;
    const lowP = pid.filter(id => C.qty(s, id) < s.products[id].min && dem[id]).slice(0, 4), base = lowP.length ? s.products[lowP[0]].supplierId : sid[2];
    const mine = pid.filter(id => s.products[id].supplierId === base && dem[id]).slice(0, 3);
    run('taminotchi', 'po.create', { supplierId: base, note: 'Yil oxiri zaxirasi', lines: mine.map(id => ({ pid: id, qty: s.products[id].min, price: P[pid.indexOf(id)][7] })) }, 0);
    run('direktor', 'promo.save', { name: 'Kalendarlar haftasi', pct: 7, group: G[3], from: C.addDays(today, -5), to: C.addDays(today, 10) }, 0); run('direktor', 'promo.approve', { id: s.promos.at(-1).id }, 0);
    run('menejer', 'promo.save', { name: 'Yil oxiri chegirmasi', pct: 10, group: G[2], from: today, to: C.addDays(today, 14) }, 0);
    return s;
  }
  return { build, USERS, ean };
})();
if (typeof module !== 'undefined') module.exports = REXO_SEED;
