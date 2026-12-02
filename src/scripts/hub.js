// Hydrates study progress bars on course cards and the "Continue Studying"
// resume banner on the Study Hub homepage and sub-hubs.
function getJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const studiedMap = getJson('prepusi-studied-v1', {});

document.querySelectorAll('[data-card-course]').forEach((card) => {
  const cid = card.getAttribute('data-card-course');
  const total = Number(card.getAttribute('data-card-total') || 0);
  if (!cid || !total) return;

  const done = Array.isArray(studiedMap[cid]) ? studiedMap[cid].length : 0;
  if (done <= 0) return;

  const wrap = card.querySelector('.card-progress');
  const bar = card.querySelector('.card-progress-bar span');
  const txt = card.querySelector('.card-progress-text');
  if (!wrap || !bar || !txt) return;

  const pct = Math.min(100, Math.round((done / total) * 100));
  bar.style.width = `${pct}%`;
  txt.textContent = `${done} / ${total} studied (${pct}%)`;
  wrap.hidden = false;
});

const resumeBanner = document.getElementById('resume-banner');
if (resumeBanner) {
  const last = getJson('prepusi-last-visit', null);
  if (last && last.href && last.courseName) {
    const titleEl = document.getElementById('resume-title');
    const subEl = document.getElementById('resume-sub');
    const linkEl = document.getElementById('resume-link');
    if (titleEl) titleEl.textContent = last.courseName;
    if (subEl) subEl.textContent = last.topicName ? `Last opened: ${last.topicName}` : 'Pick up where you left off';
    if (linkEl) linkEl.setAttribute('href', last.href);
    resumeBanner.hidden = false;
  }
}
