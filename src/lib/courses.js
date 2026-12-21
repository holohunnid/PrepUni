// Single source of truth for every course on the site.
//
// A course is a folder under src/courses/<id>/ with meta.json, hero.html and
// modules/NN-name.html (one <section id="sN"> per file). meta.json may set
// "math": "paren" so that '$' is plain text and math is written \( \) and \[ \].
// Modules are grouped
// into topics by the "part" field in meta.json: a module with "part" starts a
// new topic, the ones after it belong to it (these are also the sidebar groups).
// Registering a course here is all it takes to publish it —
// src/pages/[...path].astro builds
//   <base>/            overview: intro + topic index
//   <base>/<topic>/    one page per topic (the default way to read)
//   <base>/all/        every module on one page (for Ctrl+F and print / PDF)
import { renderMath } from './math.js';

export const COURSES = [
  {
    id: 'corp-finance',
    base: '/corporate-finance',
    shortTitle: 'Corporate Finance',
    group: 'semester',
    groupLabel: 'Semester Courses',
    accent: 'green',
    badge: 'CH 1–9 · CASES',
    summary: 'Time value of money, NPV and IRR, free cash flow, CAPM and WACC, bonds, stocks, capital structure, WACC vs APV and raising equity, with ten exercise sets, three cases, a mock exam and a formula cheat sheet.',
  },
  {
    id: 'fin-econometrics',
    base: '/financial-econometrics',
    shortTitle: 'Financial Econometrics',
    group: 'semester',
    groupLabel: 'Semester Courses',
    accent: 'green',
    badge: 'L1–L8 · GARCH',
    summary: 'Linear model, OLS, projection & R², Gauss–Markov, hypothesis testing (z, t, χ², F), mutual funds, AR(1) forecasting, GARCH, VaR & expected shortfall.',
  },
  {
    id: 'fin-accounting',
    base: '/financial-accounting',
    shortTitle: 'Financial Accounting',
    group: 'semester',
    groupLabel: 'Semester Courses',
    accent: 'green',
    badge: 'CH 1–13 · FSA',
    summary: 'Debits and credits, accruals and adjustments, receivables, inventory (FIFO/LIFO), long-lived assets, impairment and goodwill, cash flows, bonds and leases, DuPont analysis and consolidation, with IFRS vs U.S. GAAP throughout.',
  },
  {
    id: 'stats-msc',
    base: '/statistics/msc',
    shortTitle: 'MSc Statistics',
    group: 'semester',
    groupLabel: 'Semester Courses',
    accent: 'green',
    badge: 'L1–L12 · COMPLETE',
    summary: 'Built from handwritten lecture notes and PDF decks — probability axioms, distributions, sampling, method of moments, MLE, confidence intervals, time series (AR, MA, ARMA, ARIMA) & R exam practice with the mock exam solved.',
  },
  {
    id: 'refresher-linear-algebra',
    base: '/refresher/linear-algebra',
    shortTitle: 'Refresher: Linear Algebra',
    group: 'refresher',
    groupLabel: 'Refresher Course',
    accent: 'blue',
    badge: 'PART 2',
    summary: 'Matrix terminology, algebra, vector spaces, bases, rank, determinants, inverses and linear systems with all 30 slide exercises solved.',
  },
  {
    id: 'refresher-probability',
    base: '/refresher/probability',
    shortTitle: 'Refresher: Probability',
    group: 'refresher',
    groupLabel: 'Refresher Course',
    accent: 'blue',
    badge: 'PART 3',
    summary: 'Sets, axioms, conditioning, discrete and continuous random variables, joint distributions, VaR and expected shortfall.',
  },
  {
    id: 'exam-review',
    base: '/exam-review',
    shortTitle: 'Prep Exam Review',
    group: 'assessment',
    groupLabel: 'Assessment Prep',
    accent: 'amber',
    badge: 'EXAM',
    summary: 'Summer self-assessment question by question. Part 1 covers moments, linear transformations, covariance, independence and Q1–Q6 solved in full.',
  },
  {
    id: 'linear-algebra',
    base: '/linear-algebra',
    shortTitle: 'Linear Algebra',
    group: 'assessment',
    groupLabel: 'Assessment Prep',
    accent: 'green',
    badge: 'CORE',
    summary: 'Vectors, matrices, linear systems, determinants, eigenvalues, quadratic forms, orthogonality and finance applications.',
  },
  {
    id: 'probability',
    base: '/probability',
    shortTitle: 'Probability',
    group: 'assessment',
    groupLabel: 'Assessment Prep',
    accent: 'green',
    badge: 'CORE',
    summary: 'Counting, conditional probability, random variables, expectation, distribution zoo, joint behaviour, limit theorems and finance.',
  },
  {
    id: 'calculus',
    base: '/calculus',
    shortTitle: 'Calculus',
    group: 'assessment',
    groupLabel: 'Assessment Prep',
    accent: 'green',
    badge: 'CORE',
    summary: 'Functions, limits, continuity, derivatives, curve study, integrals, techniques, partial derivatives, multiple integrals and finance.',
  },
  {
    id: 'optimization',
    base: '/optimization',
    shortTitle: 'Optimization',
    group: 'assessment',
    groupLabel: 'Assessment Prep',
    accent: 'green',
    badge: 'CORE',
    summary: 'Convexity, first- and second-order conditions, global optima, Lagrange multipliers, shadow prices, Kuhn–Tucker and portfolio theory.',
  },
];

