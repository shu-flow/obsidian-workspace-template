const SVG_NS = "http://www.w3.org/2000/svg";
const PROGRESSION = window.LIFEOS_SCHEMA?.progression || {
  maxLevel: 100,
  curveType: "piecewise-growth",
  resonanceCap: 6,
  dailyP1Cap: 3,
  weights: { P1: 1.0, P2: 0.65, P3: 0.25, P4: 0.05, none: 0.0 },
  tiers: [
    { id: "base", minLv: 1, maxLv: 24, label: "I · Base" },
    { id: "ascent", minLv: 25, maxLv: 49, label: "II · Ascent" },
    { id: "vanguard", minLv: 50, maxLv: 74, label: "III · Vanguard" },
    { id: "citadel", minLv: 75, maxLv: 99, label: "IV · Citadel" },
    { id: "apex", minLv: 100, maxLv: 100, label: "V · Apex" }
  ]
};
const RESONANCE_CAP = PROGRESSION.resonanceCap || 6;
const RING_RADIUS = 11;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const formatRingValue = (v) => {
  const n = Number(v) || 0;
  if (n < 0.005) return null;
  if (n >= 10) return String(Math.round(n));
  const r = Math.max(0.1, Math.round(n * 10) / 10);
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

const formatPts = (v) => String(Number(Math.max(0, Number(v) || 0).toFixed(2)));

const cur = dv.current();
if (!cur || !cur.file) {
  return;
}

const fileSlug = String(cur.file.name || "").trim();
const slug = fileSlug.toLowerCase();
const title = String(cur.title || fileSlug || "Сфера").trim();
const subtitle = String(cur.subtitle || "").trim();
const focus = String(cur.focus || "").trim();

const resolvePageSphereFallback = (page) => {
  const classes = Array.isArray(page?.cssclasses)
    ? page.cssclasses
    : typeof page?.cssclasses === "string"
      ? [page.cssclasses]
      : [];
  for (const c of classes) {
    const m = String(c || "").match(/^(?:sphere|area)-(tech|career|study|health|hobby|life)$/i);
    if (m) return m[1].toLowerCase();
  }
  const areaVal = page?.area;
  const items = Array.isArray(areaVal) ? areaVal : areaVal ? [areaVal] : [];
  for (const item of items) {
    const text = String(item?.path || item || "").toLowerCase();
    if (text.includes(slug)) return slug;
  }
  return "";
};

const getFallbackMetrics = () => {
  let activeProjects = 0;
  let openProjects = 0;
  let knowledgeCount = 0;
  let resourcesCount = 0;
  try {
    const dvPlugin = app.plugins?.plugins?.dataview;
    const ready = dvPlugin?.index ? dvPlugin.index.initialized === true : true;
    if (ready) {
      for (const p of dv.pages('"02_Projects"').where((x) => x.type === "project")) {
        if (resolvePageSphereFallback(p) !== slug) continue;
        const st = String(p.status || "").trim().toLowerCase();
        if (p.status === "Active") activeProjects++;
        if (!["done", "archived", "archive"].includes(st)) openProjects++;
      }
      for (const k of dv.pages('"03_Knowledge"').where((x) => x.status !== "Archived" && x.status !== "Archive")) {
        if (resolvePageSphereFallback(k) === slug) knowledgeCount++;
      }
      for (const r of dv.pages('"03_Resources"').where((x) => x.status !== "Archived" && x.status !== "Archive")) {
        if (resolvePageSphereFallback(r) === slug) resourcesCount++;
      }
    }
  } catch {}
  return {
    slug,
    recent: 0,
    total: 0,
    pts: 0,
    recentPts: 0,
    totalPts: 0,
    recentCount: 0,
    totalCount: 0,
    cap: RESONANCE_CAP,
    lv: 1,
    maxLevel: PROGRESSION.maxLevel || 100,
    tier: PROGRESSION.tiers?.[0] || { id: "base", minLv: 1, maxLv: 24, label: "I · Base" },
    nextLevelPts: 2.5,
    lvProgress: 0,
    fillRatio: 0,
    activeProjects,
    openProjects,
    knowledgeCount,
    resourcesCount
  };
};

const readMetrics = () => {
  const service = window.__lifeosRhythm;
  if (service && typeof service.getArea === "function") {
    const ready = typeof service.isReady === "function" ? service.isReady() : true;
    const areaStats = service.getArea(slug);
    return { ready, stats: areaStats };
  }
  return { ready: false, stats: getFallbackMetrics() };
};

const createKpiPill = (valText, lblText, { extraCls = "", labelFirst = false } = {}) => {
  const pill = document.createElement("span");
  pill.className = extraCls ? `ah-kpi ${extraCls}` : "ah-kpi";

  const valEl = document.createElement("span");
  valEl.className = "ah-kpi-val";
  valEl.textContent = String(valText);

  const lblEl = document.createElement("span");
  lblEl.className = "ah-kpi-lbl";
  lblEl.textContent = String(lblText);

  if (labelFirst) {
    pill.appendChild(lblEl);
    pill.appendChild(valEl);
  } else {
    pill.appendChild(valEl);
    pill.appendChild(lblEl);
  }
  return pill;
};

const buildRingElement = (stats) => {
  const recentPts = Number(stats.recentPts ?? stats.recent) || 0;
  const totalPts = Number(stats.totalPts ?? stats.total) || 0;
  const recentCount = Number(stats.recentCount) || 0;
  const totalCount = Number(stats.totalCount) || 0;
  const cap = Number(stats.cap) || RESONANCE_CAP;
  const lv = Number(stats.lv) || 1;
  const ratio = Math.max(0, Math.min(1, Number(stats.fillRatio) || 0));
  const isZero = recentPts < 0.005;
  const ringText = formatRingValue(recentPts);
  const tierShort = String(stats.tier?.label || PROGRESSION.tiers?.[0]?.label || "I Base").replace(/\s*·\s*/g, " ");
  const hasNext = stats.nextLevelPts !== null && stats.nextLevelPts !== undefined;
  const tooltip = hasNext
    ? `Lv.${lv} (${tierShort}) · ${formatPts(totalPts)}/${formatPts(Number(stats.nextLevelPts))} очк. (до Lv.${lv + 1}: ${formatPts(Math.max(0, Number(stats.nextLevelPts) - totalPts))}) · 14д: ${formatPts(recentPts)}/${cap} (${recentCount} зад.)`
    : `Lv.${lv} (${tierShort}, MAX) · ${formatPts(totalPts)} очк. · 14д: ${formatPts(recentPts)}/${cap} (${recentCount} зад.)`;

  const ringWrap = document.createElement("span");
  ringWrap.className = "ah-ring";
  ringWrap.setAttribute("aria-label", tooltip);
  ringWrap.setAttribute("data-tooltip-position", "bottom");

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "ah-ring-svg");
  svg.setAttribute("viewBox", "0 0 28 28");
  svg.setAttribute("width", "28");
  svg.setAttribute("height", "28");
  svg.setAttribute("aria-hidden", "true");

  const track = document.createElementNS(SVG_NS, "circle");
  track.setAttribute("class", "ah-ring-track");
  track.setAttribute("cx", "14");
  track.setAttribute("cy", "14");
  track.setAttribute("r", String(RING_RADIUS));
  svg.appendChild(track);

  const arc = document.createElementNS(SVG_NS, "circle");
  arc.setAttribute("class", isZero ? "ah-ring-arc is-zero" : "ah-ring-arc");
  arc.setAttribute("cx", "14");
  arc.setAttribute("cy", "14");
  arc.setAttribute("r", String(RING_RADIUS));
  arc.setAttribute("transform", "rotate(-90 14 14)");
  arc.setAttribute("stroke-dasharray", RING_CIRCUMFERENCE.toFixed(2));
  arc.setAttribute("stroke-dashoffset", (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2));
  svg.appendChild(arc);

  if (isZero) {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("class", "ah-ring-dot");
    dot.setAttribute("cx", "14");
    dot.setAttribute("cy", "14");
    dot.setAttribute("r", "2.1");
    svg.appendChild(dot);
  } else {
    const num = document.createElementNS(SVG_NS, "text");
    num.setAttribute("class", "ah-ring-num");
    num.setAttribute("x", "14");
    num.setAttribute("y", "14.5");
    num.setAttribute("text-anchor", "middle");
    num.setAttribute("dominant-baseline", "central");
    num.textContent = ringText || "0.1";
    svg.appendChild(num);
  }

  ringWrap.appendChild(svg);
  return ringWrap;
};

