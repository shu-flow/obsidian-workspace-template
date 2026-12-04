---
type: profile
title: "Life OS"
cssclasses:
  - home-bento
---

> [!bento-header]
> ```dataviewjs
> const isHoverPopover = Boolean(dv.container.closest(".popover.hover-popover"));
> if (!isHoverPopover && window.__lifeosHeaderTimer) {
>   clearTimeout(window.__lifeosHeaderTimer);
>   window.__lifeosHeaderTimer = null;
> }
> if (!isHoverPopover && window.__lifeosVisibilityHandler) {
>   document.removeEventListener("visibilitychange", window.__lifeosVisibilityHandler);
>   window.__lifeosVisibilityHandler = null;
> }
> 
> const bar = dv.container.createDiv({ cls: "bento-topbar" });
> const greetingGroup = bar.createDiv({ cls: "bento-greeting-group" });
> const actions = bar.createDiv({ cls: "bento-actions" });
> 
> const RU_WEEKDAYS = [
>   "Воскресенье",
>   "Понедельник",
>   "Вторник",
>   "Среда",
>   "Четверг",
>   "Пятница",
>   "Суббота"
> ];
> const RU_MONTHS = [
>   "января",
>   "февраля",
>   "марта",
>   "апреля",
>   "мая",
>   "июня",
>   "июля",
>   "августа",
>   "сентября",
>   "октября",
>   "ноября",
>   "декабря"
> ];
> 
> const WEATHER_CITY = "Москва";
> const WEATHER_LAT = 55.7558;
> const WEATHER_LON = 37.6173;
> const WEATHER_TZ = "Europe/Moscow";
> const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
> 
> const greetingEl = greetingGroup.createDiv({ cls: "bento-greeting" });
> greetingGroup.createSpan({ cls: "bento-header-divider", attr: { "aria-hidden": "true" } });
> const metaInline = greetingGroup.createDiv({ cls: "bento-meta-inline" });
> const dateEl = metaInline.createSpan({ cls: "bento-date" });
> metaInline.createSpan({ cls: "bento-meta-sep", text: " · " });
> const weatherEl = metaInline.createSpan({ cls: "bento-weather", text: `${WEATHER_CITY} · …` });
> 
> const updateGreetingAndDate = () => {
>   const now = new Date();
>   const hr = now.getHours();
>   const greeting =
>     hr < 6 ? "Доброй ночи" :
>     hr < 12 ? "Доброе утро" :
>     hr < 18 ? "Добрый день" :
>     "Добрый вечер";
>   const dateStr = `${RU_WEEKDAYS[now.getDay()]} · ${now.getDate()} ${RU_MONTHS[now.getMonth()]}`;
>   greetingEl.textContent = greeting;
>   dateEl.textContent = dateStr;
> };
> 
> const CACHE_KEY = `lifeos_weather_${WEATHER_TZ.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_v5`;
> const CACHE_TTL = 30 * 60 * 1000;
> const VALID_TEMP_RE = /^[+-]?\d+°C$/;
> const WEATHER_PREFIX = `${WEATHER_CITY} · `;
> const VALID_WEATHER_LABEL_RE = new RegExp(`^${escapeRegex(WEATHER_PREFIX)}[+-]?\\d+°C$`);
> const FALLBACK_WEATHER_RE = new RegExp(`^(${escapeRegex(WEATHER_PREFIX)})([+-]?\\d+°C)$`);
> 
> const formatTempStr = (rawTemp) => {
>   const t = Math.round(rawTemp) || 0;
>   return `${t > 0 ? `+${t}` : t}°C`;
> };
> 
> const formatWeather = (rawTemp) => `${WEATHER_PREFIX}${formatTempStr(rawTemp)}`;
> 
> const renderWeatherEl = ({ tempStr = "", fallbackText = "", requireConnected = false } = {}) => {
>   if (requireConnected && !weatherEl.isConnected) return;
>   weatherEl.textContent = "";
>   if (tempStr && VALID_TEMP_RE.test(tempStr)) {
>     weatherEl.appendChild(document.createTextNode(WEATHER_PREFIX));
>     weatherEl.createSpan({ cls: "bento-weather-temp", text: tempStr });
>     return;
>   }
>   const text = String(fallbackText || "");
>   const m = text.match(FALLBACK_WEATHER_RE);
>   if (m) {
>     weatherEl.appendChild(document.createTextNode(m[1]));
>     weatherEl.createSpan({ cls: "bento-weather-temp", text: m[2] });
>   } else {
>     weatherEl.textContent = text;
>   }
> };
> 
> const withTimeout = (promise, ms) => {
>   let timerId;
>   const timeoutPromise = new Promise((_, reject) => {
>     timerId = setTimeout(() => reject(new Error("Request timeout")), ms);
>   });
>   return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
> };
> 
> const reqUrl =
>   (typeof obsidian === "object" && typeof obsidian?.requestUrl === "function" && obsidian.requestUrl) ||
>   (typeof require === "function"
>     ? (() => {
>         try {
>           return require("obsidian")?.requestUrl || null;
>         } catch {
>           return null;
>         }
>       })()
>     : null);
> 
> const fetchJson = async (url, reqHeaders = {}) => {
>   let lastErr = null;
>   const controller = new AbortController();
>   const timeoutId = setTimeout(() => controller.abort(), 4000);
>   try {
>     const resp = await withTimeout(
>       fetch(url, { signal: controller.signal }),
>       4100
>     );
>     if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
>     return await resp.json();
>   } catch (err) {
>     lastErr = err;
>   } finally {
>     clearTimeout(timeoutId);
>   }
> 
>   if (typeof reqUrl === "function") {
>     const res = await withTimeout(
>       reqUrl({ url, method: "GET", headers: reqHeaders }),
>       3500
>     );
>     if (typeof res?.status === "number" && res.status >= 400) {
>       throw new Error(`HTTP ${res.status}`);
>     }
>     return res.json ?? JSON.parse(res.text);
>   }
> 
>   throw lastErr || new Error("Weather request failed");
> };
> 
> const loadWeather = async ({ force = false } = {}) => {
>   let staleLabel = null;
>   let cacheFresh = false;
>   let rendered = false;
> 
>   try {
>     const cachedRaw = localStorage.getItem(CACHE_KEY);
>     if (cachedRaw) {
>       const cached = JSON.parse(cachedRaw);
>       const rawLabel = typeof cached?.label === "string" ? cached.label.trim() : "";
>       const rawTempStr = typeof cached?.tempStr === "string" ? cached.tempStr.trim() : "";
>       const isValidCache = VALID_WEATHER_LABEL_RE.test(rawLabel) && VALID_TEMP_RE.test(rawTempStr);
>       if (isValidCache) {
>         staleLabel = rawLabel;
>         if (!force) {
>           renderWeatherEl({
>             tempStr: rawTempStr,
>             fallbackText: staleLabel,
>             requireConnected: false
>           });
>           rendered = true;
>           if (typeof cached.ts === "number" && Date.now() - cached.ts < CACHE_TTL) {
>             cacheFresh = true;
>           }
>         }
>       }
>     }
>   } catch {}
> 
>   if (!force && cacheFresh) return;
> 
>   try {
>     const openMeteoUrl =
>       `https://api.open-meteo.com/v1/forecast?latitude=${WEATHER_LAT}&longitude=${WEATHER_LON}&current=temperature_2m&timezone=${encodeURIComponent(WEATHER_TZ)}`;
>     const data = await fetchJson(openMeteoUrl);
>     const rawTemp = Number(data?.current?.temperature_2m);
>     if (!Number.isFinite(rawTemp)) throw new Error("Invalid Open-Meteo payload");
>     const tempStr = formatTempStr(rawTemp);
>     const label = formatWeather(rawTemp);
>     try {
>       localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), label, tempStr }));
>     } catch {}
>     renderWeatherEl({ tempStr, requireConnected: true });
>     rendered = true;
>   } catch {
>     renderWeatherEl({
>       fallbackText: staleLabel || `${WEATHER_CITY} · офлайн`,
>       requireConnected: true
>     });
>     rendered = true;
>   } finally {
>     if (!rendered) {
>       renderWeatherEl({
>         fallbackText: staleLabel || `${WEATHER_CITY} · офлайн`,
>         requireConnected: true
>       });
>     }
>   }
> };
> 
> const getCurrentLocalIso = () => {
>   const d = new Date();
>   return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
> };
> let lastRenderedDayKey = getCurrentLocalIso();
> 
> const triggerDataviewViewsRefresh = () => {
>   try {
>     app.commands.executeCommandById("dataview:dataview-force-refresh-views");
>   } catch {}
> };
> 
> const scheduleNextHeaderBoundary = () => {
>   if (isHoverPopover) return;
>   if (window.__lifeosHeaderTimer) {
>     clearTimeout(window.__lifeosHeaderTimer);
>     window.__lifeosHeaderTimer = null;
>   }
>   const now = new Date();
>   const nextHour = (Math.floor(now.getHours() / 6) + 1) * 6;
>   const nextBoundary = new Date(now);
>   nextBoundary.setHours(nextHour, 0, 1, 0);
>   const delayMs = Math.max(1000, nextBoundary.getTime() - now.getTime());
>   window.__lifeosHeaderTimer = setTimeout(() => {
>     if (!bar.isConnected) {
>       window.__lifeosHeaderTimer = null;
>       return;
>     }
>     const curDayKey = getCurrentLocalIso();
>     const dayChanged = curDayKey !== lastRenderedDayKey;
>     lastRenderedDayKey = curDayKey;
>     updateGreetingAndDate();
>     loadWeather({ force: true });
>     scheduleNextHeaderBoundary();
>     if (dayChanged) {
>       window.__lifeosRhythmCache = null;
>       window.__lifeosRhythm?.invalidate?.();
>       triggerDataviewViewsRefresh();
>     }
>   }, delayMs);
> };
> 
> if (!isHoverPopover) {
>   const onVisibilityChange = () => {
>     if (!bar.isConnected) {
>       document.removeEventListener("visibilitychange", onVisibilityChange);
>       if (window.__lifeosVisibilityHandler === onVisibilityChange) {
>         window.__lifeosVisibilityHandler = null;
>       }
>       return;
>     }
>     if (document.hidden) return;
>     const curDayKey = getCurrentLocalIso();
>     if (curDayKey !== lastRenderedDayKey) {
>       lastRenderedDayKey = curDayKey;
>       updateGreetingAndDate();
>       loadWeather({ force: true });
>       scheduleNextHeaderBoundary();
>       window.__lifeosRhythmCache = null;
>       window.__lifeosRhythm?.invalidate?.();
>       triggerDataviewViewsRefresh();
>     }
>   };
>   window.__lifeosVisibilityHandler = onVisibilityChange;
>   document.addEventListener("visibilitychange", onVisibilityChange);
> }
> 
> updateGreetingAndDate();
> loadWeather({ force: false });
> scheduleNextHeaderBoundary();
> 
> const refreshDataview = () => {
>   try {
>     const cmds =
>       typeof app.commands.listCommands === "function"
>         ? app.commands.listCommands()
>         : Object.values(app.commands.commands || {});
>     const rebuildCmd = cmds.find((c) => {
>       const id = String(c?.id || "").toLowerCase();
>       return id.startsWith("dataview:") && id.includes("rebuild");
>     });
>     if (rebuildCmd) {
>       app.commands.executeCommandById(rebuildCmd.id);
>     }
>     app.commands.executeCommandById("dataview:dataview-force-refresh-views");
>   } catch (err) {
>     console.error("LifeOS Dataview refresh error:", err);
>     new Notice(`Ошибка обновления Dataview: ${err?.message || err}`, 3500);
>   }
> };
> 
> const openModalSafe = (method, opts) => {
>   const svc = window.__lifeosModals;
>   if (svc && typeof svc[method] === "function") {
>     svc[method](opts);
>   } else {
>     new Notice("Сервис модалок ещё не инициализирован.", 3000);
>   }
> };
> 
> const addActionBtn = (label, cls, onClick, attrs = {}) => {
>   const btn = actions.createEl("button", {
>     cls,
>     text: label,
>     attr: { type: "button", ...attrs }
>   });
>   btn.addEventListener("click", (e) => {
>     e.preventDefault();
>     onClick(btn);
>   });
>   return btn;
> };
> 
> addActionBtn(
>   "+ Дело",
>   "bento-btn bento-btn--primary",
>   (btn) =>
>     openModalSafe("openTask", {
>       defaultDest: "__today__",
>       defaultArea: window.__lifeosSphereFilter || "",
>       invoker: btn
>     }),
>   { "aria-label": "Новое дело", "data-tooltip-position": "bottom" }
> );
> addActionBtn(
>   "+ Заметка",
>   "bento-btn bento-btn--secondary",
>   (btn) =>
>     openModalSafe("openNote", {
>       defaultArea: window.__lifeosSphereFilter || "",
>       invoker: btn
>     }),
>   { "aria-label": "Новая заметка в Базе знаний", "data-tooltip-position": "bottom" }
> );
> addActionBtn(
>   "+ Проект",
>   "bento-btn bento-btn--secondary",
>   (btn) =>
>     openModalSafe("openProject", {
>       defaultArea: window.__lifeosSphereFilter || "",
>       invoker: btn
>     }),
>   { "aria-label": "Новый проект", "data-tooltip-position": "bottom" }
> );
> actions.createSpan({ cls: "bento-header-divider", attr: { "aria-hidden": "true" } });
> addActionBtn(
>   "↻",
>   "bento-btn bento-btn--secondary bento-btn--icon",
>   () => {
>     updateGreetingAndDate();
>     loadWeather({ force: true });
>     scheduleNextHeaderBoundary();
>     refreshDataview();
>   },
>   { "aria-label": "Обновить данные", "data-tooltip-position": "bottom" }
> );
> ```

> [!bento-spheres]
> ```dataviewjs
> const isHoverPopover = Boolean(dv.container.closest(".popover.hover-popover"));
> const wrap = dv.container.createDiv({ cls: "bento-spheres" });
> 
> const AREAS = window.LIFEOS_SCHEMA?.spheres || [
>   { slug: "tech", label: "Технологии", target: "01_Areas/Tech" },
>   { slug: "career", label: "Карьера", target: "01_Areas/Career" },
>   { slug: "study", label: "Обучение", target: "01_Areas/Study" },
>   { slug: "health", label: "Здоровье", target: "01_Areas/Health" },
>   { slug: "hobby", label: "Хобби", target: "01_Areas/Hobby" },
>   { slug: "life", label: "Жизнь", target: "01_Areas/Life" }
> ];
> 
> const SPHERE_LABELS = new Map(AREAS.map((a) => [a.slug, a.label]));
> 
> const resolveFileSphere = (file) => {
>   if (!file) return "";
>   const fm = app.metadataCache.getFileCache(file)?.frontmatter;
>   if (!fm) return "";
>   const classes = Array.isArray(fm.cssclasses)
>     ? fm.cssclasses
>     : typeof fm.cssclasses === "string"
>       ? [fm.cssclasses]
>       : [];
>   for (const c of classes) {
>     const m = String(c || "").match(/^sphere-(tech|career|study|health|hobby|life)$/i);
>     if (m) return m[1].toLowerCase();
>   }
>   const areaRaw = String(fm.area || "").toLowerCase();
>   const found = AREAS.find((s) => areaRaw.includes(s.slug));
>   return found ? found.slug : "";
> };
> 
> const resolveRowSphere = (rowEl) => {
>   const badge = rowEl.querySelector("[data-sphere]");
>   if (badge?.dataset?.sphere) return badge.dataset.sphere;
>   const link = rowEl.querySelector("a.internal-link[data-href]");
>   const href = link?.getAttribute("data-href") || "";
>   if (!href) return "";
>   const cleanHref = href.split("#")[0];
>   const targetFile = app.metadataCache.getFirstLinkpathDest(cleanHref, "00_Home.md");
>   return resolveFileSphere(targetFile);
> };
> 
> const applyBasesSphereFilter = (homeRoot, slug) => {
>   if (!homeRoot) return;
>   const cardConfigs = [
>     { callout: "bento-projects", itemSel: ".bases-cards-item" },
>     { callout: "bento-ideas", itemSel: ".bases-tbody .bases-tr" },
>     { callout: "bento-resources", itemSel: ".bases-tbody .bases-tr" }
>   ];
>   const sphereLabel = SPHERE_LABELS.get(slug) || slug;
> 
>   for (const cfg of cardConfigs) {
>     const contentEl = homeRoot.querySelector(`.callout[data-callout="${cfg.callout}"] > .callout-content`);
>     if (!contentEl) continue;
>     const items = Array.from(contentEl.querySelectorAll(cfg.itemSel));
>     let visibleCount = 0;
>     for (const itemEl of items) {
>       if (!slug) {
>         itemEl.classList.remove("is-sphere-filtered-out");
>         visibleCount++;
>       } else {
>         const match = resolveRowSphere(itemEl) === slug;
>         itemEl.classList.toggle("is-sphere-filtered-out", !match);
>         if (match) visibleCount++;
>       }
>     }
>     let emptyEl = contentEl.querySelector(".bento-filter-empty");
>     if (slug && items.length > 0 && visibleCount === 0) {
>       if (!emptyEl) {
>         emptyEl = document.createElement("div");
>         emptyEl.className = "lo-empty bento-filter-empty";
>         contentEl.appendChild(emptyEl);
>       }
>       emptyEl.textContent = `В сфере «${sphereLabel}» записей нет`;
>     } else if (emptyEl) {
>       emptyEl.remove();
>     }
>   }
> };
> 
> const chipMap = new Map();
> const syncChipsUi = (slug) => {
>   wrap.classList.toggle("has-filter", Boolean(slug));
>   for (const [s, chipEl] of chipMap.entries()) {
>     const isActive = Boolean(slug) && s === slug;
>     chipEl.classList.toggle("is-filter-active", isActive);
>     chipEl.setAttribute("aria-pressed", isActive ? "true" : "false");
>   }
> };
> 
> const setDashboardSphereFilter = (nextSlug) => {
>   const normalized = SPHERE_LABELS.has(nextSlug) ? nextSlug : "";
>   if (!isHoverPopover) {
>     window.__lifeosSphereFilter = normalized;
>   }
>   syncChipsUi(normalized);
>   const homeRoot = dv.container.closest(".markdown-preview-view.home-bento");
>   applyBasesSphereFilter(homeRoot, normalized);
>   if (!isHoverPopover && typeof window.__lifeosSyncTodaySphereFilter === "function") {
>     window.__lifeosSyncTodaySphereFilter(normalized);
>   }
> };
> 
> if (!isHoverPopover) {
>   window.__lifeosSetSphereFilter = setDashboardSphereFilter;
>   if (window.__lifeosSphereFilterEscHandler) {
>     document.removeEventListener("keydown", window.__lifeosSphereFilterEscHandler);
>   }
>   const onEscClearFilter = (e) => {
>     if (!wrap.isConnected) {
>       document.removeEventListener("keydown", onEscClearFilter);
>       if (window.__lifeosSphereFilterEscHandler === onEscClearFilter) {
>         window.__lifeosSphereFilterEscHandler = null;
>       }
>       return;
>     }
>     if (e.key !== "Escape" || e.isComposing) return;
>     if (window.__lifeosModals?.isOpen()) return;
>     if (!window.__lifeosSphereFilter) return;
>     if (document.querySelector(".lifeos-modal-backdrop, .modal-container, .lifeos-prio-popover")) return;
>     setDashboardSphereFilter("");
>   };
>   window.__lifeosSphereFilterEscHandler = onEscClearFilter;
>   document.addEventListener("keydown", onEscClearFilter);
> }
> 
> for (const area of AREAS) {
>   const areaPage = dv.page(`${area.target}.md`) || dv.page(area.target);
>   const inlinks = areaPage?.file?.inlinks ? Array.from(areaPage.file.inlinks) : [];
>   const linkedCount = inlinks.filter((l) => {
>     const p = String(l.path || "");
>     if (
>       !p.startsWith("02_Projects/") &&
>       !p.startsWith("03_Knowledge/") &&
>       !p.startsWith("03_Resources/")
>     ) {
>       return false;
>     }
>     const linkedPage = dv.page(p);
>     const st = String(linkedPage?.status || "");
>     return st !== "Archive" && st !== "Archived";
>   }).length;
> 
>   const chip = wrap.createEl("a", {
>     cls: "internal-link bento-sphere-chip",
>     attr: {
>       "data-href": area.target,
>       href: area.target,
>       "data-sphere": area.slug,
>       "aria-label": `${area.label} · Alt+клик — фильтр`,
>       "data-tooltip-position": "bottom",
>       "aria-pressed": "false"
>     }
>   });
>   chip.createSpan({ cls: "bento-sphere-dot" });
>   chip.createSpan({ cls: "bento-sphere-name", text: area.label });
>   chip.createSpan({
>     cls: linkedCount > 0 ? "bento-sphere-count is-nonzero" : "bento-sphere-count",
>     text: String(linkedCount)
>   });
>   chipMap.set(area.slug, chip);
>   chip.addEventListener("click", (e) => {
>     e.preventDefault();
>     if (e.altKey) {
>       e.stopPropagation();
>       const cur = isHoverPopover ? "" : window.__lifeosSphereFilter || "";
>       setDashboardSphereFilter(cur === area.slug ? "" : area.slug);
>       return;
>     }
>     app.workspace.openLinkText(area.target, "00_Home.md", e.ctrlKey || e.metaKey);
>   });
> }
> 
> if (!isHoverPopover && window.__lifeosSphereFilter) {
>   syncChipsUi(window.__lifeosSphereFilter);
>   requestAnimationFrame(() => {
>     const homeRoot = dv.container.closest(".markdown-preview-view.home-bento");
>     applyBasesSphereFilter(homeRoot, window.__lifeosSphereFilter || "");
>   });
> }
> ```

> [!bento-today] Сегодня
> ```dataviewjs
> const isHoverPopover = Boolean(dv.container.closest(".popover.hover-popover"));
> if (!isHoverPopover && window.__lifeosRibbonObserver) {
>   try {
>     window.__lifeosRibbonObserver.disconnect();
>   } catch {}
>   window.__lifeosRibbonObserver = null;
> }
> if (!isHoverPopover && typeof window.__lifeosClosePrioPopover === "function") {
>   try {
>     window.__lifeosClosePrioPopover();
>   } catch {}
> }
> const UI_STORAGE_KEY = "lifeos_home_ui_v1";
> const SPHERES = window.LIFEOS_SCHEMA?.spheres || [
>   { slug: "tech", label: "Технологии", target: "01_Areas/Tech" },
>   { slug: "career", label: "Карьера", target: "01_Areas/Career" },
>   { slug: "study", label: "Обучение", target: "01_Areas/Study" },
>   { slug: "health", label: "Здоровье", target: "01_Areas/Health" },
>   { slug: "hobby", label: "Хобби", target: "01_Areas/Hobby" },
>   { slug: "life", label: "Жизнь", target: "01_Areas/Life" }
> ];
> const SPHERE_LABEL_MAP = new Map(SPHERES.map((s) => [s.slug, s.label]));
> const PRIORITIES = window.LIFEOS_SCHEMA?.priorities || [
>   { value: "Критичный", slug: "critical", label: "P1", fullLabel: "Критичный" },
>   { value: "Высокий", slug: "high", label: "P2", fullLabel: "Высокий" },
>   { value: "Средний", slug: "medium", label: "P3", fullLabel: "Средний" },
>   { value: "Низкий", slug: "low", label: "P4", fullLabel: "Низкий" }
> ];
> const PROGRESSION = window.LIFEOS_SCHEMA?.progression || {
>   maxLevel: 100,
>   curveType: "piecewise-growth",
>   resonanceCap: 6,
>   dailyP1Cap: 3,
>   weights: { P1: 1.0, P2: 0.65, P3: 0.25, P4: 0.05, none: 0.0 },
>   tiers: [
>     { id: "base", minLv: 1, maxLv: 24, label: "I · Base" },
>     { id: "ascent", minLv: 25, maxLv: 49, label: "II · Ascent" },
>     { id: "vanguard", minLv: 50, maxLv: 74, label: "III · Vanguard" },
>     { id: "citadel", minLv: 75, maxLv: 99, label: "IV · Citadel" },
>     { id: "apex", minLv: 100, maxLv: 100, label: "V · Apex" }
>   ]
> };
> const RESONANCE_CAP = PROGRESSION.resonanceCap || 6;
> const PRIORITY_BY_RANK = new Map(
>   PRIORITIES.map((p, idx) => {
>     const rankMatch = String(p.label || "").match(/^P([1-4])$/i);
>     const rank = rankMatch ? Number(rankMatch[1]) : idx + 1;
>     return [
>       rank,
>       {
>         slug: p.slug,
>         label: p.label,
>         fullLabel: p.fullLabel || p.value || p.label,
>         rank
>       }
>     ];
>   })
> );
> const TASK_PRIO_PREFIX_RE = /^\[P([1-4])\](?=\s+)(?!\()/i;
> const SPHERE_ALIAS_MAP = new Map([
>   ["tech", "tech"], ["технологии", "tech"], ["технологии и код", "tech"],
>   ["career", "career"], ["карьера", "career"],
>   ["study", "study"], ["обучение", "study"], ["учёба", "study"], ["учеба", "study"],
>   ["health", "health"], ["здоровье", "health"],
>   ["hobby", "hobby"], ["хобби", "hobby"],
>   ["life", "life"], ["жизнь", "life"]
> ]);
> 
> const readRhythmWindow = () => {
>   try {
>     const raw = localStorage.getItem(UI_STORAGE_KEY);
>     if (raw) {
>       const parsed = JSON.parse(raw);
>       if (parsed?.rhythmWindow === 28 || parsed?.rhythmWindow === 14) {
>         return parsed.rhythmWindow;
>       }
>     }
>   } catch {}
>   const mem = window.__lifeosHomeUI?.rhythmWindow;
>   return mem === 28 ? 28 : 14;
> };
> 
> const writeRhythmWindow = (days) => {
>   const val = days === 28 ? 28 : 14;
>   try {
>     let prev = {};
>     const raw = localStorage.getItem(UI_STORAGE_KEY);
>     if (raw) {
>       const parsed = JSON.parse(raw);
>       if (parsed && typeof parsed === "object") prev = parsed;
>     }
>     localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ ...prev, rhythmWindow: val }));
>   } catch {}
>   window.__lifeosHomeUI = { ...(window.__lifeosHomeUI || {}), rhythmWindow: val };
>   return val;
> };
> 
> let rhythmWindow = writeRhythmWindow(readRhythmWindow());
> let activeSphereFilter = !isHoverPopover && typeof window.__lifeosSphereFilter === "string"
>   ? window.__lifeosSphereFilter
>   : "";
> 
> const formatLocalIso = (d) => {
>   const yyyy = String(d.getFullYear());
>   const mm = String(d.getMonth() + 1).padStart(2, "0");
>   const dd = String(d.getDate()).padStart(2, "0");
>   return `${yyyy}-${mm}-${dd}`;
> };
> 
> const getShiftedIso = (offsetDays = 0) => {
>   const d = new Date();
>   d.setHours(12, 0, 0, 0);
>   d.setDate(d.getDate() + offsetDays);
>   return formatLocalIso(d);
> };
> 
> const parseIsoDate = (iso) => {
>   const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
>   if (!m) return null;
>   return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
> };
> 
> const todayKey = getShiftedIso(0);
> const todayDateObj = parseIsoDate(todayKey);
> const minDailyKey = getShiftedIso(-14);
> 
> const window28Dates = [];
> for (let offset = -27; offset <= 0; offset++) {
>   window28Dates.push(getShiftedIso(offset));
> }
> const window28Index = new Map(window28Dates.map((iso, idx) => [iso, idx]));
> const window14Set = new Set(window28Dates.slice(14));
> 
> const pluralTasksRu = (n) => {
>   const abs = Math.abs(Number(n) || 0);
>   const mod100 = abs % 100;
>   const mod10 = abs % 10;
>   if (mod100 >= 11 && mod100 <= 14) return `${abs} задач`;
>   if (mod10 === 1) return `${abs} задача`;
>   if (mod10 >= 2 && mod10 <= 4) return `${abs} задачи`;
>   return `${abs} задач`;
> };
> 
> const diffDaysFromToday = (iso) => {
>   const d = parseIsoDate(iso);
>   if (!d || !todayDateObj) return 0;
>   return Math.round((todayDateObj.getTime() - d.getTime()) / 86400000);
> };
> 
> const formatAgeLabel = (iso) => {
>   const diff = diffDaysFromToday(iso);
>   if (diff === 1) return "вчера";
>   if (diff > 1 && diff <= 6) return `${diff} дн.`;
>   const parts = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
>   return parts ? `${parts[3]}.${parts[2]}` : String(iso || "");
> };
> 
> const extractScheduledDate = (text) => {
>   const m = String(text || "").match(/⏳\s*(\d{4}-\d{2}-\d{2})/);
>   return m ? m[1] : "";
> };
> 
> const extractDoneDate = (text) => {
>   const m = String(text || "").match(/✅\s*(\d{4}-\d{2}-\d{2})/);
>   return m ? m[1] : "";
> };
> 
> const extractDueDate = (text) => {
>   const m = String(text || "").match(/📅\s*(\d{4}-\d{2}-\d{2})/);
>   return m ? m[1] : "";
> };
> 
> const stripTaskDates = (text) =>
>   String(text || "")
>     .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
>     .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "")
>     .replace(/\s*📅\s*\d{4}-\d{2}-\d{2}/g, "")
>     .trim();
> 
> const extractTaskPriority = (text) => {
>   const m = String(text || "").trimStart().match(TASK_PRIO_PREFIX_RE);
>   if (!m) return null;
>   return PRIORITY_BY_RANK.get(Number(m[1])) || null;
> };
> 
> const stripTaskPriority = (text) =>
>   String(text || "").replace(/^\s*\[P([1-4])\](?=\s+)(?!\()\s+/i, "").trim();
> 
> const isFlowTask = (rawText) => {
>   const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
>   if (!m) return false;
>   const rank = Number(m[1]);
>   return rank === 1 || rank === 2;
> };
> 
> const getTaskWeight = (rawText) => {
>   const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
>   const weights = PROGRESSION.weights || {};
>   if (!m) return Number(weights.none) || 0;
>   const key = `P${m[1]}`;
>   return Number(weights[key]) || 0;
> };
> 
> const isP1Task = (rawText) => {
>   const m = String(rawText || "").trimStart().match(TASK_PRIO_PREFIX_RE);
>   return Boolean(m && Number(m[1]) === 1);
> };
> 
> const getEffectiveTaskWeight = (rawText, effDate, p1CountByDate) => {
>   if (!isP1Task(rawText)) return getTaskWeight(rawText);
>   const weights = PROGRESSION.weights || {};
>   const wP1 = Number(weights.P1) || 1.0;
>   const wP2 = Number(weights.P2) || 0.65;
>   const cap = PROGRESSION.dailyP1Cap || 3;
>   if (!effDate) return wP2;
>   const k = p1CountByDate.get(effDate) || 0;
>   if (k <= cap) return wP1;
>   return (cap * wP1 + (k - cap) * wP2) / k;
> };
> 
> const roundPts = (val) => Math.max(0, Math.round((Number(val) || 0) * 1e6) / 1e6);
> const addPts = (cur, delta) => roundPts((Number(cur) || 0) + (Number(delta) || 0));
> 
> const ptsForLevel = (lv) => {
>   if (lv <= 1) return 0;
>   if (lv <= 25) return 0.25 * (lv - 1) * (lv - 1) + 2.25 * (lv - 1);
>   if (lv <= 75) return 198 + (lv - 25) * 20;
>   return 1198 + 20 * (lv - 75) + 2 * (lv - 75) * (lv - 75);
> };
> 
> const computeLevelInfo = (totalPts) => {
>   const maxLv = PROGRESSION.maxLevel || 100;
>   const safePts = Math.max(0, Math.round((Number(totalPts) || 0) * 100) / 100);
>   let lv;
>   if (safePts < 198) lv = Math.floor(Math.sqrt(safePts * 4 + 20.25) - 3.5 + 1e-9);
>   else if (safePts < 1198) lv = 25 + Math.floor((safePts - 198) / 20 + 1e-9);
>   else lv = Math.min(maxLv, 70 + Math.floor(Math.sqrt((safePts - 1198) / 2 + 25) + 1e-9));
>   lv = Math.max(1, Math.min(maxLv, lv));
>   while (lv < maxLv && safePts >= ptsForLevel(lv + 1)) lv++;
>   while (lv > 1 && safePts < ptsForLevel(lv)) lv--;
>   const prevLevelPts = Math.round(ptsForLevel(lv) * 100) / 100;
>   const nextLevelPts = lv >= maxLv ? null : Math.round(ptsForLevel(lv + 1) * 100) / 100;
>   const lvProgress =
>     lv >= maxLv
>       ? 1
>       : Math.min(1, Math.max(0, (safePts - prevLevelPts) / Math.max(0.01, nextLevelPts - prevLevelPts)));
>   const tiers = Array.isArray(PROGRESSION.tiers) ? PROGRESSION.tiers : [];
>   const tier =
>     tiers.find((t) => lv >= t.minLv && lv <= t.maxLv) ||
>     tiers[0] || { id: "base", minLv: 1, maxLv: 24, label: "I · Base" };
>   return { lv, maxLevel: maxLv, nextLevelPts, prevLevelPts, lvProgress, tier };
> };
> 
> const formatRingValue = (v) => {
>   const n = Number(v) || 0;
>   if (n < 0.005) return null;
>   if (n >= 10) return String(Math.round(n));
>   const r = Math.max(0.1, Math.round(n * 10) / 10);
>   return Number.isInteger(r) ? String(r) : r.toFixed(1);
> };
> 
> const formatPts = (v) => String(Number(Math.max(0, Number(v) || 0).toFixed(2)));
> 
> const stripSphereTagsInPlainText = (segment) =>
>   String(segment || "")
>     .replace(
>       /(^|\s)#([a-zа-яё0-9_-]+)(?=$|\s|[.,;:!?)])/gi,
>       (full, prefix, tag) => (SPHERE_ALIAS_MAP.has(String(tag || "").toLowerCase()) ? prefix : full)
>     )
>     .replace(/\s{2,}/g, " ");
> 
> const renderTaskTextTo = (container, rawText) => {
>   const clean = stripTaskPriority(stripTaskDates(rawText));
>   const tokenRe = /(`[^`]+`)|(\[\[([^\]|]+)(?:\|([^\]]+))?\]\])|(https?:\/\/[^\s)]+)/g;
>   const tokens = [];
>   let lastIdx = 0;
>   let match;
>   while ((match = tokenRe.exec(clean)) !== null) {
>     if (match.index > lastIdx) {
>       tokens.push({ type: "text", value: stripSphereTagsInPlainText(clean.slice(lastIdx, match.index)) });
>     }
>     if (match[1]) {
>       tokens.push({ type: "code", value: match[1] });
>     } else if (match[2]) {
>       const target = match[3].trim();
>       const label = (match[4] || target.split("/").pop() || target).trim();
>       tokens.push({ type: "wikilink", target, label });
>     } else if (match[5]) {
>       tokens.push({ type: "url", value: match[5] });
>     }
>     lastIdx = tokenRe.lastIndex;
>   }
>   if (lastIdx < clean.length) {
>     tokens.push({ type: "text", value: stripSphereTagsInPlainText(clean.slice(lastIdx)) });
>   }
>   if (tokens.length > 0 && tokens[0].type === "text") {
>     tokens[0].value = tokens[0].value.trimStart();
>   }
>   if (tokens.length > 0 && tokens[tokens.length - 1].type === "text") {
>     tokens[tokens.length - 1].value = tokens[tokens.length - 1].value.trimEnd();
>   }
>   for (const tok of tokens) {
>     if (tok.type === "text") {
>       if (tok.value) container.appendChild(document.createTextNode(tok.value));
>     } else if (tok.type === "code" || tok.type === "url") {
>       container.appendChild(document.createTextNode(tok.value));
>     } else if (tok.type === "wikilink") {
>       const linkEl = container.createEl("a", {
>         cls: "internal-link",
>         text: tok.label,
>         attr: { "data-href": tok.target, href: tok.target }
>       });
>       linkEl.addEventListener("click", (e) => {
>         e.preventDefault();
>         e.stopPropagation();
>         app.workspace.openLinkText(tok.target, "00_Home.md", e.ctrlKey || e.metaKey);
>       });
>     }
>   }
>   if (!container.textContent.trim()) {
>     container.textContent = "";
>     container.appendChild(document.createTextNode("Без названия"));
>   }
> };
> 
> let refreshDataviewTimer = null;
> const refreshDataviewSoft = (delayMs = 180) => {
>   if (refreshDataviewTimer !== null) {
>     clearTimeout(refreshDataviewTimer);
>   }
>   refreshDataviewTimer = setTimeout(() => {
>     refreshDataviewTimer = null;
>     try {
>       app.commands.executeCommandById("dataview:dataview-force-refresh-views");
>     } catch {}
>   }, delayMs);
> };
> 
> const buildFallbackDailyContentLocal = (isoDate) => {
>   const baseDate = parseIsoDate(isoDate) || (() => {
>     const d = new Date();
>     d.setHours(12, 0, 0, 0);
>     return d;
>   })();
>   const prevDate = new Date(baseDate);
>   prevDate.setDate(prevDate.getDate() - 1);
>   const nextDate = new Date(baseDate);
>   nextDate.setDate(nextDate.getDate() + 1);
>   const prev = formatLocalIso(prevDate);
>   const next = formatLocalIso(nextDate);
>   let capWeekday = "";
>   if (typeof window.moment === "function") {
>     const wd = window.moment(isoDate, "YYYY-MM-DD", true).locale("ru").format("dddd, D MMMM");
>     capWeekday = wd ? wd.charAt(0).toUpperCase() + wd.slice(1) : "";
>   }
>   const headingLine = `# ${capWeekday || isoDate}`;
>   const navLine = `[[04_Daily/${prev}|← Вчера]] [[00_Home|Главная]] [[04_Daily/${next}|Завтра →]]`;
>   return [
>     "---",
>     "type: daily",
>     `date: ${isoDate}`,
>     "cssclasses: [note-daily]",
>     "---",
>     "",
>     headingLine,
>     navLine,
>     "",
>     "## Фокус дня",
>     "",
>     "## Задачи",
>     "",
>     "## Заметки дня",
>     "",
>     "## Итог вечера",
>     "- **Главное за день:** ",
>     "- **На завтра:** ",
>     ""
>   ].join("\n");
> };
> 
> const ensureTodayDailySingleOwner = async (isoDate) => {
>   const dailyFolderPath = "04_Daily";
>   let folder = app.vault.getAbstractFileByPath(dailyFolderPath);
>   if (!folder) {
>     await app.vault.createFolder(dailyFolderPath);
>   }
>   const dailyPath = `${dailyFolderPath}/${isoDate}.md`;
>   let dailyFile = app.vault.getAbstractFileByPath(dailyPath);
>   if (dailyFile && !("children" in dailyFile)) {
>     return dailyFile;
>   }
> 
>   const prevLeaf =
>     typeof app.workspace.getMostRecentLeaf === "function"
>       ? app.workspace.getMostRecentLeaf()
>       : app.workspace.activeLeaf;
>   const tempLeaf = app.workspace.getLeaf("tab");
>   try {
>     app.workspace.setActiveLeaf(tempLeaf, { focus: false });
>     app.commands.executeCommandById("daily-notes");
>     const deadline = Date.now() + 2200;
>     while (Date.now() < deadline) {
>       const candidate = app.vault.getAbstractFileByPath(dailyPath);
>       if (candidate && !("children" in candidate)) {
>         const body = await app.vault.cachedRead(candidate);
>         if (!body.includes("<%")) {
>           dailyFile = candidate;
>           break;
>         }
>       }
>       await new Promise((r) => setTimeout(r, 80));
>     }
>     if (!dailyFile) {
>       const candidate = app.vault.getAbstractFileByPath(dailyPath);
>       if (candidate && !("children" in candidate)) {
>         dailyFile = candidate;
>       }
>     }
>   } catch (err) {
>     console.warn("LifeOS Daily Notes trigger warning:", err);
>   } finally {
>     try {
>       tempLeaf.detach();
>     } catch {}
>     if (prevLeaf && prevLeaf.view) {
>       try {
>         app.workspace.setActiveLeaf(prevLeaf, { focus: false });
>       } catch {}
>     }
>   }
> 
>   if (!dailyFile) {
>     dailyFile = await app.vault.create(dailyPath, buildFallbackDailyContentLocal(isoDate));
>   }
> 
>   if (!dailyFile || "children" in dailyFile) {
>     throw new Error(`Не удалось открыть ${dailyPath}`);
>   }
>   return dailyFile;
> };
> 
> const appendTaskToDailySection = (content, taskLine, preferredSection = "Задачи") => {
>   const eol = content.includes("\r\n") ? "\r\n" : "\n";
>   const lines = content.split(/\r?\n/);
> 
>   let inFence = false;
>   let fenceChar = "";
>   let fenceLen = 0;
>   const checkFence = (line) => {
>     const m = line.match(/^\s*(`{3,}|~{3,})/);
>     if (!m) return false;
>     const marker = m[1];
>     if (!inFence) {
>       inFence = true;
>       fenceChar = marker[0];
>       fenceLen = marker.length;
>       return true;
>     }
>     if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim().length === marker.length) {
>       inFence = false;
>       fenceChar = "";
>       fenceLen = 0;
>       return true;
>     }
>     return false;
>   };
> 
>   const findHeading = (name) => {
>     inFence = false;
>     fenceChar = "";
>     fenceLen = 0;
>     const re = new RegExp(`^##\\s+${name}\\s*$`, "i");
>     for (let i = 0; i < lines.length; i++) {
>       if (checkFence(lines[i])) continue;
>       if (!inFence && re.test(lines[i])) return i;
>     }
>     return -1;
>   };
> 
>   let headingIdx = findHeading(preferredSection);
>   if (headingIdx === -1 && preferredSection !== "Inbox") {
>     headingIdx = findHeading("Inbox");
>   }
> 
>   if (headingIdx === -1) {
>     if (!content.trim()) {
>       return `## ${preferredSection}${eol}${taskLine}${eol}`;
>     }
>     const base = content.replace(/(?:\r?\n)+$/, "");
>     return `${base}${eol}${eol}## ${preferredSection}${eol}${taskLine}${eol}`;
>   }
> 
>   inFence = false;
>   fenceChar = "";
>   fenceLen = 0;
>   let nextHeadingIdx = lines.length;
>   for (let i = headingIdx + 1; i < lines.length; i++) {
>     if (checkFence(lines[i])) continue;
>     if (!inFence && /^#{1,6}\s/.test(lines[i])) {
>       nextHeadingIdx = i;
>       break;
>     }
>   }
> 
>   let insertIdx = nextHeadingIdx;
>   while (insertIdx > headingIdx + 1 && lines[insertIdx - 1].trim() === "") {
>     insertIdx--;
>   }
>   lines.splice(insertIdx, 0, taskLine);
>   return lines.join(eol);
> };
> 
> const syncProjectTaskCountLocal = async (tfile) => {
>   const tcSettings = app.plugins?.getPlugin("task-count")?.settings || {};
>   const totalKey = tcSettings.allTasksCount || "tasks_total";
>   const doneKey = tcSettings.completedTasksCount || "tasks_done";
>   const uncompletedKey = tcSettings.uncompletedTasksCount || "tasks_uncompleted";
>   const doneStatuses = Array.isArray(tcSettings.completedTasksStatuses)
>     ? tcSettings.completedTasksStatuses
>     : ["x"];
>   const openStatuses = Array.isArray(tcSettings.uncompletedTasksStatuses)
>     ? tcSettings.uncompletedTasksStatuses
>     : [" "];
> 
>   const raw = await app.vault.read(tfile);
>   const lines = raw.split(/\r?\n/);
>   let startIdx = 0;
>   if (lines[0] === "---") {
>     for (let i = 1; i < lines.length; i++) {
>       if (lines[i] === "---" || lines[i] === "...") {
>         startIdx = i + 1;
>         break;
>       }
>     }
>   }
> 
>   let inFence = false;
>   let fenceChar = "";
>   let fenceLen = 0;
>   let done = 0;
>   let open = 0;
> 
>   for (let i = startIdx; i < lines.length; i++) {
>     const line = lines[i];
>     const fm = line.match(/^\s*(`{3,}|~{3,})/);
>     if (fm) {
>       const marker = fm[1];
>       if (!inFence) {
>         inFence = true;
>         fenceChar = marker[0];
>         fenceLen = marker.length;
>         continue;
>       }
>       if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim().length === marker.length) {
>         inFence = false;
>         fenceChar = "";
>         fenceLen = 0;
>         continue;
>       }
>     }
>     if (inFence) continue;
>     const tm = line.match(/^\s*[-*+]\s+\[(.)\]\s+/);
>     if (!tm) continue;
>     const st = tm[1];
>     if (doneStatuses.includes(st)) done++;
>     else if (openStatuses.includes(st)) open++;
>   }
> 
>   const total = done + open;
>   await app.fileManager.processFrontMatter(tfile, (fm) => {
>     fm[doneKey] = done;
>     fm[totalKey] = total;
>     fm[uncompletedKey] = open;
>   });
> };
> 
> const findTaskLineIndex = (lines, preferredLine, cleanText, expectedStatus = " ") => {
>   const checkMatch = (line) => {
>     const m = String(line || "").match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>     if (!m) return false;
>     if (m[2] !== expectedStatus) return false;
>     return stripTaskDates(m[4]) === cleanText;
>   };
> 
>   if (Number.isInteger(preferredLine) && preferredLine >= 0 && preferredLine < lines.length) {
>     if (checkMatch(lines[preferredLine])) return preferredLine;
>   }
> 
>   let inFence = false;
>   let fenceChar = "";
>   let fenceLen = 0;
>   for (let i = 0; i < lines.length; i++) {
>     const line = lines[i];
>     const fm = line.match(/^\s*(`{3,}|~{3,})/);
>     if (fm) {
>       const marker = fm[1];
>       if (!inFence) {
>         inFence = true;
>         fenceChar = marker[0];
>         fenceLen = marker.length;
>         continue;
>       }
>       if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim().length === marker.length) {
>         inFence = false;
>         fenceChar = "";
>         fenceLen = 0;
>         continue;
>       }
>     }
>     if (!inFence && checkMatch(line)) return i;
>   }
>   return -1;
> };
> 
> const applyPriorityToTaskBody = (body, nextLabel) => {
>   const stripped = String(body || "").replace(/^\s*\[P([1-4])\](?=\s+)(?!\()\s+/i, "");
>   return nextLabel ? `[${nextLabel}] ${stripped}` : stripped;
> };
> 
> const setTaskPriority = async (item, nextLabel, lookupCleanText = item.cleanText) => {
>   const tfile = app.vault.getAbstractFileByPath(item.filePath);
>   if (!tfile || "children" in tfile) {
>     throw new Error(`Файл не найден: ${item.filePath}`);
>   }
>   let changed = false;
>   let updatedRawText = "";
>   await app.vault.process(tfile, (content) => {
>     const eol = content.includes("\r\n") ? "\r\n" : "\n";
>     const lines = content.split(/\r?\n/);
>     const idx = findTaskLineIndex(lines, item.line, lookupCleanText, " ");
>     if (idx === -1) return content;
>     const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>     if (!m) return content;
>     const nextBody = applyPriorityToTaskBody(m[4], nextLabel);
>     lines[idx] = `${m[1]}${m[2]}${m[3]}${nextBody}`;
>     updatedRawText = nextBody.trim();
>     changed = true;
>     return lines.join(eol);
>   });
>   if (!changed) {
>     throw new Error("Строка задачи не найдена в файле.");
>   }
>   return updatedRawText;
> };
> 
> const completeTask = async (item) => {
>   const tfile = app.vault.getAbstractFileByPath(item.filePath);
>   if (!tfile || "children" in tfile) {
>     throw new Error(`Файл не найден: ${item.filePath}`);
>   }
>   const activeToday = getShiftedIso(0);
>   let changed = false;
>   await app.vault.process(tfile, (content) => {
>     const eol = content.includes("\r\n") ? "\r\n" : "\n";
>     const lines = content.split(/\r?\n/);
>     const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
>     if (idx === -1) return content;
>     const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>     if (!m) return content;
>     const body = m[4].replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "").trimEnd();
>     lines[idx] = `${m[1]}x${m[3]}${body} ✅${activeToday}`;
>     changed = true;
>     return lines.join(eol);
>   });
>   if (!changed) {
>     throw new Error("Строка задачи не найдена в файле.");
>   }
>   if (item.kind === "project") {
>     await syncProjectTaskCountLocal(tfile);
>   }
>   window.__lifeosRhythmCache = null;
>   window.__lifeosRhythm?.invalidate?.();
>   refreshDataviewSoft(150);
> };
> 
> const cancelTask = async (item) => {
>   const tfile = app.vault.getAbstractFileByPath(item.filePath);
>   if (!tfile || "children" in tfile) {
>     throw new Error(`Файл не найден: ${item.filePath}`);
>   }
>   let changed = false;
>   await app.vault.process(tfile, (content) => {
>     const eol = content.includes("\r\n") ? "\r\n" : "\n";
>     const lines = content.split(/\r?\n/);
>     const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
>     if (idx === -1) return content;
>     const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>     if (!m) return content;
>     lines[idx] = `${m[1]}-${m[3]}${m[4]}`;
>     changed = true;
>     return lines.join(eol);
>   });
>   if (!changed) {
>     throw new Error("Строка задачи не найдена в файле.");
>   }
>   if (item.kind === "project") {
>     await syncProjectTaskCountLocal(tfile);
>   }
>   window.__lifeosRhythmCache = null;
>   window.__lifeosRhythm?.invalidate?.();
>   refreshDataviewSoft(150);
> };
> 
> const moveTaskToToday = async (item) => {
>   const sourceFile = app.vault.getAbstractFileByPath(item.filePath);
>   if (!sourceFile || "children" in sourceFile) {
>     throw new Error(`Файл не найден: ${item.filePath}`);
>   }
>   const activeToday = getShiftedIso(0);
> 
>   if (item.kind === "project") {
>     let changed = false;
>     await app.vault.process(sourceFile, (content) => {
>       const eol = content.includes("\r\n") ? "\r\n" : "\n";
>       const lines = content.split(/\r?\n/);
>       const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
>       if (idx === -1) return content;
>       const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>       if (!m) return content;
>       const withoutOldDate = m[4].replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "").trimEnd();
>       lines[idx] = `${m[1]}${m[2]}${m[3]}${withoutOldDate} ⏳${activeToday}`;
>       changed = true;
>       return lines.join(eol);
>     });
>     if (!changed) {
>       throw new Error("Строка задачи не найдена в проекте.");
>     }
>     window.__lifeosRhythmCache = null;
>     window.__lifeosRhythm?.invalidate?.();
>     refreshDataviewSoft(150);
>     return;
>   }
> 
>   let markedIdx = -1;
>   let originalLine = "";
>   let movedTaskBody = "";
>   await app.vault.process(sourceFile, (content) => {
>     const eol = content.includes("\r\n") ? "\r\n" : "\n";
>     const lines = content.split(/\r?\n/);
>     const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
>     if (idx === -1) return content;
>     const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>     if (!m) return content;
>     markedIdx = idx;
>     originalLine = lines[idx];
>     movedTaskBody = m[4]
>       .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
>       .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "")
>       .trim();
>     lines[idx] = `${m[1]}>${m[3]}${m[4]}`;
>     return lines.join(eol);
>   });
>   if (markedIdx === -1) {
>     throw new Error("Строка задачи не найдена в исходном дневнике.");
>   }
> 
>   try {
>     const todayFile = await ensureTodayDailySingleOwner(activeToday);
>     await app.vault.process(todayFile, (content) =>
>       appendTaskToDailySection(content, `- [ ] ${movedTaskBody || item.cleanText}`, "Задачи")
>     );
>   } catch (err) {
>     try {
>       await app.vault.process(sourceFile, (content) => {
>         const eol = content.includes("\r\n") ? "\r\n" : "\n";
>         const lines = content.split(/\r?\n/);
>         if (markedIdx >= 0 && markedIdx < lines.length && lines[markedIdx].includes("[>]")) {
>           lines[markedIdx] = originalLine;
>           return lines.join(eol);
>         }
>         return content;
>       });
>     } catch {}
>     throw err;
>   }
> 
>   window.__lifeosRhythmCache = null;
>   window.__lifeosRhythm?.invalidate?.();
>   refreshDataviewSoft(180);
> };
> 
> const ensureDailyNoteForDate = async (isoDate) => {
>   if (isoDate === getShiftedIso(0)) {
>     return ensureTodayDailySingleOwner(isoDate);
>   }
>   const dailyFolderPath = "04_Daily";
>   let folder = app.vault.getAbstractFileByPath(dailyFolderPath);
>   if (!folder) {
>     await app.vault.createFolder(dailyFolderPath);
>   }
>   const dailyPath = `${dailyFolderPath}/${isoDate}.md`;
>   let dailyFile = app.vault.getAbstractFileByPath(dailyPath);
>   if (!dailyFile) {
>     dailyFile = await app.vault.create(dailyPath, buildFallbackDailyContentLocal(isoDate));
>   }
>   if (!dailyFile || "children" in dailyFile) {
>     throw new Error(`Не удалось открыть ${dailyPath}`);
>   }
>   return dailyFile;
> };
> 
> const postponeTaskToTomorrow = async (item) => {
>   const sourceFile = app.vault.getAbstractFileByPath(item.filePath);
>   if (!sourceFile || "children" in sourceFile) {
>     throw new Error(`Файл не найден: ${item.filePath}`);
>   }
>   const tomorrowKey = getShiftedIso(1);
> 
>   if (item.kind === "project") {
>     let changed = false;
>     await app.vault.process(sourceFile, (content) => {
>       const eol = content.includes("\r\n") ? "\r\n" : "\n";
>       const lines = content.split(/\r?\n/);
>       const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
>       if (idx === -1) return content;
>       const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>       if (!m) return content;
>       const withoutOldSched = m[4].replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "").trimEnd();
>       lines[idx] = `${m[1]}${m[2]}${m[3]}${withoutOldSched} ⏳${tomorrowKey}`;
>       changed = true;
>       return lines.join(eol);
>     });
>     if (!changed) {
>       throw new Error("Строка задачи не найдена в проекте.");
>     }
>     window.__lifeosRhythmCache = null;
>     window.__lifeosRhythm?.invalidate?.();
>     refreshDataviewSoft(150);
>     return;
>   }
> 
>   let markedIdx = -1;
>   let originalLine = "";
>   let movedTaskBody = "";
>   await app.vault.process(sourceFile, (content) => {
>     const eol = content.includes("\r\n") ? "\r\n" : "\n";
>     const lines = content.split(/\r?\n/);
>     const idx = findTaskLineIndex(lines, item.line, item.cleanText, " ");
>     if (idx === -1) return content;
>     const m = lines[idx].match(/^(\s*[-*+]\s+\[)(.)(\]\s+)(.*)$/);
>     if (!m) return content;
>     markedIdx = idx;
>     originalLine = lines[idx];
>     movedTaskBody = m[4]
>       .replace(/\s*⏳\s*\d{4}-\d{2}-\d{2}/g, "")
>       .replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/g, "")
>       .trim();
>     lines[idx] = `${m[1]}>${m[3]}${m[4]}`;
>     return lines.join(eol);
>   });
>   if (markedIdx === -1) {
>     throw new Error("Строка задачи не найдена в исходном дневнике.");
>   }
> 
>   try {
>     const tomorrowFile = await ensureDailyNoteForDate(tomorrowKey);
>     await app.vault.process(tomorrowFile, (content) =>
>       appendTaskToDailySection(content, `- [ ] ${movedTaskBody || item.cleanText}`, "Задачи")
>     );
>   } catch (err) {
>     try {
>       await app.vault.process(sourceFile, (content) => {
>         const eol = content.includes("\r\n") ? "\r\n" : "\n";
>         const lines = content.split(/\r?\n/);
>         if (markedIdx >= 0 && markedIdx < lines.length && lines[markedIdx].includes("[>]")) {
>           lines[markedIdx] = originalLine;
>           return lines.join(eol);
>         }
>         return content;
>       });
>     } catch {}
>     throw err;
>   }
> 
>   window.__lifeosRhythmCache = null;
>   window.__lifeosRhythm?.invalidate?.();
>   refreshDataviewSoft(180);
> };
> 
> const dvPlugin = app.plugins?.plugins?.dataview;
> const isIndexReady = dvPlugin?.index ? Boolean(dvPlugin.index.initialized) : true;
> 
> if (!isIndexReady && !window.__lifeosRhythmIndexListener) {
>   const ref = app.metadataCache.on("dataview:index-ready", () => {
>     window.__lifeosRhythmCache = null;
>     window.__lifeosRhythm?.invalidate?.();
>     try {
>       app.metadataCache.offref(ref);
>     } catch {}
>     window.__lifeosRhythmIndexListener = null;
>     refreshDataviewSoft(120);
>   });
>   window.__lifeosRhythmIndexListener = ref;
> }
> 
> const allMdFiles = app.vault.getMarkdownFiles();
> let dailyCount = 0;
> let projectCount = 0;
> let maxMtime = 0;
> let mtimeHash = 17;
> const HASH_MOD = 2147483647;
> for (const f of allMdFiles) {
>   if (f.path.startsWith("04_Daily/") || f.path.startsWith("02_Projects/")) {
>     if (f.path.startsWith("04_Daily/")) dailyCount++;
>     else projectCount++;
>     const mt = Math.floor(f.stat?.mtime || 0);
>     if (mt > maxMtime) maxMtime = mt;
>     mtimeHash = (mtimeHash * 31 + (mt % HASH_MOD)) % HASH_MOD;
>   }
> }
> const cacheFingerprint = `v4|${todayKey}|${dailyCount}|${projectCount}|${maxMtime}|${mtimeHash}`;
> 
> const todayPage = dv.page(`04_Daily/${todayKey}`);
> const allProjectPages = dv
>   .pages('"02_Projects"')
>   .where((p) => p.type === "project");
> const activeProjectPages = allProjectPages.where((p) => p.status === "Active");
> const activeProjectsCount = activeProjectPages.length;
> const doneProjectsCount = allProjectPages.where((p) => p.status === "Done").length;
> const knowledgeCount = dv
>   .pages('"03_Knowledge"')
>   .where((p) => p.status !== "Archived" && p.status !== "Archive").length;
> const inboxResourcesCount = dv
>   .pages('"03_Resources"')
>   .where((p) => p.status === "Inbox").length;
> const dailyPages = dv.pages('"04_Daily"');
> 
> const resolveProjSphereSlug = (proj) => {
>   const classes = Array.isArray(proj?.cssclasses)
>     ? proj.cssclasses
>     : typeof proj?.cssclasses === "string"
>       ? [proj.cssclasses]
>       : [];
>   for (const c of classes) {
>     const m = String(c || "").match(/^sphere-(tech|career|study|health|hobby|life)$/i);
>     if (m) return m[1].toLowerCase();
>   }
>   const areaText = String(proj?.area?.path || proj?.area || "").toLowerCase();
>   for (const slug of ["tech", "career", "study", "health", "hobby", "life"]) {
>     if (areaText.includes(slug)) return slug;
>   }
>   return "";
> };
> 
> const projectSphereLookup = new Map();
> for (const proj of allProjectPages) {
>   const slug = resolveProjSphereSlug(proj);
>   if (!slug) continue;
>   const pPath = String(proj.file?.path || "").toLowerCase();
>   const pName = String(proj.file?.name || "").toLowerCase();
>   const pTitle = String(proj.title || "").trim().toLowerCase();
>   if (pPath) {
>     projectSphereLookup.set(pPath, slug);
>     projectSphereLookup.set(pPath.replace(/\.md$/, ""), slug);
>   }
>   if (pName) projectSphereLookup.set(pName, slug);
>   if (pTitle) projectSphereLookup.set(pTitle, slug);
> }
> 
> const resolveDailyTaskSphere = (rawText, projLookup) => {
>   const src = String(rawText || "");
>   const tagRe = /(?:^|\s)#([a-zа-яё0-9_-]+)(?=$|\s|[.,;:!?)])/gi;
>   let tm;
>   while ((tm = tagRe.exec(src)) !== null) {
>     const tagSlug = SPHERE_ALIAS_MAP.get(String(tm[1] || "").toLowerCase());
>     if (tagSlug) return tagSlug;
>   }
>   const linkRe = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
>   let lm;
>   while ((lm = linkRe.exec(src)) !== null) {
>     const rawTarget = String(lm[1] || "").trim().toLowerCase().replace(/\.md$/, "");
>     const tail = rawTarget.split("/").pop() || rawTarget;
>     if (rawTarget.startsWith("01_areas/")) {
>       const areaSlug = SPHERE_ALIAS_MAP.get(tail);
>       if (areaSlug) return areaSlug;
>     }
>     if (SPHERE_ALIAS_MAP.has(rawTarget)) return SPHERE_ALIAS_MAP.get(rawTarget);
>     if (SPHERE_ALIAS_MAP.has(tail)) return SPHERE_ALIAS_MAP.get(tail);
>     if (projLookup.has(rawTarget)) return projLookup.get(rawTarget);
>     if (projLookup.has(tail)) return projLookup.get(tail);
>   }
>   return "";
> };
> 
> const compareTodayTasks = (a, b) =>
>   a.priorityRank - b.priorityRank || a.sourceOrder - b.sourceOrder;
> 
> const compareCarryoverTasks = (a, b) =>
>   a.priorityRank - b.priorityRank || b.date.localeCompare(a.date) || a.sourceOrder - b.sourceOrder;
> 
> const todayTasks = [];
> let todayOrder = 0;
> 
> if (todayPage && todayPage.file?.tasks) {
>   for (const t of todayPage.file.tasks) {
>     const raw = String(t.text || "").trim();
>     if (!raw) continue;
>     const status = String(t.status || (t.completed ? "x" : " "));
>     if (status === " ") {
>       const priority = extractTaskPriority(raw);
>       todayTasks.push({
>         kind: "daily",
>         filePath: todayPage.file.path,
>         sphere: resolveDailyTaskSphere(raw, projectSphereLookup),
>         line: t.line,
>         rawText: raw,
>         cleanText: stripTaskDates(raw),
>         date: todayKey,
>         priority,
>         priorityRank: priority ? priority.rank : 9,
>         isFlow: isFlowTask(raw),
>         sourceOrder: todayOrder++
>       });
>     }
>   }
> }
> 
> const carryoverTasks = [];
> let carryoverOrder = 0;
> 
> for (const proj of activeProjectPages) {
>   const projTitle = String(proj.title || proj.file.name || "").trim();
>   const projSphere = resolveProjSphereSlug(proj);
>   const projTasks = proj.file?.tasks ? Array.from(proj.file.tasks) : [];
>   for (const t of projTasks) {
>     const raw = String(t.text || "").trim();
>     if (!raw) continue;
>     const status = String(t.status || (t.completed ? "x" : " "));
>     const sched = extractScheduledDate(raw);
>     const due = extractDueDate(raw);
>     const planDate = sched || due;
>     if (status === " ") {
>       if (planDate === todayKey) {
>         const priority = extractTaskPriority(raw);
>         todayTasks.push({
>           kind: "project",
>           filePath: proj.file.path,
>           projectTitle: projTitle,
>           sphere: projSphere,
>           line: t.line,
>           rawText: raw,
>           cleanText: stripTaskDates(raw),
>           date: planDate,
>           priority,
>           priorityRank: priority ? priority.rank : 9,
>           isFlow: isFlowTask(raw),
>           sourceOrder: todayOrder++
>         });
>       } else if (planDate && planDate < todayKey) {
>         const priority = extractTaskPriority(raw);
>         carryoverTasks.push({
>           kind: "project",
>           filePath: proj.file.path,
>           projectTitle: projTitle,
>           sphere: projSphere,
>           line: t.line,
>           rawText: raw,
>           cleanText: stripTaskDates(raw),
>           date: planDate,
>           priority,
>           priorityRank: priority ? priority.rank : 9,
>           isFlow: isFlowTask(raw),
>           sourceOrder: carryoverOrder++
>         });
>       }
>     }
>   }
> }
> 
> for (const dp of dailyPages) {
>   const m = String(dp.file?.name || "").match(/^(\d{4}-\d{2}-\d{2})$/);
>   if (!m) continue;
>   const dStr = m[1];
>   if (dStr >= todayKey || dStr < minDailyKey) continue;
>   const tasks = dp.file?.tasks ? Array.from(dp.file.tasks) : [];
>   for (const t of tasks) {
>     const raw = String(t.text || "").trim();
>     if (!raw) continue;
>     const status = String(t.status || (t.completed ? "x" : " "));
>     if (status !== " ") continue;
>     const priority = extractTaskPriority(raw);
>     carryoverTasks.push({
>       kind: "daily",
>       filePath: dp.file.path,
>       sphere: resolveDailyTaskSphere(raw, projectSphereLookup),
>       line: t.line,
>       rawText: raw,
>       cleanText: stripTaskDates(raw),
>       date: dStr,
>       priority,
>       priorityRank: priority ? priority.rank : 9,
>       isFlow: isFlowTask(raw),
>       sourceOrder: carryoverOrder++
>     });
>   }
> }
> 
> todayTasks.sort(compareTodayTasks);
> carryoverTasks.sort(compareCarryoverTasks);
> 
> const DAY_SPHERE_KEYS = ["career", "tech", "study", "health", "hobby", "life", "other"];
> 
> const createEmptyDaySpheres28 = () =>
>   Array.from({ length: 28 }, () => ({
>     tech: 0,
>     career: 0,
>     study: 0,
>     health: 0,
>     hobby: 0,
>     life: 0,
>     other: 0
>   }));
> 
> const cloneDaySpheres28 = (arr) => {
>   const out = createEmptyDaySpheres28();
>   if (!Array.isArray(arr)) return out;
>   for (let i = 0; i < 28; i++) {
>     const src = arr[i];
>     if (!src || typeof src !== "object") continue;
>     for (const k of DAY_SPHERE_KEYS) {
>       out[i][k] = Number(src[k]) || 0;
>     }
>   }
>   return out;
> };
> 
> const isValidRhythmV4 = (obj) =>
>   Boolean(
>     obj &&
>     obj.schemaVersion === 4 &&
>     typeof obj.todayP1Done === "number" &&
>     Array.isArray(obj.counts28) &&
>     obj.counts28.length === 28 &&
>     Array.isArray(obj.allCounts28) &&
>     obj.allCounts28.length === 28 &&
>     Array.isArray(obj.flowDaySpheres28) &&
>     obj.flowDaySpheres28.length === 28 &&
>     Array.isArray(obj.allDaySpheres28) &&
>     obj.allDaySpheres28.length === 28 &&
>     obj.sphereStats &&
>     typeof obj.sphereStats === "object"
>   );
> 
> const cloneSphereStats = (stats) => {
>   const out = {};
>   for (const s of SPHERES) {
>     const src = stats?.[s.slug];
>     out[s.slug] = {
>       recentPts: Number(src?.recentPts) || 0,
>       totalPts: Number(src?.totalPts) || 0,
>       recentCount: Number(src?.recentCount) || 0,
>       totalCount: Number(src?.totalCount) || 0
>     };
>   }
>   return out;
> };
> 
> const computeAnalytics = () => {
>   const cached = window.__lifeosRhythmCache;
>   if (isIndexReady && cached && cached.fingerprint === cacheFingerprint && isValidRhythmV4(cached)) {
>     return {
>       counts28: [...cached.counts28],
>       allCounts28: [...cached.allCounts28],
>       flowDaySpheres28: cloneDaySpheres28(cached.flowDaySpheres28),
>       allDaySpheres28: cloneDaySpheres28(cached.allDaySpheres28),
>       sphereStats: cloneSphereStats(cached.sphereStats),
>       todayP1Done: Number(cached.todayP1Done) || 0
>     };
>   }
> 
>   const sharedRhythm = window.__lifeosRhythm;
>   if (isIndexReady && sharedRhythm && typeof sharedRhythm.getSnapshot === "function" && sharedRhythm.isReady?.()) {
>     const snap = sharedRhythm.getSnapshot();
>     if (snap && snap.ready && isValidRhythmV4(snap)) {
>       const countsCopy = [...snap.counts28];
>       const allCountsCopy = [...snap.allCounts28];
>       const flowDayCopy = cloneDaySpheres28(snap.flowDaySpheres28);
>       const allDayCopy = cloneDaySpheres28(snap.allDaySpheres28);
>       const statsCopy = cloneSphereStats(snap.sphereStats);
>       const todayP1Done = Number(snap.todayP1Done) || 0;
>       window.__lifeosRhythmCache = {
>         schemaVersion: 4,
>         fingerprint: cacheFingerprint,
>         todayP1Done,
>         counts28: [...countsCopy],
>         allCounts28: [...allCountsCopy],
>         flowDaySpheres28: cloneDaySpheres28(flowDayCopy),
>         allDaySpheres28: cloneDaySpheres28(allDayCopy),
>         sphereStats: cloneSphereStats(statsCopy)
>       };
>       return {
>         counts28: countsCopy,
>         allCounts28: allCountsCopy,
>         flowDaySpheres28: flowDayCopy,
>         allDaySpheres28: allDayCopy,
>         sphereStats: statsCopy,
>         todayP1Done
>       };
>     }
>   }
> 
>   const counts28 = Array(28).fill(0);
>   const allCounts28 = Array(28).fill(0);
>   const flowDaySpheres28 = createEmptyDaySpheres28();
>   const allDaySpheres28 = createEmptyDaySpheres28();
>   const sphereAccum = {};
>   for (const s of SPHERES) {
>     sphereAccum[s.slug] = { recentPtsRaw: 0, totalPtsRaw: 0, recentCount: 0, totalCount: 0 };
>   }
>   const p1CountByDate = new Map();
>   const completedEntries = [];
> 
>   for (const proj of allProjectPages) {
>     const slug = resolveProjSphereSlug(proj);
>     const projBucket = slug && sphereAccum[slug] ? slug : "other";
>     const projTasks = proj.file?.tasks ? Array.from(proj.file.tasks) : [];
>     let projDoneTasksCount = 0;
>     for (const t of projTasks) {
>       const raw = String(t.text || "").trim();
>       if (!raw) continue;
>       const status = String(t.status || (t.completed ? "x" : " "));
>       if (status !== "x" && status !== "X") continue;
>       projDoneTasksCount++;
>       const doneOrPlan = extractDoneDate(raw) || extractScheduledDate(raw) || extractDueDate(raw);
>       if (isP1Task(raw) && doneOrPlan) {
>         p1CountByDate.set(doneOrPlan, (p1CountByDate.get(doneOrPlan) || 0) + 1);
>       }
>       completedEntries.push({ raw, slug, effDate: doneOrPlan, isProj: true });
>       if (doneOrPlan) {
>         const idx = window28Index.get(doneOrPlan);
>         if (idx !== undefined) {
>           allCounts28[idx]++;
>           allDaySpheres28[idx][projBucket]++;
>           if (isFlowTask(raw)) {
>             counts28[idx]++;
>             flowDaySpheres28[idx][projBucket]++;
>           }
>         }
>       }
>     }
>     if (slug && sphereAccum[slug]) {
>       const fmDone = Number(proj.tasks_done);
>       const safeFmDone = Number.isFinite(fmDone) ? Math.max(0, fmDone) : 0;
>       sphereAccum[slug].totalCount += Math.max(safeFmDone, projDoneTasksCount);
>     }
>   }
> 
>   for (const dp of dailyPages) {
>     const dm = String(dp.file?.name || "").match(/^(\d{4}-\d{2}-\d{2})$/);
>     const dailyIso = dm ? dm[1] : "";
>     const tasks = dp.file?.tasks ? Array.from(dp.file.tasks) : [];
>     for (const t of tasks) {
>       const raw = String(t.text || "").trim();
>       if (!raw) continue;
>       const status = String(t.status || (t.completed ? "x" : " "));
>       if (status !== "x" && status !== "X") continue;
>       const effDate = extractDoneDate(raw) || dailyIso;
>       const slug = resolveDailyTaskSphere(raw, projectSphereLookup);
>       const dailyBucket = slug && sphereAccum[slug] ? slug : "other";
>       if (isP1Task(raw) && effDate) {
>         p1CountByDate.set(effDate, (p1CountByDate.get(effDate) || 0) + 1);
>       }
>       completedEntries.push({ raw, slug, effDate, isProj: false });
>       if (effDate) {
>         const idx = window28Index.get(effDate);
>         if (idx !== undefined) {
>           allCounts28[idx]++;
>           allDaySpheres28[idx][dailyBucket]++;
>           if (isFlowTask(raw)) {
>             counts28[idx]++;
>             flowDaySpheres28[idx][dailyBucket]++;
>           }
>         }
>       }
>     }
>   }
> 
>   for (const entry of completedEntries) {
>     if (!entry.slug || !sphereAccum[entry.slug]) continue;
>     const w = getEffectiveTaskWeight(entry.raw, entry.effDate, p1CountByDate);
>     sphereAccum[entry.slug].totalPtsRaw += w;
>     if (!entry.isProj) {
>       sphereAccum[entry.slug].totalCount++;
>     }
>     if (entry.effDate && window14Set.has(entry.effDate)) {
>       sphereAccum[entry.slug].recentPtsRaw += w;
>       sphereAccum[entry.slug].recentCount++;
>     }
>   }
> 
>   const todayP1Done = p1CountByDate.get(todayKey) || 0;
>   const sphereStats = {};
>   for (const s of SPHERES) {
>     const a = sphereAccum[s.slug];
>     sphereStats[s.slug] = {
>       recentPts: roundPts(a.recentPtsRaw),
>       totalPts: roundPts(a.totalPtsRaw),
>       recentCount: a.recentCount,
>       totalCount: a.totalCount
>     };
>   }
> 
>   if (isIndexReady) {
>     window.__lifeosRhythmCache = {
>       schemaVersion: 4,
>       fingerprint: cacheFingerprint,
>       todayP1Done,
>       counts28: [...counts28],
>       allCounts28: [...allCounts28],
>       flowDaySpheres28: cloneDaySpheres28(flowDaySpheres28),
>       allDaySpheres28: cloneDaySpheres28(allDaySpheres28),
>       sphereStats: cloneSphereStats(sphereStats)
>     };
>   }
> 
>   return { counts28, allCounts28, flowDaySpheres28, allDaySpheres28, sphereStats, todayP1Done };
> };
> 
> const deriveMetrics = (counts28, sphereStats) => {
>   const doneToday = counts28[27] || 0;
>   const moodInfo =
>     doneToday === 0
>       ? { mood: "rest", text: "Покой · 0/3" }
>       : doneToday <= 2
>         ? { mood: "warmup", text: `Разгон · ${doneToday}/3` }
>         : doneToday <= 4
>           ? { mood: "flow", text: `В потоке · ${doneToday}/3` }
>           : { mood: "peak", text: `Пик · ${doneToday}/3` };
> 
>   const sum28 = counts28.reduce((acc, val) => acc + val, 0);
>   let impulse = 0;
>   if (sum28 > 0) {
>     let ewma = 0;
>     for (const c of counts28) {
>       const score = Math.min(100, (c / 3) * 100);
>       const alpha = score >= ewma ? 0.28 : 0.14;
>       ewma = ewma + alpha * (score - ewma);
>     }
>     impulse = Math.max(0, Math.min(100, Math.round(ewma)));
>   }
> 
>   const active14 = counts28.slice(14).filter((v) => v > 0).length;
>   const rhythmPct = Math.min(100, Math.round((active14 / 10) * 100));
> 
>   const rings = SPHERES.map((s) => {
>     const st = sphereStats?.[s.slug] || { recentPts: 0, totalPts: 0, recentCount: 0, totalCount: 0 };
>     const recentPts = Number(st.recentPts) || 0;
>     const totalPts = Number(st.totalPts) || 0;
>     const recentCount = Number(st.recentCount) || 0;
>     const totalCount = Number(st.totalCount) || 0;
>     const lvlInfo = computeLevelInfo(totalPts);
>     const fillRatio = Math.min(1, recentPts / RESONANCE_CAP);
>     const ringText = formatRingValue(recentPts);
>     const isZero = recentPts < 0.005;
>     const tierShort = String(lvlInfo.tier?.label || "I Base").replace(/\s*·\s*/g, " ");
>     const tooltip =
>       lvlInfo.nextLevelPts !== null
>         ? `${s.label} · Lv.${lvlInfo.lv} (${tierShort})\nВсего: ${formatPts(totalPts)}/${formatPts(lvlInfo.nextLevelPts)} очк. · 14д: ${formatPts(recentPts)}/${RESONANCE_CAP} (${recentCount} зад.)`
>         : `${s.label} · Lv.100 (${tierShort}, MAX)\nВсего: ${formatPts(totalPts)} очк. · 14д: ${formatPts(recentPts)}/${RESONANCE_CAP} (${recentCount} зад.)`;
>     return {
>       slug: s.slug,
>       label: s.label,
>       recent: recentPts,
>       total: totalPts,
>       recentPts,
>       totalPts,
>       recentCount,
>       totalCount,
>       lv: lvlInfo.lv,
>       tier: lvlInfo.tier,
>       nextLevelPts: lvlInfo.nextLevelPts,
>       lvProgress: lvlInfo.lvProgress,
>       fillRatio,
>       ringText,
>       isZero,
>       tooltip
>     };
>   });
> 
>   return { doneToday, moodInfo, impulse, active14, rhythmPct, rings };
> };
> 
> const analytics = computeAnalytics();
> let liveFlowCounts28 = [...analytics.counts28];
> let liveAllCounts28 = [...analytics.allCounts28];
> let liveFlowDaySpheres28 = cloneDaySpheres28(analytics.flowDaySpheres28);
> let liveAllDaySpheres28 = cloneDaySpheres28(analytics.allDaySpheres28);
> let liveSphereStats = cloneSphereStats(analytics.sphereStats);
> let liveTodayP1Count = Number(analytics.todayP1Done) || 0;
> let liveOpenCount = todayTasks.length;
> let liveDoneCount = liveAllCounts28[27] || 0;
> 
> const rootEl = dv.container.createDiv({ cls: "bento-today-root" });
> const tasksPaneEl = rootEl.createDiv({ cls: "bento-today-tasks-pane" });
> const rhythmEl = rootEl.createDiv({ cls: "bento-rhythm" });
> 
> let todayOpenValRef = null;
> let todayDoneValRef = null;
> const updateTodayHeaderCounts = () => {
>   if (todayOpenValRef) todayOpenValRef.textContent = String(liveOpenCount);
>   if (todayDoneValRef) todayDoneValRef.textContent = String(liveDoneCount);
> };
> let renderRhythmModule = () => {};
> 
> let activePrioPopoverAnchor = null;
> 
> const closeActivePriorityPopover = () => {
>   if (typeof window.__lifeosClosePrioPopover === "function") {
>     try {
>       window.__lifeosClosePrioPopover();
>     } catch {}
>   }
> };
> 
> const openPriorityPopover = (anchorBtn, item, { isCarryover = false } = {}) => {
>   const wasSameAnchor = activePrioPopoverAnchor === anchorBtn;
>   closeActivePriorityPopover();
>   if (wasSameAnchor) return;
> 
>   const currentLabel = item.priority ? item.priority.label : "";
>   const popoverEl = document.createElement("div");
>   popoverEl.className = "lifeos-prio-popover";
>   popoverEl.setAttribute("role", "menu");
>   popoverEl.setAttribute("aria-label", "Выбор приоритета");
> 
>   let closed = false;
>   const closePopover = () => {
>     if (closed) return;
>     closed = true;
>     window.removeEventListener("keydown", onKeyDown, true);
>     document.removeEventListener("pointerdown", onOutsidePointerDown, true);
>     tasksPaneEl.removeEventListener("scroll", closePopover);
>     window.removeEventListener("resize", closePopover);
>     popoverEl.remove();
>     anchorBtn.classList.remove("is-open");
>     anchorBtn.setAttribute("aria-expanded", "false");
>     if (activePrioPopoverAnchor === anchorBtn) {
>       activePrioPopoverAnchor = null;
>     }
>     if (window.__lifeosClosePrioPopover === closePopover) {
>       window.__lifeosClosePrioPopover = null;
>     }
>   };
> 
>   const onKeyDown = (e) => {
>     if (e.key !== "Escape" || e.isComposing) return;
>     e.preventDefault();
>     e.stopPropagation();
>     if (typeof e.stopImmediatePropagation === "function") {
>       e.stopImmediatePropagation();
>     }
>     closePopover();
>     if (anchorBtn.isConnected) anchorBtn.focus();
>   };
> 
>   const onOutsidePointerDown = (e) => {
>     const path = typeof e.composedPath === "function" ? e.composedPath() : [];
>     if (path.includes(popoverEl) || path.includes(anchorBtn)) return;
>     closePopover();
>   };
> 
>   const handleSelect = async (nextLabel) => {
>     if (item.__saving) return;
>     if (nextLabel === currentLabel) {
>       closePopover();
>       return;
>     }
>     closePopover();
>     anchorBtn.disabled = true;
>     const prevRawText = item.rawText;
>     const prevCleanText = item.cleanText;
>     const prevPriority = item.priority;
>     const prevPriorityRank = item.priorityRank;
>     const prevIsFlow = item.isFlow;
>     const optimisticRawText = applyPriorityToTaskBody(prevRawText, nextLabel).trim();
>     item.rawText = optimisticRawText;
>     item.cleanText = stripTaskDates(optimisticRawText);
>     item.priority = extractTaskPriority(optimisticRawText);
>     item.priorityRank = item.priority ? item.priority.rank : 9;
>     item.isFlow = isFlowTask(optimisticRawText);
>     item.__saving = true;
>     const sourceArr = isCarryover ? carryoverTasks : todayTasks;
>     sourceArr.sort(isCarryover ? compareCarryoverTasks : compareTodayTasks);
>     renderTasksPane();
>     window.__lifeosRhythmCache = null;
>     window.__lifeosRhythm?.invalidate?.();
>     try {
>       const updatedRawText = await setTaskPriority(item, nextLabel, prevCleanText);
>       item.rawText = updatedRawText;
>       item.cleanText = stripTaskDates(updatedRawText);
>       item.priority = extractTaskPriority(updatedRawText);
>       item.priorityRank = item.priority ? item.priority.rank : 9;
>       item.isFlow = isFlowTask(updatedRawText);
>       window.__lifeosRhythmCache = null;
>       window.__lifeosRhythm?.invalidate?.();
>       refreshDataviewSoft(160);
>     } catch (err) {
>       item.rawText = prevRawText;
>       item.cleanText = prevCleanText;
>       item.priority = prevPriority;
>       item.priorityRank = prevPriorityRank;
>       item.isFlow = prevIsFlow;
>       sourceArr.sort(isCarryover ? compareCarryoverTasks : compareTodayTasks);
>       window.__lifeosRhythmCache = null;
>       window.__lifeosRhythm?.invalidate?.();
>       if (anchorBtn.isConnected) anchorBtn.disabled = false;
>       console.error("LifeOS setTaskPriority error:", err);
>       new Notice(`Не удалось изменить приоритет: ${err?.message || err}`, 3500);
>     } finally {
>       item.__saving = false;
>       renderTasksPane();
>     }
>   };
> 
>   const dailyP1Cap = PROGRESSION.dailyP1Cap || 3;
>   const openTodayP1 = todayTasks.filter((t) => t !== item && isP1Task(t.rawText)).length;
>   const totalTodayP1 = liveTodayP1Count + openTodayP1;
> 
>   for (const p of PRIORITIES) {
>     const optBtn = document.createElement("button");
>     optBtn.type = "button";
>     optBtn.className = currentLabel === p.label ? "lifeos-prio-option is-current" : "lifeos-prio-option";
>     optBtn.setAttribute("role", "menuitem");
>     optBtn.dataset.prio = p.slug;
> 
>     const codeSpan = document.createElement("span");
>     codeSpan.className = "lifeos-prio-option-code";
>     codeSpan.textContent = p.label;
> 
>     const nameSpan = document.createElement("span");
>     nameSpan.className = "lifeos-prio-option-name";
>     const baseName = p.fullLabel || p.value || p.label;
>     nameSpan.textContent =
>       p.label === "P1" && totalTodayP1 >= dailyP1Cap
>         ? `${baseName} · ${totalTodayP1}/${dailyP1Cap}`
>         : baseName;
> 
>     optBtn.appendChild(codeSpan);
>     optBtn.appendChild(nameSpan);
>     optBtn.addEventListener("click", (e) => {
>       e.preventDefault();
>       e.stopPropagation();
>       handleSelect(p.label);
>     });
>     popoverEl.appendChild(optBtn);
>   }
> 
>   const divider = document.createElement("div");
>   divider.className = "lifeos-prio-divider";
>   divider.setAttribute("role", "separator");
>   popoverEl.appendChild(divider);
> 
>   const clearBtn = document.createElement("button");
>   clearBtn.type = "button";
>   clearBtn.className = !currentLabel
>     ? "lifeos-prio-option lifeos-prio-option--clear is-current"
>     : "lifeos-prio-option lifeos-prio-option--clear";
>   clearBtn.setAttribute("role", "menuitem");
>   clearBtn.disabled = !currentLabel;
>   clearBtn.textContent = "Без приоритета";
>   clearBtn.addEventListener("click", (e) => {
>     e.preventDefault();
>     e.stopPropagation();
>     handleSelect("");
>   });
>   popoverEl.appendChild(clearBtn);
> 
>   document.body.appendChild(popoverEl);
>   const rect = anchorBtn.getBoundingClientRect();
>   const popW = popoverEl.offsetWidth || 176;
>   const popH = popoverEl.offsetHeight || 168;
>   const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
>   let top = rect.bottom + 6;
>   if (top + popH > window.innerHeight - 8 && rect.top - popH - 6 >= 8) {
>     top = rect.top - popH - 6;
>   } else {
>     top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));
>   }
>   popoverEl.style.left = `${Math.round(left)}px`;
>   popoverEl.style.top = `${Math.round(top)}px`;
> 
>   activePrioPopoverAnchor = anchorBtn;
>   window.__lifeosClosePrioPopover = closePopover;
>   anchorBtn.classList.add("is-open");
>   anchorBtn.setAttribute("aria-expanded", "true");
> 
>   window.addEventListener("keydown", onKeyDown, true);
>   document.addEventListener("pointerdown", onOutsidePointerDown, true);
>   tasksPaneEl.addEventListener("scroll", closePopover, { passive: true });
>   window.addEventListener("resize", closePopover, { passive: true });
> };
> 
> const renderTaskList = (parentEl, items, { isCarryover = false } = {}) => {
>   const listEl = parentEl.createEl("ul", { cls: "bento-task-list" });
>   for (const item of items) {
>     const isSaving = Boolean(item.__saving);
>     const rowAttr = item.sphere ? { "data-sphere": item.sphere } : undefined;
>     const row = listEl.createEl("li", { cls: "bento-task-row", attr: rowAttr });
>     const cb = row.createEl("input", {
>       cls: "task-list-item-checkbox bento-task-checkbox",
>       attr: { type: "checkbox" }
>     });
>     if (isSaving) cb.disabled = true;
>     cb.addEventListener("change", async () => {
>       cb.disabled = true;
>       row.classList.add("is-completing");
>       const sourceArr = isCarryover ? carryoverTasks : todayTasks;
>       const removedIdx = sourceArr.indexOf(item);
>       if (removedIdx !== -1) {
>         sourceArr.splice(removedIdx, 1);
>       }
> 
>       const bucket = item.sphere && liveSphereStats[item.sphere] ? item.sphere : "other";
>       const countedFlow = Boolean(item.isFlow);
>       const countedSphere = Boolean(item.sphere && liveSphereStats[item.sphere]);
>       const isP1 = isP1Task(item.rawText);
>       const dailyP1Cap = PROGRESSION.dailyP1Cap || 3;
>       const appliedWeight = isP1
>         ? liveTodayP1Count < dailyP1Cap
>           ? Number(PROGRESSION.weights?.P1) || 1.0
>           : Number(PROGRESSION.weights?.P2) || 0.65
>         : getTaskWeight(item.rawText);
>       const decrementedOpen = !isCarryover && liveOpenCount > 0;
> 
>       liveAllCounts28[27] = (liveAllCounts28[27] || 0) + 1;
>       liveAllDaySpheres28[27][bucket] = (liveAllDaySpheres28[27][bucket] || 0) + 1;
>       if (countedFlow) {
>         liveFlowCounts28[27] = (liveFlowCounts28[27] || 0) + 1;
>         liveFlowDaySpheres28[27][bucket] = (liveFlowDaySpheres28[27][bucket] || 0) + 1;
>       }
>       if (isP1) {
>         liveTodayP1Count += 1;
>       }
>       if (countedSphere) {
>         liveSphereStats[item.sphere].recentPts = addPts(liveSphereStats[item.sphere].recentPts, appliedWeight);
>         liveSphereStats[item.sphere].totalPts = addPts(liveSphereStats[item.sphere].totalPts, appliedWeight);
>         liveSphereStats[item.sphere].recentCount += 1;
>         liveSphereStats[item.sphere].totalCount += 1;
>       }
>       if (decrementedOpen) {
>         liveOpenCount = Math.max(0, liveOpenCount - 1);
>       }
>       liveDoneCount += 1;
>       updateTodayHeaderCounts();
>       renderRhythmModule();
> 
>       try {
>         await completeTask(item);
>       } catch (err) {
>         if (removedIdx !== -1 && !sourceArr.includes(item)) {
>           sourceArr.push(item);
>           sourceArr.sort(isCarryover ? compareCarryoverTasks : compareTodayTasks);
>         }
>         liveAllCounts28[27] = Math.max(0, (liveAllCounts28[27] || 0) - 1);
>         liveAllDaySpheres28[27][bucket] = Math.max(0, (liveAllDaySpheres28[27][bucket] || 0) - 1);
>         if (countedFlow) {
>           liveFlowCounts28[27] = Math.max(0, (liveFlowCounts28[27] || 0) - 1);
>           liveFlowDaySpheres28[27][bucket] = Math.max(0, (liveFlowDaySpheres28[27][bucket] || 0) - 1);
>         }
>         if (isP1) {
>           liveTodayP1Count = Math.max(0, liveTodayP1Count - 1);
>         }
>         if (countedSphere) {
>           liveSphereStats[item.sphere].recentPts = addPts(liveSphereStats[item.sphere].recentPts, -appliedWeight);
>           liveSphereStats[item.sphere].totalPts = addPts(liveSphereStats[item.sphere].totalPts, -appliedWeight);
>           liveSphereStats[item.sphere].recentCount = Math.max(0, liveSphereStats[item.sphere].recentCount - 1);
>           liveSphereStats[item.sphere].totalCount = Math.max(0, liveSphereStats[item.sphere].totalCount - 1);
>         }
>         if (decrementedOpen) {
>           liveOpenCount += 1;
>         }
>         liveDoneCount = Math.max(0, liveDoneCount - 1);
>         updateTodayHeaderCounts();
>         renderRhythmModule();
>         cb.checked = false;
>         cb.disabled = false;
>         row.classList.remove("is-completing");
>         if (!row.isConnected) renderTasksPane();
>         console.error("LifeOS completeTask error:", err);
>         new Notice(`Не удалось закрыть задачу: ${err?.message || err}`, 3500);
>       }
>     });
> 
>     const prioBtn = item.priority
>       ? row.createEl("button", {
>           cls: "lo-badge bento-task-badge--prio bento-task-prio-btn",
>           text: item.priority.label,
>           attr: {
>             type: "button",
>             "data-prio": item.priority.slug,
>             "aria-label": `${item.priority.fullLabel} · Нажми, чтобы изменить`,
>             "data-tooltip-position": "top",
>             "aria-haspopup": "menu",
>             "aria-expanded": "false"
>           }
>         })
>       : row.createEl("button", {
>           cls: "bento-task-prio-btn is-empty",
>           text: "·",
>           attr: {
>             type: "button",
>             "aria-label": "Назначить приоритет",
>             "data-tooltip-position": "top",
>             "aria-haspopup": "menu",
>             "aria-expanded": "false"
>           }
>         });
>     if (isSaving) prioBtn.disabled = true;
>     prioBtn.addEventListener("click", (e) => {
>       e.preventDefault();
>       e.stopPropagation();
>       openPriorityPopover(prioBtn, item, { isCarryover });
>     });
> 
>     const main = row.createDiv({ cls: "bento-task-main" });
>     const textSpan = main.createSpan({ cls: "bento-task-text" });
>     renderTaskTextTo(textSpan, item.rawText);
> 
>     if (item.kind === "project" && item.projectTitle) {
>       const projAttr = { "data-href": item.filePath, href: item.filePath };
>       if (item.sphere) projAttr["data-sphere"] = item.sphere;
>       const projBadge = main.createEl("a", {
>         cls: "internal-link bento-task-badge bento-task-badge--project",
>         text: item.projectTitle,
>         attr: projAttr
>       });
>       projBadge.addEventListener("click", (e) => {
>         e.preventDefault();
>         e.stopPropagation();
>         app.workspace.openLinkText(item.filePath, "00_Home.md", e.ctrlKey || e.metaKey);
>       });
>     }
> 
>     if (isCarryover) {
>       main.createSpan({
>         cls: "bento-task-badge bento-task-badge--age",
>         text: formatAgeLabel(item.date)
>       });
> 
>       const rowActions = row.createDiv({ cls: "bento-task-actions" });
>       const moveBtn = rowActions.createEl("button", {
>         cls: "bento-task-action bento-task-action--move",
>         text: "→",
>         attr: {
>           type: "button",
>           "aria-label": "Перенести на сегодня",
>           "data-tooltip-position": "top"
>         }
>       });
>       const cancelBtn = rowActions.createEl("button", {
>         cls: "bento-task-action bento-task-action--cancel",
>         text: "×",
>         attr: {
>           type: "button",
>           "aria-label": "Снять задачу",
>           "data-tooltip-position": "top"
>         }
>       });
> 
>       if (isSaving) {
>         moveBtn.disabled = true;
>         cancelBtn.disabled = true;
>       }
> 
>       moveBtn.addEventListener("click", async (e) => {
>         e.preventDefault();
>         moveBtn.disabled = true;
>         cancelBtn.disabled = true;
>         try {
>           await moveTaskToToday(item);
>         } catch (err) {
>           moveBtn.disabled = false;
>           cancelBtn.disabled = false;
>           console.error("LifeOS moveTaskToToday error:", err);
>           new Notice(`Не удалось перенести задачу: ${err?.message || err}`, 3500);
>         }
>       });
> 
>       cancelBtn.addEventListener("click", async (e) => {
>         e.preventDefault();
>         moveBtn.disabled = true;
>         cancelBtn.disabled = true;
>         try {
>           await cancelTask(item);
>         } catch (err) {
>           moveBtn.disabled = false;
>           cancelBtn.disabled = false;
>           console.error("LifeOS cancelTask error:", err);
>           new Notice(`Не удалось снять задачу: ${err?.message || err}`, 3500);
>         }
>       });
>     } else {
>       const fileBaseName = String(item.filePath || "").split("/").pop().replace(/\.md$/i, "");
>       const rowActions = row.createDiv({ cls: "bento-task-actions bento-task-actions--hover" });
>       const postponeBtn = rowActions.createEl("button", {
>         cls: "bento-task-action bento-task-action--postpone",
>         text: "+1д",
>         attr: {
>           type: "button",
>           "aria-label": "Перенести на завтра",
>           "data-tooltip-position": "top"
>         }
>       });
>       const openBtn = rowActions.createEl("button", {
>         cls: "bento-task-action bento-task-action--open",
>         text: "↗",
>         attr: {
>           type: "button",
>           "aria-label": `Открыть ${fileBaseName} в сплите`,
>           "data-tooltip-position": "top"
>         }
>       });
> 
>       if (isSaving) {
>         postponeBtn.disabled = true;
>         openBtn.disabled = true;
>       }
> 
>       postponeBtn.addEventListener("click", async (e) => {
>         e.preventDefault();
>         e.stopPropagation();
>         postponeBtn.disabled = true;
>         openBtn.disabled = true;
>         cb.disabled = true;
> 
>         const prevOpen = liveOpenCount;
>         const removedIdx = todayTasks.indexOf(item);
>         if (removedIdx !== -1) {
>           todayTasks.splice(removedIdx, 1);
>         }
>         liveOpenCount = Math.max(0, liveOpenCount - 1);
>         updateTodayHeaderCounts();
>         renderTasksPane();
> 
>         try {
>           await postponeTaskToTomorrow(item);
>           new Notice("Задача перенесена на завтра", 2200);
>         } catch (err) {
>           if (removedIdx !== -1 && !todayTasks.includes(item)) {
>             todayTasks.push(item);
>             todayTasks.sort(compareTodayTasks);
>           }
>           liveOpenCount = prevOpen;
>           updateTodayHeaderCounts();
>           renderTasksPane();
>           console.error("LifeOS postponeTaskToTomorrow error:", err);
>           new Notice(`Не удалось перенести на завтра: ${err?.message || err}`, 3500);
>         }
>       });
> 
>       openBtn.addEventListener("click", (e) => {
>         e.preventDefault();
>         e.stopPropagation();
>         app.workspace.openLinkText(item.filePath, "", "split");
>       });
>     }
>   }
> };
> 
> const renderTasksPane = () => {
>   tasksPaneEl.textContent = "";
> 
>   if (activeSphereFilter) {
>     const metaRow = tasksPaneEl.createDiv({ cls: "bento-today-meta-row" });
>     const filterLabel = SPHERE_LABEL_MAP.get(activeSphereFilter) || activeSphereFilter;
>     const filterPill = metaRow.createEl("button", {
>       cls: "bento-filter-pill",
>       attr: {
>         type: "button",
>         "data-sphere": activeSphereFilter,
>         "aria-label": "Сбросить фильтр сферы",
>         "data-tooltip-position": "top"
>       }
>     });
>     filterPill.createSpan({ cls: "bento-filter-pill-dot" });
>     filterPill.createSpan({ text: `${filterLabel} ×` });
>     filterPill.addEventListener("click", () => {
>       if (!isHoverPopover && typeof window.__lifeosSetSphereFilter === "function") {
>         window.__lifeosSetSphereFilter("");
>       } else {
>         activeSphereFilter = "";
>         renderTasksPane();
>         renderRhythmModule();
>       }
>     });
>   }
> 
>   const visibleToday = activeSphereFilter
>     ? todayTasks.filter((t) => t.sphere === activeSphereFilter)
>     : todayTasks;
>   const visibleCarryover = activeSphereFilter
>     ? carryoverTasks.filter((t) => t.sphere === activeSphereFilter)
>     : carryoverTasks;
> 
>   if (visibleToday.length > 0) {
>     renderTaskList(tasksPaneEl, visibleToday, { isCarryover: false });
>   } else if (activeSphereFilter) {
>     const filterLabel = SPHERE_LABEL_MAP.get(activeSphereFilter) || activeSphereFilter;
>     tasksPaneEl.createDiv({
>       cls: "lo-empty",
>       text: `В сфере «${filterLabel}» задач на сегодня нет`
>     });
>   } else if (!todayPage && liveDoneCount === 0) {
>     tasksPaneEl.createDiv({
>       cls: "lo-empty",
>       text: "Дневник на сегодня ещё не создан — нажми «+ Дело» или Alt+D."
>     });
>   } else if (liveDoneCount === 0) {
>     tasksPaneEl.createDiv({
>       cls: "lo-empty",
>       text: "На сегодня задач нет"
>     });
>   } else {
>     tasksPaneEl.createDiv({
>       cls: "lo-empty lo-empty--done",
>       text: "Все задачи на сегодня выполнены"
>     });
>   }
> 
>   if (visibleCarryover.length > 0) {
>     const details = tasksPaneEl.createEl("details", { cls: "bento-carryover" });
>     if (visibleCarryover.length <= 5) {
>       details.setAttribute("open", "");
>     }
>     const summary = details.createEl("summary", { cls: "bento-carryover-summary" });
>     summary.createSpan({ text: "Незавершённые с прошлых дней" });
>     summary.createSpan({ cls: "bento-carryover-count", text: String(visibleCarryover.length) });
>     renderTaskList(details, visibleCarryover, { isCarryover: true });
>   }
> };
> 
> const computeStackedSegments = (buckets, totalCount, totalH, baseLineY) => {
>   const segs = [];
>   if (totalCount <= 0 || totalH <= 0) return segs;
>   let cum = 0;
>   let prevY = baseLineY;
>   for (const slug of DAY_SPHERE_KEYS) {
>     const cnt = Number(buckets?.[slug]) || 0;
>     if (cnt <= 0) continue;
>     cum += cnt;
>     const yBottom = prevY;
>     const yTop = baseLineY - Math.round((cum / totalCount) * totalH);
>     const segH = yBottom - yTop;
>     if (segH > 0) {
>       segs.push({ slug, y: yTop, h: segH });
>       prevY = yTop;
>     }
>   }
>   return segs;
> };
> 
> const formatDayTooltip = (dateIso, flowCount, allCount, allBuckets) => {
>   if (allCount <= 0) return `${dateIso}: 0 задач`;
>   const routineCount = Math.max(0, allCount - flowCount);
>   const breakdownParts = DAY_SPHERE_KEYS
>     .map((slug, orderIdx) => ({
>       slug,
>       count: Number(allBuckets?.[slug]) || 0,
>       orderIdx
>     }))
>     .filter((entry) => entry.count > 0)
>     .sort((a, b) => b.count - a.count || a.orderIdx - b.orderIdx)
>     .map((entry) => `${entry.slug === "other" ? "Прочее" : SPHERE_LABEL_MAP.get(entry.slug) || entry.slug} ${entry.count}`);
>   const breakdown = breakdownParts.length > 0 ? ` (${breakdownParts.join(", ")})` : "";
>   const flowWord = (n) => {
>     const abs = Math.abs(Number(n) || 0);
>     const mod100 = abs % 100;
>     const mod10 = abs % 10;
>     if (mod100 >= 11 && mod100 <= 14) return "важных";
>     return mod10 === 1 ? "важная" : "важных";
>   };
>   if (flowCount > 0 && routineCount === 0) {
>     return `${dateIso}: ${flowCount} ${flowWord(flowCount)}${breakdown}`;
>   }
>   if (flowCount > 0 && routineCount > 0) {
>     return `${dateIso}: ${flowCount} ${flowWord(flowCount)} · ${routineCount} быт${breakdown}`;
>   }
>   return `${dateIso}: Поток 0 · ${routineCount} быт${breakdown}`;
> };
> 
> renderRhythmModule = () => {
>   rhythmEl.textContent = "";
>   const metrics = deriveMetrics(liveFlowCounts28, liveSphereStats);
>   const svgNs = "http://www.w3.org/2000/svg";
> 
>   const headEl = rhythmEl.createDiv({ cls: "bento-rhythm-head" });
>   const moodPill = headEl.createDiv({
>     cls: "bento-mood-pill",
>     attr: {
>       "data-mood": metrics.moodInfo.mood,
>       "aria-label": "0 покой · 1–2 разгон · 3+ поток",
>       "data-tooltip-position": "top"
>     }
>   });
>   moodPill.createSpan({ cls: "bento-mood-dot" });
>   moodPill.createSpan({ cls: "bento-mood-text", text: metrics.moodInfo.text });
> 
>   const metricsGroup = headEl.createDiv({ cls: "bento-metrics-group" });
>   const impulseItem = metricsGroup.createDiv({
>     cls: "bento-metric-item",
>     attr: {
>       "aria-label": "Инерция 28д: 3 дела ↑, пропуск −14%",
>       "data-tooltip-position": "top"
>     }
>   });
>   impulseItem.createSpan({ cls: "bento-metric-label", text: "Импульс" });
>   impulseItem.createSpan({ cls: "bento-metric-val", text: String(metrics.impulse) });
> 
>   const rhythmItem = metricsGroup.createDiv({
>     cls: "bento-metric-item",
>     attr: {
>       "aria-label": "Норма 10 из 14 активных дней = 100%",
>       "data-tooltip-position": "top"
>     }
>   });
>   rhythmItem.createSpan({ cls: "bento-metric-label", text: "Ритм" });
>   rhythmItem.createSpan({
>     cls: "bento-metric-val",
>     text: `${metrics.active14}/14д · ${metrics.rhythmPct}%`
>   });
> 
>   const winSwitch = headEl.createDiv({
>     cls: "bento-win-switch",
>     attr: { role: "group", "aria-label": "Окно ленты активности" }
>   });
>   for (const winDays of [14, 28]) {
>     const isActive = rhythmWindow === winDays;
>     const winBtn = winSwitch.createEl("button", {
>       cls: isActive ? "bento-win-btn is-active" : "bento-win-btn",
>       text: `${winDays}д`,
>       attr: { type: "button", "aria-pressed": isActive ? "true" : "false" }
>     });
>     winBtn.addEventListener("click", () => {
>       if (rhythmWindow === winDays) return;
>       rhythmWindow = writeRhythmWindow(winDays);
>       renderRhythmModule();
>     });
>   }
> 
>   const formatShortRuDate = (iso) => {
>     const parts = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
>     return parts ? `${parts[3]}.${parts[2]}` : String(iso || "");
>   };
> 
>   if (!isHoverPopover && window.__lifeosRibbonObserver) {
>     try {
>       window.__lifeosRibbonObserver.disconnect();
>     } catch {}
>     window.__lifeosRibbonObserver = null;
>   }
>   if (rhythmEl.__ribbonObserver) {
>     try {
>       rhythmEl.__ribbonObserver.disconnect();
>     } catch {}
>     rhythmEl.__ribbonObserver = null;
>   }
> 
>   const ribbonGradUid = Math.random().toString(36).slice(2, 8);
>   const slotGradId = `bento-ribbon-slot-grad-${ribbonGradUid}`;
>   const todayGradId = `bento-ribbon-today-grad-${ribbonGradUid}`;
> 
>   const ribbonWrap = rhythmEl.createDiv({ cls: "bento-ribbon-wrap" });
>   const ribbonStage = ribbonWrap.createDiv({ cls: "bento-ribbon-stage" });
>   const ribbonSvg = document.createElementNS(svgNs, "svg");
>   ribbonSvg.setAttribute("class", "bento-ribbon-svg");
>   ribbonSvg.setAttribute("aria-hidden", "true");
>   ribbonStage.appendChild(ribbonSvg);
> 
>   const ribbonTooltip = ribbonStage.createDiv({ cls: "rhythm-tooltip" });
>   ribbonTooltip.hidden = true;
> 
>   const hideRibbonTooltip = () => {
>     ribbonTooltip.hidden = true;
>   };
>   ribbonStage.addEventListener("mouseleave", hideRibbonTooltip);
> 
>   const startOffset = 28 - rhythmWindow;
>   const sliceFlowCounts = liveFlowCounts28.slice(startOffset);
>   const sliceAllCounts = liveAllCounts28.slice(startOffset);
>   const sliceFlowSpheres = liveFlowDaySpheres28.slice(startOffset);
>   const sliceAllSpheres = liveAllDaySpheres28.slice(startOffset);
>   const sliceDates = window28Dates.slice(startOffset);
>   const nBars = sliceFlowCounts.length;
>   const maxCount = Math.max(5, ...sliceFlowCounts);
> 
>   const drawRibbonSvg = (wPx, hPx) => {
>     const W = Math.max(160, Math.round(wPx || 420));
>     const H = Math.max(46, Math.round(hPx || 84));
>     ribbonSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
>     while (ribbonSvg.firstChild) {
>       ribbonSvg.removeChild(ribbonSvg.firstChild);
>     }
> 
>     const defs = document.createElementNS(svgNs, "defs");
>     const makeGrad = (id, stops) => {
>       const grad = document.createElementNS(svgNs, "linearGradient");
>       grad.setAttribute("id", id);
>       grad.setAttribute("x1", "0");
>       grad.setAttribute("y1", "0");
>       grad.setAttribute("x2", "0");
>       grad.setAttribute("y2", "1");
>       for (const s of stops) {
>         const stop = document.createElementNS(svgNs, "stop");
>         stop.setAttribute("offset", s.offset);
>         stop.setAttribute("stop-color", s.color);
>         stop.setAttribute("stop-opacity", s.opacity);
>         grad.appendChild(stop);
>       }
>       return grad;
>     };
>     defs.appendChild(
>       makeGrad(slotGradId, [
>         { offset: "0%", color: "var(--text-faint)", opacity: "0.05" },
>         { offset: "100%", color: "var(--text-faint)", opacity: "0.015" }
>       ])
>     );
>     defs.appendChild(
>       makeGrad(todayGradId, [
>         { offset: "0%", color: "var(--sphere-tech)", opacity: "0.09" },
>         { offset: "100%", color: "var(--sphere-tech)", opacity: "0.025" }
>       ])
>     );
>     ribbonSvg.appendChild(defs);
> 
>     const axisW = 16;
>     const padRight = 0.5;
>     const plotX = axisW;
>     const plotW = Math.max(80, W - plotX - padRight);
>     const slotTop = 1;
>     const slotH = Math.max(20, H - 2);
>     const baseLineY = slotTop + slotH;
>     const maxBarH = Math.max(12, slotH - 4);
>     const gap = nBars === 28 ? 4 : 9;
>     const barW = Math.max(3, (plotW - gap * (nBars - 1)) / nBars);
> 
>     const targetY = Math.round(baseLineY - (3 / maxCount) * maxBarH) + 0.5;
>     const targetLine = document.createElementNS(svgNs, "line");
>     targetLine.setAttribute("class", "bento-ribbon-target-line");
>     targetLine.setAttribute("x1", String(plotX));
>     targetLine.setAttribute("x2", String(W - padRight));
>     targetLine.setAttribute("y1", String(targetY));
>     targetLine.setAttribute("y2", String(targetY));
>     ribbonSvg.appendChild(targetLine);
> 
>     const targetLabel = document.createElementNS(svgNs, "text");
>     targetLabel.setAttribute("class", "bento-ribbon-target-label");
>     targetLabel.setAttribute("x", String(axisW - 5));
>     targetLabel.setAttribute("y", String(targetY));
>     targetLabel.setAttribute("text-anchor", "end");
>     targetLabel.setAttribute("dominant-baseline", "central");
>     targetLabel.setAttribute("aria-hidden", "true");
>     targetLabel.textContent = "3";
>     ribbonSvg.appendChild(targetLabel);
> 
>     const baseLine = document.createElementNS(svgNs, "line");
>     baseLine.setAttribute("class", "bento-ribbon-baseline");
>     baseLine.setAttribute("x1", String(plotX));
>     baseLine.setAttribute("x2", String(W - padRight));
>     baseLine.setAttribute("y1", String(baseLineY + 0.5));
>     baseLine.setAttribute("y2", String(baseLineY + 0.5));
>     ribbonSvg.appendChild(baseLine);
> 
>     for (let i = 0; i < nBars; i++) {
>       const flowCount = sliceFlowCounts[i] || 0;
>       const allCount = sliceAllCounts[i] || 0;
>       const dateIso = sliceDates[i];
>       const isToday = i === nBars - 1;
>       const x = plotX + i * (barW + gap);
> 
>       const colGroup = document.createElementNS(svgNs, "g");
>       colGroup.setAttribute("class", "bento-ribbon-col");
> 
>       const slot = document.createElementNS(svgNs, "rect");
>       slot.setAttribute("class", isToday ? "bento-ribbon-slot is-today-slot" : "bento-ribbon-slot");
>       slot.setAttribute("x", x.toFixed(2));
>       slot.setAttribute("y", String(slotTop));
>       slot.setAttribute("width", barW.toFixed(2));
>       slot.setAttribute("height", String(slotH));
>       slot.setAttribute("rx", "4");
>       slot.setAttribute("fill", isToday ? `url(#${todayGradId})` : `url(#${slotGradId})`);
>       colGroup.appendChild(slot);
> 
>       let y = baseLineY - 2.5;
>       if (flowCount > 0) {
>         const totalH = Math.max(6, Math.round((flowCount / maxCount) * maxBarH));
>         y = baseLineY - totalH;
>         const clipRx = Math.min(3.5, barW / 2, totalH / 2);
>         const clipId = `bento-bar-clip-${ribbonGradUid}-${i}`;
>         const clipPath = document.createElementNS(svgNs, "clipPath");
>         clipPath.setAttribute("id", clipId);
>         const clipRect = document.createElementNS(svgNs, "rect");
>         clipRect.setAttribute("x", x.toFixed(2));
>         clipRect.setAttribute("y", String(y));
>         clipRect.setAttribute("width", barW.toFixed(2));
>         clipRect.setAttribute("height", String(totalH));
>         clipRect.setAttribute("rx", clipRx.toFixed(2));
>         clipPath.appendChild(clipRect);
>         defs.appendChild(clipPath);
> 
>         const stackGroup = document.createElementNS(svgNs, "g");
>         stackGroup.setAttribute("clip-path", `url(#${clipId})`);
>         const segs = computeStackedSegments(sliceFlowSpheres[i], flowCount, totalH, baseLineY);
>         for (const seg of segs) {
>           const segEl = document.createElementNS(svgNs, "rect");
>           segEl.setAttribute("class", "bento-ribbon-seg");
>           if (seg.slug !== "other") {
>             segEl.setAttribute("data-sphere", seg.slug);
>           }
>           segEl.setAttribute("x", x.toFixed(2));
>           segEl.setAttribute("y", String(seg.y));
>           segEl.setAttribute("width", barW.toFixed(2));
>           segEl.setAttribute("height", String(seg.h));
>           stackGroup.appendChild(segEl);
>         }
>         colGroup.appendChild(stackGroup);
>       } else if (allCount > 0) {
>         const capH = 4;
>         y = baseLineY - capH;
>         const clipRx = Math.min(2, barW / 2);
>         const clipId = `bento-bar-clip-${ribbonGradUid}-${i}`;
>         const clipPath = document.createElementNS(svgNs, "clipPath");
>         clipPath.setAttribute("id", clipId);
>         const clipRect = document.createElementNS(svgNs, "rect");
>         clipRect.setAttribute("x", x.toFixed(2));
>         clipRect.setAttribute("y", String(y));
>         clipRect.setAttribute("width", barW.toFixed(2));
>         clipRect.setAttribute("height", String(capH));
>         clipRect.setAttribute("rx", clipRx.toFixed(2));
>         clipPath.appendChild(clipRect);
>         defs.appendChild(clipPath);
> 
>         const stackGroup = document.createElementNS(svgNs, "g");
>         stackGroup.setAttribute("clip-path", `url(#${clipId})`);
>         const segs = computeStackedSegments(sliceAllSpheres[i], allCount, capH, baseLineY);
>         for (const seg of segs) {
>           const segEl = document.createElementNS(svgNs, "rect");
>           segEl.setAttribute("class", "bento-ribbon-seg is-routine-only");
>           if (seg.slug !== "other") {
>             segEl.setAttribute("data-sphere", seg.slug);
>           }
>           segEl.setAttribute("x", x.toFixed(2));
>           segEl.setAttribute("y", String(seg.y));
>           segEl.setAttribute("width", barW.toFixed(2));
>           segEl.setAttribute("height", String(seg.h));
>           stackGroup.appendChild(segEl);
>         }
>         colGroup.appendChild(stackGroup);
>       } else {
>         const bar = document.createElementNS(svgNs, "rect");
>         bar.setAttribute("class", `bento-ribbon-bar is-zero${isToday ? " is-today" : ""}`);
>         bar.setAttribute("x", x.toFixed(2));
>         bar.setAttribute("y", String(y));
>         bar.setAttribute("width", barW.toFixed(2));
>         bar.setAttribute("height", "2.5");
>         bar.setAttribute("rx", "1.25");
>         colGroup.appendChild(bar);
>       }
> 
>       const tipLabel = formatDayTooltip(dateIso, flowCount, allCount, sliceAllSpheres[i]);
>       const tipTop = Math.round(y - 6);
>       const tipCenterX = x + barW / 2;
>       colGroup.addEventListener("mouseenter", () => {
>         ribbonTooltip.textContent = tipLabel;
>         ribbonTooltip.hidden = false;
>         const stageW = ribbonStage.clientWidth || W;
>         const halfW = (ribbonTooltip.offsetWidth || 120) / 2;
>         const clampedX = Math.max(halfW + 2, Math.min(stageW - halfW - 2, tipCenterX));
>         ribbonTooltip.style.left = `${Math.round(clampedX)}px`;
>         ribbonTooltip.style.top = `${tipTop}px`;
>       });
>       colGroup.addEventListener("mouseleave", hideRibbonTooltip);
> 
>       ribbonSvg.appendChild(colGroup);
>     }
>   };
> 
>   drawRibbonSvg(ribbonStage.clientWidth, ribbonStage.clientHeight);
>   if (typeof ResizeObserver === "function") {
>     let lastW = 0;
>     let lastH = 0;
>     const ro = new ResizeObserver((entries) => {
>       if (!ribbonStage.isConnected) {
>         ro.disconnect();
>         if (!isHoverPopover && window.__lifeosRibbonObserver === ro) {
>           window.__lifeosRibbonObserver = null;
>         }
>         return;
>       }
>       for (const entry of entries) {
>         const w = Math.round(entry.contentRect.width);
>         const h = Math.round(entry.contentRect.height);
>         if (w > 0 && h > 0 && (w !== lastW || h !== lastH)) {
>           lastW = w;
>           lastH = h;
>           drawRibbonSvg(w, h);
>         }
>       }
>     });
>     ro.observe(ribbonStage);
>     rhythmEl.__ribbonObserver = ro;
>     if (!isHoverPopover) {
>       window.__lifeosRibbonObserver = ro;
>     }
>   }
> 
>   const datesRow = ribbonWrap.createDiv({ cls: "bento-ribbon-dates" });
>   datesRow.createSpan({ text: formatShortRuDate(sliceDates[0]) });
>   datesRow.createSpan({ text: formatShortRuDate(sliceDates[Math.floor((nBars - 1) / 2)]) });
>   datesRow.createSpan({ cls: "is-today-label", text: "Сегодня" });
> 
>   const ringsGrid = rhythmEl.createDiv({
>     cls: activeSphereFilter ? "bento-rings-grid has-filter" : "bento-rings-grid"
>   });
>   const circumference = 2 * Math.PI * 15;
> 
>   for (const ring of metrics.rings) {
>     const isSelected = activeSphereFilter === ring.slug;
>     const btn = ringsGrid.createEl("button", {
>       cls: isSelected ? "bento-ring-btn is-active" : "bento-ring-btn",
>       attr: {
>         type: "button",
>         "data-sphere": ring.slug,
>         "aria-label": ring.tooltip,
>         "data-tooltip-position": "top",
>         "aria-pressed": isSelected ? "true" : "false"
>       }
>     });
> 
>     const ringSvg = document.createElementNS(svgNs, "svg");
>     ringSvg.setAttribute("class", "bento-ring-svg");
>     ringSvg.setAttribute("viewBox", "0 0 38 38");
>     ringSvg.setAttribute("width", "38");
>     ringSvg.setAttribute("height", "38");
>     ringSvg.setAttribute("aria-hidden", "true");
> 
>     const halo = document.createElementNS(svgNs, "circle");
>     halo.setAttribute("class", "bento-ring-halo");
>     halo.setAttribute("cx", "19");
>     halo.setAttribute("cy", "19");
>     halo.setAttribute("r", "17.2");
>     ringSvg.appendChild(halo);
> 
>     const track = document.createElementNS(svgNs, "circle");
>     track.setAttribute("class", "bento-ring-track");
>     track.setAttribute("cx", "19");
>     track.setAttribute("cy", "19");
>     track.setAttribute("r", "15");
>     ringSvg.appendChild(track);
> 
>     const arc = document.createElementNS(svgNs, "circle");
>     arc.setAttribute("class", ring.isZero ? "bento-ring-arc is-zero" : "bento-ring-arc");
>     arc.setAttribute("cx", "19");
>     arc.setAttribute("cy", "19");
>     arc.setAttribute("r", "15");
>     arc.setAttribute("transform", "rotate(-90 19 19)");
>     arc.setAttribute("stroke-dasharray", circumference.toFixed(2));
>     arc.setAttribute("stroke-dashoffset", (circumference * (1 - ring.fillRatio)).toFixed(2));
>     ringSvg.appendChild(arc);
> 
>     if (ring.isZero) {
>       const dot = document.createElementNS(svgNs, "circle");
>       dot.setAttribute("class", "bento-ring-dot");
>       dot.setAttribute("cx", "19");
>       dot.setAttribute("cy", "19");
>       dot.setAttribute("r", "2.6");
>       ringSvg.appendChild(dot);
>     } else {
>       const num = document.createElementNS(svgNs, "text");
>       num.setAttribute("class", "bento-ring-num");
>       num.setAttribute("x", "19");
>       num.setAttribute("y", "19.5");
>       num.setAttribute("text-anchor", "middle");
>       num.setAttribute("dominant-baseline", "central");
>       num.textContent = ring.ringText || formatRingValue(ring.recentPts) || "0.1";
>       ringSvg.appendChild(num);
>     }
> 
>     btn.appendChild(ringSvg);
>     btn.createSpan({ cls: "bento-ring-label", text: ring.label });
>     btn.createSpan({ cls: "bento-ring-lv", text: `Lv.${ring.lv}` });
> 
>     btn.addEventListener("click", () => {
>       const nextSlug = activeSphereFilter === ring.slug ? "" : ring.slug;
>       if (!isHoverPopover && typeof window.__lifeosSetSphereFilter === "function") {
>         window.__lifeosSetSphereFilter(nextSlug);
>       } else {
>         activeSphereFilter = nextSlug;
>         renderTasksPane();
>         renderRhythmModule();
>       }
>     });
>   }
> };
> 
> const syncCardHeaderMeta = () => {
>   const homeRoot = dv.container.closest(".markdown-preview-view.home-bento");
>   if (!homeRoot) return false;
> 
>   const ensureTitleCapsule = (calloutName, stats, { action = null } = {}) => {
>     const titleEl = homeRoot.querySelector(`.callout[data-callout="${calloutName}"] > .callout-title`);
>     if (!titleEl) return null;
>     const legacyMeta = titleEl.querySelector(".bento-title-meta");
>     if (legacyMeta) legacyMeta.remove();
>     const legacyAction = titleEl.querySelector(":scope > .bento-title-action");
>     if (legacyAction) legacyAction.remove();
> 
>     let rightWrap = titleEl.querySelector(".bento-title-right");
>     if (!rightWrap) {
>       rightWrap = document.createElement("div");
>       rightWrap.className = "bento-title-right";
>       titleEl.appendChild(rightWrap);
>     }
>     rightWrap.textContent = "";
> 
>     const capsule = document.createElement("div");
>     capsule.className = "bento-title-capsule";
>     const valRefs = [];
>     for (const st of stats) {
>       const statEl = document.createElement("span");
>       statEl.className = "bento-title-stat";
>       const lblEl = document.createElement("span");
>       lblEl.className = "bento-title-stat-label";
>       lblEl.textContent = st.label;
>       const valEl = document.createElement("span");
>       valEl.className = "bento-title-stat-val";
>       valEl.textContent = String(st.value);
>       statEl.appendChild(lblEl);
>       statEl.appendChild(valEl);
>       capsule.appendChild(statEl);
>       valRefs.push(valEl);
>     }
>     rightWrap.appendChild(capsule);
> 
>     if (action) {
>       const actionEl = document.createElement("button");
>       actionEl.type = "button";
>       actionEl.className = "bento-title-action";
>       if (action.href) {
>         actionEl.addEventListener("click", (e) => {
>           e.preventDefault();
>           e.stopPropagation();
>           app.workspace.openLinkText(action.href, "00_Home.md", e.ctrlKey || e.metaKey);
>         });
>       } else {
>         actionEl.addEventListener("click", (e) => {
>           e.preventDefault();
>           e.stopPropagation();
>           action.onClick();
>         });
>       }
>       actionEl.textContent = "↗";
>       actionEl.setAttribute("aria-label", action.label);
>       actionEl.setAttribute("data-tooltip-position", "top");
>       rightWrap.appendChild(actionEl);
>     }
>     return valRefs;
>   };
> 
>   const todayVals = ensureTitleCapsule(
>     "bento-today",
>     [
>       { label: "Открыто", value: liveOpenCount },
>       { label: "Выполнено", value: liveDoneCount }
>     ],
>     {
>       action: {
>         label: "Открыть дневник на сегодня (Alt+D)",
>         onClick: () => app.commands.executeCommandById("daily-notes")
>       }
>     }
>   );
>   if (todayVals) {
>     todayOpenValRef = todayVals[0] || null;
>     todayDoneValRef = todayVals[1] || null;
>   }
> 
>   const projectsVals = ensureTitleCapsule(
>     "bento-projects",
>     [
>       { label: "В работе", value: activeProjectsCount },
>       { label: "Завершено", value: doneProjectsCount }
>     ],
>     {
>       action: {
>         label: "Открыть Kanban проектов",
>         href: "98_Bases/Projects.base#Kanban"
>       }
>     }
>   );
>   const ideasVals = ensureTitleCapsule(
>     "bento-ideas",
>     [{ label: "Всего", value: knowledgeCount }],
>     {
>       action: {
>         label: "Открыть базу знаний",
>         href: "98_Bases/Knowledge.base#All Knowledge"
>       }
>     }
>   );
>   const resourcesVals = ensureTitleCapsule(
>     "bento-resources",
>     [{ label: "Всего", value: inboxResourcesCount }],
>     {
>       action: {
>         label: "Открыть все ресурсы",
>         href: "98_Bases/Resources.base#Board"
>       }
>     }
>   );
> 
>   return Boolean(todayVals && projectsVals && ideasVals && resourcesVals);
> };
> 
> if (!isHoverPopover) {
>   window.__lifeosSyncTodaySphereFilter = (slug) => {
>     if (!rootEl.isConnected) return;
>     activeSphereFilter = slug || "";
>     renderTasksPane();
>     renderRhythmModule();
>   };
> }
> 
> if (!syncCardHeaderMeta()) {
>   requestAnimationFrame(() => {
>     if (syncCardHeaderMeta()) return;
>     for (const delay of [80, 220, 480]) {
>       setTimeout(() => {
>         if (rootEl.isConnected) syncCardHeaderMeta();
>       }, delay);
>     }
>   });
> }
> 
> renderTasksPane();
> renderRhythmModule();
> ```

> [!bento-projects] Проекты
> ![[98_Bases/Projects.base#Active Cards|no-toolbar auto-grid]]

> [!bento-ideas] База знаний
> ![[98_Bases/Knowledge.base#Recent|no-toolbar]]

> [!bento-resources] Входящие ресурсы
> ![[98_Bases/Resources.base#Inbox|no-toolbar]]
