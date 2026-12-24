/* Ilova asosi: ma’lumot manbai (namuna yoki server), sahifalar, oynalar. */
const REXO_APP = (() => {
  const C = REXO, $ = s => document.querySelector(s), views = {}, acts = {}, store = {}, ui = { route: '', q: '', tab: {}, cart: [], method: 'naqd', channel: 'dokon' };
  const server = document.documentElement.dataset.mode === 'server', own = server || self === window.top; // own: oddiy brauzer oynasi, chop etish va yuklab olish erkin
  /* Xavfsiz shablon: qo‘yilgan har bir qiymat matnga aylantiriladi, faqat boshqa h`...` natijasi HTML bo‘lib qoladi. */
  class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const put = v => (v instanceof Html ? v.s : Array.isArray(v) ? v.map(put).join('') : v == null || v === false ? '' : esc(v));
  const h = (t, ...v) => new Html(t.reduce((a, x, i) => a + put(v[i - 1]) + x));

  const NB = '\u00a0', grp = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const f = {
    n: (v, d = 0) => { const [a, b] = Math.abs(v).toFixed(d).split('.'); return (v < 0 && Number(Math.abs(v).toFixed(d)) ? '−' : '') + grp(a) + (b ? ',' + b : ''); },
    q: v => f.n(v, Number.isInteger(v) ? 0 : v * 10 % 1 ? 3 : 1).replace(/(,\d*?)0+$/, '$1'), m: v => f.n(v) + NB + 'so‘m', p: v => f.n(v, 1) + '%',
    mln: v => (Math.abs(v) >= 1e9 ? f.n(v / 1e9, 2) + NB + 'mlrd' : Math.abs(v) >= 1e6 ? f.n(v / 1e6, Math.abs(v) < 1e8 ? 1 : 0) + NB + 'mln' : f.n(v)),
    d: v => { const d = v.length > 10 ? C.day(v) : v; return `${d.slice(8)}.${d.slice(5, 7)}.${d.slice(0, 4)}`; }, t: v => new Date(+new Date(v) + 18e6).toISOString().slice(11, 16),
    mon: d => ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'][+d.slice(5, 7) - 1],
  };
  const norm = s => String(s).toLowerCase().replace(/[‘’'`ʻʼ]/g, '').replace(/×/g, 'x');
  const hit = (q, ...a) => { const t = norm(a.join(' ')); return norm(q).split(/\s+/).every(w => t.includes(w)); };
  const today = () => C.day(new Date().toISOString()), can = t => C.can(store.role, t), sees = () => C.COST_ROLES.includes(store.role);

  let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); };
  const mem = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };

  /* Namuna: amallar shu brauzerda saqlanadi va har ochilganda yadro orqali qayta o‘tkaziladi. */
  const KEY = 'rexo-namuna-2'; let log;
  const demo = {
    start() {
      log = mem.get(KEY); if (!log?.ops?.length) log = { now: new Date().toISOString(), blank: !!log?.blank, ops: [] };
      const load = () => { store.s = log.blank ? C.empty() : REXO_SEED.build(log.now); for (const o of log.ops) C.apply(store.s, o.type, o.p, o); };
      try { load(); } catch { log = { now: new Date().toISOString(), ops: [] }; load(); }
      store.role = mem.get(KEY + '-rol') || 'direktor'; if (!C.ROLES[store.role]) store.role = 'direktor'; store.user = REXO_SEED.USERS[store.role];
    },
    async op(type, p) { const c = { at: new Date().toISOString(), user: store.user, role: store.role }, clean = JSON.parse(JSON.stringify(p || {})), ref = C.apply(store.s, type, clean, c); log.ops.push({ type, p: clean, ...c }); mem.set(KEY, log); return ref; },
    reset(blank) { log = { now: new Date().toISOString(), blank, ops: [] }; mem.set(KEY, log); demo.start(); ui.cart = []; saveCart(); go(''); render(); },
  };
  const api = async (path, body, method) => {
    let r; try { r = await fetch('/api/' + path, { method: method || (body ? 'POST' : 'GET'), headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }); } catch { throw Object.assign(new Error('Server bilan aloqa yo‘q. Tarmoqni tekshiring'), { rexo: true }); }
    const j = await r.json().catch(() => ({})); if (r.status === 401 && path !== 'login') { store.s = null; render(); } if (!r.ok) throw Object.assign(new Error(j.error || 'Serverda xato yuz berdi'), { rexo: true }); return j;
  };
  let es; const remote = {
    async load() { const j = await api('state'); Object.assign(store, { s: j.state, role: j.role, user: j.name, v: j.v }); },
    async start() { try { await remote.load(); } catch (e) { store.s = null; return; } es?.close(); es = new EventSource('/api/events'); es.onmessage = async e => { if (+e.data > (store.v || 0)) { await remote.load().catch(() => {}); if (!$('#dlg').open) render(); } }; },
    async op(type, p) { const j = await api('op', { type, p }); await remote.load(); return j.ref; },
  };
  const op = async (type, p, msg) => { const ref = await (server ? remote : demo).op(type, p); render(); toast(msg || C.OPS[type].label + (/^[A-Z]+-\d/.test(ref) ? ': ' + ref : '')); return ref; };

  /* Sahifalar */
  const NAV = [['boshqaruv', 'Boshqaruv', ['direktor', 'buxgalter', 'taminotchi', 'menejer']], ['kassa', 'Kassa', ['direktor', 'kassir']], ['ulgurji', 'Ulgurji savdo', ['direktor', 'menejer', 'omborchi', 'buxgalter']], ['mijozlar', 'Mijozlar', ['direktor', 'menejer', 'buxgalter', 'kassir']], ['tovarlar', 'Tovarlar', Object.keys(C.ROLES)], ['ombor', 'Ombor', ['direktor', 'omborchi', 'buxgalter', 'taminotchi', 'menejer']], ['xarid', 'Xarid', ['direktor', 'taminotchi', 'buxgalter', 'omborchi']], ['narxlar', 'Narxlar', ['direktor', 'menejer', 'buxgalter']], ['hisobot', 'Hisobot', ['direktor', 'buxgalter']], ['sozlama', 'Sozlama', ['direktor', 'buxgalter']]];
  const allowed = () => NAV.filter(x => x[2].includes(store.role));
  const go = r => { if (location.hash.slice(1) !== r) location.hash = r; else render(); };
  const top = () => {
    $('#top').innerHTML = h`<div class="bar"><a class="logo" href="#">REXO</a><nav aria-label="Bo‘limlar">${store.s ? allowed().map(x => h`<a href="#${x[0]}"${x[0] === ui.route ? new Html(' aria-current="page"') : ''}>${x[1]}</a>`) : ''}</nav>${!store.s ? '' : server ? h`<div class="who"><span>${store.user}, ${C.ROLES[store.role]}</span><button data-do="logout">Chiqish</button></div>` : h`<div class="who"><span>Rol</span><select id="role" aria-label="Rolni tanlang">${Object.entries(C.ROLES).map(([k, v]) => h`<option value="${k}"${k === store.role ? new Html(' selected') : ''}>${v}</option>`)}</select></div>`}</div>`.s;
    let n = $('.note'); if (!server && !n) { n = document.createElement('div'); n.className = 'note'; n.innerHTML = '<div><span>Namuna: raqamlar o‘ylab topilgan.<span class="long"> Kiritganlaringiz faqat shu brauzerda saqlanadi.</span></span><button class="txt" data-do="demoReset">Qaytadan boshlash</button></div>'; $('#top').after(n); }
  };
  const render = () => {
    const a = document.activeElement, keep = a?.id && a.closest('main') ? [a.id, a.selectionStart, a.selectionEnd] : null;
    if (!store.s) { ui.route = ''; top(); $('#view').innerHTML = views.login().s; return; }
    const ok = allowed(), r = location.hash.slice(1); const next = ok.some(x => x[0] === r) ? r : ok[0][0]; if (next !== ui.route) { ui.route = next; ui.q = ''; scrollTo(0, 0); }
    top(); const v = views[ui.route]; $('#view').innerHTML = v.html().s; if (v.list && $('#list')) $('#list').innerHTML = v.list().s; v.after?.();
    if (keep) { const e = document.getElementById(keep[0]); if (e) { e.focus(); try { if (keep[1] != null) e.setSelectionRange(keep[1], keep[2]); } catch {} } }
    $('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); label(document);
  };
  const relist = () => { const v = views[ui.route]; if (v?.list && $('#list')) { $('#list').innerHTML = v.list().s; label($('#list')); } };
  const label = root => root.querySelectorAll('table.stack').forEach(t => { const l = [...t.tHead.rows[0].cells].map(c => c.textContent); for (const b of t.tBodies) for (const r of b.rows) { let i = 0; for (const c of r.cells) { c.dataset.l = l[i] || ''; i += c.colSpan; } } });

  /* Oyna */
  let D = null;
  const open = d => { D = d; const e = $('#dlg'); e.className = d.size || ''; const body = h`<div class="dh"><div><h2 id="dt">${d.title}</h2>${d.sub ? h`<small>${d.sub}</small>` : ''}</div><button type="button" data-do="close">Yopish</button></div><div class="db"><div class="err" role="alert"></div>${d.body}</div>${d.foot || d.submit ? h`<div class="df">${d.foot}${d.submit ? h`<button class="main" type="submit">${d.submit}</button>` : ''}</div>` : ''}`; e.innerHTML = d.submit ? h`<form id="df" novalidate>${body}</form>`.s : body.s; e.setAttribute('aria-labelledby', 'dt'); if (!e.open) e.showModal(); if (d.lines) drawLines(); label(e); d.after?.(e); e.scrollTop = 0; e.querySelector('.db input:not([type=checkbox]),.db select')?.focus({ preventScroll: true }); };
  const close = () => { D = null; $('#dlg').close(); };
  const error = m => { const e = $('#dlg .err'); if (e && $('#dlg').open) { e.textContent = m; $('#dlg').scrollTop = 0; } else toast(m); };
  const fail = e => { if (!e.rexo) console.error(e); error(e.rexo ? e.message : 'Kutilmagan xato. Sahifani yangilab, qayta urinib ko‘ring'); };
  const form = () => { const o = {}; for (const e of $('#df').elements) if (e.name) o[e.name] = e.type === 'checkbox' ? e.checked : e.value; return o; };
  const doc = d => open({ title: d.title, size: 'wide', body: h`<div class="doc"><div class="from"><b>${store.s.settings.company}</b><span>${[store.s.settings.address, store.s.settings.stir && 'STIR ' + store.s.settings.stir].filter(Boolean).join(', ')}</span></div><h2>${d.title}</h2><p class="c">${d.no}${d.no ? ', ' : ''}${f.d(d.at)}</p>${d.meta?.length ? h`<dl class="dl">${d.meta.filter(x => x[1]).map(([k, v]) => h`<dt>${k}</dt><dd>${v}</dd>`)}</dl>` : ''}<div class="scroll"><table><thead><tr>${d.head.map((x, i) => h`<th class="${i > (d.left || 1) ? 'n' : ''}">${x}</th>`)}</tr></thead><tbody>${d.rows.map(r => h`<tr>${r.map((x, i) => h`<td class="${i > (d.left || 1) ? 'n' : ''}">${x}</td>`)}</tr>`)}${d.sum ? h`<tr class="sum"><td colspan="${d.head.length - 1}">${d.sum[0]}</td><td class="n">${d.sum[1]}</td></tr>` : ''}</tbody></table></div>${d.note ? h`<p style="margin-top:14px">${d.note}</p>` : ''}<div class="sign">${(d.signs || ['Topshirdi', 'Qabul qildi']).map(x => h`<div>${x}</div>`)}</div></div>`, foot: h`${d.foot}${own ? h`<button data-do="print">Chop etish</button>` : ''}` });

  /* Satr kiritgich: xarid, buyurtma, ko‘chirish va sanoq oynalari uchun umumiy. */
  const drawLines = () => {
    const L = D.lines; $('#lines').innerHTML = h`${L.rows.length ? h`<div class="scroll"><table><thead><tr><th>Tovar</th>${L.cols.map(c => h`<th class="n">${c.label}</th>`)}<th></th></tr></thead><tbody>${L.rows.map((r, i) => { const p = store.s.products[r.pid]; return h`<tr><td>${p.name}<small>${L.info ? L.info(p, r) : p.sku + ', ' + p.unit}</small></td>${L.cols.map(c => h`<td class="n">${c.type === 'check' ? h`<input type="checkbox" data-line="${i}" data-k="${c.k}" aria-label="${c.label}"${r[c.k] ? new Html(' checked') : ''}>` : h`<input inputmode="decimal" data-line="${i}" data-k="${c.k}" value="${r[c.k] ?? ''}" aria-label="${p.name}: ${c.label}">`}</td>`)}<td>${L.fixed ? '' : h`<button type="button" class="txt bad" data-do="lineDel" data-id="${i}">Olib tashlash</button>`}</td></tr>`; })}</tbody></table></div>` : ''}${L.fixed ? '' : h`<div class="adder"><input id="add" autocomplete="off" placeholder="Tovar qo‘shish: nomi, artikul yoki shtrix-kod" aria-label="Tovar qo‘shish"><ul hidden></ul></div>`}`.s; total();
  };
  const total = () => { const e = $('#total'); if (e && D?.lines?.total) try { e.innerHTML = D.lines.total(form()).s; } catch (x) { if (!x.rexo) throw x; e.innerHTML = h`<span class="dim">${x.message}</span>`.s; } };
  const suggest = () => { const q = $('#add').value.trim(), ul = $('.adder ul'), L = D.lines; if (!q) { ul.hidden = true; return []; } const a = Object.values(store.s.products).filter(p => !p.off && !L.rows.some(r => r.pid === p.id) && hit(q, p.name, p.sku, p.barcode) && (!L.filter || L.filter(p))).slice(0, 8); ul.innerHTML = a.length ? a.map((p, i) => h`<li><button type="button" class="${i ? '' : 'on'}" data-do="lineAdd" data-id="${p.id}"><span>${p.name}</span><small>${L.info ? L.info(p, {}) : p.sku}</small></button></li>`.s).join('') : '<li style="padding:11px 14px">Topilmadi</li>'; ul.hidden = false; return a; };
  const addLine = id => { D.lines.rows.push({ pid: id, ...(D.lines.blank?.(store.s.products[id]) || {}) }); drawLines(); $('#add').focus(); };
  const saveCart = () => mem.set('rexo-savat', ui.cart);

  const save = async (name, data) => {
    if (own) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); return; }
    const d = store.dl; if (!d) { toast('Bu ko‘rinishda fayl yuklab bo‘lmaydi'); return; }
    try { await d.save({ filename: name, data }); toast('Fayl saqlandi'); } catch (e) { if (e?.code !== 'declined') toast('Fayl saqlanmadi. Birozdan keyin qayta urinib ko‘ring'); }
  };

  Object.assign(acts, {
    close, print: () => { let e = $('#paper'); if (!e) { e = document.createElement('div'); e.id = 'paper'; document.body.append(e); } e.replaceChildren($('#dlg .doc').cloneNode(true)); print(); }, lineAdd: id => addLine(id), lineDel: i => { D.lines.rows.splice(+i, 1); drawLines(); }, tab: (id, e) => { ui.tab[ui.route] = id; ui.q = ''; render(); },
    demoReset: () => open({ title: 'Namunani qaytadan boshlash', size: 'small', body: h`<p>Siz kiritgan barcha amallar o‘chadi. Namuna raqamlari bilan yoki butunlay bo‘sh tizimdan boshlashingiz mumkin.</p>`, foot: h`<button data-do="demoGo" data-id="1">Bo‘sh tizim</button><button class="main" data-do="demoGo">Namuna raqamlari bilan</button>` }),
    demoGo: b => { close(); demo.reset(!!b); }, logout: async () => { es?.close(); await api('logout', {}).catch(() => {}); store.s = null; render(); },
  });
  const run = async (fn, ...a) => { try { await fn(...a); } catch (e) { fail(e); } };
  let busy = false;
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && acts[b.dataset.do]) { if (b.tagName === 'TR' && e.target.closest('button,a,input')) return; if (b.tagName === 'BUTTON') e.preventDefault(); run(acts[b.dataset.do], b.dataset.id, b); } else if (e.target.id === 'dlg' && !D?.submit) close(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'add') { e.preventDefault(); const a = suggest(); if (a.length) addLine(a[0].id); }
    else if (e.key === 'Enter' && e.target.matches?.('tr[data-do]')) e.target.click();
    else if (e.key === 'Enter' && e.target.id === 'q' && views[ui.route].enter) { e.preventDefault(); run(views[ui.route].enter, e.target.value); }
  });
  document.addEventListener('submit', async e => { e.preventDefault(); if (e.target.id === 'login') return run(acts.login, e.target); if (!D?.save || busy) return; busy = true; const b = $('#dlg [type=submit]'); b.disabled = true; try { await D.save(form(), D.lines?.rows); } catch (x) { fail(x); } finally { busy = false; b.disabled = false; } });
  document.addEventListener('input', e => {
    const t = e.target; if (t.id === 'q') { ui.q = t.value; relist(); } else if (t.id === 'add') suggest(); else if (t.dataset.line) { D.lines.rows[+t.dataset.line][t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value; total(); } else if (t.closest('#df')) total();
  });
  document.addEventListener('change', e => { const t = e.target; if (t.id === 'role') { store.role = t.value; store.user = REXO_SEED.USERS[t.value]; mem.set(KEY + '-rol', t.value); location.hash = ''; ui.route = ''; render(); } else if (t.dataset.f) { ui[t.dataset.f] = t.value; render(); } else if (t.dataset.on) run(acts[t.dataset.on], t.value, t); });
  $('#dlg').addEventListener('close', () => { if (!$('#dlg').open) D = null; });
  addEventListener('hashchange', () => { if ($('#dlg').open) close(); render(); });

  views.login = () => h`<form id="login" class="login"><h1>REXO savdo hisobi</h1><label>Login<input id="lg" name="login" autocomplete="username" required></label><label>Parol<input id="pw" name="password" type="password" autocomplete="current-password" required></label><p class="badt" id="le" role="alert"></p><button class="main">Kirish</button></form>`;
  acts.login = async t => { try { await api('login', { login: t.elements.login.value, password: t.elements.password.value }); } catch (e) { $('#le').textContent = e.message; return; } await remote.start(); render(); };
  const boot = async () => { ui.cart = mem.get('rexo-savat') || []; if (server) await remote.start(); else { demo.start(); window.claude?.use?.('downloads').then(d => { store.dl = d; if (d && ui.route === 'hisobot') render(); }).catch(() => {}); } if (store.s) ui.cart = ui.cart.filter(l => store.s.products[l.pid]); render(); };
  return { boot, C, $, h, Html, f, hit, today, can, sees, store, ui, views, acts, open, close, doc, op, api, toast, render, relist, save, go, saveCart, server, own, total, drawLines, form, dlg: () => D, error };
})();
