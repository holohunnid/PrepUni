// Behaviour shared by every course page:
// - lazy loading interactive figures
// - worked-example expand/collapse & print handling
// - collapsible desktop sidebar + mobile slide-over drawer
// - reading progress bar
// - module "studied" checkboxes persisted in localStorage
// - last-visited "Continue Studying" memory
// - keyboard shortcuts (← / → for prev/next topic, [ for sidebar)
// - active section tracking in the sidebar
const main = document.querySelector('.main');
const courseId = main?.dataset.course || '';
const courseName = main?.dataset.courseName || '';
const view = main?.dataset.view || '';
const topicName = main?.dataset.topicName || '';

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  getJson: (k, fallback) => {
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
};

// ---------- interactive figures: one lazily loaded chunk per course ----------
const figureScripts = import.meta.glob('../courses/*/interactive.js');
const load = figureScripts[`../courses/${courseId}/interactive.js`];
if (load && view !== 'overview') load();

// ---------- worked-example expand/collapse (buttons call window.toggleAll) ----------
function toggleAll(open) {
  document.querySelectorAll('.wx details').forEach((d) => (d.open = open));
}
window.toggleAll = toggleAll;
window.addEventListener('beforeprint', () => toggleAll(true));
document.getElementById('printbtn')?.addEventListener('click', () => window.print());

// ---------- sidebar (desktop collapse + mobile slide-over drawer) ----------
const layout = document.getElementById('course-layout');
const sideBtn = document.getElementById('sidebtn');
const backdrop = document.getElementById('sidebar-backdrop');
const isMobile = () => window.innerWidth <= 1024;

function closeDrawer() {
  layout?.classList.remove('drawer-open');
  if (backdrop) backdrop.hidden = true;
  document.body.style.overflow = '';
  sideBtn?.setAttribute('aria-expanded', 'false');
}

function toggleSidebar() {
  if (!layout) return;
  if (isMobile()) {
    const open = layout.classList.toggle('drawer-open');
    if (backdrop) backdrop.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
    sideBtn?.setAttribute('aria-expanded', String(open));
  } else {
    layout.classList.toggle('collapsed');
    const isCollapsed = layout.classList.contains('collapsed');
    store.set('prepusi-sidebar', isCollapsed ? 'collapsed' : 'open');
    sideBtn?.setAttribute('aria-expanded', String(!isCollapsed));
  }
}

if (layout && !isMobile() && store.get('prepusi-sidebar') === 'collapsed') {
  layout.classList.add('collapsed');
  sideBtn?.setAttribute('aria-expanded', 'false');
}

sideBtn?.addEventListener('click', toggleSidebar);
backdrop?.addEventListener('click', closeDrawer);
document.querySelectorAll('.side a').forEach((a) => {
  a.addEventListener('click', () => {
    if (isMobile()) closeDrawer();
  });
});
window.addEventListener('resize', () => {
  if (!isMobile() && layout?.classList.contains('drawer-open')) closeDrawer();
});

// Keep current topic visible in a long sidebar
const curTopic = document.querySelector('.side-group.current');
if (curTopic) {
  const nav = document.querySelector('.side-nav');
  if (nav) nav.scrollTop = Math.max(0, curTopic.offsetTop - 48);
}

// ---------- reading progress bar ----------
const progressFill = document.querySelector('#read-progress span');
if (progressFill) {
  let ticking = false;
  const updateScroll = () => {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    progressFill.style.width = `${pct.toFixed(1)}%`;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateScroll);
    }
  }, { passive: true });
  updateScroll();
}

// ---------- study progress tracking ("Mark studied" per module) ----------
const STUDIED_KEY = 'prepusi-studied-v1';

function getStudiedMap() {
  return store.getJson(STUDIED_KEY, {});
}

function getStudiedSet(cid) {
  const map = getStudiedMap();
  return new Set(Array.isArray(map[cid]) ? map[cid] : []);
}

function setModuleStudied(cid, anchor, studied) {
  const map = getStudiedMap();
  const set = new Set(Array.isArray(map[cid]) ? map[cid] : []);
  if (studied) set.add(anchor);
  else set.delete(anchor);
  map[cid] = [...set];
  store.set(STUDIED_KEY, JSON.stringify(map));
  syncStudiedUI(set);
}

