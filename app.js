const LiteApp = (() => {
  const STORAGE_KEY = "english_coach_lite_v1";
  const FUTURE_DAYS = 3650;

  const DEFAULT_SETTINGS = {
    daily_goal_minutes: "10",
    accent: "en-US",
    default_speed: "0.95",
    theme: "auto",
    sfx_enabled: "true"
  };

  let curriculum = { contexts: [], units: [] };
  let dbState = null;
  let activeTab = "home";
  let filterLevel = "all";
  let filterCtx = "all";
  let srsFlipped = false;
  let vocabQuery = "";
  let play = null;
  let playTimer = null;

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function addDaysStr(days) {
    const d = new Date();
    d.setDate(d.getDate() + Number(days || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function nowIso() {
    return new Date().toISOString().slice(0, 19);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function normSentence(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    window.clearTimeout(el._tid);
    el._tid = window.setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function applyTheme(themePref) {
    let resolved = themePref;
    if (!resolved || resolved === "auto") {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      resolved = prefersDark ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", resolved === "dark" ? "dark" : "light");
  }

  // Web Audio SFX (zero external assets, iOS safe)
  const Sfx = (() => {
    let ctx = null;
    function getCtx() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try {
          ctx = new AC();
        } catch (_e) {
          return null;
        }
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }

    function beep(freq, dur, type = "triangle", delay = 0, vol = 0.07) {
      if (!dbState || dbState.settings.sfx_enabled === "false") return;
      const ac = getCtx();
      if (!ac) return;
      try {
        const t = ac.currentTime + delay;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      } catch (_e) {
        // ignore audio errors
      }
    }

    return {
      unlock: () => { getCtx(); },
      good: () => {
        beep(523.25, 0.1, "triangle", 0);
        beep(659.25, 0.14, "triangle", 0.07);
      },
      bad: () => {
        beep(220, 0.13, "sawtooth", 0, 0.05);
        beep(180, 0.16, "sawtooth", 0.09, 0.05);
      },
      fanfare: () => {
        beep(523.25, 0.11, "triangle", 0);
        beep(659.25, 0.11, "triangle", 0.08);
        beep(783.99, 0.13, "triangle", 0.16);
        beep(1046.5, 0.22, "triangle", 0.25);
      }
    };
  })();

  // Native iOS / Browser Speech Synthesis
  const Speech = (() => {
    let voices = [];
    function refresh() {
      if (!("speechSynthesis" in window)) return [];
      voices = window.speechSynthesis.getVoices() || [];
      return voices;
    }
    if ("speechSynthesis" in window) {
      refresh();
      if (typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
        window.speechSynthesis.onvoiceschanged = refresh;
      }
    }

    function pickVoice(accent) {
      const list = voices.length ? voices : refresh();
      const acc = (accent || "en-US").toLowerCase();
      const matchAcc = list.filter((v) => (v.lang || "").toLowerCase().startsWith(acc));
      const anyEn = list.filter((v) => (v.lang || "").toLowerCase().startsWith("en"));
      const pool = matchAcc.length ? matchAcc : anyEn;
      if (!pool.length) return null;
      return (
        pool.find((v) => /samantha|daniel|karen|arthur|martha|natural|google|microsoft|aria/i.test(v.name)) ||
        pool[0]
      );
    }

    function stop() {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }

    function say(text, rateOverride) {
      if (!("speechSynthesis" in window) || !text) return;
      stop();
      const u = new SpeechSynthesisUtterance(text);
      const accent = (dbState && dbState.settings.accent) || "en-US";
      const voice = pickVoice(accent);
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      } else {
        u.lang = accent;
      }
      const r = Number(rateOverride || (dbState && dbState.settings.default_speed) || 0.95);
      u.rate = Math.max(0.7, Math.min(1.35, r));
      window.speechSynthesis.speak(u);
    }

    return { say, stop };
  })();

  function applySm2(easeFactor, intervalDays, repetitions, quality) {
    let ef = Number(easeFactor || 2.5);
    let interval = Number(intervalDays || 0);
    let reps = Number(repetitions || 0);
    const q = Number(quality || 3);
    if (q <= 1) {
      reps = 0;
      interval = 1;
      ef = Math.max(1.3, Math.round((ef - 0.2) * 100) / 100);
    } else if (q === 3) {
      reps += 1;
      if (reps === 1) interval = 1;
      else if (reps === 2) interval = 3;
      else interval = Math.max(4, Math.round(interval * ef));
    } else {
      reps += 1;
      if (reps === 1) interval = 2;
      else if (reps === 2) interval = 6;
      else interval = Math.max(7, Math.round(interval * ef * 1.15));
      ef = Math.min(3.0, Math.round((ef + 0.1) * 100) / 100);
    }
    return { ef, interval, reps };
  }

  function loadOrSeedState() {
    let raw = null;
    try {
      const txt = window.localStorage.getItem(STORAGE_KEY);
      if (txt) raw = JSON.parse(txt);
    } catch (_e) {
      raw = null;
    }
    const base = raw && typeof raw === "object" ? raw : {};
    const state = {
      settings: { ...DEFAULT_SETTINGS, ...(base.settings || {}) },
      custom_lessons: Array.isArray(base.custom_lessons) ? base.custom_lessons : [],
      lesson_progress: Array.isArray(base.lesson_progress) ? base.lesson_progress : [],
      srs_cards: Array.isArray(base.srs_cards) ? base.srs_cards : [],
      session_logs: Array.isArray(base.session_logs) ? base.session_logs : []
    };

    const today = todayStr();
    const future = addDaysStr(FUTURE_DAYS);
    const cardMap = new Map(state.srs_cards.map((c) => [c.id, c]));

    (curriculum.units || []).forEach((u) => {
      const initialDue = Number(u.order || 99) <= 3 ? today : future;
      (u.vocab || []).forEach((v) => {
        const existing = cardMap.get(v.id);
        if (!existing) {
          const item = {
            id: v.id,
            lesson_id: u.id,
            term: v.term,
            translation_it: v.translation_it,
            example_en: v.example_en,
            note_it: v.note_it || "",
            ease_factor: 2.5,
            interval_days: 0,
            repetitions: 0,
            next_review: initialDue,
            last_review: null,
            source: "curriculum"
          };
          state.srs_cards.push(item);
          cardMap.set(v.id, item);
        } else if (existing.source === "curriculum") {
          existing.lesson_id = u.id;
          existing.term = v.term;
          existing.translation_it = v.translation_it;
          existing.example_en = v.example_en;
          existing.note_it = v.note_it || "";
        }
      });
    });

    dbState = state;
    saveState();
  }

  function saveState() {
    if (!dbState) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dbState));
    } catch (_e) {
      toast("Memoria locale piena: esporta un backup JSON.");
    }
  }

  function computeStreak() {
    const dates = new Set((dbState.session_logs || []).map((l) => l.session_date));
    if (!dates.size) return 0;
    const today = todayStr();
    const yesterday = addDaysStr(-1);
    let cursor = dates.has(today) ? 0 : (dates.has(yesterday) ? -1 : null);
    if (cursor === null) return 0;
    let streak = 0;
    while (dates.has(addDaysStr(cursor))) {
      streak += 1;
      cursor -= 1;
    }
    return streak;
  }

  function getProgressMap() {
    return new Map((dbState.lesson_progress || []).map((p) => [p.lesson_id, p]));
  }

  function getRecommendedUnit() {
    const pMap = getProgressMap();
    const units = curriculum.units || [];
    return units.find((u) => !pMap.has(u.id)) || units[0] || null;
  }

  function getDueCards() {
    const today = todayStr();
    return (dbState.srs_cards || [])
      .filter((c) => c.next_review <= today)
      .sort((a, b) => (a.next_review > b.next_review ? 1 : -1));
  }

  function reviewCard(cardId, quality) {
    const card = (dbState.srs_cards || []).find((c) => c.id === cardId);
    if (!card) return;
    const upd = applySm2(card.ease_factor, card.interval_days, card.repetitions, quality);
    card.ease_factor = upd.ef;
    card.interval_days = upd.interval;
    card.repetitions = upd.reps;
    card.next_review = addDaysStr(upd.interval);
    card.last_review = todayStr();
    saveState();
  }

  function recordCompletedSession(lessonId, mode, durSecs, scores) {
    const today = todayStr();
    const avg = Math.round((scores.listening + scores.reading + scores.writing + scores.speaking) / 4);
    const xp = Math.max(15, Math.round(20 + avg * 0.25 + Math.min(15, durSecs / 60)));
    dbState.session_logs.unshift({
      session_date: today,
      lesson_id: lessonId,
      mode,
      duration_seconds: Math.max(45, Math.round(durSecs)),
      listening_score: scores.listening,
      reading_score: scores.reading,
      writing_score: scores.writing,
      speaking_score: scores.speaking,
      xp_earned: xp,
      created_at: nowIso()
    });
    const existing = dbState.lesson_progress.find((p) => p.lesson_id === lessonId);
    if (existing) {
      existing.completions += 1;
      existing.best_score = Math.max(existing.best_score, avg);
      existing.last_practiced = today;
    } else {
      dbState.lesson_progress.push({
        lesson_id: lessonId,
        completions: 1,
        best_score: avg,
        last_practiced: today
      });
    }
    // Activate unit cards if they were seeded far in the future
    (dbState.srs_cards || []).forEach((c) => {
      if (c.lesson_id === lessonId && c.repetitions === 0 && c.next_review > today) {
        c.next_review = today;
      }
    });
    saveState();
    updateHeader();
    return { xp_earned: xp, average_score: avg };
  }

  function buildExportPayload() {
    const totalXp = (dbState.session_logs || []).reduce((s, r) => s + Number(r.xp_earned || 0), 0);
    void totalXp;
    return {
      app: "English Coach",
      version: "1.0",
      exported_at: nowIso(),
      settings: {
        daily_goal_minutes: String(dbState.settings.daily_goal_minutes || "10"),
        accent: dbState.settings.accent || "en-US",
        default_speed: String(dbState.settings.default_speed || "0.95"),
        theme: dbState.settings.theme === "dark" ? "dark" : "light"
      },
      custom_lessons: dbState.custom_lessons || [],
      lesson_progress: dbState.lesson_progress || [],
      srs_cards: dbState.srs_cards || [],
      session_logs: dbState.session_logs || []
    };
  }

  function importBackupPayload(payload) {
    if (!payload || typeof payload !== "object" || payload.app !== "English Coach") {
      throw new Error("File JSON non valido per English Coach.");
    }
    const req = ["custom_lessons", "lesson_progress", "srs_cards", "session_logs"];
    for (const k of req) {
      if (!Array.isArray(payload[k])) {
        throw new Error("Sezione mancante nel backup: " + k);
      }
    }
    const incomingSettings = payload.settings || {};
    dbState.settings = {
      ...dbState.settings,
      daily_goal_minutes: String(incomingSettings.daily_goal_minutes || dbState.settings.daily_goal_minutes),
      accent: incomingSettings.accent || dbState.settings.accent,
      default_speed: String(incomingSettings.default_speed || dbState.settings.default_speed),
      theme: incomingSettings.theme || dbState.settings.theme
    };
    dbState.custom_lessons = payload.custom_lessons;
    dbState.lesson_progress = payload.lesson_progress;
    dbState.srs_cards = payload.srs_cards;
    dbState.session_logs = payload.session_logs;
    saveState();
    applyTheme(dbState.settings.theme);
    updateHeader();
    return dbState.session_logs.length;
  }

  function updateHeader() {
    const streak = computeStreak();
    const xp = (dbState.session_logs || []).reduce((s, r) => s + Number(r.xp_earned || 0), 0);
    const sEl = document.getElementById("hdrStreak");
    const xEl = document.getElementById("hdrXp");
    if (sEl) sEl.textContent = streak + "g";
    if (xEl) xEl.textContent = xp + " XP";
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    document.querySelectorAll(".lite-view").forEach((v) => v.classList.add("hidden"));
    const target = document.getElementById("view-" + tab);
    if (target) target.classList.remove("hidden");
    renderCurrentTab();
  }

  function renderCurrentTab() {
    if (activeTab === "home") renderHome();
    else if (activeTab === "path") renderPath();
    else if (activeTab === "srs") renderSrs();
    else if (activeTab === "settings") renderSettings();
  }

  function renderHome() {
    const el = document.getElementById("view-home");
    const today = todayStr();
    const logs = dbState.session_logs || [];
    const todaySecs = logs.filter((l) => l.session_date === today).reduce((s, l) => s + Number(l.duration_seconds || 0), 0);
    const todayMin = Math.round((todaySecs / 60) * 10) / 10;
    const goal = Math.max(5, Number(dbState.settings.daily_goal_minutes || 10));
    const pct = Math.min(100, Math.round((todayMin / goal) * 100));
    const r = 38;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;
    const streak = computeStreak();
    const xp = logs.reduce((s, l) => s + Number(l.xp_earned || 0), 0);
    const dueCount = getDueCards().length;
    const rec = getRecommendedUnit();

    el.innerHTML =
      "<div class='card'><div class='hero-row'>" +
      "<div class='ring-wrap'><svg class='ring-svg' viewBox='0 0 96 96'>" +
      "<circle class='ring-bg' cx='48' cy='48' r='" + r + "'></circle>" +
      "<circle class='ring-fg' cx='48' cy='48' r='" + r + "' stroke-dasharray='" + circ.toFixed(1) + "' stroke-dashoffset='" + offset.toFixed(1) + "'></circle>" +
      "</svg><div class='ring-label'><strong>" + todayMin + "m</strong><span>su " + goal + "m</span></div></div>" +
      "<div>" +
      "<div class='row-gap' style='margin-bottom:6px;'>" +
      "<span class='pill pill-warning'>Streak: " + streak + (streak === 1 ? " giorno" : " giorni") + "</span>" +
      "<span class='pill pill-primary'>" + xp + " XP</span>" +
      "<span class='pill pill-success'>" + dueCount + " flashcard</span></div>" +
      "<div class='muted' style='font-size:0.84rem;'>Allenamento offline veloce su iPhone: scegli un blocco da 3 minuti o la sessione completa.</div>" +
      "</div></div></div>" +
      (rec
        ? "<div class='card'>" +
          "<div class='row-gap' style='margin-bottom:6px;'>" +
          "<span class='pill pill-primary'>" + esc(rec.level) + "</span>" +
          "<span class='pill'>" + esc(rec.context_label) + "</span></div>" +
          "<h3 style='margin:4px 0;'>" + esc(rec.title) + "</h3>" +
          "<p class='muted' style='margin:0;font-size:0.86rem;'>" + esc(rec.subtitle) + "</p>" +
          "<div class='quick-grid'>" +
          "<button type='button' class='quick-btn primary' data-launch='full'><strong>Completa 10 min</strong><span>Tutti e 3 i blocchi</span></button>" +
          "<button type='button' class='quick-btn' data-launch='arcade'><strong>Arcade 3 min</strong><span>Match + Frasi + Audio</span></button>" +
          "<button type='button' class='quick-btn' data-launch='story'><strong>Storia 3 min</strong><span>4 scene interattive</span></button>" +
          "<button type='button' class='quick-btn' data-launch='mission'><strong>Missione 3 min</strong><span>Dialogo offline + obiettivi</span></button>" +
          "</div></div>"
        : "") +
      "<div class='card'><div class='row-gap' style='justify-content:space-between;'>" +
      "<div><strong>Ripasso Flashcard Lampo</strong><div class='muted' style='font-size:0.82rem;'>" +
      dueCount + " schede pronte oggi</div></div>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnHomeSrs'>Ripassa ora</button>" +
      "</div></div>";

    if (rec) {
      el.querySelectorAll("[data-launch]").forEach((btn) => {
        btn.onclick = () => startPlay(rec, btn.getAttribute("data-launch"));
      });
    }
    const srsBtn = document.getElementById("btnHomeSrs");
    if (srsBtn) srsBtn.onclick = () => switchTab("srs");
  }

  function renderPath() {
    const el = document.getElementById("view-path");
    const pMap = getProgressMap();
    const levels = ["all", "A2", "A2+", "B1", "B1+", "B2"];
    const contexts = [{ id: "all", label: "Tutti" }].concat(curriculum.contexts || []);

    const lvlHtml = levels
      .map(
        (lv) =>
          "<button type='button' class='chip " + (filterLevel === lv ? "active" : "") +
          "' data-flvl='" + lv + "'>" + (lv === "all" ? "Tutti" : lv) + "</button>"
      )
      .join("");
    const ctxHtml = contexts
      .map(
        (c) =>
          "<button type='button' class='chip " + (filterCtx === c.id ? "active" : "") +
          "' data-fctx='" + esc(c.id) + "'>" + esc(c.label) + "</button>"
      )
      .join("");

    const filtered = (curriculum.units || []).filter((u) => {
      const okL = filterLevel === "all" || u.level === filterLevel;
      const okC = filterCtx === "all" || u.context === filterCtx;
      return okL && okC;
    });

    const cardsHtml = filtered
      .map((u) => {
        const prog = pMap.get(u.id);
        return (
          "<div class='card'>" +
          "<div class='row-gap' style='margin-bottom:6px;'>" +
          "<span class='pill pill-primary'>" + esc(u.level) + "</span>" +
          "<span class='pill'>" + esc(u.context_label) + "</span>" +
          (prog ? "<span class='pill pill-success'>" + prog.best_score + "%</span>" : "") +
          "</div>" +
          "<h3 style='margin:4px 0;font-size:1.02rem;'>" + esc(u.title) + "</h3>" +
          "<p class='muted' style='margin:0 0 10px;font-size:0.84rem;'>" + esc(u.subtitle) + "</p>" +
          "<div class='row-gap'>" +
          "<button type='button' class='btn btn-primary btn-xs' data-uplay='" + esc(u.id) + "' data-umode='full'>Completa</button>" +
          "<button type='button' class='btn btn-secondary btn-xs' data-uplay='" + esc(u.id) + "' data-umode='arcade'>Arcade</button>" +
          "<button type='button' class='btn btn-secondary btn-xs' data-uplay='" + esc(u.id) + "' data-umode='story'>Storia</button>" +
          "<button type='button' class='btn btn-secondary btn-xs' data-uplay='" + esc(u.id) + "' data-umode='mission'>Missione</button>" +
          "</div></div>"
        );
      })
      .join("");

    el.innerHTML =
      "<h2 style='margin:0 0 10px;font-size:1.25rem;'>Percorso (20 Unit\u00e0)</h2>" +
      "<div class='h-scroll'>" + lvlHtml + "</div>" +
      "<div class='h-scroll'>" + ctxHtml + "</div>" +
      cardsHtml;

    el.querySelectorAll("[data-flvl]").forEach((b) => {
      b.onclick = () => { filterLevel = b.getAttribute("data-flvl"); renderPath(); };
    });
    el.querySelectorAll("[data-fctx]").forEach((b) => {
      b.onclick = () => { filterCtx = b.getAttribute("data-fctx"); renderPath(); };
    });
    el.querySelectorAll("[data-uplay]").forEach((b) => {
      b.onclick = () => {
        const uid = b.getAttribute("data-uplay");
        const mode = b.getAttribute("data-umode");
        const unit = (curriculum.units || []).find((u) => u.id === uid);
        if (unit) startPlay(unit, mode);
      };
    });
  }

  function renderSrs() {
    const el = document.getElementById("view-srs");
    const due = getDueCards();
    const card = due[0] || null;
    const q = vocabQuery.trim().toLowerCase();
    const list = (dbState.srs_cards || []).filter((c) => {
      if (!q) return true;
      return (
        c.term.toLowerCase().includes(q) ||
        c.translation_it.toLowerCase().includes(q) ||
        (c.example_en || "").toLowerCase().includes(q)
      );
    });

    const cardHtml = card
      ? "<div class='flashcard'>" +
        "<div class='muted' style='font-size:0.78rem;margin-bottom:6px;'>Da ripassare: " + due.length + "</div>" +
        "<div class='flashcard-term'>" + esc(card.term) + "</div>" +
        "<div class='row-gap' style='justify-content:center;margin-bottom:10px;'>" +
        "<button type='button' class='btn btn-secondary btn-xs' id='btnSrsSay'>Ascolta</button>" +
        "<button type='button' class='btn btn-secondary btn-xs' id='btnSrsFlip'>" +
        (srsFlipped ? "Nascondi" : "Gira scheda") + "</button></div>" +
        (srsFlipped
          ? "<p style='margin:6px 0;'><strong>" + esc(card.translation_it) + "</strong></p>" +
            "<p class='muted' style='font-size:0.86rem;margin:0 0 10px;'><em>\"" + esc(card.example_en) + "\"</em></p>" +
            "<div class='row-gap' style='justify-content:center;'>" +
            "<button type='button' class='btn btn-danger btn-xs' data-sq='1'>Difficile</button>" +
            "<button type='button' class='btn btn-warning btn-xs' data-sq='3'>Bene</button>" +
            "<button type='button' class='btn btn-success btn-xs' data-sq='5'>Facile</button></div>"
          : "") +
        "</div>"
      : "<div class='feedback-banner ok'>Tutte le schede in scadenza sono completate per oggi!</div>";

    const listHtml = list
      .slice(0, 40)
      .map(
        (c) =>
          "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);'>" +
          "<div><strong>" + esc(c.term) + "</strong><div class='muted' style='font-size:0.8rem;'>" + esc(c.translation_it) + "</div></div>" +
          "<div class='row-gap-sm'>" +
          "<button type='button' class='btn btn-secondary btn-xs' data-say-term='" + esc(c.term) + "'>Audio</button>" +
          (c.source === "user"
            ? "<button type='button' class='btn btn-danger btn-xs' data-del-card='" + esc(c.id) + "'>X</button>"
            : "") +
          "</div></div>"
      )
      .join("");

    el.innerHTML =
      "<h2 style='margin:0 0 10px;font-size:1.25rem;'>Flashcards SRS</h2>" +
      "<div class='card'>" + cardHtml + "</div>" +
      "<div class='card'><h3 style='margin:0 0 10px;font-size:1rem;'>Nuova Espressione</h3>" +
      "<div class='field-group'><input id='liteNewTerm' type='text' placeholder='Espressione inglese (es. pull over)' /></div>" +
      "<div class='field-group'><input id='liteNewTrans' type='text' placeholder='Significato in italiano' /></div>" +
      "<button type='button' class='btn btn-primary btn-full' id='btnLiteAddVocab'>Salva nel mazzo</button></div>" +
      "<div class='card'><div class='field-group'><label>Archivio (" + list.length + ")</label>" +
      "<input id='liteVocabSearch' type='text' value='" + esc(vocabQuery) + "' placeholder='Cerca subito...' /></div>" +
      "<div id='liteVocabRows'>" + listHtml + "</div></div>";

    if (card) {
      document.getElementById("btnSrsSay").onclick = () => {
        Sfx.unlock();
        Speech.say(card.term + ". " + (card.example_en || ""));
      };
      document.getElementById("btnSrsFlip").onclick = () => {
        srsFlipped = !srsFlipped;
        renderSrs();
      };
      el.querySelectorAll("[data-sq]").forEach((btn) => {
        btn.onclick = () => {
          Sfx.unlock();
          reviewCard(card.id, Number(btn.getAttribute("data-sq")));
          srsFlipped = false;
          Sfx.good();
          renderSrs();
        };
      });
    }

    document.getElementById("btnLiteAddVocab").onclick = () => {
      const term = document.getElementById("liteNewTerm").value.trim();
      const trans = document.getElementById("liteNewTrans").value.trim();
      if (!term || !trans) {
        toast("Inserisci espressione e traduzione.");
        return;
      }
      dbState.srs_cards.unshift({
        id: "usr_" + Math.random().toString(16).slice(2, 12),
        lesson_id: "personal",
        term,
        translation_it: trans,
        example_en: "",
        note_it: "",
        ease_factor: 2.5,
        interval_days: 0,
        repetitions: 0,
        next_review: todayStr(),
        last_review: null,
        source: "user"
      });
      saveState();
      toast("Scheda aggiunta!");
      renderSrs();
    };

    const bindListEvents = () => {
      el.querySelectorAll("[data-say-term]").forEach((b) => {
        b.onclick = () => Speech.say(b.getAttribute("data-say-term"));
      });
      el.querySelectorAll("[data-del-card]").forEach((b) => {
        b.onclick = () => {
          const cid = b.getAttribute("data-del-card");
          dbState.srs_cards = dbState.srs_cards.filter((c) => c.id !== cid);
          saveState();
          toast("Scheda rimossa.");
          renderSrs();
        };
      });
    };

    const searchInp = document.getElementById("liteVocabSearch");
    searchInp.oninput = () => {
      vocabQuery = searchInp.value;
      const ql = vocabQuery.trim().toLowerCase();
      const filtered = (dbState.srs_cards || []).filter(
        (c) => !ql || c.term.toLowerCase().includes(ql) || c.translation_it.toLowerCase().includes(ql)
      );
      const rowsEl = document.getElementById("liteVocabRows");
      if (rowsEl) {
        rowsEl.innerHTML = filtered
          .slice(0, 40)
          .map(
            (c) =>
              "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--border);'>" +
              "<div><strong>" + esc(c.term) + "</strong><div class='muted' style='font-size:0.8rem;'>" + esc(c.translation_it) + "</div></div>" +
              "<div class='row-gap-sm'>" +
              "<button type='button' class='btn btn-secondary btn-xs' data-say-term='" + esc(c.term) + "'>Audio</button>" +
              (c.source === "user"
                ? "<button type='button' class='btn btn-danger btn-xs' data-del-card='" + esc(c.id) + "'>X</button>"
                : "") +
              "</div></div>"
          )
          .join("");
        bindListEvents();
      }
    };
    bindListEvents();
  }

  function renderSettings() {
    const el = document.getElementById("view-settings");
    const s = dbState.settings;
    const swActive = "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);

    el.innerHTML =
      "<h2 style='margin:0 0 10px;font-size:1.25rem;'>Opzioni &amp; Sync PC</h2>" +
      "<div class='card'>" +
      "<div class='field-group'><label>Obiettivo giornaliero (minuti)</label>" +
      "<input id='optGoal' type='number' min='3' max='60' value='" + esc(s.daily_goal_minutes) + "' /></div>" +
      "<div class='field-group'><label>Accento audio iOS</label><select id='optAccent'>" +
      "<option value='en-US' " + (s.accent === "en-US" ? "selected" : "") + ">Inglese Americano (en-US)</option>" +
      "<option value='en-GB' " + (s.accent === "en-GB" ? "selected" : "") + ">Inglese Britannico (en-GB)</option></select></div>" +
      "<div class='field-group'><label>Velocit\u00e0 voce</label><select id='optSpeed'>" +
      "<option value='0.85' " + (s.default_speed === "0.85" ? "selected" : "") + ">0.85x (Chiara)</option>" +
      "<option value='0.95' " + (s.default_speed === "0.95" ? "selected" : "") + ">0.95x (Naturale)</option>" +
      "<option value='1.1' " + (s.default_speed === "1.1" ? "selected" : "") + ">1.1x (Veloce)</option></select></div>" +
      "<div class='field-group'><label>Tema</label><select id='optTheme'>" +
      "<option value='auto' " + (s.theme === "auto" ? "selected" : "") + ">Automatico iOS</option>" +
      "<option value='light' " + (s.theme === "light" ? "selected" : "") + ">Chiaro</option>" +
      "<option value='dark' " + (s.theme === "dark" ? "selected" : "") + ">Scuro</option></select></div>" +
      "<div class='field-group'><label>Effetti sonori Web Audio</label><select id='optSfx'>" +
      "<option value='true' " + (s.sfx_enabled !== "false" ? "selected" : "") + ">Attivi</option>" +
      "<option value='false' " + (s.sfx_enabled === "false" ? "selected" : "") + ">Disattivati</option></select></div>" +
      "<button type='button' class='btn btn-primary btn-full' id='btnOptSave'>Salva Preferenze</button></div>" +
      "<div class='card'><h3 style='margin:0 0 8px;font-size:1rem;'>Sincronizza con Versione PC</h3>" +
      "<p class='muted' style='margin:0 0 10px;font-size:0.84rem;'>Il backup JSON usa lo stesso identico formato del server PC per trasferire XP, streak e schede SRS.</p>" +
      "<div class='row-gap'>" +
      "<button type='button' class='btn btn-secondary' id='btnLiteExport' style='flex:1;'>Esporta JSON (per PC)</button>" +
      "<label class='btn btn-secondary' style='flex:1;margin:0;'>Importa JSON (da PC)<input id='liteImportFile' type='file' accept='.json' class='hidden' /></label>" +
      "</div></div>" +
      "<div class='card'><h3 style='margin:0 0 6px;font-size:1rem;'>Installa su iPhone 17 (Offline)</h3>" +
      "<p class='muted' style='margin:0 0 8px;font-size:0.82rem;'>Stato cache offline: <strong>" + (swActive ? "Pronta" : "Attiva al prossimo reload HTTPS") + "</strong></p>" +
      "<ol style='margin:0;padding-left:18px;font-size:0.84rem;'>" +
      "<li>Apri questo link HTTPS in <strong>Safari</strong> su iPhone 17.</li>" +
      "<li>Tocca l'icona <strong>Condividi</strong> in basso.</li>" +
      "<li>Scegli <strong>Aggiungi a schermata Home</strong>.</li></ol></div>";

    document.getElementById("btnOptSave").onclick = () => {
      dbState.settings.daily_goal_minutes = document.getElementById("optGoal").value || "10";
      dbState.settings.accent = document.getElementById("optAccent").value;
      dbState.settings.default_speed = document.getElementById("optSpeed").value;
      dbState.settings.theme = document.getElementById("optTheme").value;
      dbState.settings.sfx_enabled = document.getElementById("optSfx").value;
      saveState();
      applyTheme(dbState.settings.theme);
      toast("Preferenze salvate!");
    };

    document.getElementById("btnLiteExport").onclick = () => {
      const payload = buildExportPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "english_coach_backup_" + todayStr() + ".json";
      a.click();
      URL.revokeObjectURL(url);
      toast("Backup JSON scaricato!");
    };

    document.getElementById("liteImportFile").onchange = async (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const cnt = importBackupPayload(parsed);
        toast("Importate " + cnt + " sessioni!");
        renderSettings();
      } catch (err) {
        toast(err.message);
      }
    };
  }

  // Interactive Play Overlay
  function buildArcadeCards(unit) {
    const arcade = unit.arcade || {};
    const builders = (arcade.sentence_builders || []).map((b) => {
      const words = String(b.target_en || "").trim().split(/\s+/).filter(Boolean);
      const bank = shuffle(words.concat(b.distractors || [])).map((w, idx) => ({ idx, word: w }));
      return { kind: "builder", data: b, bank, selectedIdxs: [], checked: false, isCorrect: false };
    });
    const picks = (arcade.audio_picks || []).map((a) => ({
      kind: "audio",
      data: a,
      chosenIdx: null,
      checked: false,
      isCorrect: false
    }));
    const mixed = [];
    const maxLen = Math.max(builders.length, picks.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (builders[i]) mixed.push(builders[i]);
      if (picks[i]) mixed.push(picks[i]);
    }
    return mixed;
  }

  function startPlay(unit, mode) {
    Sfx.unlock();
    const vocab = (unit.vocab || []).slice(0, 5);
    const mission = unit.live_mission || {
      character_name: "Coach",
      character_role: "Local friend",
      setting_it: "Free offline chat",
      opening_line_en: "Hey there! Ready to chat?",
      goals: [],
      starter_chips: [],
      fallback_turns: []
    };
    const steps = mode === "full" ? ["arcade", "story", "mission"] : [mode];

    play = {
      unit,
      mode,
      steps,
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      arcadePhase: "match",
      vocab,
      matchLeft: shuffle(vocab.map((v) => ({ id: v.id, text: v.term }))),
      matchRight: shuffle(vocab.map((v) => ({ id: v.id, text: v.translation_it }))),
      selLeft: null,
      selRight: null,
      matchedIds: new Set(),
      matchMistakes: 0,
      arcadeCards: buildArcadeCards(unit),
      arcadeIdx: 0,
      storyIdx: 0,
      storyHideText: false,
      storyFeed: [],
      storyChoice: null,
      storyScores: [],
      missionHistory: [{ role: "assistant", text: mission.opening_line_en }],
      completedGoals: [],
      missionTip: "",
      missionUserTurns: 0,
      missionTurnScores: [],
      result: null
    };

    document.getElementById("playTitle").textContent = unit.title;
    document.getElementById("playSub").textContent = unit.level + " \u00b7 " + unit.context_label;
    document.getElementById("playOverlay").classList.remove("hidden");
    window.clearInterval(playTimer);
    playTimer = window.setInterval(() => {
      if (play && !play.result) {
        play.elapsed += 1;
      }
    }, 1000);
    renderPlay();
  }

  function closePlay() {
    Speech.stop();
    window.clearInterval(playTimer);
    playTimer = null;
    play = null;
    document.getElementById("playOverlay").classList.add("hidden");
    renderCurrentTab();
  }

  function addPlayCombo(ok) {
    if (!play) return;
    if (ok) {
      play.combo += 1;
      play.maxCombo = Math.max(play.maxCombo, play.combo);
      play.liveXp += 5 + Math.min(8, play.combo);
      Sfx.good();
    } else {
      play.combo = 0;
      Sfx.bad();
    }
    updatePlayHud();
  }

  function updatePlayHud() {
    if (!play) return;
    document.getElementById("playCombo").textContent = "x" + play.combo;
    document.getElementById("playXp").textContent = "+" + play.liveXp;
    document.getElementById("btnPlaySfx").textContent = dbState.settings.sfx_enabled !== "false" ? "Audio ON" : "Audio OFF";
    let pct = 100;
    if (!play.result) {
      const cur = play.steps[play.stepIdx];
      let sub = 0;
      if (cur === "arcade") {
        if (play.arcadePhase === "match") sub = play.matchedIds.size / Math.max(1, play.matchLeft.length) * 0.4;
        else sub = 0.4 + (play.arcadeIdx / Math.max(1, play.arcadeCards.length)) * 0.6;
      } else if (cur === "story") {
        sub = play.storyIdx / Math.max(1, (play.unit.interactive_story.scenes || []).length);
      } else if (cur === "mission") {
        sub = play.completedGoals.length / Math.max(1, (play.unit.live_mission.goals || []).length);
      }
      pct = Math.round(((play.stepIdx + sub) / play.steps.length) * 100);
    }
    document.getElementById("playProgressFill").style.width = Math.max(5, Math.min(100, pct)) + "%";
  }

  function advancePlayAct() {
    if (!play) return;
    Speech.stop();
    if (play.stepIdx < play.steps.length - 1) {
      play.stepIdx += 1;
      renderPlay();
    } else {
      finishPlaySession();
    }
  }

  function finishPlaySession() {
    const builders = play.arcadeCards.filter((c) => c.kind === "builder");
    const picks = play.arcadeCards.filter((c) => c.kind === "audio");
    const bScore = builders.length ? Math.round((builders.filter((c) => c.isCorrect).length / builders.length) * 100) : 80;
    const aScore = picks.length ? Math.round((picks.filter((c) => c.isCorrect).length / picks.length) * 100) : 80;
    const matchScore = Math.max(45, 100 - play.matchMistakes * 12);
    const storyAvg = play.storyScores.length
      ? Math.round(play.storyScores.reduce((a, b) => a + b, 0) / play.storyScores.length)
      : 78;
    const goals = (play.unit.live_mission.goals || []);
    const goalPct = goals.length ? Math.round((play.completedGoals.length / goals.length) * 100) : 75;
    const turnAvg = play.missionTurnScores.length
      ? Math.round(play.missionTurnScores.reduce((a, b) => a + b, 0) / play.missionTurnScores.length)
      : 72;

    const scores = {
      listening: Math.round((aScore + storyAvg) / 2),
      reading: Math.round((matchScore + storyAvg) / 2),
      writing: bScore,
      speaking: Math.round((goalPct + turnAvg) / 2)
    };
    play.result = recordCompletedSession(play.unit.id, play.mode, play.elapsed, scores);
    Sfx.fanfare();
    renderPlay();
  }

  function renderPlay() {
    if (!play) return;
    updatePlayHud();
    const el = document.getElementById("playBody");
    if (play.result) {
      el.innerHTML =
        "<div class='card' style='text-align:center;'>" +
        "<span class='pill pill-success'>Completato!</span>" +
        "<h2 style='margin:10px 0 6px;'>Ottimo lavoro!</h2>" +
        "<p class='muted'>Combo max: <strong>x" + play.maxCombo + "</strong> &middot; +" + play.result.xp_earned +
        " XP &middot; Media <strong>" + play.result.average_score + "%</strong></p>" +
        "<button type='button' class='btn btn-primary btn-full' id='btnPlayDone'>Torna alla Home</button></div>";
      document.getElementById("btnPlayDone").onclick = closePlay;
      return;
    }

    const act = play.steps[play.stepIdx];
    if (act === "arcade") renderPlayArcade(el);
    else if (act === "story") renderPlayStory(el);
    else renderPlayMission(el);
  }

  function renderPlayArcade(el) {
    if (play.arcadePhase === "match") {
      const done = play.matchedIds.size >= play.matchLeft.length;
      const lHtml = play.matchLeft
        .map((m) => {
          const matched = play.matchedIds.has(m.id);
          const sel = play.selLeft === m.id;
          return "<button type='button' class='match-card " + (matched ? "matched " : "") + (sel ? "selected" : "") + "' data-ml='" + esc(m.id) + "' " + (matched ? "disabled" : "") + ">" + esc(m.text) + "</button>";
        })
        .join("");
      const rHtml = play.matchRight
        .map((m) => {
          const matched = play.matchedIds.has(m.id);
          const sel = play.selRight === m.id;
          return "<button type='button' class='match-card " + (matched ? "matched " : "") + (sel ? "selected" : "") + "' data-mr='" + esc(m.id) + "' " + (matched ? "disabled" : "") + ">" + esc(m.text) + "</button>";
        })
        .join("");

      el.innerHTML =
        "<div class='card'>" +
        "<div class='row-gap' style='justify-content:space-between;'>" +
        "<span class='pill pill-primary'>Speed Match</span>" +
        "<span class='muted'>" + play.matchedIds.size + " / " + play.matchLeft.length + "</span></div>" +
        "<div class='match-grid'><div class='match-col'>" + lHtml + "</div><div class='match-col'>" + rHtml + "</div></div>" +
        (done ? "<button type='button' class='btn btn-primary btn-full' id='btnGoCards'>Prossima sfida &rarr;</button>" : "") +
        "</div>";

      const checkPair = () => {
        if (!play.selLeft || !play.selRight) return;
        if (play.selLeft === play.selRight) {
          const hit = play.selLeft;
          play.matchedIds.add(hit);
          reviewCard(hit, 5);
          play.selLeft = null;
          play.selRight = null;
          addPlayCombo(true);
          const obj = play.matchLeft.find((x) => x.id === hit);
          if (obj) Speech.say(obj.text);
          if (play.matchedIds.size >= play.matchLeft.length) Sfx.fanfare();
          renderPlayArcade(el);
        } else {
          const bl = el.querySelector("[data-ml='" + play.selLeft + "']");
          const br = el.querySelector("[data-mr='" + play.selRight + "']");
          play.matchMistakes += 1;
          play.selLeft = null;
          play.selRight = null;
          addPlayCombo(false);
          if (bl) bl.classList.add("shake-err");
          if (br) br.classList.add("shake-err");
          window.setTimeout(() => {
            if (play && !play.result && play.arcadePhase === "match") renderPlayArcade(el);
          }, 280);
        }
      };

      el.querySelectorAll("[data-ml]").forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute("data-ml");
          play.selLeft = play.selLeft === id ? null : id;
          if (play.selLeft && !play.selRight) {
            const obj = play.matchLeft.find((x) => x.id === id);
            if (obj) Speech.say(obj.text);
          }
          if (play.selLeft && play.selRight) checkPair();
          else renderPlayArcade(el);
        };
      });
      el.querySelectorAll("[data-mr]").forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute("data-mr");
          play.selRight = play.selRight === id ? null : id;
          if (play.selLeft && play.selRight) checkPair();
          else renderPlayArcade(el);
        };
      });
      const goBtn = document.getElementById("btnGoCards");
      if (goBtn) {
        goBtn.onclick = () => {
          play.arcadePhase = "cards";
          play.arcadeIdx = 0;
          renderPlay();
        };
      }
      return;
    }

    if (play.arcadeIdx >= play.arcadeCards.length) {
      advancePlayAct();
      return;
    }

    const card = play.arcadeCards[play.arcadeIdx];
    if (card.kind === "builder") {
      const b = card.data;
      const used = new Set(card.selectedIdxs);
      const tray = card.selectedIdxs.length
        ? card.selectedIdxs
            .map((bi, pos) => "<button type='button' class='word-tile in-tray' data-tp='" + pos + "' " + (card.checked ? "disabled" : "") + ">" + esc(card.bank[bi].word) + "</button>")
            .join("")
        : "<span class='muted'>Tocca le parole nell'ordine giusto...</span>";
      const bank = card.bank
        .map((t) => "<button type='button' class='word-tile " + (used.has(t.idx) ? "used" : "") + "' data-bi='" + t.idx + "' " + (used.has(t.idx) || card.checked ? "disabled" : "") + ">" + esc(t.word) + "</button>")
        .join("");

      el.innerHTML =
        "<div class='card'>" +
        "<div class='row-gap' style='justify-content:space-between;'><span class='pill pill-primary'>Componi la frase</span><span class='muted'>" + (play.arcadeIdx + 1) + "/" + play.arcadeCards.length + "</span></div>" +
        "<h3 style='margin:8px 0 4px;'>\"" + esc(b.prompt_it) + "\"</h3>" +
        "<p class='muted' style='margin:0;font-size:0.82rem;'>" + esc(b.hint_it) + "</p>" +
        "<div class='tile-tray'>" + tray + "</div>" +
        "<div class='tile-bank'>" + bank + "</div>" +
        (card.checked
          ? "<div class='feedback-banner " + (card.isCorrect ? "ok" : "bad") + "'><strong>" + (card.isCorrect ? "Perfetto!" : "Frase corretta:") + "</strong><div>" + esc(b.target_en) + "</div></div>" +
            "<button type='button' class='btn btn-primary btn-full' id='btnNextCard'>Continua &rarr;</button>"
          : "<div class='row-gap'><button type='button' class='btn btn-secondary' id='btnClearT'>Svuota</button>" +
            "<button type='button' class='btn btn-primary' style='flex:1;' id='btnCheckT' " + (card.selectedIdxs.length ? "" : "disabled") + ">Controlla</button></div>") +
        "</div>";

      el.querySelectorAll("[data-bi]").forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.getAttribute("data-bi"));
          if (!used.has(i)) { card.selectedIdxs.push(i); renderPlayArcade(el); }
        };
      });
      el.querySelectorAll("[data-tp]").forEach((btn) => {
        btn.onclick = () => {
          card.selectedIdxs.splice(Number(btn.getAttribute("data-tp")), 1);
          renderPlayArcade(el);
        };
      });
      const clr = document.getElementById("btnClearT");
      if (clr) clr.onclick = () => { card.selectedIdxs = []; renderPlayArcade(el); };
      const chk = document.getElementById("btnCheckT");
      if (chk) {
        chk.onclick = () => {
          const built = card.selectedIdxs.map((i) => card.bank[i].word).join(" ");
          card.isCorrect = normSentence(built) === normSentence(b.target_en);
          card.checked = true;
          addPlayCombo(card.isCorrect);
          Speech.say(b.target_en);
          renderPlayArcade(el);
        };
      }
      const nxt = document.getElementById("btnNextCard");
      if (nxt) nxt.onclick = () => { play.arcadeIdx += 1; renderPlay(); };
    } else {
      const a = card.data;
      const opts = (a.options || [])
        .map((o, oi) => {
          let cls = "quiz-opt";
          if (card.checked) {
            if (oi === a.answer_index) cls += " correct";
            else if (card.chosenIdx === oi) cls += " wrong";
          }
          return "<button type='button' class='" + cls + "' data-ap='" + oi + "' " + (card.checked ? "disabled" : "") + ">" + esc(o) + "</button>";
        })
        .join("");
      el.innerHTML =
        "<div class='card'>" +
        "<div class='row-gap' style='justify-content:space-between;'><span class='pill pill-primary'>Ascolto Lampo</span><span class='muted'>" + (play.arcadeIdx + 1) + "/" + play.arcadeCards.length + "</span></div>" +
        "<h3 style='margin:8px 0;'>" + esc(a.prompt_it) + "</h3>" +
        "<button type='button' class='btn btn-primary btn-full' id='btnHearPick' style='margin-bottom:10px;'>Ascolta la frase</button>" +
        "<div class='quiz-options'>" + opts + "</div>" +
        (card.checked
          ? "<div class='feedback-banner " + (card.isCorrect ? "ok" : "bad") + "'><strong>" + (card.isCorrect ? "Esatto!" : "Quasi!") + "</strong> <em>\"" + esc(a.audio_en) + "\"</em><div class='muted' style='font-size:0.82rem;margin-top:4px;'>" + esc(a.explanation_it) + "</div></div>" +
            "<button type='button' class='btn btn-primary btn-full' id='btnNextCard'>Continua &rarr;</button>"
          : "") +
        "</div>";
      document.getElementById("btnHearPick").onclick = () => Speech.say(a.audio_en);
      el.querySelectorAll("[data-ap]").forEach((btn) => {
        btn.onclick = () => {
          card.chosenIdx = Number(btn.getAttribute("data-ap"));
          card.isCorrect = card.chosenIdx === a.answer_index;
          card.checked = true;
          addPlayCombo(card.isCorrect);
          renderPlayArcade(el);
        };
      });
      const nxt = document.getElementById("btnNextCard");
      if (nxt) nxt.onclick = () => { play.arcadeIdx += 1; renderPlay(); };
    }
  }

  function renderPlayStory(el) {
    const story = play.unit.interactive_story;
    const scenes = story.scenes || [];
    if (play.storyIdx >= scenes.length) {
      advancePlayAct();
      return;
    }
    const sc = scenes[play.storyIdx];
    const feedHtml = play.storyFeed
      .map((m) => "<div class='chat-bubble " + (m.role === "user" ? "user" : "ai") + "'>" + esc(m.text) + "</div>")
      .join("");
    const curBubble = !play.storyChoice
      ? "<div class='chat-bubble ai'><strong>" + esc(story.partner_name) + ":</strong> " +
        (play.storyHideText ? "<em>(Solo audio: premi Ascolta)</em>" : esc(sc.partner_line)) + "</div>"
      : "";

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:6px;'>" +
      "<span class='pill pill-primary'>Storia " + (play.storyIdx + 1) + " / " + scenes.length + "</span>" +
      "<div class='row-gap-sm'>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnStHear'>Ascolta</button>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnStToggle'>" + (play.storyHideText ? "Mostra testo" : "Solo audio") + "</button></div></div>" +
      "<div class='chat-feed' id='liteStoryFeed'>" + feedHtml + curBubble + "</div>" +
      (!play.storyChoice
        ? "<div class='quiz-options'>" +
          (sc.choices || []).map((c, idx) => "<button type='button' class='quiz-opt' data-sc='" + idx + "'>" + esc(c.text_en) + "</button>").join("") +
          "</div>"
        : "<div class='feedback-banner " + (play.storyChoice.quality === "awkward" ? "bad" : "ok") + "'><strong>" +
          (play.storyChoice.quality === "best" ? "Scelta Top!" : (play.storyChoice.quality === "ok" ? "Funziona!" : "Un po' rigida!")) +
          "</strong> " + esc(play.storyChoice.feedback_it) + "</div>" +
          "<button type='button' class='btn btn-primary btn-full' id='btnStNext'>" +
          (play.storyIdx < scenes.length - 1 ? "Scena successiva &rarr;" : "Avanti &rarr;") + "</button>") +
      "</div>";

    const sf = document.getElementById("liteStoryFeed");
    if (sf) sf.scrollTop = sf.scrollHeight;
    document.getElementById("btnStHear").onclick = () => Speech.say(sc.partner_line);
    document.getElementById("btnStToggle").onclick = () => {
      play.storyHideText = !play.storyHideText;
      renderPlayStory(el);
    };
    el.querySelectorAll("[data-sc]").forEach((btn) => {
      btn.onclick = () => {
        const ch = sc.choices[Number(btn.getAttribute("data-sc"))];
        play.storyChoice = ch;
        play.storyFeed.push({ role: "ai", text: story.partner_name + ": " + sc.partner_line });
        play.storyFeed.push({ role: "user", text: ch.text_en });
        play.storyFeed.push({ role: "ai", text: story.partner_name + ": " + ch.reaction_en });
        play.storyScores.push(ch.quality === "best" ? 100 : (ch.quality === "ok" ? 75 : 45));
        addPlayCombo(ch.quality !== "awkward");
        Speech.say(ch.reaction_en);
        renderPlayStory(el);
      };
    });
    const nxt = document.getElementById("btnStNext");
    if (nxt) nxt.onclick = () => { play.storyIdx += 1; play.storyChoice = null; renderPlay(); };
  }

  function evaluateOfflineMissionTurn(mission, userMsg) {
    const goals = mission.goals || [];
    const turns = mission.fallback_turns || [];
    const lower = userMsg.toLowerCase();
    const words = userMsg.trim().split(/\s+/).filter(Boolean);
    let hitGoal = null;
    for (let i = 0; i < goals.length; i += 1) {
      const g = goals[i];
      if (play.completedGoals.includes(g.id)) continue;
      const kws = (turns[i] && turns[i].keywords) || [];
      if (kws.some((k) => lower.includes(String(k).toLowerCase())) || (words.length >= 4 && !hitGoal && i === play.completedGoals.length)) {
        hitGoal = g.id;
        play.completedGoals.push(g.id);
        break;
      }
    }
    const tIdx = Math.min(play.missionUserTurns, Math.max(0, turns.length - 1));
    const turn = turns[tIdx] || {};
    play.missionUserTurns += 1;
    play.missionTurnScores.push(hitGoal ? 85 : 65);
    return {
      reply: turn.partner_reply_en || "Awesome! Tell me a bit more.",
      tip: turn.hint_it || "Usa una delle risposte suggerite qui sotto.",
      gained: Boolean(hitGoal)
    };
  }

  function renderPlayMission(el) {
    const m = play.unit.live_mission;
    const goals = m.goals || [];
    const allDone = goals.length > 0 && play.completedGoals.length >= goals.length;
    const goalsHtml = goals
      .map((g) => {
        const done = play.completedGoals.includes(g.id);
        return "<div class='goal-pill " + (done ? "done" : "") + "'>" + (done ? "\u2713 " : "\u25cb ") + esc(g.label_it) + "</div>";
      })
      .join("");
    const chatHtml = play.missionHistory
      .map(
        (msg, idx) =>
          "<div class='chat-bubble " + (msg.role === "user" ? "user" : "ai") + "'>" +
          (msg.role === "assistant"
            ? "<strong>" + esc(m.character_name) + ":</strong> " + esc(msg.text) +
              " <button type='button' class='btn btn-secondary btn-xs' style='min-height:28px;padding:2px 8px;margin-left:4px;' data-ms='" + idx + "'>Audio</button>"
            : esc(msg.text)) +
          "</div>"
      )
      .join("");
    const chipsHtml = (m.starter_chips || [])
      .map((c) => "<button type='button' class='chip' data-mc='" + esc(c) + "'>" + esc(c) + "</button>")
      .join("");

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;'>" +
      "<span class='pill pill-primary'>Missione Offline &middot; " + esc(m.character_name) + "</span>" +
      "<span class='pill'>" + play.completedGoals.length + "/" + goals.length + " obiettivi</span></div>" +
      "<p class='muted' style='margin:6px 0;font-size:0.82rem;'>" + esc(m.setting_it) + "</p>" +
      "<div class='goal-list'>" + goalsHtml + "</div>" +
      "<div class='chat-feed' id='liteMissionFeed'>" + chatHtml + "</div>" +
      "<div class='h-scroll'>" + chipsHtml + "</div>" +
      "<div class='row-gap'>" +
      "<input id='liteMissionInput' type='text' style='flex:1;' placeholder='Scrivi o usa dettatura iPhone...' />" +
      "<button type='button' class='btn btn-primary' id='btnLiteSend'>Invia</button></div>" +
      (play.missionTip ? "<div class='feedback-banner ok' style='margin-top:8px;'><strong>Tip:</strong> " + esc(play.missionTip) + "</div>" : "") +
      "<button type='button' class='btn " + (allDone || play.missionUserTurns >= 2 ? "btn-success" : "btn-secondary") + " btn-full' id='btnLiteFinish' style='margin-top:12px;'>" +
      (allDone ? "Missione compiuta! Incassa XP" : "Completa &amp; Incassa XP") + "</button></div>";

    const mf = document.getElementById("liteMissionFeed");
    if (mf) mf.scrollTop = mf.scrollHeight;
    el.querySelectorAll("[data-ms]").forEach((b) => {
      b.onclick = () => {
        const msg = play.missionHistory[Number(b.getAttribute("data-ms"))];
        if (msg) Speech.say(msg.text);
      };
    });
    el.querySelectorAll("[data-mc]").forEach((b) => {
      b.onclick = () => {
        const inp = document.getElementById("liteMissionInput");
        if (inp) { inp.value = b.getAttribute("data-mc"); inp.focus(); }
      };
    });

    const send = () => {
      const inp = document.getElementById("liteMissionInput");
      const txt = (inp ? inp.value : "").trim();
      if (!txt) return;
      play.missionHistory.push({ role: "user", text: txt });
      const res = evaluateOfflineMissionTurn(m, txt);
      play.missionHistory.push({ role: "assistant", text: res.reply });
      play.missionTip = res.tip;
      addPlayCombo(res.gained);
      if (goals.length && play.completedGoals.length >= goals.length) Sfx.fanfare();
      Speech.say(res.reply);
      renderPlayMission(el);
    };

    document.getElementById("btnLiteSend").onclick = send;
    document.getElementById("liteMissionInput").onkeydown = (e) => {
      if (e.key === "Enter") send();
    };
    document.getElementById("btnLiteFinish").onclick = finishPlaySession;
  }

  async function init() {
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.onclick = () => switchTab(b.getAttribute("data-tab"));
    });
    document.getElementById("btnClosePlay").onclick = closePlay;
    document.getElementById("btnPlaySfx").onclick = () => {
      dbState.settings.sfx_enabled = dbState.settings.sfx_enabled === "false" ? "true" : "false";
      saveState();
      updatePlayHud();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    try {
      const res = await fetch("./curriculum.json");
      curriculum = await res.json();
    } catch (_e) {
      toast("Errore caricamento curriculum.");
    }
    loadOrSeedState();
    applyTheme(dbState.settings.theme);
    updateHeader();
    renderCurrentTab();
  }

  window.addEventListener("DOMContentLoaded", init);
  return { switchTab };
})();