const renderHeader = () => {
  const { ready, stats } = readMetrics();
  const frag = document.createDocumentFragment();

  const header = document.createElement("header");
  header.className = "ah-header";
  header.dataset.sphere = slug;

  const main = document.createElement("div");
  main.className = "ah-main";

  const titleRow = document.createElement("div");
  titleRow.className = "ah-title-row";

  titleRow.appendChild(buildRingElement(stats));

  const titleEl = document.createElement("h1");
  titleEl.className = "ah-title";
  titleEl.textContent = title;
  titleRow.appendChild(titleEl);

  const lvBadge = document.createElement("span");
  lvBadge.className = "ah-lv";
  lvBadge.textContent = `Lv.${Number(stats.lv) || 1}`;
  titleRow.appendChild(lvBadge);

  if (fileSlug) {
    const slugEl = document.createElement("span");
    slugEl.className = "ah-slug";
    slugEl.textContent = fileSlug;
    titleRow.appendChild(slugEl);
  }

  main.appendChild(titleRow);

  if (subtitle) {
    const subEl = document.createElement("p");
    subEl.className = "ah-subtitle";
    subEl.textContent = subtitle;
    main.appendChild(subEl);
  }

  if (focus) {
    const focusEl = document.createElement("div");
    focusEl.className = "ah-focus";

    const focusLbl = document.createElement("span");
    focusLbl.className = "ah-focus-label";
    focusLbl.textContent = "Фокус";

    const focusTxt = document.createElement("span");
    focusTxt.className = "ah-focus-text";
    focusTxt.textContent = focus;

    focusEl.appendChild(focusLbl);
    focusEl.appendChild(focusTxt);
    main.appendChild(focusEl);
  }

  const kpis = document.createElement("div");
  kpis.className = "ah-kpis";
  const recentVal = Number(stats.recentPts ?? stats.recent) || 0;
  const capVal = Number(stats.cap) || RESONANCE_CAP;
  kpis.appendChild(createKpiPill(`${formatPts(recentVal)}/${capVal}`, "за 14д", { extraCls: "ah-kpi--rhythm" }));
  const activeProjectsCount = Number(stats.activeProjects) || 0;
  const openProjectsCount = Number(stats.openProjects ?? stats.activeProjects) || 0;
  const projectsPill = createKpiPill(openProjectsCount, "Проекты", { labelFirst: true });
  projectsPill.setAttribute("aria-label", `Активных: ${activeProjectsCount} · Открытых: ${openProjectsCount}`);
  projectsPill.setAttribute("data-tooltip-position", "bottom");
  kpis.appendChild(projectsPill);
  kpis.appendChild(createKpiPill(Number(stats.knowledgeCount) || 0, "Знания", { labelFirst: true }));
  kpis.appendChild(createKpiPill(Number(stats.resourcesCount) || 0, "Ресурсы", { labelFirst: true }));
  main.appendChild(kpis);

  const actions = document.createElement("div");
  actions.className = "ah-actions";

  const slotActions = document.createElement("div");
  slotActions.className = "ah-slot-actions";

  const addHubActionBtn = (label, ariaLabel, method, optsFactory) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ah-action-btn";
    btn.textContent = label;
    btn.setAttribute("aria-label", ariaLabel);
    btn.setAttribute("data-tooltip-position", "bottom");
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const modals = window.__lifeosModals;
      if (modals && typeof modals[method] === "function") {
        modals[method](optsFactory(btn));
      } else {
        new Notice("Сервис модалок ещё не инициализирован.", 3000);
      }
    });
    slotActions.appendChild(btn);
  };

  addHubActionBtn("+ Дело", `Новое дело · ${title}`, "openTask", (btn) => ({
    defaultDest: "__today__",
    defaultArea: slug,
    invoker: btn
  }));
  addHubActionBtn("+ Заметка", `Новая заметка · ${title}`, "openNote", (btn) => ({
    defaultArea: slug,
    invoker: btn
  }));
  addHubActionBtn("+ Проект", `Новый проект · ${title}`, "openProject", (btn) => ({
    defaultArea: slug,
    invoker: btn
  }));

  actions.appendChild(slotActions);

  const homeLink = document.createElement("a");
  homeLink.className = "internal-link ah-home-link";
  homeLink.setAttribute("data-href", "00_Home");
  homeLink.setAttribute("href", "00_Home");
  homeLink.textContent = "← Главная";
  homeLink.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    app.workspace.openLinkText("00_Home", cur.file.path, false);
  });
  actions.appendChild(homeLink);

  header.appendChild(main);
  header.appendChild(actions);
  frag.appendChild(header);

  dv.container.textContent = "";
  dv.container.appendChild(frag);
  return ready;
};

const renderedReady = renderHeader();
if (!renderedReady) {
  window.addEventListener(
    "lifeos:rhythm-ready",
    () => {
      if (dv.container.isConnected) {
        renderHeader();
      }
    },
    { once: true }
  );
}