const metas = import.meta.glob('../courses/*/meta.json', { import: 'default', eager: true });
const heroes = import.meta.glob('../courses/*/hero.html', { query: '?raw', import: 'default', eager: true });
const fragments = import.meta.glob('../courses/*/modules/*.html', { query: '?raw', import: 'default', eager: true });

const courseOf = (path) => path.split('/')[2];
const slugify = (s) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Remove decorative terminal window buttons ("— ⊡ ✕", "⊡ ✕") while preserving real buttons inside .ctl. */
function cleanChrome(html) {
  return html.replace(/<span class="ctl"[^>]*>[\s—\-⊡✕×]+<\/span>/g, '');
}

/** Extract compact plain text from raw module HTML before KaTeX expansion for search indexing. */
function extractSearchMeta(raw) {
  const sub = /<span class="sub">([\s\S]*?)<\/span>/i.exec(raw)?.[1]
    ?.replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() ?? '';

  const headings = [];
  for (const m of raw.matchAll(/<div class="bar">([\s\S]*?)<\/div>/gi)) {
    const cleaned = m[1]
      .replace(/<span class="ctl"[\s\S]*$/i, '')
      .replace(/<span class="pill[^"]*">[\s\S]*?<\/span>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned) headings.push(cleaned);
  }
  for (const m of raw.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)) {
    const cleaned = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleaned) headings.push(cleaned);
  }

  const plain = raw
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}$^_]/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    sub,
    headings: [...new Set(headings)].slice(0, 12),
    excerpt: plain.slice(0, 420),
  };
}

let built;
/** All courses with their math already rendered. Computed once per build. */
export function getCourses() {
  if (built) return built;
  built = COURSES.map((cfg) => {
    const { id, base } = cfg;
    const meta = metas[`../courses/${id}/meta.json`];
    if (!meta) throw new Error(`course "${id}" has no meta.json`);

    const files = Object.keys(fragments).filter((p) => courseOf(p) === id).sort();
    const modules = files.map((path) => {
      const raw = fragments[path];
      const anchor = /<section id="([^"]+)"/.exec(raw)?.[1];
      const entry = meta.modules.find((m) => m.anchor === anchor);
      if (!entry) throw new Error(`${path}: section id "${anchor}" is not listed in ${id}/meta.json`);
      const searchMeta = extractSearchMeta(raw);
      return {
        ...entry,
        sub: searchMeta.sub,
        headings: searchMeta.headings,
        excerpt: searchMeta.excerpt,
        html: renderMath(cleanChrome(raw), path, meta.math),
      };
    });

    // group modules into topics, one page each
    const topics = [];
    for (const m of modules) {
      if (m.part || !topics.length) {
        const name = m.part ?? 'Modules';
        const slug = slugify(name);
        if (topics.some((t) => t.slug === slug)) throw new Error(`${id}: two topics named "${name}"`);
        topics.push({ name, slug, href: `${base}/${slug}/`, index: topics.length, modules: [] });
      }
      const t = topics.at(-1);
      m.topic = t;
      m.href = `${t.href}#${m.anchor}`;
      t.modules.push(m);
    }
    topics.forEach((t, i) => { t.prev = topics[i - 1]; t.next = topics[i + 1]; });

    const hero = heroes[`../courses/${id}/hero.html`] ?? '';
    return {
      ...meta,
      ...cfg,
      allHref: `${base}/all/`,
      heroHtml: renderMath(cleanChrome(hero), `${id}/hero.html`, meta.math),
      modules,
      topics,
    };
  });
  return built;
}

export function getCourse(id) {
  const c = getCourses().find((x) => x.id === id);
  if (!c) throw new Error(`unknown course "${id}"`);
  return c;
}

/** Compact JSON payload used by the client-side Command Palette search. */
export function getSearchIndex() {
  const courses = getCourses();
  const items = [];
  for (const c of courses) {
    items.push({
      kind: 'course',
      courseId: c.id,
      course: c.shortTitle,
      group: c.groupLabel,
      title: c.shortTitle,
      sub: c.stats,
      href: `${c.base}/`,
      text: `${c.title} ${c.summary} ${c.stats}`,
    });
    for (const t of c.topics) {
      items.push({
        kind: 'topic',
        courseId: c.id,
        course: c.shortTitle,
        group: c.groupLabel,
        title: t.name,
        sub: `${t.modules.length} modules`,
        href: t.href,
        text: t.modules.map((m) => m.title).join(' · '),
      });
      for (const m of t.modules) {
        items.push({
          kind: 'module',
          courseId: c.id,
          course: c.shortTitle,
          group: c.groupLabel,
          topic: t.name,
          num: m.num,
          title: m.title,
          sub: m.sub || t.name,
          href: m.href,
          text: `${m.headings.join(' · ')} ${m.excerpt}`,
        });
      }
    }
  }
  return items;
}
