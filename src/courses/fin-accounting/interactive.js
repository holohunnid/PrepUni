// Financial Accounting: quick tests and four small calculators.
// Every block below does nothing when its markup is not on the current page.
//   quick tests   .panel.quiz[data-quiz]  (all modules), score overview in #qdash (module 40)
//   inventory     #inv-layers / #inv-end / #inv-out    (module 18)
//   depreciation  #dep-cost / #dep-res / #dep-life / #dep-out   (module 21)
//   bonds         #bd-face / #bd-cpn / #bd-mkt / #bd-yrs / #bd-freq / #bd-out   (module 31)
//   DuPont        #dp-ni / #dp-s / #dp-a / #dp-e / #dp-out   (module 33)
const $ = (id) => document.getElementById(id);
const ACT = {};
const num = (id) => parseFloat($(id)?.value) || 0;
const money = (x, d = 0) => (x < 0 ? '(' : '') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) + (x < 0 ? ')' : '');
const pct = (x, d = 1) => (100 * x).toFixed(d) + '%';
const table = (head, rows) => `<table><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const readout = (items) => `<div class="readout">${items.map((s) => `<span>${s}</span>`).join('')}</div>`;
const watch = (ids, fn) => { if (!ids.every((id) => $(id))) return; ids.forEach((id) => $(id).addEventListener('input', fn)); fn(); };

// ---------- inventory: FIFO, LIFO, weighted average (periodic) ----------
watch(['inv-layers', 'inv-end', 'inv-out'], () => {
  const out = $('inv-out');
  const layers = $('inv-layers').value.split('\n').map((l) => l.split(/[,;\s]+/).filter(Boolean).map(Number)).filter((l) => l.length >= 2 && l[0] > 0 && l[1] >= 0);
  const units = layers.reduce((s, l) => s + l[0], 0), cost = layers.reduce((s, l) => s + l[0] * l[1], 0), end = Math.max(0, num('inv-end'));
  if (!layers.length) { out.innerHTML = '<p class="muted">Enter at least one layer.</p>'; return; }
  if (end > units) { out.innerHTML = `<p class="muted">Units on hand (${end}) exceed units available (${units}).</p>`; return; }
  const take = (ls, n) => { let left = n, c = 0; for (const [u, p] of ls) { const k = Math.min(u, left); c += k * p; left -= k; if (!left) break; } return c; };
  const fifoEnd = take([...layers].reverse(), end), lifoEnd = take(layers, end), avg = cost / units, waEnd = end * avg;
  out.innerHTML = readout([`available <b>${units.toLocaleString('en-US')}</b> units, <b>${money(cost, 2)}</b>`, `sold <b>${(units - end).toLocaleString('en-US')}</b>`, `average cost <b>${avg.toFixed(4)}</b>`])
    + table(['', 'FIFO', 'LIFO', 'Wtd avg'], [
      ['Ending inventory', money(fifoEnd, 2), money(lifoEnd, 2), money(waEnd, 2)],
      ['COGS', money(cost - fifoEnd, 2), money(cost - lifoEnd, 2), money(cost - waEnd, 2)],
      ['LIFO reserve', '', money(fifoEnd - lifoEnd, 2), ''],
    ]);
});

// ---------- depreciation: three methods side by side ----------
watch(['dep-cost', 'dep-res', 'dep-life', 'dep-out'], () => {
  const C = num('dep-cost'), R = num('dep-res'), n = Math.min(40, Math.max(1, Math.round(num('dep-life')))), out = $('dep-out');
  if (C <= 0 || R < 0 || R >= C) { out.innerHTML = '<p class="muted">Cost must be positive and above the residual value.</p>'; return; }
  const sl = (C - R) / n, rows = []; let nbv = C, nbvSL = C;
  for (let y = 1; y <= n; y++) {
    let d = nbv * 2 / n; if (nbv - d < R || y === n) d = nbv - R; d = Math.max(0, d); nbv -= d; nbvSL -= sl;
    rows.push([y, money(sl), money(nbvSL), money(d), money(nbv)]);
  }
  out.innerHTML = readout([`straight-line <b>${money(sl)}</b> per year`, `DDB rate <b>${pct(2 / n)}</b>`, `total depreciation <b>${money(C - R)}</b> under every method`])
    + table(['Year', 'SL expense', 'SL book value', 'DDB expense', 'DDB book value'], rows)
    + '<p class="muted">DDB never goes below residual value: the year it would, and the last year, are capped at the amount that brings book value to residual. Units of production needs the units used each year: rate = (cost − residual) ÷ total units.</p>';
});

// ---------- bonds: issue price and effective-interest schedule ----------
watch(['bd-face', 'bd-cpn', 'bd-mkt', 'bd-yrs', 'bd-freq', 'bd-out'], () => {
  const F = num('bd-face'), m = +$('bd-freq').value || 1, n = Math.min(60, Math.max(1, Math.round(num('bd-yrs') * m))), c = F * num('bd-cpn') / 100 / m, i = num('bd-mkt') / 100 / m, out = $('bd-out');
  if (F <= 0 || i < 0) { out.innerHTML = '<p class="muted">Enter a positive face value and a non-negative market rate.</p>'; return; }
  const df = (t) => Math.pow(1 + i, -t);
  let P = F * df(n); for (let t = 1; t <= n; t++) P += c * df(t);
  const kind = Math.abs(P - F) < 0.5 ? 'par' : P < F ? `discount of <b>${money(F - P)}</b>` : `premium of <b>${money(P - F)}</b>`;
  const rows = [['issue', '', '', '', money(P)]]; let ca = P, tot = 0;
  for (let t = 1; t <= n; t++) { const ie = ca * i, am = ie - c; ca += am; tot += ie; if (t === n) ca = F; rows.push([t, money(c), money(ie), money(am), money(ca)]); }
  out.innerHTML = readout([`issue price <b>${money(P)}</b>`, kind, `total interest expense <b>${money(tot)}</b> = coupons ${money(c * n)} ${P <= F ? '+' : '−'} ${money(Math.abs(F - P))}`])
    + table(['Period', 'Cash coupon', `Interest expense (${(i * 100).toFixed(3).replace(/\.?0+$/, '')}%)`, P <= F ? 'Discount amortized' : 'Premium amortized (−)', 'Carrying amount'], rows);
});

// ---------- DuPont ----------
watch(['dp-ni', 'dp-s', 'dp-a', 'dp-e', 'dp-out'], () => {
  const ni = num('dp-ni'), s = num('dp-s'), a = num('dp-a'), e = num('dp-e'), out = $('dp-out');
  if (!s || !a || !e) { out.innerHTML = '<p class="muted">Sales, assets and equity must be non-zero.</p>'; return; }
  out.innerHTML = readout([`net margin <b>${pct(ni / s)}</b>`, `asset turnover <b>${(s / a).toFixed(2)}</b>`, `equity multiplier <b>${(a / e).toFixed(2)}</b>`, `ROA <b>${pct(ni / a)}</b>`, `ROE <b>${pct(ni / e)}</b>`])
    + `<p class="muted">Check: ${pct(ni / s)} × ${(s / a).toFixed(2)} × ${(a / e).toFixed(2)} = ${pct((ni / s) * (s / a) * (a / e))}.</p>`;
});

// ---------- quick tests: first click counts; answers are remembered in this browser ----------
const QK = 'prepusi-fa-quiz';
let QS = {}; try { QS = JSON.parse(localStorage.getItem(QK) || '{}'); } catch { /* private mode: scores last for this page only */ }
const qSave = () => { try { localStorage.setItem(QK, JSON.stringify(QS)); } catch { /* ignore */ } };
function quizInit() {
  document.querySelectorAll('.quiz').forEach((box) => {
    const key = box.dataset.quiz, qs = [...box.querySelectorAll('.mcq')], st = (QS[key] = { total: qs.length, a: (QS[key]?.a || []).slice(0, qs.length) });
    const reset = () => { st.a = []; qs.forEach((q) => { q.classList.remove('done'); q.querySelectorAll('.opts button').forEach((b) => b.classList.remove('ok', 'no')); }); score(); qSave(); dash(); };
    const score = () => {
      const d = st.a.filter((v) => v != null).length; st.ok = qs.filter((q, i) => st.a[i] === +q.dataset.ans).length;
      const r = box.querySelector('.qscore'); if (!r) return;
      r.innerHTML = `<span>answered <b>${d}/${qs.length}</b></span><span>right at first try <b>${st.ok}</b></span><span class="btns"><button type="button" class="qagain">try again</button></span>`;
      r.querySelector('.qagain').addEventListener('click', reset);
    };
    const mark = (q, k) => { const bs = [...q.querySelectorAll('.opts button')], ans = +q.dataset.ans; if (k !== ans) bs[k]?.classList.add('no'); bs[ans]?.classList.add('ok'); q.classList.add('done'); };
    qs.forEach((q, i) => {
      if (st.a[i] != null) mark(q, st.a[i]);
      [...q.querySelectorAll('.opts button')].forEach((b, k) => { b.type = 'button'; b.addEventListener('click', () => { if (st.a[i] == null) st.a[i] = k; mark(q, k); score(); qSave(); dash(); }); });
    });
    score();
  });
}
function dash() {
  const d = $('qdash'); if (!d) return; const rows = []; let ok = 0, done = 0;
  document.querySelectorAll('.side a.side-mod').forEach((a) => {
    const n = a.querySelector('.n')?.textContent, title = a.querySelector('.mod-t')?.textContent ?? ''; if (!n) return;
    const k = 's' + parseInt(n, 10), s = QS[k]; if (k === 's1' || k === 's39' || k === 's40') return;
    const dn = s ? s.a.filter((v) => v != null).length : 0; if (s) { ok += s.ok || 0; done += dn; }
    const p = dn ? Math.round(100 * (s.ok || 0) / dn) : null;
    rows.push(`<a href="${a.getAttribute('href')}" style="display:flex;gap:8px;align-items:center;padding:4px 8px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--panel2);color:var(--text);text-decoration:none"><span class="muted" style="font-variant-numeric:tabular-nums">${n}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${title}</span><b style="color:var(--${p == null ? 'dim' : p >= 80 ? 'green' : p >= 50 ? 'amber' : 'red'})">${s && dn ? `${s.ok || 0}/${s.total}` : '—'}</b></a>`);
  });
  d.innerHTML = readout([`answered so far <b>${done}</b>`, `right at first try <b>${ok}</b>${done ? ` (${Math.round(100 * ok / done)}%)` : ''}`, '<span class="muted">green ≥ 80% · amber ≥ 50% · red below</span>'])
    + `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px;margin:10px 0;font-size:12.5px">${rows.join('')}</div>`;
}
ACT.quizReset = () => { if (!confirm('Delete all saved quick-test answers for Financial Accounting?')) return; QS = {}; qSave(); location.reload(); };

// ---------- wiring ----------
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-do]'); if (b && ACT[b.dataset.do]) ACT[b.dataset.do](); });
quizInit(); dash();
