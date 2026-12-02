// Theme switching (light paper default, warm sepia "solar", dark slate) +
// topbar dropdown polish. Dispatches 'themechange' so interactive SVG figures
// repaint immediately with the active CSS variables.
const VALID = new Set(['light', 'solar', 'dark']);

function getSavedTheme() {
  try {
    const t = localStorage.getItem('prepusi-theme');
    return VALID.has(t) ? t : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(theme, persist = false) {
  const next = VALID.has(theme) ? theme : 'light';
  document.body.classList.remove('dark', 'solar', 'light');
  if (next === 'dark' || next === 'solar') {
    document.body.classList.add(next);
  }
  if (persist) {
    try { localStorage.setItem('prepusi-theme', next); } catch {}
  }
  document.querySelectorAll('[data-theme-set]').forEach((btn) => {
    const isActive = btn.getAttribute('data-theme-set') === next;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
  window.dispatchEvent(new Event('themechange'));
}

applyTheme(getSavedTheme(), false);

document.querySelectorAll('[data-theme-set]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyTheme(btn.getAttribute('data-theme-set'), true);
  });
});

// Close the course switcher dropdown when clicking outside or pressing Escape
const switcher = document.getElementById('course-switcher');
if (switcher) {
  document.addEventListener('click', (e) => {
    if (switcher.hasAttribute('open') && !switcher.contains(e.target)) {
      switcher.removeAttribute('open');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && switcher.hasAttribute('open')) {
      switcher.removeAttribute('open');
    }
  });
}

// Show ⌘K on macOS, Ctrl K elsewhere
const kbd = document.getElementById('search-kbd');
if (kbd && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) {
  kbd.textContent = '⌘K';
}
