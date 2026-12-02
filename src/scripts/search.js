// Global Command Palette Search (Ctrl+K / Cmd+K / '/' shortcut)
// Lazily fetches /search-index.json on first open so initial page loads stay zero-cost.
const modal = document.getElementById('search-modal');
const input = document.getElementById('search-input');
const resultsEl = document.getElementById('search-results');
const trigger = document.getElementById('searchbtn');

if (modal && input && resultsEl) {
  const currentCourseId = modal.dataset.currentCourse || '';
  let scope = 'all';
  let indexData = null;
  let loading = false;
  let activeIdx = 0;
  let currentHits = [];

  async function ensureIndex() {
    if (indexData || loading) return;
    loading = true;
    resultsEl.innerHTML = '<div class="search-empty">Loading study index…</div>';
    try {
      const res = await fetch('/search-index.json');
      indexData = await res.json();
    } catch {
      indexData = [];
    } finally {
      loading = false;
      render();
    }
  }

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlight(text, tokens) {
    const safe = escapeHtml(text);
    if (!tokens.length) return safe;
    const re = new RegExp(`(${tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  }

  function scoreItem(item, tokens) {
    const titleL = item.title.toLowerCase();
    const courseL = item.course.toLowerCase();
    const subL = (item.sub || '').toLowerCase();
    const textL = (item.text || '').toLowerCase();
    let score = 0;

    for (const tok of tokens) {
      let matched = false;
      if (titleL === tok) { score += 120; matched = true; }
      else if (titleL.startsWith(tok)) { score += 80; matched = true; }
      else if (titleL.includes(tok)) { score += 55; matched = true; }
      if (subL.includes(tok)) { score += 25; matched = true; }
      if (courseL.includes(tok)) { score += 20; matched = true; }
      if (textL.includes(tok)) { score += 12; matched = true; }
      if (!matched) return 0;
    }

    // Small boosts for structural priority and staying in the active course
    if (item.kind === 'course') score += 14;
    if (item.kind === 'topic') score += 6;
    if (currentCourseId && item.courseId === currentCourseId) score += 10;
    return score;
  }

  function render() {
    if (!indexData) return;
    const q = input.value.trim().toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    const pool = scope === 'current' && currentCourseId
      ? indexData.filter((it) => it.courseId === currentCourseId)
      : indexData;

    if (!tokens.length) {
      if (scope === 'current' && currentCourseId) {
        currentHits = pool.filter((it) => it.kind !== 'course').slice(0, 14);
      } else {
        currentHits = pool.filter((it) => it.kind === 'course');
      }
    } else {
      currentHits = pool
        .map((it) => ({ it, s: scoreItem(it, tokens) }))
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 18)
        .map((x) => x.it);
    }

    activeIdx = 0;
    if (!currentHits.length) {
      resultsEl.innerHTML = `<div class="search-empty">No matches for <b>${escapeHtml(input.value)}</b>. Try another formula, theorem, or course name.</div>`;
      return;
    }

    resultsEl.innerHTML = currentHits
      .map((item, idx) => {
        const badge = item.kind === 'module' && item.num ? `#${item.num}` : item.kind;
        const subText = item.sub || item.topic || item.text.slice(0, 110);
        return `
          <a class="search-hit${idx === 0 ? ' selected' : ''}" href="${escapeHtml(item.href)}" role="option" data-idx="${idx}">
            <div class="search-hit-top">
              <span class="search-hit-kind ${item.kind}">${escapeHtml(badge)}</span>
              <span class="search-hit-title">${highlight(item.title, tokens)}</span>
              <span class="search-hit-course">${escapeHtml(item.course)}</span>
            </div>
            <div class="search-hit-sub">${highlight(subText, tokens)}</div>
          </a>`;
      })
      .join('');
  }

  function updateSelection() {
    const items = resultsEl.querySelectorAll('.search-hit');
    items.forEach((el, i) => {
      const sel = i === activeIdx;
      el.classList.toggle('selected', sel);
      if (sel) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function openSearch() {
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    ensureIndex();
    if (indexData) render();
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }

  function closeSearch() {
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  trigger?.addEventListener('click', openSearch);
  document.querySelectorAll('[data-open-search]').forEach((b) => b.addEventListener('click', openSearch));
  modal.querySelectorAll('[data-search-close]').forEach((b) => b.addEventListener('click', closeSearch));

  modal.querySelectorAll('.scope-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      scope = chip.getAttribute('data-scope') || 'all';
      modal.querySelectorAll('.scope-chip').forEach((c) => c.classList.toggle('active', c === chip));
      render();
      input.focus();
    });
  });

  input.addEventListener('input', render);

  resultsEl.addEventListener('click', (e) => {
    const link = e.target.closest('.search-hit');
    if (link) closeSearch();
  });

  document.addEventListener('keydown', (e) => {
    const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
    if (isCmdK) {
      e.preventDefault();
      if (modal.hidden) openSearch();
      else closeSearch();
      return;
    }

    if (modal.hidden) {
      if (
        e.key === '/' &&
        !e.metaKey && !e.ctrlKey && !e.altKey &&
        !e.target.closest?.('input, select, textarea, [contenteditable]')
      ) {
        e.preventDefault();
        openSearch();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      closeSearch();
    } else if (e.key === 'ArrowDown' && currentHits.length) {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % currentHits.length;
      updateSelection();
    } else if (e.key === 'ArrowUp' && currentHits.length) {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + currentHits.length) % currentHits.length;
      updateSelection();
    } else if (e.key === 'Enter' && currentHits[activeIdx]) {
      e.preventDefault();
      const targetHref = currentHits[activeIdx].href;
      closeSearch();
      location.href = targetHref;
    }
  });
}
