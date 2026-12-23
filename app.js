(() => {
  const STORAGE_KEY = "justin_homepage_favorites_v1";
  const TOTAL_SPOTS = 8;

  const DEFAULT_SPOTS = [
    { name: "YouTube", url: "https://www.youtube.com", color: "#f43f5e" },
    { name: "Gmail", url: "https://mail.google.com", color: "#38bdf8" },
    { name: "Google", url: "https://www.google.com", color: "#34d399" },
    { name: "Reddit", url: "https://www.reddit.com", color: "#f59e0b" },
    null,
    null,
    null,
    null,
  ];

  const favoritesGrid = document.getElementById("favoritesGrid");
  const editModeBtn = document.getElementById("editModeBtn");
  const editHint = document.getElementById("editHint");
  const dateDisplay = document.getElementById("dateDisplay");
  const clockDisplay = document.getElementById("clockDisplay");

  const siteModal = document.getElementById("siteModal");
  const siteForm = document.getElementById("siteForm");
  const modalTitle = document.getElementById("modalTitle");
  const slotIndexInput = document.getElementById("slotIndex");
  const siteNameInput = document.getElementById("siteName");
  const siteUrlInput = document.getElementById("siteUrl");
  const siteCustomIconInput = document.getElementById("siteCustomIcon");
  const siteIconFileInput = document.getElementById("siteIconFile");
  const clearCustomIconBtn = document.getElementById("clearCustomIconBtn");
  const clearSlotBtn = document.getElementById("clearSlotBtn");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const cancelModalBtn = document.getElementById("cancelModalBtn");
  const colorSwatches = document.getElementById("colorSwatches");

  let editMode = false;
  let selectedColor = "#38bdf8";
  let spots = loadSpots();

  function loadSpots() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [...DEFAULT_SPOTS];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [...DEFAULT_SPOTS];
      const normalized = Array.from({ length: TOTAL_SPOTS }, (_, i) => parsed[i] || null);
      return normalized;
    } catch {
      return [...DEFAULT_SPOTS];
    }
  }

  function saveSpots() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(spots));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  function normalizeUrl(rawUrl) {
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  }

  function getDomain(url) {
    try {
      const hostname = new URL(url).hostname;
      return hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }

  function getFaviconUrl(url) {
    try {
      const origin = new URL(url).origin;
      return `${origin}/favicon.ico`;
    } catch {
      return "";
    }
  }

  function isImageIconSource(value) {
    return (
      /^(https?:\/\/|data:image\/|\.{0,2}\/)/i.test(value) ||
      /\.(png|jpe?g|svg|webp|ico|gif)(\?.*)?$/i.test(value)
    );
  }

  function resizeImageToDataUrl(file, maxSize = 96) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.onload = () => {
        if (file.type === "image/svg+xml") {
          resolve(String(reader.result));
          return;
        }
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image"));
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/png"));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function buildSpotIcon(spot) {
    const iconBox = document.createElement("span");
    iconBox.className = "spot-icon";

    const fallbackLetter = (spot.name || "?").trim().charAt(0).toUpperCase() || "?";
    const letterSpan = document.createElement("span");
    letterSpan.textContent = fallbackLetter;
    iconBox.appendChild(letterSpan);

    const attachFaviconFallback = () => {
      const faviconUrl = getFaviconUrl(spot.url);
      if (!faviconUrl) return;
      const faviconImg = document.createElement("img");
      faviconImg.src = faviconUrl;
      faviconImg.alt = "";
      faviconImg.loading = "lazy";
      faviconImg.hidden = true;
      faviconImg.addEventListener("load", () => {
        if (faviconImg.naturalWidth > 0) {
          letterSpan.hidden = true;
          faviconImg.hidden = false;
        }
      });
      faviconImg.addEventListener("error", () => {
        faviconImg.remove();
      });
      iconBox.appendChild(faviconImg);
    };

    const customIcon = (spot.customIcon || "").trim();
    if (!customIcon) {
      attachFaviconFallback();
      return iconBox;
    }

    if (isImageIconSource(customIcon)) {
      const customImg = document.createElement("img");
      customImg.src = customIcon;
      customImg.alt = "";
      customImg.loading = "lazy";
      customImg.hidden = true;
      customImg.addEventListener("load", () => {
        if (customImg.naturalWidth > 0) {
          letterSpan.hidden = true;
          customImg.hidden = false;
        } else {
          customImg.remove();
          attachFaviconFallback();
        }
      });
      customImg.addEventListener("error", () => {
        customImg.remove();
        attachFaviconFallback();
      });
      iconBox.appendChild(customImg);
      return iconBox;
    }

    letterSpan.textContent = customIcon;
    return iconBox;
  }

  function renderClock() {
    const now = new Date();
    dateDisplay.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
    clockDisplay.textContent = now.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function createEditPencilSvg() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    const path1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path1.setAttribute("d", "M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z");
    svg.appendChild(path1);
    return svg;
  }

  function renderSpots() {
    favoritesGrid.innerHTML = "";
    favoritesGrid.classList.toggle("edit-mode", editMode);

    spots.forEach((spot, index) => {
      if (!spot) {
        const emptyBtn = document.createElement("button");
        emptyBtn.type = "button";
        emptyBtn.className = "site-spot empty-spot";
        emptyBtn.setAttribute("role", "listitem");
        emptyBtn.setAttribute("aria-label", `Add favorite site to spot ${index + 1}`);

        const icon = document.createElement("span");
        icon.className = "spot-icon";
        icon.textContent = "+";

        const label = document.createElement("span");
        label.className = "spot-name";
        label.textContent = "Add Favorite";

        emptyBtn.append(icon, label);
        emptyBtn.addEventListener("click", () => openModal(index));
        favoritesGrid.appendChild(emptyBtn);
        return;
      }

      const card = document.createElement("a");
      card.className = "site-spot";
      card.href = spot.url;
      card.setAttribute("role", "listitem");
      card.style.setProperty("--spot-color", spot.color || "#38bdf8");

      card.addEventListener("click", (event) => {
        if (editMode) {
          event.preventDefault();
          openModal(index);
        }
      });

      const iconBox = buildSpotIcon(spot);

      const nameEl = document.createElement("span");
      nameEl.className = "spot-name";
      nameEl.textContent = spot.name;

      const domainEl = document.createElement("span");
      domainEl.className = "spot-domain";
      domainEl.textContent = getDomain(spot.url);

      const editBadge = document.createElement("button");
      editBadge.type = "button";
      editBadge.className = "spot-edit-badge";
      editBadge.title = `Edit ${spot.name}`;
      editBadge.setAttribute("aria-label", `Edit ${spot.name}`);
      editBadge.appendChild(createEditPencilSvg());
      editBadge.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        openModal(index);
      });

      card.append(iconBox, nameEl, domainEl, editBadge);
      favoritesGrid.appendChild(card);
    });
  }

  function setSelectedColor(color) {
    selectedColor = color;
    colorSwatches.querySelectorAll(".swatch").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.color === color);
    });
  }

  function syncClearCustomIconButton() {
    clearCustomIconBtn.classList.toggle("hidden", !siteCustomIconInput.value.trim());
  }

  function openModal(index) {
    const existing = spots[index];
    slotIndexInput.value = String(index);
    siteIconFileInput.value = "";

    if (existing) {
      modalTitle.textContent = `Edit Spot ${index + 1}`;
      siteNameInput.value = existing.name;
      siteUrlInput.value = existing.url;
      siteCustomIconInput.value = existing.customIcon || "";
      setSelectedColor(existing.color || "#38bdf8");
      clearSlotBtn.classList.remove("hidden");
    } else {
      modalTitle.textContent = `Add Favorite Site (Spot ${index + 1})`;
      siteNameInput.value = "";
      siteUrlInput.value = "";
      siteCustomIconInput.value = "";
      setSelectedColor("#38bdf8");
      clearSlotBtn.classList.add("hidden");
    }

    syncClearCustomIconButton();
    siteModal.showModal();
    siteNameInput.focus();
  }

  function closeModal() {
    siteModal.close();
  }

  editModeBtn.addEventListener("click", () => {
    editMode = !editMode;
    editModeBtn.setAttribute("aria-pressed", String(editMode));
    editHint.textContent = editMode
      ? "Edit mode active — click any spot to customize or clear it."
      : "Click a spot to visit, or add your own go-to sites.";
    renderSpots();
  });

  colorSwatches.addEventListener("click", (event) => {
    const swatch = event.target.closest(".swatch");
    if (!swatch) return;
    setSelectedColor(swatch.dataset.color);
  });

  siteCustomIconInput.addEventListener("input", syncClearCustomIconButton);

  clearCustomIconBtn.addEventListener("click", () => {
    siteCustomIconInput.value = "";
    siteIconFileInput.value = "";
    syncClearCustomIconButton();
    siteCustomIconInput.focus();
  });

  siteIconFileInput.addEventListener("change", async () => {
    const file = siteIconFileInput.files?.[0];
    if (!file) return;
    try {
      siteCustomIconInput.value = await resizeImageToDataUrl(file);
      syncClearCustomIconButton();
    } catch {
      siteIconFileInput.value = "";
    }
  });

  siteForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const index = Number(slotIndexInput.value);
    const name = siteNameInput.value.trim();
    const url = normalizeUrl(siteUrlInput.value);
    const customIcon = siteCustomIconInput.value.trim();
    if (!name || !url || Number.isNaN(index)) return;

    spots[index] = {
      name,
      url,
      color: selectedColor,
      ...(customIcon ? { customIcon } : {}),
    };
    saveSpots();
    renderSpots();
    closeModal();
  });

  clearSlotBtn.addEventListener("click", () => {
    const index = Number(slotIndexInput.value);
    if (Number.isNaN(index)) return;
    spots[index] = null;
    saveSpots();
    renderSpots();
    closeModal();
  });

  closeModalBtn.addEventListener("click", closeModal);
  cancelModalBtn.addEventListener("click", closeModal);
  siteModal.addEventListener("click", (event) => {
    if (event.target === siteModal) closeModal();
  });

  const STANDINGS_CACHE_KEY = "justin_homepage_standings_v1";
  const LEAGUES = [
    {
      key: "laliga",
      name: "LaLiga",
      url: "https://site.api.espn.com/apis/v2/sports/soccer/esp.1/standings",
      wrapEl: document.getElementById("laligaTableWrap"),
      seasonEl: document.getElementById("laligaSeason"),
    },
    {
      key: "premier",
      name: "Premier League",
      url: "https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings",
      wrapEl: document.getElementById("premierTableWrap"),
      seasonEl: document.getElementById("premierSeason"),
    },
  ];
  const standingsUpdatedEl = document.getElementById("standingsUpdated");
  const refreshStandingsBtn = document.getElementById("refreshStandingsBtn");

  function loadStandingsCache() {
    try {
      const raw = localStorage.getItem(STANDINGS_CACHE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveStandingsCache(cache) {
    try {
      localStorage.setItem(STANDINGS_CACHE_KEY, JSON.stringify(cache));
    } catch {
      // Ignore storage errors
    }
  }

  function getStat(entry, statName) {
    const list = entry?.stats || [];
    return list.find((item) => item.name === statName);
  }

  function parseStandingsResponse(payload) {
    const standingsBlock = payload?.children?.[0]?.standings;
    const entries = standingsBlock?.entries || [];
    const seasonLabel =
      payload?.children?.[0]?.name ||
      standingsBlock?.seasonDisplayName ||
      "Current Season";

    const rows = entries
      .map((entry, idx) => {
        const team = entry.team || {};
        const rankStat = getStat(entry, "rank");
        const gpStat = getStat(entry, "gamesPlayed");
        const wStat = getStat(entry, "wins");
        const dStat = getStat(entry, "ties");
        const lStat = getStat(entry, "losses");
        const gdStat = getStat(entry, "pointDifferential");
        const ptsStat = getStat(entry, "points");

        return {
          rank: Number(rankStat?.value ?? idx + 1),
          name: team.shortDisplayName || team.displayName || team.name || "Unknown",
          logo: team.logos?.[0]?.href || "",
          gp: gpStat?.displayValue ?? "0",
          w: wStat?.displayValue ?? "0",
          d: dStat?.displayValue ?? "0",
          l: lStat?.displayValue ?? "0",
          gd: gdStat?.displayValue ?? "0",
          gdValue: Number(gdStat?.value ?? 0),
          pts: ptsStat?.displayValue ?? "0",
          noteColor: entry.note?.color || "",
          noteDesc: entry.note?.description || "",
        };
      })
      .sort((a, b) => a.rank - b.rank);

    return { seasonLabel, rows };
  }

  function renderLeagueTable(league, data) {
    league.seasonEl.textContent = data.seasonLabel;
    league.wrapEl.innerHTML = "";

    if (!data.rows.length) {
      const emptyMsg = document.createElement("p");
      emptyMsg.className = "standings-state";
      emptyMsg.textContent = `No ${league.name} standings data available right now.`;
      league.wrapEl.appendChild(emptyMsg);
      return;
    }

    const table = document.createElement("table");
    table.className = "standings-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    const columns = [
      { label: "#", cls: "col-rank" },
      { label: "Club", cls: "col-team" },
      { label: "GP" },
      { label: "W" },
      { label: "D" },
      { label: "L" },
      { label: "GD" },
      { label: "PTS" },
    ];
    columns.forEach((col) => {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = col.label;
      if (col.cls) th.className = col.cls;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);

    const tbody = document.createElement("tbody");
    data.rows.forEach((row) => {
      const tr = document.createElement("tr");
      if (row.noteDesc) tr.title = `${row.name} — ${row.noteDesc}`;

      const rankTd = document.createElement("td");
      rankTd.className = "col-rank";
      const rankInner = document.createElement("span");
      rankInner.className = "rank-cell-inner";
      if (row.noteColor) {
        const dot = document.createElement("span");
        dot.className = "zone-dot";
        dot.style.setProperty("--zone-color", row.noteColor);
        rankInner.appendChild(dot);
      }
      const rankNum = document.createElement("span");
      rankNum.textContent = String(row.rank);
      rankInner.appendChild(rankNum);
      rankTd.appendChild(rankInner);

      const teamTd = document.createElement("td");
      teamTd.className = "col-team";
      const teamCell = document.createElement("div");
      teamCell.className = "team-cell";
      if (row.logo) {
        const crest = document.createElement("img");
        crest.className = "team-crest";
        crest.src = row.logo;
        crest.alt = "";
        crest.loading = "lazy";
        crest.addEventListener("error", () => crest.remove());
        teamCell.appendChild(crest);
      }
      const teamName = document.createElement("span");
      teamName.className = "team-name";
      teamName.textContent = row.name;
      teamCell.appendChild(teamName);
      teamTd.appendChild(teamCell);

      const gpTd = document.createElement("td");
      gpTd.textContent = row.gp;
      const wTd = document.createElement("td");
      wTd.textContent = row.w;
      const dTd = document.createElement("td");
      dTd.textContent = row.d;
      const lTd = document.createElement("td");
      lTd.textContent = row.l;

      const gdTd = document.createElement("td");
      gdTd.textContent = row.gd;
      if (row.gdValue > 0) gdTd.className = "gd-pos";
      else if (row.gdValue < 0) gdTd.className = "gd-neg";

      const ptsTd = document.createElement("td");
      ptsTd.className = "col-pts";
      ptsTd.textContent = row.pts;

      tr.append(rankTd, teamTd, gpTd, wTd, dTd, lTd, gdTd, ptsTd);
      tbody.appendChild(tr);
    });

    table.append(thead, tbody);
    league.wrapEl.appendChild(table);
  }

  async function refreshStandings() {
    refreshStandingsBtn.disabled = true;
    refreshStandingsBtn.classList.add("is-spinning");
    standingsUpdatedEl.textContent = "Updating...";

    const cache = loadStandingsCache();
    let anyLiveSuccess = false;
    let anyCachedUsed = false;

    const results = await Promise.allSettled(
      LEAGUES.map(async (league) => {
        const response = await fetch(league.url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = await response.json();
        return parseStandingsResponse(json);
      })
    );

    results.forEach((result, idx) => {
      const league = LEAGUES[idx];
      if (result.status === "fulfilled") {
        anyLiveSuccess = true;
        const parsed = result.value;
        cache[league.key] = { ...parsed, fetchedAt: Date.now() };
        renderLeagueTable(league, parsed);
      } else if (cache[league.key]?.rows?.length) {
        anyCachedUsed = true;
        renderLeagueTable(league, cache[league.key]);
      } else {
        league.seasonEl.textContent = "Unavailable";
        league.wrapEl.innerHTML = "";
        const errMsg = document.createElement("p");
        errMsg.className = "standings-state";
        errMsg.textContent = `Could not load ${league.name} standings. Check your connection and click Refresh.`;
        league.wrapEl.appendChild(errMsg);
      }
    });

    if (anyLiveSuccess) {
      saveStandingsCache(cache);
      const timeText = new Date().toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      });
      standingsUpdatedEl.textContent = anyCachedUsed
        ? `Partially cached • ${timeText}`
        : `Updated ${timeText}`;
    } else if (anyCachedUsed) {
      standingsUpdatedEl.textContent = "Offline — showing cached standings";
    } else {
      standingsUpdatedEl.textContent = "Standings unavailable";
    }

    refreshStandingsBtn.disabled = false;
    refreshStandingsBtn.classList.remove("is-spinning");
  }

  const WRESTLING_CACHE_KEY = "justin_homepage_wrestling_v1";
  const wrestlingUpdatedEl = document.getElementById("wrestlingUpdated");
  const refreshWrestlingBtn = document.getElementById("refreshWrestlingBtn");
  const wrestlingViewFilters = document.getElementById("wrestlingViewFilters");
  const wrestlingConfFilters = document.getElementById("wrestlingConfFilters");
  const wrestlingCountEl = document.getElementById("wrestlingCount");
  const wrestlingPagerEl = document.getElementById("wrestlingPager");
  const wrestlingPrevBtn = document.getElementById("wrestlingPrevBtn");
  const wrestlingNextBtn = document.getElementById("wrestlingNextBtn");
  const wrestlingDateTabsEl = document.getElementById("wrestlingDateTabs");
  const wrestlingPageStatusEl = document.getElementById("wrestlingPageStatus");
  const wrestlingListEl = document.getElementById("wrestlingList");

  let wrestlingData = null;
  let wrestlingView = "upcoming";
  let wrestlingConf = "all";
  let selectedDateKey = null;
  let currentDateKeys = [];

  function loadWrestlingCache() {
    try {
      const raw = localStorage.getItem(WRESTLING_CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveWrestlingCache(payload) {
    try {
      localStorage.setItem(WRESTLING_CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getLocalTodayIso() {
    return new Date().toLocaleDateString("en-CA");
  }

  function formatDualTime(dual) {
    if (dual.isFinal) return "Final";
    if (dual.datetimeIso) {
      const parsed = new Date(dual.datetimeIso);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        });
      }
    }
    return dual.status || "TBD";
  }

  function formatUpdatedTimestamp(isoString) {
    if (!isoString) return "";
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) return "";
    const sameDay = parsed.toLocaleDateString("en-CA") === getLocalTodayIso();
    if (sameDay) {
      return parsed.toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      });
    }
    return parsed.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function confBadgeClass(conf) {
    if (conf === "Big Ten") return "conf-badge conf-b1g";
    if (conf === "Big 12") return "conf-badge conf-big12";
    if (conf === "ACC") return "conf-badge conf-acc";
    return "conf-badge conf-other";
  }

  function dualBestRank(dual) {
    const awayRank = dual.away?.rank ?? 999;
    const homeRank = dual.home?.rank ?? 999;
    return Math.min(awayRank, homeRank);
  }

  function compareDualPriority(a, b) {
    if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
    if ((a.priorityRank ?? 99) !== (b.priorityRank ?? 99)) {
      return (a.priorityRank ?? 99) - (b.priorityRank ?? 99);
    }
    const confDiff = (b.priorityConferences?.length || 0) - (a.priorityConferences?.length || 0);
    if (confDiff !== 0) return confDiff;
    const rankDiff = dualBestRank(a) - dualBestRank(b);
    if (rankDiff !== 0) return rankDiff;
    return (a.datetimeIso || "").localeCompare(b.datetimeIso || "");
  }

  function matchesConferenceFilter(dual) {
    if (wrestlingConf === "all") return true;
    if (wrestlingConf === "priority") return Boolean(dual.isPriority);
    return (
      dual.away?.conference === wrestlingConf ||
      dual.home?.conference === wrestlingConf
    );
  }

  function createDualTeamRow(team, isWinner, isLoser) {
    const row = document.createElement("div");
    row.className = "dual-team-row";
    if (isWinner) row.classList.add("is-winner");
    if (isLoser) row.classList.add("is-loser");

    const info = document.createElement("div");
    info.className = "dual-team-info";

    if (team.logo) {
      const img = document.createElement("img");
      img.className = "dual-team-logo";
      img.src = team.logo;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => img.remove());
      info.appendChild(img);
    }

    if (team.rank != null) {
      const rank = document.createElement("span");
      rank.className = "dual-rank";
      rank.textContent = `#${team.rank}`;
      info.appendChild(rank);
    }

    const name = document.createElement("span");
    name.className = "dual-team-name";
    name.textContent = team.name;
    info.appendChild(name);

    if (team.conference) {
      const conf = document.createElement("span");
      conf.className = "dual-team-conf";
      conf.textContent = team.conference;
      info.appendChild(conf);
    }

    row.appendChild(info);

    if (team.score != null) {
      const score = document.createElement("span");
      score.className = "dual-score";
      score.textContent = String(team.score);
      row.appendChild(score);
    }

    return row;
  }

  function createDualCard(dual) {
    const card = document.createElement("article");
    card.className = "dual-card";
    if (dual.isPriority) card.classList.add("is-priority");

    const top = document.createElement("div");
    top.className = "dual-card-top";

    const badges = document.createElement("div");
    badges.className = "dual-badges";
    if (dual.priorityConferences?.length) {
      dual.priorityConferences.forEach((conf) => {
        const pill = document.createElement("span");
        pill.className = confBadgeClass(conf);
        pill.textContent = conf;
        badges.appendChild(pill);
      });
    } else {
      const otherConfs = Array.from(
        new Set([dual.away?.conference, dual.home?.conference].filter(Boolean))
      );
      const pill = document.createElement("span");
      pill.className = "conf-badge conf-other";
      pill.textContent = otherConfs.length ? otherConfs.join(" · ") : "D1";
      badges.appendChild(pill);
    }

    const status = document.createElement("span");
    status.className = "dual-status";
    if (dual.isFinal) status.classList.add("is-final");
    status.textContent = formatDualTime(dual);

    top.append(badges, status);

    const teamsBox = document.createElement("div");
    teamsBox.className = "dual-teams";
    const hasScores = dual.away?.score != null && dual.home?.score != null;
    const awayWon = hasScores && dual.away.score > dual.home.score;
    const homeWon = hasScores && dual.home.score > dual.away.score;

    teamsBox.append(
      createDualTeamRow(dual.away, awayWon, homeWon),
      createDualTeamRow(dual.home, homeWon, awayWon)
    );

    const footer = document.createElement("div");
    footer.className = "dual-card-footer";

    if (dual.watchLabel && dual.watchUrl) {
      const watchLink = document.createElement("a");
      watchLink.className = "dual-link";
      watchLink.href = dual.watchUrl;
      watchLink.target = "_blank";
      watchLink.rel = "noopener noreferrer";
      watchLink.textContent = `Watch: ${dual.watchLabel}`;
      footer.appendChild(watchLink);
    }

    if (dual.detailUrl) {
      const detailLink = document.createElement("a");
      detailLink.className = "dual-link muted";
      detailLink.href = dual.detailUrl;
      detailLink.target = "_blank";
      detailLink.rel = "noopener noreferrer";
      detailLink.textContent = "Dual Details →";
      footer.appendChild(detailLink);
    }

    card.append(top, teamsBox, footer);
    return card;
  }

  function formatShortDateTab(dateIso, dateLabel, todayIso) {
    if (dateIso === todayIso) {
      const parsed = new Date(`${dateIso}T12:00:00`);
      const shortMonthDay = Number.isNaN(parsed.getTime())
        ? ""
        : parsed.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return shortMonthDay ? `Today · ${shortMonthDay}` : "Today";
    }
    if (dateIso) {
      const parsed = new Date(`${dateIso}T12:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
        });
      }
    }
    return dateLabel || "Scheduled";
  }

  function renderWrestlingDuals() {
    if (!wrestlingData || !Array.isArray(wrestlingData.duals)) return;

    const todayIso = getLocalTodayIso();
    const filtered = wrestlingData.duals.filter((dual) => {
      if (!matchesConferenceFilter(dual)) return false;
      if (wrestlingView === "upcoming") {
        return !dual.dateIso || dual.dateIso >= todayIso;
      }
      if (wrestlingView === "finals") {
        return dual.isFinal || (dual.dateIso && dual.dateIso < todayIso);
      }
      return true;
    });

    const priorityCount = filtered.filter((d) => d.isPriority).length;
    wrestlingCountEl.textContent = `${filtered.length} dual${filtered.length === 1 ? "" : "s"} • ${priorityCount} priority`;

    wrestlingListEl.innerHTML = "";
    wrestlingDateTabsEl.innerHTML = "";
    if (!filtered.length) {
      currentDateKeys = [];
      selectedDateKey = null;
      wrestlingPagerEl.classList.add("hidden");
      const empty = document.createElement("p");
      empty.className = "standings-state";
      empty.textContent = "No D1 duals match the current filter.";
      wrestlingListEl.appendChild(empty);
      return;
    }

    const groupsMap = new Map();
    filtered.forEach((dual) => {
      const key = dual.dateIso || dual.dateLabel || "TBD";
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          dateIso: dual.dateIso || "",
          dateLabel: dual.dateLabel || "Scheduled",
          duals: [],
        });
      }
      groupsMap.get(key).duals.push(dual);
    });

    const groups = Array.from(groupsMap.values()).sort((a, b) => {
      if (wrestlingView === "finals") {
        return b.dateIso.localeCompare(a.dateIso);
      }
      if (wrestlingView === "all") {
        const aUpcoming = !a.dateIso || a.dateIso >= todayIso;
        const bUpcoming = !b.dateIso || b.dateIso >= todayIso;
        if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
        return aUpcoming
          ? a.dateIso.localeCompare(b.dateIso)
          : b.dateIso.localeCompare(a.dateIso);
      }
      return a.dateIso.localeCompare(b.dateIso);
    });

    currentDateKeys = groups.map((g) => g.key);
    let activeIndex = currentDateKeys.indexOf(selectedDateKey);
    if (activeIndex === -1) {
      activeIndex = 0;
      selectedDateKey = currentDateKeys[0];
    }

    wrestlingPagerEl.classList.remove("hidden");
    wrestlingPrevBtn.disabled = activeIndex <= 0;
    wrestlingNextBtn.disabled = activeIndex >= groups.length - 1;
    wrestlingPageStatusEl.textContent = `${activeIndex + 1} / ${groups.length}`;

    groups.forEach((group, idx) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "date-tab";
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(idx === activeIndex));
      if (idx === activeIndex) tab.classList.add("active");

      const labelSpan = document.createElement("span");
      labelSpan.textContent = formatShortDateTab(group.dateIso, group.dateLabel, todayIso);

      const countSpan = document.createElement("span");
      countSpan.className = "date-tab-count";
      countSpan.textContent = String(group.duals.length);

      tab.append(labelSpan, countSpan);
      tab.addEventListener("click", () => {
        selectedDateKey = group.key;
        renderWrestlingDuals();
      });
      wrestlingDateTabsEl.appendChild(tab);
      if (idx === activeIndex) {
        const tabLeft = tab.offsetLeft;
        const tabRight = tabLeft + tab.offsetWidth;
        const viewLeft = wrestlingDateTabsEl.scrollLeft;
        const viewRight = viewLeft + wrestlingDateTabsEl.clientWidth;
        if (tabLeft < viewLeft) {
          wrestlingDateTabsEl.scrollLeft = tabLeft - 8;
        } else if (tabRight > viewRight) {
          wrestlingDateTabsEl.scrollLeft = tabRight - wrestlingDateTabsEl.clientWidth + 8;
        }
      }
    });

    const activeGroup = groups[activeIndex];
    activeGroup.duals.sort(compareDualPriority);

    const section = document.createElement("div");
    section.className = "wrestling-date-group";

    const header = document.createElement("div");
    header.className = "wrestling-date-header";

    const h4 = document.createElement("h4");
    h4.textContent =
      activeGroup.dateIso === todayIso
        ? `Today — ${activeGroup.dateLabel}`
        : activeGroup.dateLabel;

    const datePriorityCount = activeGroup.duals.filter((d) => d.isPriority).length;
    const meta = document.createElement("span");
    meta.className = "wrestling-date-meta";
    meta.textContent =
      wrestlingConf === "all" && datePriorityCount > 0
        ? `${datePriorityCount} Big Ten/Big 12/ACC • ${activeGroup.duals.length} total`
        : `${activeGroup.duals.length} dual${activeGroup.duals.length === 1 ? "" : "s"}`;

    header.append(h4, meta);

    const grid = document.createElement("div");
    grid.className = "duals-grid";

    let shownOtherDivider = false;
    const hasBothTiers =
      wrestlingConf === "all" &&
      datePriorityCount > 0 &&
      datePriorityCount < activeGroup.duals.length;

    activeGroup.duals.forEach((dual) => {
      if (hasBothTiers && !dual.isPriority && !shownOtherDivider) {
        shownOtherDivider = true;
        const divider = document.createElement("div");
        divider.className = "duals-tier-label";
        divider.textContent = "Other D1 Duals";
        grid.appendChild(divider);
      }
      grid.appendChild(createDualCard(dual));
    });

    section.append(header, grid);
    wrestlingListEl.appendChild(section);
  }

  function isLocalServerOrigin() {
    return (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    );
  }

  async function fetchWrestlingPayload(forceRefresh) {
    const cacheBust = `t=${Date.now()}`;
    if (isLocalServerOrigin()) {
      try {
        const endpoint = forceRefresh ? "./api/wrestling/refresh" : "./api/wrestling";
        const response = await fetch(endpoint, {
          method: forceRefresh ? "POST" : "GET",
        });
        if (response.ok) return await response.json();
      } catch {
        // Fall through to static wrestling.json if local server API isn't active
      }
    }

    const staticResp = await fetch(`./wrestling.json?${cacheBust}`, {
      cache: "no-store",
    });
    if (!staticResp.ok) throw new Error(`HTTP ${staticResp.status}`);
    return await staticResp.json();
  }

  async function loadWrestlingDuals(forceRefresh = false) {
    refreshWrestlingBtn.disabled = true;
    refreshWrestlingBtn.classList.add("is-spinning");
    wrestlingUpdatedEl.textContent = forceRefresh ? "Refreshing duals..." : "Loading duals...";

    try {
      const payload = await fetchWrestlingPayload(forceRefresh);
      wrestlingData = payload;
      saveWrestlingCache(payload);

      const timeLabel = formatUpdatedTimestamp(payload.updatedAt);
      wrestlingUpdatedEl.textContent = timeLabel
        ? `Updated ${timeLabel} • ${payload.source || "collegewrestling.com"}`
        : `Loaded • ${payload.source || "collegewrestling.com"}`;
      renderWrestlingDuals();
    } catch {
      const cached = loadWrestlingCache();
      if (cached?.duals?.length) {
        wrestlingData = cached;
        const timeLabel = formatUpdatedTimestamp(cached.updatedAt);
        wrestlingUpdatedEl.textContent = timeLabel
          ? `Cached (${timeLabel}) — start server.py to refresh`
          : "Cached — start server.py to refresh";
        renderWrestlingDuals();
      } else {
        wrestlingUpdatedEl.textContent = "Server not running";
        wrestlingListEl.innerHTML = "";
        const err = document.createElement("p");
        err.className = "standings-state";
        err.textContent =
          "Could not load live wrestling duals. Start server.py (or open via http://localhost:8765) and click Refresh.";
        wrestlingListEl.appendChild(err);
      }
    } finally {
      refreshWrestlingBtn.disabled = false;
      refreshWrestlingBtn.classList.remove("is-spinning");
    }
  }

  wrestlingPrevBtn.addEventListener("click", () => {
    const idx = currentDateKeys.indexOf(selectedDateKey);
    if (idx > 0) {
      selectedDateKey = currentDateKeys[idx - 1];
      renderWrestlingDuals();
    }
  });

  wrestlingNextBtn.addEventListener("click", () => {
    const idx = currentDateKeys.indexOf(selectedDateKey);
    if (idx !== -1 && idx < currentDateKeys.length - 1) {
      selectedDateKey = currentDateKeys[idx + 1];
      renderWrestlingDuals();
    }
  });

  wrestlingViewFilters.addEventListener("click", (event) => {
    const btn = event.target.closest(".filter-pill");
    if (!btn) return;
    wrestlingView = btn.dataset.view;
    selectedDateKey = null;
    wrestlingViewFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill === btn);
    });
    renderWrestlingDuals();
  });

  wrestlingConfFilters.addEventListener("click", (event) => {
    const btn = event.target.closest(".filter-pill");
    if (!btn) return;
    wrestlingConf = btn.dataset.conf;
    wrestlingConfFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill === btn);
    });
    renderWrestlingDuals();
  });

  refreshWrestlingBtn.addEventListener("click", () => loadWrestlingDuals(true));

  refreshStandingsBtn.addEventListener("click", refreshStandings);

  renderClock();
  setInterval(renderClock, 15000);
  renderSpots();
  refreshStandings();
  loadWrestlingDuals(false);
})();