function syncStudiedUI(set) {
  const countEl = document.getElementById('side-progress-count');
  const fillEl = document.getElementById('side-progress-fill');
  const progEl = document.getElementById('side-progress');
  const total = Number(progEl?.dataset.total || 0);

  if (countEl && total > 0) countEl.textContent = `${set.size} / ${total}`;
  if (fillEl && total > 0) fillEl.style.width = `${Math.round((set.size / total) * 100)}%`;

  document.querySelectorAll('.side-mod[data-mod-anchor]').forEach((el) => {
    el.classList.toggle('studied', set.has(el.dataset.modAnchor));
  });

  document.querySelectorAll('.chips a[href^="#"]').forEach((a) => {
    const anchor = a.getAttribute('href').slice(1);
    a.classList.toggle('studied', set.has(anchor));
  });

  document.querySelectorAll('.study-check-btn[data-anchor]').forEach((btn) => {
    const done = set.has(btn.dataset.anchor);
    btn.classList.toggle('done', done);
    btn.setAttribute('aria-pressed', String(done));
    btn.innerHTML = done ? '✓ Studied' : '○ Mark studied';
  });
}

if (courseId) {
  const studiedSet = getStudiedSet(courseId);
  // Inject a clean "Mark studied" pill button into every module section header
  document.querySelectorAll('main section[id] > .sec-head').forEach((head) => {
    const section = head.parentElement;
    const anchor = section?.id;
    if (!anchor) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'study-check-btn';
    btn.dataset.anchor = anchor;
    btn.addEventListener('click', () => {
      const current = getStudiedSet(courseId);
      setModuleStudied(courseId, anchor, !current.has(anchor));
    });
    const sub = head.querySelector('.sub');
    if (sub) head.insertBefore(btn, sub);
    else head.appendChild(btn);
  });
  syncStudiedUI(studiedSet);

  // Remember where the student last studied for the Homepage "Continue Studying" banner
  store.set(
    'prepusi-last-visit',
    JSON.stringify({
      courseId,
      courseName,
      topicName,
      href: location.pathname + location.hash,
      ts: Date.now(),
    })
  );
}

// ---------- arriving at page#module ----------
if (location.hash.length > 1) {
  const jump = () =>
    document
      .getElementById(decodeURIComponent(location.hash.slice(1)))
      ?.scrollIntoView({ behavior: 'instant', block: 'start' });
  if (document.readyState === 'complete') jump();
  else window.addEventListener('load', jump, { once: true });
}

// ---------- keyboard shortcuts: ← / → between topics, [ for sidebar ----------
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.target.closest?.('input, select, textarea, [contenteditable]')) return;
  const searchOpen = !document.getElementById('search-modal')?.hidden;
  if (searchOpen) return;

  if (e.key === '[') {
    e.preventDefault();
    toggleSidebar();
    return;
  }
  if (e.key === 'Escape' && layout?.classList.contains('drawer-open')) {
    closeDrawer();
    return;
  }

  const rel = e.key === 'ArrowLeft' ? 'prev' : e.key === 'ArrowRight' ? 'next' : null;
  const link = rel && document.querySelector(`.pager a[rel="${rel}"]`);
  if (link) location.href = link.href;
});

// ---------- highlight the module currently in view ----------
const hashLinks = [...document.querySelectorAll('.side a.side-mod[href^="#"]')];
if (hashLinks.length) {
  const byId = new Map(hashLinks.map((l) => [l.getAttribute('href').slice(1), l]));
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        hashLinks.forEach((l) => l.classList.remove('active'));
        const activeLink = byId.get(e.target.id);
        activeLink?.classList.add('active');
        // Ensure its parent <details> topic group is open
        const group = activeLink?.closest('details.side-group');
        if (group && !group.open) group.open = true;
      }
    },
    { rootMargin: '-25% 0px -65% 0px' }
  );
  document.querySelectorAll('main section[id]').forEach((s) => io.observe(s));
}
