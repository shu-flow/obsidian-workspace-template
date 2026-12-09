const SVG_NS = "http://www.w3.org/2000/svg";
const RING_RADIUS = 11;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const BASE_TIER = { id: "base", minLv: 1, maxLv: 24, label: "I · Base" };

const getRuntime = () => window.__lifeos || null;
const getProgression = () => getRuntime()?.schema?.progression || window.LIFEOS_SCHEMA?.progression || null;
const getResonanceCap = () => getProgression()?.resonanceCap || 5;
const formatRingValue = (v) =>
  (getRuntime()?.utils?.formatRingValue || window.__lifeosRhythm?.formatRingValue)?.(v) ?? null;
const formatPts = (v) =>
  (getRuntime()?.utils?.formatPts || window.__lifeosRhythm?.formatPts)?.(v) ?? String(Number(v) || 0);

const cur = dv.current();
if (!cur || !cur.file) {
  return;
}

const fileSlug = String(cur.file.name || "").trim();
const slug = fileSlug.toLowerCase();
const title = String(cur.title || fileSlug || "Area").trim();
const subtitle = String(cur.subtitle || "").trim();
const focus = String(cur.focus || "").trim();

const getZeroStats = () => ({
  slug,
  recent: 0,
  total: 0,
  pts: 0,
  recentPts: 0,
  totalPts: 0,
  recentCount: 0,
  totalCount: 0,
  cap: getResonanceCap(),
  lv: 1,
  maxLevel: getProgression()?.maxLevel || 100,
  tier: getProgression()?.tiers?.[0] || BASE_TIER,
  nextLevelPts: 2.5,
  lvProgress: 0,
  fillRatio: 0,
  activeProjects: 0,
  openProjects: 0,
  resourcesCount: 0
});

const readMetrics = () => {
  const service = getRuntime()?.rhythm || window.__lifeosRhythm;
  if (service && typeof service.getArea === "function") {
    const ready = typeof service.isReady === "function" ? service.isReady() : true;
    return { ready, stats: service.getArea(slug) };
  }
  return { ready: false, stats: getZeroStats() };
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
  const cap = Number(stats.cap) || getResonanceCap();
  const lv = Number(stats.lv) || 1;
  const ratio = Math.max(0, Math.min(1, Number(stats.fillRatio) || 0));
  const isZero = recentPts < 0.005;
  const isNeverActive = totalPts <= 0 && recentPts < 0.005;
  const isDormant = totalPts > 0 && recentPts < 0.005;
  const ringText = formatRingValue(recentPts);
  const tierShort = String(stats.tier?.label || getProgression()?.tiers?.[0]?.label || BASE_TIER.label).replace(/\s*·\s*/g, " ");
  const hasNext = stats.nextLevelPts !== null && stats.nextLevelPts !== undefined;
  const tooltip = hasNext
    ? `Lv.${lv} (${tierShort}) · ${formatPts(totalPts)}/${formatPts(Number(stats.nextLevelPts))} pts (to Lv.${lv + 1}: ${formatPts(Math.max(0, Number(stats.nextLevelPts) - totalPts))}) · 14d: ${formatPts(recentPts)}/${cap} (${recentCount} tasks)`
    : `Lv.${lv} (${tierShort}, MAX) · ${formatPts(totalPts)} pts · 14d: ${formatPts(recentPts)}/${cap} (${recentCount} tasks)`;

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

  if (isNeverActive) {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("class", "ah-ring-dot");
    dot.setAttribute("cx", "14");
    dot.setAttribute("cy", "14");
    dot.setAttribute("r", "2.1");
    svg.appendChild(dot);
  } else {
    const num = document.createElementNS(SVG_NS, "text");
    num.setAttribute("class", isDormant ? "ah-ring-num is-muted" : "ah-ring-num");
    num.setAttribute("x", "14");
    num.setAttribute("y", "14.5");
    num.setAttribute("text-anchor", "middle");
    num.setAttribute("dominant-baseline", "central");
    num.textContent = isDormant ? "0" : (ringText || "<0.1");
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

  const tierLabel = String(stats.tier?.label || getProgression()?.tiers?.[0]?.label || BASE_TIER.label).trim();
  if (tierLabel) {
    const slugEl = document.createElement("span");
    slugEl.className = "ah-slug";
    slugEl.textContent = tierLabel;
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
    focusLbl.textContent = "Focus";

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
  const capVal = Number(stats.cap) || getResonanceCap();
  kpis.appendChild(createKpiPill(`${formatPts(recentVal)}/${capVal}`, "14d", { extraCls: "ah-kpi--rhythm" }));
  const activeProjectsCount = Number(stats.activeProjects) || 0;
  const openProjectsCount = Number(stats.openProjects ?? stats.activeProjects) || 0;
  const projectsPill = createKpiPill(openProjectsCount, "Projects", { labelFirst: true });
  projectsPill.setAttribute("aria-label", `Active: ${activeProjectsCount} · Open: ${openProjectsCount}`);
  projectsPill.setAttribute("data-tooltip-position", "bottom");
  kpis.appendChild(projectsPill);
  kpis.appendChild(createKpiPill(Number(stats.resourcesCount) || 0, "Resources", { labelFirst: true }));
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
        new Notice("Modal service is not initialized yet.", 3000);
      }
    });
    slotActions.appendChild(btn);
  };

  addHubActionBtn("+ Task", `New task · ${title}`, "openTask", (btn) => ({
    defaultDest: "__today__",
    defaultArea: slug,
    invoker: btn
  }));
  addHubActionBtn("+ Project", `New project · ${title}`, "openProject", (btn) => ({
    defaultArea: slug,
    invoker: btn
  }));

  actions.appendChild(slotActions);

  const homeLink = document.createElement("a");
  homeLink.className = "internal-link ah-home-link";
  homeLink.setAttribute("data-href", "00_Home");
  homeLink.setAttribute("href", "00_Home");
  homeLink.textContent = "← Home";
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
const isHoverPopover = Boolean(dv.container.closest(".popover.hover-popover"));

if (!isHoverPopover) {
  const registerWinListener = (eventName, handler, options) => {
    if (dv.component && typeof dv.component.registerDomEvent === "function") {
      dv.component.registerDomEvent(window, eventName, handler, options);
      return true;
    }
    window.addEventListener(eventName, handler, options);
    return false;
  };

  if (!renderedReady) {
    let readyHandled = false;
    const onRhythmReady = () => {
      if (readyHandled) return;
      readyHandled = true;
      if (dv.container.isConnected) {
        renderHeader();
      }
    };
    registerWinListener("lifeos:rhythm-ready", onRhythmReady, { once: true });
  }

  let rerenderTimer = null;
  const onRhythmInvalidated = () => {
    if (!dv.container.isConnected) {
      window.removeEventListener("lifeos:rhythm-invalidated", onRhythmInvalidated);
      if (rerenderTimer !== null) {
        clearTimeout(rerenderTimer);
        rerenderTimer = null;
      }
      return;
    }
    if (rerenderTimer !== null) {
      clearTimeout(rerenderTimer);
    }
    rerenderTimer = setTimeout(() => {
      rerenderTimer = null;
      if (!dv.container.isConnected) {
        window.removeEventListener("lifeos:rhythm-invalidated", onRhythmInvalidated);
        return;
      }
      renderHeader();
    }, 120);
  };
  registerWinListener("lifeos:rhythm-invalidated", onRhythmInvalidated);
}
