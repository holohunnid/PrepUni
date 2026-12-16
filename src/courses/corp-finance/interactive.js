// Corporate Finance (L. Frésard): calculators, figures and quick tests.
// Same conventions as the other courses: vanilla SVG, colours from CSS variables,
// 'themechange' repaints, and every block does nothing when its markup is absent.
//   annuity tv_* (05) · loan ln_* (06) · NPV profile np_* (10) · HomeNet hn_* (15)
//   WACC wc_* (20) · bond price curve bo_* (24) · dividend model dd_* (29)
//   MM mm_* (33) · trade-off al_* (36) · WACC vs APV va_* (41)
//   funding round pm_* (45) · rights issue rt_* (47) · scores #qdash (51)
const NS = 'http://www.w3.org/2000/svg';
const DRAW = [], ACT = {};
const $ = (id) => document.getElementById(id);
const C = (n) => getComputedStyle(document.body).getPropertyValue('--' + n).trim();
const clean = (s) => String(s).replace(/[−–]/g, '-').replace(/(\d),(?=\d{3}(\D|$))/g, '$1');
const val = (id) => { const x = parseFloat(clean($(id)?.value ?? '')); return Number.isFinite(x) ? x : 0; };
const fmt = (x, d = 2) => Number.isFinite(x) ? (x < -0.5 * 10 ** -d ? '−' : '') + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
const pct = (x, d = 2) => fmt(100 * x, d) + '%';
const B = (s) => `<b>${s}</b>`;
const spans = (items) => items.map((s) => `<span>${s}</span>`).join('');
const readout = (items) => `<div class="readout">${spans(items)}</div>`;
const warn = (s) => `<p class="muted">${s}</p>`;
const table = (head, rows) => `<div style="overflow-x:auto"><table><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;

// run fn now and whenever one of the inputs changes
function watch(ids, outId, fn, themed) {
  if (!$(outId) || !ids.every((id) => $(id))) return;
  const run = () => { ids.forEach((id) => { const l = $(id + '_v'); if (l) l.textContent = $(id).value; }); fn($(outId)); };
  ids.forEach((id) => $(id).addEventListener('input', run)); run();
  if (themed) DRAW.push(run);
}

// ---------- finance ----------
const annuity = (r, n) => Math.abs(r) < 1e-12 ? n : (1 - (1 + r) ** -n) / r;
const npv = (r, cf) => cf.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
function bisect(f, a, b) { let fa = f(a); for (let i = 0; i < 100; i++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } } return (a + b) / 2; }
// every sign change of f on [a, b]
function roots(f, a, b, n = 2000) { const r = []; let x0 = a, f0 = f(a); for (let i = 1; i <= n; i++) { const x = a + (b - a) * i / n, y = f(x); if (f0 === 0) r.push(x0); else if (f0 * y < 0) r.push(bisect(f, x0, x)); x0 = x; f0 = y; } return r; }

// ---------- SVG plot ----------
function el(tag, at, p) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); p.appendChild(e); return e; }
function text(p, x, y, s, fill = 'muted', anchor = 'start', size = 11) { const t = el('text', { x, y, fill: C(fill), 'font-size': size, 'text-anchor': anchor }, p); t.textContent = s; return t; }
function ticks(lo, hi, n = 5) { const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p, st = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p, out = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v); return out; }
function plot(id, x0, x1, y0, y1, xf, yf, xlab, ylab) {
  const s = $(id), [, , W, H] = s.getAttribute('viewBox').split(' ').map(Number); s.innerHTML = '';
  const L = 58, R = 14, T = 22, Bm = 36, X = (v) => L + (v - x0) / (x1 - x0) * (W - L - R), Y = (v) => H - Bm - (v - y0) / (y1 - y0) * (H - T - Bm);
  for (const v of ticks(y0, y1, 4)) { el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: C('border'), 'stroke-width': v === 0 ? 1.6 : 0.7 }, s); text(s, L - 6, Y(v) + 4, yf(v), 'muted', 'end', 10); }
  for (const v of ticks(x0, x1, 6)) text(s, X(v), H - Bm + 14, xf(v), 'muted', 'middle', 10);
  text(s, W - R, H - 6, xlab, 'muted', 'end', 10.5); text(s, 6, 12, ylab, 'muted', 'start', 10.5);
  return {
    s, X, Y, W, H, L, R, T, Bm,
    line(f, col, dash, a = x0, b = x1) { let d = '', pen = false; for (let i = 0; i <= 200; i++) { const x = a + (b - a) * i / 200, y = f(x); if (!Number.isFinite(y) || y > y1 + (y1 - y0) * 0.001 || y < y0 - (y1 - y0) * 0.001) { pen = false; continue; } d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1); pen = true; } el('path', { d: d || 'M0 0', fill: 'none', stroke: C(col), 'stroke-width': 2.2, ...(dash ? { 'stroke-dasharray': '5 4' } : {}) }, s); },
    dot(x, y, col) { if (y <= y1 && y >= y0 && x >= x0 && x <= x1) el('circle', { cx: X(x), cy: Y(y), r: 4.5, fill: C(col) }, s); },
    vline(x, col) { el('line', { x1: X(x), x2: X(x), y1: T, y2: H - Bm, stroke: C(col), 'stroke-dasharray': '3 3' }, s); },
  };
}
const span = (a, pad = 0.08) => { let lo = Math.min(...a), hi = Math.max(...a); if (hi - lo < 1e-9) { lo -= 1; hi += 1; } const p = (hi - lo) * pad; return [lo - p, hi + p]; };

// ---------- 05 annuity / growing annuity / perpetuity ----------
watch(['tv_c', 'tv_r', 'tv_g', 'tv_n'], 'tv_out', (out) => {
  const c = val('tv_c'), r = val('tv_r') / 100, g = val('tv_g') / 100, n = Math.round(val('tv_n'));
  if (r <= -1 || n < 1) { out.innerHTML = warn('Enter a rate above −100% and at least one period.'); return; }
  const pv = Math.abs(r - g) < 1e-12 ? n * c / (1 + r) : c / (r - g) * (1 - ((1 + g) / (1 + r)) ** n);
  out.innerHTML = readout([`PV, first payment in one period ${B(fmt(pv))}`, `PV, first payment today ${B(fmt(pv * (1 + r)))}`, `FV at period ${n} ${B(fmt(pv * (1 + r) ** n))}`, `PV if it never stops ${B(r > g ? fmt(c / (r - g)) : 'infinite (g ≥ r)')}`]);
});

// ---------- 06 loan ----------
watch(['ln_p', 'ln_r', 'ln_y', 'ln_m'], 'ln_out', (out) => {
  const P = val('ln_p'), i = val('ln_r') / 1200, n = Math.round(val('ln_y') * 12), m = Math.round(val('ln_m'));
  if (P <= 0 || n < 1 || i < 0 || m < 0 || m > n) { out.innerHTML = warn('Check the inputs: months paid must be between 0 and the length of the loan.'); return; }
  const c = P / annuity(i, n), bal = c * annuity(i, n - m), bal1 = m ? c * annuity(i, n - m + 1) : 0;
  out.innerHTML = readout([`monthly payment ${B(fmt(c))}`, `balance after ${m} months ${B(fmt(bal))}`, `total interest ${B(fmt(c * n - P))}`, `EAR ${B(pct((1 + i) ** 12 - 1))}`])
    + (m ? warn(`Payment number ${m}: ${fmt(bal1 * i)} of interest and ${fmt(c - bal1 * i)} of principal.`) : '');
});

// ---------- 10 NPV profile ----------
watch(['np_a', 'np_b', 'np_r'], 'np_out', (out) => {
  const parse = (id) => $(id).value.replace(/[−–]/g, '-').split(/[,;\s]+/).filter(Boolean).map(Number);
  const a = parse('np_a'), b = parse('np_b'), r = val('np_r') / 100;
  if (a.length < 2 || [...a, ...b].some((x) => !Number.isFinite(x)) || r <= -1) { $('npsvg').innerHTML = ''; out.innerHTML = '<span>Write the cash flows as numbers separated by commas.</span>'; return; }
  const two = b.length > 1, irr = (cf) => roots((x) => npv(x, cf), -0.5, 5, 6000), ia = irr(a), ib = two ? irr(b) : [];
  const xmax = Math.min(1.2, Math.max(0.3, 1.35 * Math.max(r, ...ia, ...ib))), xs = Array.from({ length: 41 }, (_, i) => xmax * i / 40);
  const [y0, y1] = span([0, ...xs.map((x) => npv(x, a)), ...(two ? xs.map((x) => npv(x, b)) : [])]);
  const p = plot('npsvg', 0, xmax, y0, y1, (v) => fmt(100 * v, 0) + '%', (v) => fmt(v, Math.abs(y1 - y0) < 8 ? 1 : 0), 'discount rate', 'NPV');
  p.vline(Math.min(r, xmax), 'amber'); p.line((x) => npv(x, a), 'green'); p.dot(r, npv(r, a), 'green'); ia.forEach((x) => p.dot(x, 0, 'green'));
  if (two) { p.line((x) => npv(x, b), 'blue'); p.dot(r, npv(r, b), 'blue'); ib.forEach((x) => p.dot(x, 0, 'blue')); }
  const name = (v) => v.length ? v.map((x) => pct(x, 1)).join(' and ') : 'none';
  const items = [`${two ? 'first: ' : ''}NPV at ${pct(r, 1)} ${B(fmt(npv(r, a)))}`, `IRR ${B(name(ia))}`];
  if (two) {
    const d = Array.from({ length: Math.max(a.length, b.length) }, (_, t) => (b[t] || 0) - (a[t] || 0)), x = roots((q) => npv(q, d), 0.0001, 3, 6000);
    items.push(`second: NPV ${B(fmt(npv(r, b)))}`, `IRR ${B(name(ib))}`, `the lines cross at ${B(name(x))}`);
    const best = Math.max(npv(r, a), npv(r, b)); items.push(best <= 0 ? 'both NPVs are negative: choose neither' : `higher NPV: ${B(npv(r, a) >= npv(r, b) ? 'first (green)' : 'second (blue)')}`);
  } else items.push(npv(r, a) > 0 ? 'NPV > 0: accept' : 'NPV ≤ 0: reject');
  out.innerHTML = spans(items);
}, true);

// ---------- 15 HomeNet ----------
watch(['hn_u', 'hn_p', 'hn_c', 'hn_k', 'hn_r'], 'hn_out', (out) => {
  const u = val('hn_u'), k = val('hn_k') / 100, r = val('hn_r') / 100;
  const s = u * val('hn_p') - k * u * 100, cg = u * val('hn_c') - k * u * 60, ni = (s - cg - 3000 - 1500) * 0.6, w = 0.15 * (s - cg);
  const f = [-16500, ni + 1500 - w, ni + 1500, ni + 1500, ni + 1500, -900 + 1500 + w], v = npv(r, f), irr = roots((x) => npv(x, f), -0.5, 3)[0];
  out.innerHTML = spans([`NPV ${B('$' + fmt(v, 0) + ' thousand')}`, `IRR ${B(irr == null ? 'none' : pct(irr, 1))}`, v > 0 ? 'launch' : 'do not launch']);
  const [y0, y1] = span([0, -16500, ...f]), p = plot('hnsvg', -0.6, 5.6, y0, y1, (x) => Number.isInteger(x) ? 'year ' + x : '', (x) => fmt(x, 0), '', 'free cash flow ($ thousand)');
  f.forEach((c, t) => { const yt = p.Y(Math.max(c, 0)), h = Math.abs(p.Y(c) - p.Y(0)); el('rect', { x: p.X(t) - 24, y: yt, width: 48, height: Math.max(h, 1), fill: C(c < 0 ? 'red' : 'green'), opacity: 0.8 }, p.s); text(p.s, p.X(t), c < 0 ? yt + h - 6 : yt - 4, fmt(c, 0), 'text', 'middle', 10); });
}, true);

// ---------- 20 unlever, relever, WACC ----------
watch(['wc_be', 'wc_bd', 'wc_d', 'wc_e', 'wc_rf', 'wc_mrp', 'wc_de', 'wc_bd2', 'wc_t'], 'wc_out', (out) => {
  const D = val('wc_d'), E = val('wc_e'), de = val('wc_de'), rf = val('wc_rf') / 100, m = val('wc_mrp') / 100, t = val('wc_t') / 100, b2 = val('wc_bd2');
  if (D < 0 || E <= 0 || de < 0) { out.innerHTML = warn('Debt and equity values must be positive.'); return; }
  const bu = (E * val('wc_be') + D * val('wc_bd')) / (D + E), be = bu + de * (bu - b2), re = rf + be * m, rd = rf + b2 * m, d = de / (1 + de);
  out.innerHTML = table(['Step', 'Result'], [
    ['1. Unlever: asset beta of the comparable', fmt(bu, 3)], ['2. Unlevered cost of capital r<sub>U</sub>', pct(rf + bu * m)],
    ['3. Relever: your equity beta', fmt(be, 3)], ['4. Your cost of equity r<sub>E</sub>', pct(re)], ['5. Your cost of debt r<sub>D</sub>', pct(rd)],
    [`6. Weights E/V and D/V`, `${pct(1 - d, 1)} / ${pct(d, 1)}`], [B('7. WACC'), B(pct((1 - d) * re + d * rd * (1 - t)))]]);
});

// ---------- 24 bond price and yield ----------
watch(['bo_f', 'bo_c', 'bo_n1', 'bo_n2', 'bo_y'], 'bo_out', (out) => {
  const F = val('bo_f'), c = F * val('bo_c') / 100, y = val('bo_y') / 100, N = [val('bo_n1'), val('bo_n2')].map((n) => Math.round(n));
  if (F <= 0 || c < 0 || N.some((n) => n < 1 || n > 100)) { $('bosvg').innerHTML = ''; out.innerHTML = '<span>Face value must be positive and maturities between 1 and 100 years.</span>'; return; }
  const price = (n, q) => c * annuity(q, n) + F * (1 + q) ** -n, xm = 0.2, top = Math.max(...N.map((n) => price(n, 0.005)));
  const p = plot('bosvg', 0, xm, 0, top * 1.04, (v) => fmt(100 * v, 0) + '%', (v) => fmt(v, 0), 'yield to maturity', 'price');
  el('line', { x1: p.L, x2: p.W - p.R, y1: p.Y(F), y2: p.Y(F), stroke: C('muted'), 'stroke-dasharray': '4 4' }, p.s); text(p.s, p.W - p.R, p.Y(F) - 5, 'face value', 'muted', 'end', 10);
  ['green', 'blue'].forEach((col, i) => { p.line((q) => price(N[i], q), col, false, 0.005); p.dot(y, price(N[i], y), col); text(p.s, p.W - p.R - 4, p.T + 14 + 15 * i, `${N[i]} years`, col, 'end'); });
  out.innerHTML = spans(N.flatMap((n) => [`${n} years: ${B(fmt(price(n, y)))}`, `yield +1 point: ${B(pct(price(n, y + 0.01) / price(n, y) - 1, 1))}`]).concat([Math.abs(y * F - c) < 1e-6 * F ? 'par' : y * F < c ? 'premium' : 'discount']));
}, true);

// ---------- 29 two-stage dividend model ----------
watch(['dd_d', 'dd_g1', 'dd_n', 'dd_g2', 'dd_r'], 'dd_out', (out) => {
  const d = val('dd_d'), g1 = val('dd_g1') / 100, g2 = val('dd_g2') / 100, r = val('dd_r') / 100, n = Math.round(val('dd_n'));
  if (r <= g2) { out.innerHTML = warn('The long-run growth rate must be below the cost of equity.'); return; }
  if (n < 1 || n > 60) { out.innerHTML = warn('Use between 1 and 60 years of fast growth.'); return; }
  let pv = 0; const rows = []; for (let t = 1; t <= n; t++) { const q = d * (1 + g1) ** (t - 1), w = q / (1 + r) ** t; pv += w; rows.push([t, fmt(q, 3), fmt(w, 3)]); }
  const P = d * (1 + g1) ** (n - 1) * (1 + g2) / (r - g2), tv = P / (1 + r) ** n;
  out.innerHTML = readout([`price today ${B(fmt(pv + tv))}`, `P<sub>${n}</sub> = ${B(fmt(P))}`, `share of the value after year ${n} ${B(pct(tv / (pv + tv), 0))}`]) + table(['Year', 'Dividend', 'PV'], [...rows, [`${n}: price`, fmt(P, 3), fmt(tv, 3)]]);
});

// ---------- 33 leverage, cost of equity, WACC ----------
watch(['mm_u', 'mm_d', 'mm_t', 'mm_l'], 'mm_out', (out) => {
  const u = val('mm_u') / 100, rd = val('mm_d') / 100, t = val('mm_t') / 100, l = val('mm_l') / 100;
  const re = (x) => u + x / (1 - x) * (u - rd), w = (x) => u - x * t * rd, hi = Math.max(0.3, Math.min(0.6, re(Math.max(l, 0.5)) * 1.15));
  const p = plot('mmsvg', 0, 0.8, 0, hi, (v) => fmt(100 * v, 0) + '%', (v) => fmt(100 * v, 0) + '%', 'debt ÷ value', 'rate');
  p.line(re, 'green'); p.line(w, 'amber'); p.line(() => rd, 'blue'); p.vline(l, 'muted'); p.dot(l, re(l), 'green'); p.dot(l, w(l), 'amber'); p.dot(l, rd, 'blue');
  [['green', 'cost of equity'], ['amber', 'WACC'], ['blue', 'cost of debt']].forEach(([c, s], i) => text(p.s, p.L + 10, p.T + 14 + 15 * i, s, c));
  out.innerHTML = spans([`r<sub>E</sub> ${B(pct(re(l)))}`, `WACC ${B(pct(w(l)))}`, `r<sub>U</sub> ${B(pct(u))}`, rd > u ? 'r<sub>D</sub> above r<sub>U</sub> is not realistic: debt is safer than the assets' : t ? `the tax saving lowers the WACC by ${B(fmt(100 * (u - w(l))))} points` : 'without tax, the WACC does not move']);
}, true);

// ---------- 36 Alpine: trade-off ----------
watch(['al_t', 'al_c'], 'al_out', (out) => {
  const t = val('al_t') / 100, c = val('al_c'), D = [0, 100, 200, 300, 400, 500], q = [0, 0.01, 0.05, 0.125, 0.275, 0.5], V = D.map((d, i) => 500 + t * d - c * q[i]), S = D.map((d) => 500 + t * d);
  const [y0, y1] = span([500, ...V, ...S]), p = plot('alsvg', 0, 520, y0, y1, (v) => fmt(v, 0), (v) => fmt(v, 0), 'debt (CHF m)', 'firm value (CHF m)');
  const path = (a, col, dash) => { el('path', { d: a.map((v, i) => (i ? 'L' : 'M') + p.X(D[i]) + ' ' + p.Y(v)).join(''), fill: 'none', stroke: C(col), 'stroke-width': 2.2, ...(dash ? { 'stroke-dasharray': '5 4' } : {}) }, p.s); };
  path(S, 'blue', true); path(V, 'green'); const top = Math.max(...V), best = D.filter((_, i) => V[i] > top - 1e-6);
  V.forEach((v, i) => p.dot(D[i], v, v > top - 1e-6 ? 'amber' : 'green'));
  text(p.s, p.L + 10, p.T + 12, 'with tax shield only', 'blue'); text(p.s, p.L + 10, p.T + 27, 'after distress costs', 'green');
  out.innerHTML = spans([`best debt ${B(best.join(' or '))}`, `value ${B(fmt(top, 1))}`, `gain over no debt ${B(fmt(top - 500, 1))}`, `D/(D+E) ${B(best.map((d) => pct(d / top, 1)).join(' or '))}`]);
}, true);

// ---------- 41 WACC against APV ----------
watch(['va_i', 'va_f', 'va_n', 'va_u', 'va_d', 'va_l', 'va_t'], 'va_out', (out) => {
  const I = val('va_i'), f = val('va_f'), n = Math.round(val('va_n')), u = val('va_u') / 100, rd = val('va_d') / 100, l = val('va_l') / 100, t = val('va_t') / 100;
  if (n < 1 || n > 100 || l < 0 || l >= 1 || u <= 0) { out.innerHTML = '<span>Use 1 to 100 years, D/V between 0 and 99%, and a positive r<sub>U</sub>.</span>'; return; }
  const w = u - l * t * rd, V = f * annuity(w, n), vu = f * annuity(u, n); let ts = 0, fx = 0;
  for (let k = 1; k <= n; k++) { const debt = l * f * annuity(w, n - k + 1); ts += t * rd * debt / (1 + u) ** k; fx += t * rd * debt / (1 + rd) ** k; }
  out.innerHTML = spans([`WACC ${B(pct(w))}`, `WACC method: value ${B(fmt(V))}, NPV ${B(fmt(V - I))}`, `APV: ${B(fmt(vu))} + ${B(fmt(ts))} = ${B(fmt(vu + ts))}`, `debt today ${B(fmt(l * V))}`, `same debt amounts, but fixed in advance: shield ${B(fmt(fx))}`]);
});

// ---------- 45 funding round ----------
watch(['pm_s', 'pm_p', 'pm_n'], 'pm_out', (out) => {
  const s = val('pm_s'), p = val('pm_p'), n = val('pm_n');
  if (s <= 0 || p <= 0 || n < 0) { out.innerHTML = '<span>Enter positive numbers.</span>'; return; }
  out.innerHTML = spans([`raised ${B(fmt(n * p, 0))}`, `pre-money ${B(fmt(s * p, 0))}`, `post-money ${B(fmt((s + n) * p, 0))}`, `old holders ${B(pct(s / (s + n), 1))}`, `new investors ${B(pct(n / (s + n), 1))}`]);
});

// ---------- 47 rights issue ----------
watch(['rt_s', 'rt_p', 'rt_r', 'rt_x'], 'rt_out', (out) => {
  const s = val('rt_s'), p = val('rt_p'), k = val('rt_r'), x = val('rt_x');
  if (s <= 0 || p <= 0 || k <= 0 || x < 0) { out.innerHTML = '<span>Enter positive numbers.</span>'; return; }
  const n = s / k, a = (s * p + n * x) / (s + n);
  out.innerHTML = spans([`new shares ${B(fmt(n) + 'm')}`, `raised ${B(fmt(n * x) + 'm')}`, `price after ${B(fmt(a))}`, ...(x < p ? [`one right ${B(fmt(p - a))}`, 'holders use their rights'] : ['subscription price not below the market price: nobody subscribes'])]);
});

// ---------- quick tests: first click counts; answers are remembered in this browser ----------
const QK = 'prepusi-cf-quiz';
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
    const k = 's' + parseInt(n, 10), s = QS[k]; if (['s1', 's49', 's50', 's51'].includes(k)) return;
    const dn = s ? s.a.filter((v) => v != null).length : 0; if (s) { ok += s.ok || 0; done += dn; }
    const p = dn ? Math.round(100 * (s.ok || 0) / dn) : null;
    rows.push(`<a href="${a.getAttribute('href')}" style="display:flex;gap:8px;align-items:center;padding:4px 8px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--panel2);color:var(--text);text-decoration:none"><span class="muted" style="font-variant-numeric:tabular-nums">${n}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${title}</span><b style="color:var(--${p == null ? 'dim' : p >= 80 ? 'green' : p >= 50 ? 'amber' : 'red'})">${s && dn ? `${s.ok || 0}/${s.total}` : '—'}</b></a>`);
  });
  d.innerHTML = readout([`answered so far <b>${done}</b>`, `right at first try <b>${ok}</b>${done ? ` (${Math.round(100 * ok / done)}%)` : ''}`, '<span class="muted">green ≥ 80% · amber ≥ 50% · red below</span>'])
    + `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px;margin:10px 0;font-size:12.5px">${rows.join('')}</div>`;
}
ACT.quizReset = () => { if (!confirm('Delete all saved quick-test answers for Corporate Finance?')) return; QS = {}; qSave(); location.reload(); };

// ---------- wiring ----------
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-do]'); if (b && ACT[b.dataset.do]) ACT[b.dataset.do](); });
quizInit(); dash();
window.addEventListener('themechange', () => DRAW.forEach((f) => f()));
