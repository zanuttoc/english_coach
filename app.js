const LiteApp = (() => {
  const STORAGE_KEY = "english_coach_lite_v1";
  const AI_LOCAL_KEY = "english_coach_ai_endpoint_local_v1";
  const APP_BUILD_KEY = "english_coach_app_build_v1";
  const FUTURE_DAYS = 3650;
  let appVersionInfo = { version: "2.1.0", build: "" };
  let swRegistration = null;
  let reloadingForUpdate = false;

  const DEFAULT_SETTINGS = {
    daily_goal_minutes: "10",
    accent: "en-US",
    default_speed: "0.95",
    theme: "dark",
    sfx_enabled: "true",
    nova_skin: "cyber"
  };

  let curriculum = { contexts: [], units: [] };
  let dbState = null;
  let activeTab = "home";
  let pathSubTab = "units"; // "units" | "grammar"
  let expandedGrammarId = null;
  let filterLevel = "all";
  let filterCtx = "all";
  let srsFlipped = false;
  let srsFilter = "all";
  let vocabQuery = "";

  // Daily AI News state
  let dailyNews = null;
  let newsLoading = false;
  let selectedNewsId = null;
  let showNewsIt = false;
  let translatingNews = false;
  let curatedOffset = 0;

  // Tap-to-translate popover state
  let tappedWord = null; // { word, it, loading, context }

  // Interactive play overlay state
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
    el._tid = window.setTimeout(() => el.classList.add("hidden"), 3000);
  }

  function applyTheme(themePref) {
    let resolved = themePref;
    if (!resolved || resolved === "auto") {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      resolved = prefersDark ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", resolved === "dark" ? "dark" : "light");
    const metaTheme = document.querySelector("meta[name='theme-color']");
    if (metaTheme) metaTheme.setAttribute("content", resolved === "dark" ? "#070b18" : "#f1f5ff");
  }

  function getTotalXp() {
    return (dbState && dbState.session_logs || []).reduce((s, r) => s + Number(r.xp_earned || 0), 0);
  }

  function getRankTitle(xp) {
    if (xp >= 1500) return "AI Fluency Master";
    if (xp >= 800) return "Prompt Polyglot";
    if (xp >= 350) return "Neural Explorer";
    if (xp >= 100) return "Rising Speaker";
    return "Nova Apprentice";
  }

  function loadAiConfig() {
    try {
      return JSON.parse(window.localStorage.getItem(AI_LOCAL_KEY) || "{}") || {};
    } catch (_e) {
      return {};
    }
  }

  function saveAiConfig(cfg) {
    try {
      window.localStorage.setItem(AI_LOCAL_KEY, JSON.stringify(cfg || {}));
    } catch (_e) {
      // ignore
    }
  }

  // Web Audio SFX
  const Sfx = (() => {
    let ctx = null;
    function getCtx() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        try { ctx = new AC(); } catch (_e) { return null; }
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
        // ignore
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

  // Native Speech Synthesis synced with Nova Mascot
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
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      if (typeof Mascot !== "undefined") Mascot.setSpeaking(false);
    }

    function say(text, rateOverride) {
      if (!("speechSynthesis" in window) || !text) return;
      if (typeof CoachFeatures !== "undefined") CoachFeatures.PodcastPlayer.stop();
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
      u.onstart = () => { if (typeof Mascot !== "undefined") Mascot.setSpeaking(true); };
      u.onend = () => { if (typeof Mascot !== "undefined") Mascot.setSpeaking(false); };
      u.onerror = () => { if (typeof Mascot !== "undefined") Mascot.setSpeaking(false); };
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
      session_logs: Array.isArray(base.session_logs) ? base.session_logs : [],
      mistakes: Array.isArray(base.mistakes) ? base.mistakes : [],
      stats_mistake_clears: Number(base.stats_mistake_clears || 0),
      stats_podcast_used: Boolean(base.stats_podcast_used)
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
    if (typeof Mascot !== "undefined") {
      Mascot.setSkin(dbState.settings.nova_skin || "cyber");
    }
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

  // #9 Mistake Lab recorder
  function recordMistake(item) {
    if (!item || !item.question_en || !Array.isArray(item.options_en)) return;
    const key = item.question_en.slice(0, 60).toLowerCase();
    if ((dbState.mistakes || []).some((m) => (m.question_en || "").slice(0, 60).toLowerCase() === key)) return;
    dbState.mistakes.unshift({
      id: "mk_" + Math.random().toString(16).slice(2, 10),
      question_en: item.question_en,
      question_it: item.question_it || "",
      options_en: item.options_en,
      options_it: item.options_it || [],
      answer_index: item.answer_index,
      explanation_en: item.explanation_en || "",
      explanation_it: item.explanation_it || "",
      source: item.source || "Quiz"
    });
    if (dbState.mistakes.length > 30) dbState.mistakes = dbState.mistakes.slice(0, 30);
    saveState();
  }

  function removeMistake(mistakeId) {
    dbState.mistakes = (dbState.mistakes || []).filter((m) => m.id !== mistakeId);
    dbState.stats_mistake_clears = Number(dbState.stats_mistake_clears || 0) + 1;
    saveState();
  }

  function isVocabSaved(term) {
    const low = String(term || "").trim().toLowerCase();
    return (dbState.srs_cards || []).some((c) => c.term.toLowerCase() === low);
  }

  function saveNewsVocabToSrs(v, articleTitle) {
    if (!v || !v.term) return false;
    if (isVocabSaved(v.term)) return false;
    dbState.srs_cards.unshift({
      id: "news_" + Math.random().toString(16).slice(2, 12),
      lesson_id: "ai_news",
      term: v.term,
      translation_it: v.translation_it || "(traduzione da completare)",
      example_en: v.example_en || "",
      note_it: (v.note_it || "") + (articleTitle ? ` · Da AI News: ${articleTitle.slice(0, 42)}` : ""),
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
      next_review: todayStr(),
      last_review: null,
      source: "ai_news"
    });
    saveState();
    return true;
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
    return {
      app: "English Coach",
      version: "1.0",
      exported_at: nowIso(),
      settings: {
        daily_goal_minutes: String(dbState.settings.daily_goal_minutes || "10"),
        accent: dbState.settings.accent || "en-US",
        default_speed: String(dbState.settings.default_speed || "0.95"),
        theme: dbState.settings.theme === "dark" ? "dark" : "light",
        nova_skin: dbState.settings.nova_skin || "cyber"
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
      theme: incomingSettings.theme || dbState.settings.theme,
      nova_skin: incomingSettings.nova_skin || dbState.settings.nova_skin
    };
    dbState.custom_lessons = payload.custom_lessons;
    dbState.lesson_progress = payload.lesson_progress;
    dbState.srs_cards = payload.srs_cards;
    dbState.session_logs = payload.session_logs;
    if (typeof Mascot !== "undefined") Mascot.setSkin(dbState.settings.nova_skin || "cyber");
    saveState();
    applyTheme(dbState.settings.theme);
    updateHeader();
    return dbState.session_logs.length;
  }

  function updateHeader() {
    const streak = computeStreak();
    const xp = getTotalXp();
    const sEl = document.getElementById("hdrStreak");
    const xEl = document.getElementById("hdrXp");
    const rEl = document.getElementById("hdrRank");
    if (sEl) sEl.innerHTML = "&#128293; " + streak + "g";
    if (xEl) xEl.textContent = xp + " XP";
    if (rEl) rEl.textContent = getRankTitle(xp) + " · A2 → B2";
  }

  function closeWordPopover() {
    tappedWord = null;
    const pop = document.getElementById("wordPopover");
    if (pop) pop.classList.add("hidden");
  }

  function renderWordPopover() {
    const pop = document.getElementById("wordPopover");
    if (!pop) return;
    if (!tappedWord) {
      pop.classList.add("hidden");
      return;
    }
    const saved = isVocabSaved(tappedWord.word);
    pop.classList.remove("hidden");
    pop.innerHTML =
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:6px;'>" +
      "<div class='row-gap-sm'>" +
      "<strong style='font-size:1.05rem;color:var(--primary);'>" + esc(tappedWord.word) + "</strong>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnPopSay'>&#128266; Ascolta</button></div>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnPopClose'>&#10005;</button></div>" +
      "<div style='font-size:0.9rem;margin-bottom:10px;'>" +
      (tappedWord.loading
        ? "<span class='muted'>Traduzione in corso...</span>"
        : "<span class='it-tag'>IT</span> <strong>" + esc(tappedWord.it || "Traduzione non disponibile offline") + "</strong>") +
      "</div>" +
      "<button type='button' class='btn " + (saved ? "btn-success" : "btn-primary") + " btn-xs btn-full' id='btnPopSave' " + (saved ? "disabled" : "") + ">" +
      (saved ? "&#10003; Già nelle Flashcard SRS" : "+ Salva nelle Flashcard SRS") +
      "</button>";

    document.getElementById("btnPopClose").onclick = closeWordPopover;
    document.getElementById("btnPopSay").onclick = () => {
      Sfx.unlock();
      Speech.say(tappedWord.word);
    };
    const saveBtn = document.getElementById("btnPopSave");
    if (saveBtn) {
      saveBtn.onclick = () => {
        if (
          saveNewsVocabToSrs(
            {
              term: tappedWord.word,
              translation_it: tappedWord.it || "(da tradurre)",
              example_en: tappedWord.context || "",
              note_it: "Salvata con Tap-to-Translate da AI News."
            },
            ""
          )
        ) {
          Sfx.good();
          toast(`"${tappedWord.word}" aggiunta al mazzo SRS!`);
          renderWordPopover();
        }
      };
    }
  }

  // #1 Wrap English paragraph words for Kindle-style Tap-to-Translate
  function renderTappableText(text) {
    return String(text || "").replace(/\b([A-Za-z][A-Za-z'-]{2,})\b/g, (match) => {
      return "<span class='tappable-word' data-tap-word='" + esc(match) + "'>" + esc(match) + "</span>";
    });
  }

  function switchTab(tab) {
    Speech.stop();
    closeWordPopover();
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
    else if (activeTab === "news") renderNews();
    else if (activeTab === "path") renderPath();
    else if (activeTab === "srs") renderSrs();
    else if (activeTab === "settings") renderSettings();
  }

  async function loadDailyAiNews(forceRefresh = false) {
    if (typeof AiNewsEngine === "undefined") return;
    newsLoading = true;
    if (activeTab === "news" || activeTab === "home") renderCurrentTab();
    try {
      dailyNews = await AiNewsEngine.getDailyNews(forceRefresh, curatedOffset);
    } catch (_e) {
      dailyNews = {
        date: todayStr(),
        mode: "curated",
        items: AiNewsEngine.getCuratedDailyThree(curatedOffset)
      };
    } finally {
      newsLoading = false;
      renderCurrentTab();
    }
  }

  // ==================== HOME VIEW ====================
  function renderHome() {
    const el = document.getElementById("view-home");
    const today = todayStr();
    const logs = dbState.session_logs || [];
    const todaySecs = logs.filter((l) => l.session_date === today).reduce((s, l) => s + Number(l.duration_seconds || 0), 0);
    const todayMin = Math.round((todaySecs / 60) * 10) / 10;
    const goal = Math.max(5, Number(dbState.settings.daily_goal_minutes || 10));
    const pct = Math.min(100, Math.round((todayMin / goal) * 100));
    const r = 36;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;
    const streak = computeStreak();
    const xp = getTotalXp();
    const dueCount = getDueCards().length;
    const mistakeCount = (dbState.mistakes || []).length;
    const rec = getRecommendedUnit();
    const newsItems = (dailyNews && dailyNews.items) || [];
    const isLive = dailyNews && dailyNews.mode === "live";

    const greetingEn =
      todayMin >= goal
        ? "Boom! Daily goal smashed! Try a Shadowing session or today's AI News!"
        : "Hey! Ready for 3 fresh AI news stories, voice Shadowing, and an English boost?";
    const greetingIt =
      todayMin >= goal
        ? "Grande! Obiettivo raggiunto! Prova una sfida Shadowing o le AI News di oggi!"
        : "Ehi! Pronto per 3 notizie AI fresche, Shadowing vocale e una carica di inglese?";

    const newsPreviewHtml = newsLoading
      ? "<div class='muted' style='font-size:0.84rem;padding:8px 0;'>Caricamento delle 3 notizie AI di oggi...</div>"
      : newsItems
          .map(
            (n) =>
              "<button type='button' class='news-mini-card' data-open-news='" + esc(n.id) + "'>" +
              "<div class='news-emoji'>" + esc(n.emoji || "🤖") + "</div>" +
              "<div style='flex:1;min-width:0;'>" +
              "<div class='news-mini-title'>" + esc(n.title_en) + "</div>" +
              "<div class='news-mini-meta'>" + esc(n.source) + " &middot; " + esc(n.level) + " &middot; Quiz + Shadowing + Chat</div>" +
              "</div></button>"
          )
          .join("");

    el.innerHTML =
      "<div class='card card-hero'>" +
      Mascot.renderStage({
        mood: todayMin >= goal ? "happy" : "idle",
        size: 76,
        name: "Nova · " + Mascot.getSkin().name,
        message: greetingEn,
        translationIt: greetingIt,
        showIt: true,
        listenText: greetingEn
      }) +
      "<div class='hero-row'>" +
      "<div class='ring-wrap'><svg class='ring-svg' viewBox='0 0 92 92'>" +
      "<circle class='ring-bg' cx='46' cy='46' r='" + r + "'></circle>" +
      "<circle class='ring-fg' cx='46' cy='46' r='" + r + "' stroke-dasharray='" + circ.toFixed(1) + "' stroke-dashoffset='" + offset.toFixed(1) + "'></circle>" +
      "</svg><div class='ring-label'><strong>" + todayMin + "m</strong><span>su " + goal + "m</span></div></div>" +
      "<div>" +
      "<div class='row-gap' style='margin-bottom:6px;'>" +
      "<span class='pill pill-warning'>&#128293; " + streak + (streak === 1 ? " giorno" : " giorni") + "</span>" +
      "<span class='pill pill-primary'>" + xp + " XP</span>" +
      "<span class='pill pill-success'>" + dueCount + " SRS</span></div>" +
      "<div class='row-gap-sm'>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnHomeShadow'>&#127897; Shadowing</button>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnHomeGrammar'>&#129504; Grammar</button>" +
      "</div></div></div></div>" +

      (mistakeCount > 0
        ? "<div class='card card-mistake'><div class='row-gap' style='justify-content:space-between;'>" +
          "<div><strong>&#129514; Mistake Lab</strong><div class='muted' style='font-size:0.8rem;'>" +
          mistakeCount + (mistakeCount === 1 ? " errore da riscattare" : " errori da riscattare") + " con Nova</div></div>" +
          "<button type='button' class='btn btn-danger btn-xs' id='btnHomeMistakes'>Riscatta ora</button></div></div>"
        : "") +

      "<div class='card card-news-highlight'>" +
      "<div class='row-gap' style='justify-content:space-between;'>" +
      "<div class='row-gap-sm'>" +
      "<span class='pill " + (isLive ? "pill-live" : "pill-accent") + "'>" +
      (isLive ? "<span class='live-dot'></span> LIVE AI NEWS" : "&#10024; AI DAILY 3") +
      "</span>" +
      "<span class='muted' style='font-size:0.76rem;'>" + todayStr() + "</span></div>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnHomeAllNews'>Apri News &rarr;</button>" +
      "</div>" +
      "<div class='news-preview-list'>" + newsPreviewHtml + "</div>" +
      "</div>" +

      (rec
        ? "<div class='card'>" +
          "<div class='row-gap' style='margin-bottom:6px;'>" +
          "<span class='pill pill-primary'>" + esc(rec.level) + "</span>" +
          "<span class='pill'>" + esc(rec.context_label) + "</span></div>" +
          "<h3 style='margin:4px 0;font-size:1.05rem;'>" + esc(rec.title) + "</h3>" +
          "<p class='muted' style='margin:0;font-size:0.84rem;'>" + esc(rec.subtitle) + "</p>" +
          "<div class='quick-grid'>" +
          "<button type='button' class='quick-btn primary' data-launch='full'><strong>Completa 10 min</strong><span>Tutti e 3 i blocchi</span></button>" +
          "<button type='button' class='quick-btn' data-launch='arcade'><strong>Arcade 3 min</strong><span>Match + Frasi + Audio</span></button>" +
          "<button type='button' class='quick-btn' data-launch='story'><strong>Storia 3 min</strong><span>4 scene interattive</span></button>" +
          "<button type='button' class='quick-btn' data-launch='mission'><strong>Missione 3 min</strong><span>Dialogo + obiettivi</span></button>" +
          "</div></div>"
        : "");

    Mascot.bindInteractions(el, (txt) => {
      Sfx.unlock();
      Speech.say(txt);
    });

    const shBtn = document.getElementById("btnHomeShadow");
    if (shBtn) {
      shBtn.onclick = () => {
        if (newsItems.length) startShadowing(newsItems[0]);
        else toast("Attendi il caricamento delle AI News!");
      };
    }

    const grBtn = document.getElementById("btnHomeGrammar");
    if (grBtn) {
      grBtn.onclick = () => {
        pathSubTab = "grammar";
        switchTab("path");
      };
    }

    const mkBtn = document.getElementById("btnHomeMistakes");
    if (mkBtn) mkBtn.onclick = startMistakeLab;

    el.querySelectorAll("[data-open-news]").forEach((btn) => {
      btn.onclick = () => {
        selectedNewsId = btn.getAttribute("data-open-news");
        showNewsIt = false;
        switchTab("news");
      };
    });

    const allNewsBtn = document.getElementById("btnHomeAllNews");
    if (allNewsBtn) {
      allNewsBtn.onclick = () => {
        selectedNewsId = null;
        switchTab("news");
      };
    }

    if (rec) {
      el.querySelectorAll("[data-launch]").forEach((btn) => {
        btn.onclick = () => startPlay(rec, btn.getAttribute("data-launch"));
      });
    }
  }

  // ==================== AI NEWS VIEW (#1 Tap-to-Translate, #2 Shadowing, #3 Podcast, #5 Chat) ====================
  function renderPodcastBarHtml(items) {
    const ps = CoachFeatures.PodcastPlayer.getState();
    const curTitle = ps.current ? ps.current.title : "Ascolta le 3 AI News di oggi mani libere con Nova";
    return (
      "<div class='podcast-bar'>" +
      "<div class='row-gap' style='justify-content:space-between;'>" +
      "<span class='pill pill-accent'>&#127911; AI Podcast · Mani Libere</span>" +
      "<span class='muted' style='font-size:0.74rem;'>" + (ps.playing ? `Traccia ${ps.idx + 1}/${ps.total}` : `${items.length} notizie pronte`) + "</span></div>" +
      "<div class='podcast-track-title'>" + esc(curTitle) + "</div>" +
      "<div class='row-gap-sm'>" +
      "<button type='button' class='btn btn-primary btn-xs' id='btnPodToggle'>" + (ps.playing ? "&#9724; Stop" : "&#9654; Play Podcast") + "</button>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnPodPrev' " + (!ps.playing ? "disabled" : "") + ">&#9198;</button>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnPodNext' " + (!ps.playing ? "disabled" : "") + ">&#9197;</button>" +
      "<select id='selPodPause' style='width:auto;padding:5px 8px;font-size:0.76rem;min-height:34px;'>" +
      "<option value='1000' " + (ps.pauseMs === 1000 ? "selected" : "") + ">Pausa 1s</option>" +
      "<option value='2500' " + (ps.pauseMs === 2500 ? "selected" : "") + ">Pausa 2.5s</option>" +
      "<option value='4500' " + (ps.pauseMs === 4500 ? "selected" : "") + ">Pausa 4.5s (Ripeti)</option>" +
      "</select></div></div>"
    );
  }

  function renderNews() {
    const el = document.getElementById("view-news");
    const items = (dailyNews && dailyNews.items) || [];
    const isLive = dailyNews && dailyNews.mode === "live";

    if (newsLoading) {
      el.innerHTML =
        "<div class='card'>" +
        Mascot.renderStage({
          mood: "thinking",
          size: 76,
          name: "Nova · AI News Radar",
          message: "Scanning the latest AI breakthroughs for you...",
          translationIt: "Sto cercando le 3 notizie AI più interessanti di oggi...",
          showIt: true
        }) +
        "</div>";
      return;
    }

    const activeArticle = selectedNewsId ? items.find((x) => x.id === selectedNewsId) : null;

    if (activeArticle) {
      const fullEnglishText =
        activeArticle.title_en + ". " + (activeArticle.paragraphs || []).map((p) => p.en).join(" ");

      const paragraphsHtml = (activeArticle.paragraphs || [])
        .map(
          (p) =>
            "<p class='news-article-p'>" + renderTappableText(p.en) + "</p>" +
            (showNewsIt
              ? "<div class='news-it-box'><span class='it-tag'>IT</span> " +
                esc(p.it || (translatingNews ? "Traduzione in corso..." : "Traduzione non disponibile offline.")) +
                "</div>"
              : "")
        )
        .join("");

      const vocabHtml = (activeArticle.vocab || [])
        .map((v, idx) => {
          const saved = isVocabSaved(v.term);
          return (
            "<div class='vocab-news-row'>" +
            "<div style='flex:1;min-width:0;'>" +
            "<div><strong>" + esc(v.term) + "</strong>" +
            (v.translation_it ? " <span class='muted' style='font-size:0.82rem;'>&rarr; " + esc(v.translation_it) + "</span>" : "") +
            "</div>" +
            (v.note_it ? "<div class='muted' style='font-size:0.75rem;margin-top:2px;'>" + esc(v.note_it) + "</div>" : "") +
            "</div>" +
            "<div class='row-gap-sm'>" +
            "<button type='button' class='btn btn-secondary btn-xs' data-nsay='" + esc(v.term) + "'>&#128266;</button>" +
            "<button type='button' class='btn " + (saved ? "btn-success" : "btn-primary") + " btn-xs' data-nsave='" + idx + "' " + (saved ? "disabled" : "") + ">" +
            (saved ? "&#10003; SRS" : "+ SRS") +
            "</button></div></div>"
          );
        })
        .join("");

      el.innerHTML =
        "<div class='row-gap' style='justify-content:space-between;margin-bottom:10px;'>" +
        "<button type='button' class='btn btn-secondary btn-xs' id='btnNewsBack'>&larr; Tutte le 3 News</button>" +
        "<button type='button' class='btn " + (showNewsIt ? "btn-primary" : "btn-secondary") + " btn-xs' id='btnNewsToggleIt'>" +
        (showNewsIt ? "Traduzione IT: ON" : "Mostra traduzione IT") +
        "</button></div>" +

        "<div class='card card-news-highlight'>" +
        Mascot.renderStage({
          mood: "idle",
          size: 70,
          compact: true,
          name: "Nova · AI Briefing",
          message: "Tap any English word below for instant translation! Then try my Quiz, Shadowing, or Free Chat!",
          translationIt: "Tocca qualsiasi parola inglese qui sotto per tradurla subito! Poi prova Quiz, Shadowing o Chat!",
          showIt: showNewsIt,
          listenText: activeArticle.title_en
        }) +
        "<div class='row-gap' style='margin-bottom:8px;'>" +
        "<span class='pill pill-accent'>" + esc(activeArticle.emoji || "🤖") + " " + esc(activeArticle.category) + "</span>" +
        "<span class='pill pill-primary'>" + esc(activeArticle.level) + "</span>" +
        "<span class='pill'>" + esc(activeArticle.source) + "</span></div>" +

        "<h2 style='margin:6px 0 8px;font-size:1.18rem;line-height:1.3;'>" + renderTappableText(activeArticle.title_en) + "</h2>" +
        (showNewsIt && activeArticle.title_it
          ? "<div class='news-it-box' style='margin-top:0;'><span class='it-tag'>IT</span> <strong>" + esc(activeArticle.title_it) + "</strong></div>"
          : "") +

        "<div class='row-gap' style='margin:10px 0 14px;'>" +
        "<button type='button' class='btn btn-primary btn-xs' id='btnReadAllNews'>&#128266; Ascolta articolo</button>" +
        "<button type='button' class='btn btn-secondary btn-xs' id='btnStopNewsAudio'>Stop</button>" +
        (activeArticle.url
          ? "<a class='btn btn-secondary btn-xs' href='" + esc(activeArticle.url) + "' target='_blank' rel='noopener noreferrer' style='text-decoration:none;'>Fonte &nearr;</a>"
          : "") +
        "</div>" +

        "<p class='muted' style='font-size:0.75rem;margin:-4px 0 10px;'>&#128161; Suggerimento: tocca una qualsiasi parola inglese per tradurla e salvarla in SRS.</p>" +
        "<div>" + paragraphsHtml + "</div>" +

        "<div class='quick-grid' style='margin-top:14px;'>" +
        "<button type='button' class='quick-btn primary' id='btnStartNewsQuiz'><strong>&#127919; Quiz in Inglese</strong><span>Match + Domande EN/IT</span></button>" +
        "<button type='button' class='quick-btn' id='btnStartNewsShadow'><strong>&#127897; Shadowing Vocale</strong><span>Ripeti al microfono</span></button>" +
        "</div>" +
        "<button type='button' class='btn btn-secondary btn-full' id='btnStartNewsChat' style='margin-top:10px;'>&#128172; Discuti questa News con Nova (AI Chat)</button>" +
        "</div>" +

        "<div class='card'>" +
        "<div class='row-gap' style='justify-content:space-between;'>" +
        "<h3 style='margin:0;font-size:1rem;'>Parole Chiave dalla News</h3>" +
        "<button type='button' class='btn btn-secondary btn-xs' id='btnSaveAllNewsVocab'>Salva tutte in SRS</button></div>" +
        "<div class='vocab-chip-grid'>" + vocabHtml + "</div></div>";

      Mascot.bindInteractions(el, (txt) => {
        Sfx.unlock();
        Speech.say(txt);
      });

      // #1 Bind Tap-to-Translate on every English word
      el.querySelectorAll("[data-tap-word]").forEach((span) => {
        span.onclick = async () => {
          const w = span.getAttribute("data-tap-word");
          const parentText = (span.parentElement && span.parentElement.textContent || "").slice(0, 140);
          Sfx.unlock();
          Speech.say(w);
          tappedWord = { word: w, it: "", loading: true, context: parentText };
          renderWordPopover();
          const tr = await AiNewsEngine.translateEnToIt(w);
          if (tappedWord && tappedWord.word === w) {
            tappedWord.it = tr || "Nessuna traduzione trovata";
            tappedWord.loading = false;
            renderWordPopover();
          }
        };
      });

      document.getElementById("btnNewsBack").onclick = () => {
        Speech.stop();
        closeWordPopover();
        selectedNewsId = null;
        renderNews();
      };

      document.getElementById("btnNewsToggleIt").onclick = async () => {
        showNewsIt = !showNewsIt;
        if (showNewsIt) {
          translatingNews = true;
          renderNews();
          await AiNewsEngine.ensureArticleItalian(activeArticle);
          translatingNews = false;
        }
        renderNews();
      };

      document.getElementById("btnReadAllNews").onclick = () => {
        Sfx.unlock();
        Speech.say(fullEnglishText);
      };
      document.getElementById("btnStopNewsAudio").onclick = () => Speech.stop();
      document.getElementById("btnStartNewsQuiz").onclick = () => { closeWordPopover(); startNewsQuiz(activeArticle); };
      document.getElementById("btnStartNewsShadow").onclick = () => { closeWordPopover(); startShadowing(activeArticle); };
      document.getElementById("btnStartNewsChat").onclick = () => { closeWordPopover(); startNewsChat(activeArticle); };

      el.querySelectorAll("[data-nsay]").forEach((b) => {
        b.onclick = () => { Sfx.unlock(); Speech.say(b.getAttribute("data-nsay")); };
      });

      el.querySelectorAll("[data-nsave]").forEach((b) => {
        b.onclick = () => {
          const v = (activeArticle.vocab || [])[Number(b.getAttribute("data-nsave"))];
          if (saveNewsVocabToSrs(v, activeArticle.title_en)) {
            Sfx.good();
            toast(`"${v.term}" salvata nelle Flashcard SRS!`);
            renderNews();
          }
        };
      });

      document.getElementById("btnSaveAllNewsVocab").onclick = () => {
        let added = 0;
        (activeArticle.vocab || []).forEach((v) => {
          if (saveNewsVocabToSrs(v, activeArticle.title_en)) added += 1;
        });
        if (added > 0) {
          Sfx.good();
          toast(`Salvate ${added} nuove parole nelle Flashcard SRS!`);
          renderNews();
        } else {
          toast("Tutte queste parole sono già nel tuo mazzo SRS!");
        }
      };

      return;
    }

    // Top 3 Daily AI News List + #3 Podcast Bar
    const pMap = getProgressMap();
    const cardsHtml = items
      .map((n, i) => {
        const prog = pMap.get("news_" + n.id);
        return (
          "<div class='card card-news-highlight'>" +
          "<div class='row-gap' style='justify-content:space-between;margin-bottom:6px;'>" +
          "<div class='row-gap-sm'>" +
          "<span class='pill pill-accent'>#" + (i + 1) + " " + esc(n.category) + "</span>" +
          "<span class='pill pill-primary'>" + esc(n.level) + "</span>" +
          (prog ? "<span class='pill pill-success'>Quiz " + prog.best_score + "%</span>" : "") +
          "</div>" +
          "<span class='muted' style='font-size:0.74rem;'>" + esc(n.source) + "</span></div>" +
          "<div class='row-gap' style='align-items:flex-start;flex-wrap:nowrap;'>" +
          "<div class='news-emoji'>" + esc(n.emoji || "🤖") + "</div>" +
          "<div><h3 style='margin:0 0 5px;font-size:1.02rem;line-height:1.3;'>" + esc(n.title_en) + "</h3>" +
          "<p class='muted' style='margin:0 0 10px;font-size:0.84rem;'>" + esc(n.summary_en) + "</p></div></div>" +
          "<div class='row-gap'>" +
          "<button type='button' class='btn btn-primary btn-xs' style='flex:1;' data-read-news='" + esc(n.id) + "'>Leggi</button>" +
          "<button type='button' class='btn btn-secondary btn-xs' style='flex:1;' data-quiz-news='" + esc(n.id) + "'>&#127919; Quiz</button>" +
          "<button type='button' class='btn btn-secondary btn-xs' data-shadow-news='" + esc(n.id) + "' title='Shadowing Vocale'>&#127897;</button>" +
          "<button type='button' class='btn btn-secondary btn-xs' data-chat-news='" + esc(n.id) + "' title='Chat con Nova'>&#128172;</button>" +
          "</div></div>"
        );
      })
      .join("");

    el.innerHTML =
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:10px;'>" +
      "<div><h2 style='margin:0;font-size:1.25rem;'>AI News del Giorno</h2>" +
      "<span class='muted' style='font-size:0.78rem;'>" +
      (isLive ? "Live dal web · " + todayStr() : "Edizione Curata AI · " + todayStr()) +
      "</span></div>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnRefreshNews'>&#8635; Aggiorna</button></div>" +
      renderPodcastBarHtml(items) +
      cardsHtml;

    // Bind #3 Podcast Bar
    const podToggle = document.getElementById("btnPodToggle");
    if (podToggle) {
      podToggle.onclick = () => {
        Sfx.unlock();
        const ps = CoachFeatures.PodcastPlayer.getState();
        if (ps.playing) {
          CoachFeatures.PodcastPlayer.stop();
        } else {
          dbState.stats_podcast_used = true;
          saveState();
          const tracks = [];
          items.forEach((n, idx) => {
            tracks.push({
              title: `News #${idx + 1}: ${n.title_en}`,
              text: `Story number ${idx + 1}. ${n.title_en}. ` + (n.paragraphs || []).map((p) => p.en).join(" ")
            });
          });
          CoachFeatures.PodcastPlayer.start(tracks, dbState.settings, () => {
            if (activeTab === "news" && !selectedNewsId) renderNews();
          });
        }
      };
    }
    const podPrev = document.getElementById("btnPodPrev");
    if (podPrev) podPrev.onclick = () => CoachFeatures.PodcastPlayer.prev(dbState.settings);
    const podNext = document.getElementById("btnPodNext");
    if (podNext) podNext.onclick = () => CoachFeatures.PodcastPlayer.next(dbState.settings);
    const podPause = document.getElementById("selPodPause");
    if (podPause) podPause.onchange = () => CoachFeatures.PodcastPlayer.setPauseMs(Number(podPause.value));

    document.getElementById("btnRefreshNews").onclick = () => {
      CoachFeatures.PodcastPlayer.stop();
      curatedOffset += 3;
      loadDailyAiNews(true);
    };

    el.querySelectorAll("[data-read-news]").forEach((b) => {
      b.onclick = () => {
        selectedNewsId = b.getAttribute("data-read-news");
        showNewsIt = false;
        renderNews();
      };
    });
    el.querySelectorAll("[data-quiz-news]").forEach((b) => {
      b.onclick = () => {
        const art = items.find((x) => x.id === b.getAttribute("data-quiz-news"));
        if (art) startNewsQuiz(art);
      };
    });
    el.querySelectorAll("[data-shadow-news]").forEach((b) => {
      b.onclick = () => {
        const art = items.find((x) => x.id === b.getAttribute("data-shadow-news"));
        if (art) startShadowing(art);
      };
    });
    el.querySelectorAll("[data-chat-news]").forEach((b) => {
      b.onclick = () => {
        const art = items.find((x) => x.id === b.getAttribute("data-chat-news"));
        if (art) startNewsChat(art);
      };
    });
  }

  // ==================== PATH + #12 GRAMMAR BITES VIEW ====================
  function renderPath() {
    const el = document.getElementById("view-path");
    const pMap = getProgressMap();

    const subTabsHtml =
      "<div class='sub-tabs'>" +
      "<button type='button' class='sub-tab-btn " + (pathSubTab === "units" ? "active" : "") + "' data-psub='units'>&#128640; Percorso (20 Unità)</button>" +
      "<button type='button' class='sub-tab-btn " + (pathSubTab === "grammar" ? "active" : "") + "' data-psub='grammar'>&#129504; Grammar Bites (" + CoachFeatures.GRAMMAR_BITES.length + ")</button>" +
      "</div>";

    if (pathSubTab === "grammar") {
      const bitesHtml = CoachFeatures.GRAMMAR_BITES.map((gb) => {
        const prog = pMap.get(gb.id);
        const open = expandedGrammarId === gb.id;
        const pointsHtml = open
          ? "<div style='margin:10px 0;'>" +
            gb.points
              .map(
                (pt) =>
                  "<div class='grammar-point'><strong>" + esc(pt.en) + "</strong>" +
                  "<div class='muted' style='font-size:0.8rem;margin-top:2px;'><em>\"" + esc(pt.it) + "\"</em></div></div>"
              )
              .join("") +
            "</div>"
          : "";
        return (
          "<div class='card'>" +
          "<div class='row-gap' style='justify-content:space-between;margin-bottom:6px;'>" +
          "<div class='row-gap-sm'><span class='pill pill-accent'>" + esc(gb.emoji) + " " + esc(gb.level) + "</span>" +
          (prog ? "<span class='pill pill-success'>&#10003; " + prog.best_score + "%</span>" : "") +
          "</div></div>" +
          "<h3 style='margin:2px 0;font-size:1.04rem;'>" + esc(gb.title) + "</h3>" +
          "<p class='muted' style='margin:0 0 8px;font-size:0.82rem;'>" + esc(gb.summary_it) + "</p>" +
          pointsHtml +
          "<div class='row-gap'>" +
          "<button type='button' class='btn btn-secondary btn-xs' style='flex:1;' data-gb-toggle='" + esc(gb.id) + "'>" +
          (open ? "Nascondi scheda" : "Leggi 30 sec") + "</button>" +
          "<button type='button' class='btn btn-primary btn-xs' style='flex:1;' data-gb-quiz='" + esc(gb.id) + "'>&#127919; Micro-Quiz (3)</button>" +
          "</div></div>"
        );
      }).join("");

      el.innerHTML =
        subTabsHtml +
        "<div class='card'>" +
        Mascot.renderStage({
          mood: "idle",
          size: 66,
          compact: true,
          name: "Nova · Grammar Bites",
          message: "Quick 30-second rules for Italian speakers—phrasal verbs, false friends, and fluent connectors!"
        }) +
        "</div>" +
        bitesHtml;

      Mascot.bindInteractions(el, (txt) => Speech.say(txt));
      el.querySelectorAll("[data-psub]").forEach((b) => {
        b.onclick = () => { pathSubTab = b.getAttribute("data-psub"); renderPath(); };
      });
      el.querySelectorAll("[data-gb-toggle]").forEach((b) => {
        b.onclick = () => {
          const gid = b.getAttribute("data-gb-toggle");
          expandedGrammarId = expandedGrammarId === gid ? null : gid;
          renderPath();
        };
      });
      el.querySelectorAll("[data-gb-quiz]").forEach((b) => {
        b.onclick = () => {
          const gb = CoachFeatures.GRAMMAR_BITES.find((x) => x.id === b.getAttribute("data-gb-quiz"));
          if (gb) startGrammarQuiz(gb);
        };
      });
      return;
    }

    const levels = ["all", "A2", "A2+", "B1", "B1+", "B2"];
    const contexts = [{ id: "all", label: "Tutti" }].concat(curriculum.contexts || []);
    const completedCount = (curriculum.units || []).filter((u) => pMap.has(u.id)).length;
    const totalUnits = (curriculum.units || []).length || 20;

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
          (prog ? "<span class='pill pill-success'>&#10003; " + prog.best_score + "%</span>" : "") +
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
      subTabsHtml +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'>" +
      "<span class='muted' style='font-size:0.82rem;'>Completate: " + completedCount + "/" + totalUnits + "</span>" +
      "<span class='pill pill-primary'>" + Math.round((completedCount / totalUnits) * 100) + "%</span></div>" +
      "<div class='h-scroll'>" + lvlHtml + "</div>" +
      "<div class='h-scroll'>" + ctxHtml + "</div>" +
      cardsHtml;

    el.querySelectorAll("[data-psub]").forEach((b) => {
      b.onclick = () => { pathSubTab = b.getAttribute("data-psub"); renderPath(); };
    });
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

  // ==================== FLASHCARDS SRS + #9 MISTAKE LAB + #3 SRS AUDIO LOOP ====================
  function renderSrs() {
    const el = document.getElementById("view-srs");
    const due = getDueCards();
    const card = due[0] || null;
    const mistakeCount = (dbState.mistakes || []).length;
    const ps = CoachFeatures.PodcastPlayer.getState();
    const q = vocabQuery.trim().toLowerCase();
    const list = (dbState.srs_cards || []).filter((c) => {
      if (srsFilter === "ai_news" && c.source !== "ai_news") return false;
      if (srsFilter === "user" && c.source !== "user") return false;
      if (!q) return true;
      return (
        c.term.toLowerCase().includes(q) ||
        c.translation_it.toLowerCase().includes(q) ||
        (c.example_en || "").toLowerCase().includes(q)
      );
    });

    const cardHtml = card
      ? "<div class='flashcard'>" +
        "<div class='row-gap' style='justify-content:center;margin-bottom:6px;'>" +
        "<span class='pill pill-primary'>Da ripassare: " + due.length + "</span>" +
        (card.source === "ai_news" ? "<span class='pill pill-accent'>&#129302; AI News</span>" : "") +
        "</div>" +
        "<div class='flashcard-term'>" + esc(card.term) + "</div>" +
        "<div class='row-gap' style='justify-content:center;margin-bottom:10px;'>" +
        "<button type='button' class='btn btn-secondary btn-xs' id='btnSrsSay'>&#128266; Ascolta</button>" +
        "<button type='button' class='btn btn-primary btn-xs' id='btnSrsFlip'>" +
        (srsFlipped ? "Nascondi" : "Gira scheda") + "</button></div>" +
        (srsFlipped
          ? "<p style='margin:6px 0;font-size:1.05rem;'><strong>" + esc(card.translation_it) + "</strong></p>" +
            (card.example_en ? "<p class='muted' style='font-size:0.86rem;margin:0 0 8px;'><em>\"" + esc(card.example_en) + "\"</em></p>" : "") +
            (card.note_it ? "<div class='flashcard-note'>&#128161; " + esc(card.note_it) + "</div>" : "") +
            "<div class='row-gap' style='justify-content:center;margin-top:10px;'>" +
            "<button type='button' class='btn btn-danger btn-xs' data-sq='1'>Difficile</button>" +
            "<button type='button' class='btn btn-warning btn-xs' data-sq='3'>Bene</button>" +
            "<button type='button' class='btn btn-success btn-xs' data-sq='5'>Facile</button></div>"
          : "") +
        "</div>"
      : "<div class='feedback-banner ok'>&#127881; Tutte le schede in scadenza sono completate per oggi!</div>";

    const buildRowsHtml = (arr) =>
      arr
        .slice(0, 50)
        .map(
          (c) =>
            "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--border);'>" +
            "<div><div class='row-gap-sm'><strong>" + esc(c.term) + "</strong>" +
            (c.source === "ai_news" ? "<span class='pill pill-accent' style='padding:1px 7px;font-size:0.65rem;'>AI News</span>" : "") +
            "</div><div class='muted' style='font-size:0.8rem;'>" + esc(c.translation_it) + "</div></div>" +
            "<div class='row-gap-sm'>" +
            "<button type='button' class='btn btn-secondary btn-xs' data-say-term='" + esc(c.term) + "'>&#128266;</button>" +
            (c.source === "user" || c.source === "ai_news"
              ? "<button type='button' class='btn btn-danger btn-xs' data-del-card='" + esc(c.id) + "'>X</button>"
              : "") +
            "</div></div>"
        )
        .join("");

    el.innerHTML =
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:10px;'>" +
      "<h2 style='margin:0;font-size:1.25rem;'>Flashcards SRS</h2>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnSrsHandsFree'>" +
      (ps.playing ? "&#9724; Stop Audio Loop" : "&#127911; Mani Libere") + "</button></div>" +
      (mistakeCount > 0
        ? "<div class='card card-mistake'><div class='row-gap' style='justify-content:space-between;'>" +
          "<div><strong>&#129514; Mistake Lab</strong><div class='muted' style='font-size:0.8rem;'>" + mistakeCount + " errori pronti da azzerare</div></div>" +
          "<button type='button' class='btn btn-danger btn-xs' id='btnSrsMistakes'>Ripassa Errori</button></div></div>"
        : "") +
      "<div class='card'>" + cardHtml + "</div>" +
      "<div class='card'><h3 style='margin:0 0 10px;font-size:1rem;'>Nuova Espressione</h3>" +
      "<div class='field-group'><input id='liteNewTerm' type='text' placeholder='Espressione inglese (es. fine-tuning)' /></div>" +
      "<div class='field-group'><input id='liteNewTrans' type='text' placeholder='Significato in italiano' /></div>" +
      "<button type='button' class='btn btn-primary btn-full' id='btnLiteAddVocab'>Salva nel mazzo</button></div>" +
      "<div class='card'>" +
      "<div class='h-scroll'>" +
      "<button type='button' class='chip " + (srsFilter === "all" ? "active" : "") + "' data-srf='all'>Tutte</button>" +
      "<button type='button' class='chip " + (srsFilter === "ai_news" ? "active" : "") + "' data-srf='ai_news'>&#129302; Da AI News</button>" +
      "<button type='button' class='chip " + (srsFilter === "user" ? "active" : "") + "' data-srf='user'>Personali</button>" +
      "</div>" +
      "<div class='field-group'><label>Archivio (" + list.length + ")</label>" +
      "<input id='liteVocabSearch' type='text' value='" + esc(vocabQuery) + "' placeholder='Cerca subito...' /></div>" +
      "<div id='liteVocabRows'>" + buildRowsHtml(list) + "</div></div>";

    const hfBtn = document.getElementById("btnSrsHandsFree");
    if (hfBtn) {
      hfBtn.onclick = () => {
        Sfx.unlock();
        if (CoachFeatures.PodcastPlayer.getState().playing) {
          CoachFeatures.PodcastPlayer.stop();
        } else {
          const sourceCards = due.length ? due.slice(0, 12) : (dbState.srs_cards || []).slice(0, 12);
          dbState.stats_podcast_used = true;
          saveState();
          const tracks = sourceCards.map((c) => ({
            title: c.term,
            text: c.term + ". " + (c.example_en || "")
          }));
          CoachFeatures.PodcastPlayer.setPauseMs(3000);
          CoachFeatures.PodcastPlayer.start(tracks, dbState.settings, () => {
            if (activeTab === "srs") renderSrs();
          });
          toast("Ripasso SRS Mani Libere avviato!");
        }
      };
    }

    const mkBtn = document.getElementById("btnSrsMistakes");
    if (mkBtn) mkBtn.onclick = startMistakeLab;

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

    el.querySelectorAll("[data-srf]").forEach((b) => {
      b.onclick = () => { srsFilter = b.getAttribute("data-srf"); renderSrs(); };
    });

    document.getElementById("btnLiteAddVocab").onclick = () => {
      const term = document.getElementById("liteNewTerm").value.trim();
      const trans = document.getElementById("liteNewTrans").value.trim();
      if (!term || !trans) { toast("Inserisci espressione e traduzione."); return; }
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
      const filtered = (dbState.srs_cards || []).filter((c) => {
        if (srsFilter === "ai_news" && c.source !== "ai_news") return false;
        if (srsFilter === "user" && c.source !== "user") return false;
        return !ql || c.term.toLowerCase().includes(ql) || c.translation_it.toLowerCase().includes(ql);
      });
      const rowsEl = document.getElementById("liteVocabRows");
      if (rowsEl) {
        rowsEl.innerHTML = buildRowsHtml(filtered);
        bindListEvents();
      }
    };
    bindListEvents();
  }

  // ==================== SETTINGS, #7 NOVA SKINS, #8 HEATMAP & BADGES, #5 AI ENDPOINT ====================
  function renderSettings() {
    const el = document.getElementById("view-settings");
    const s = dbState.settings;
    const xp = getTotalXp();
    const streak = computeStreak();
    const logs = dbState.session_logs || [];
    const avgOf = (k) =>
      logs.length ? Math.round(logs.reduce((acc, r) => acc + Number(r[k] || 0), 0) / logs.length) : 0;
    const skills = [
      { label: "Listening", val: avgOf("listening_score") },
      { label: "Reading", val: avgOf("reading_score") },
      { label: "Writing", val: avgOf("writing_score") },
      { label: "Speaking", val: avgOf("speaking_score") }
    ];
    const skillsHtml = skills
      .map(
        (sk) =>
          "<div class='skill-bar-row'>" +
          "<div class='skill-bar-head'><span>" + sk.label + "</span><span>" + sk.val + "%</span></div>" +
          "<div class='skill-bar-track'><div class='skill-bar-fill' style='width:" + sk.val + "%'></div></div></div>"
      )
      .join("");

    // #7 Nova Skins
    const skinsHtml = Mascot.SKINS.map((sk) => {
      const unlocked = xp >= sk.minXp;
      const active = (s.nova_skin || "cyber") === sk.id;
      return (
        "<button type='button' class='skin-card " + (active ? "active " : "") + (!unlocked ? "locked" : "") + "' data-skin='" + esc(sk.id) + "' " + (!unlocked ? "disabled" : "") + ">" +
        Mascot.buildSvg("idle", 56, sk.id) +
        "<strong>" + esc(sk.name) + "</strong>" +
        "<span>" + (unlocked ? (active ? "Attiva" : "Usa skin") : "🔒 " + sk.minXp + " XP") + "</span>" +
        "</button>"
      );
    }).join("");

    // #8 Heatmap 30 days + Badges
    const hmCells = CoachFeatures.buildHeatmap30(logs)
      .map((c) => "<div class='hm-cell l" + c.lvl + "' title='" + esc(c.date) + ": " + c.mins + " min'></div>")
      .join("");
    const badges = CoachFeatures.computeBadges(dbState, streak);
    const unlockedBadges = badges.filter((b) => b.unlocked).length;
    const badgesHtml = badges
      .map(
        (b) =>
          "<div class='badge-card " + (b.unlocked ? "unlocked" : "locked") + "'>" +
          "<span class='badge-ico'>" + b.emoji + "</span>" +
          "<div style='min-width:0;'><strong style='display:block;font-size:0.8rem;'>" + esc(b.title) + "</strong>" +
          "<span class='muted' style='font-size:0.7rem;'>" + esc(b.desc) + "</span></div></div>"
      )
      .join("");

    const aiCfg = loadAiConfig();
    const swActive = "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);

    el.innerHTML =
      "<h2 style='margin:0 0 10px;font-size:1.25rem;'>Profilo, Nova &amp; Opzioni</h2>" +

      "<div class='card'><h3 style='margin:0 0 4px;font-size:1rem;'>&#10024; Personalizza Nova (Evoluzioni XP)</h3>" +
      "<p class='muted' style='margin:0;font-size:0.8rem;'>Hai <strong>" + xp + " XP</strong>. Sblocca nuovi stili e accessori allenandoti!</p>" +
      "<div class='skin-grid'>" + skinsHtml + "</div></div>" +

      "<div class='card'><div class='row-gap' style='justify-content:space-between;'>" +
      "<h3 style='margin:0;font-size:1rem;'>&#128293; Heatmap Ultimi 30 Giorni</h3>" +
      "<span class='pill pill-primary'>" + logs.length + " sessioni</span></div>" +
      "<div class='heatmap-grid'>" + hmCells + "</div>" +
      "<div class='muted' style='font-size:0.72rem;margin-bottom:12px;'>Ogni quadratino mostra la tua intensità giornaliera.</div>" +
      "<h3 style='margin:0 0 8px;font-size:1rem;'>Le tue 4 Skill</h3>" +
      skillsHtml +
      "</div>" +

      "<div class='card'><div class='row-gap' style='justify-content:space-between;'>" +
      "<h3 style='margin:0;font-size:1rem;'>&#127942; Badge &amp; Traguardi</h3>" +
      "<span class='pill pill-success'>" + unlockedBadges + "/" + badges.length + "</span></div>" +
      "<div class='badge-grid'>" + badgesHtml + "</div></div>" +

      "<div class='card'><h3 style='margin:0 0 6px;font-size:1rem;'>&#129504; Cervello AI Opzionale (Chat Nova)</h3>" +
      "<p class='muted' style='margin:0 0 10px;font-size:0.8rem;'>Collega Ollama/LM Studio locale o un endpoint OpenAI-compatibile per chattare liberamente con Nova sulle AI News. Resta salvato solo su questo dispositivo.</p>" +
      "<div class='field-group'><label>Endpoint URL (OpenAI-compatibile)</label>" +
      "<input id='optAiUrl' type='text' value='" + esc(aiCfg.endpoint || "") + "' placeholder='es. http://127.0.0.1:11434/v1/chat/completions' /></div>" +
      "<div class='field-group'><label>Modello</label>" +
      "<input id='optAiModel' type='text' value='" + esc(aiCfg.model || "") + "' placeholder='es. qwen2.5:7b oppure gpt-4o-mini' /></div>" +
      "<div class='field-group'><label>API Key (opzionale per server locali)</label>" +
      "<input id='optAiKey' type='text' value='" + esc(aiCfg.apiKey || "") + "' placeholder='sk-... (lascia vuoto per Ollama locale)' /></div>" +
      "<button type='button' class='btn btn-secondary btn-full' id='btnSaveAiCfg'>Salva Configurazione AI</button></div>" +

      "<div class='card'><h3 style='margin:0 0 10px;font-size:1rem;'>Preferenze App</h3>" +
      "<div class='field-group'><label>Obiettivo giornaliero (minuti)</label>" +
      "<input id='optGoal' type='number' min='3' max='60' value='" + esc(s.daily_goal_minutes) + "' /></div>" +
      "<div class='field-group'><label>Accento voce Nova</label><select id='optAccent'>" +
      "<option value='en-US' " + (s.accent === "en-US" ? "selected" : "") + ">Inglese Americano (en-US)</option>" +
      "<option value='en-GB' " + (s.accent === "en-GB" ? "selected" : "") + ">Inglese Britannico (en-GB)</option></select></div>" +
      "<div class='field-group'><label>Velocit\u00e0 voce</label><select id='optSpeed'>" +
      "<option value='0.85' " + (s.default_speed === "0.85" ? "selected" : "") + ">0.85x (Chiara)</option>" +
      "<option value='0.95' " + (s.default_speed === "0.95" ? "selected" : "") + ">0.95x (Naturale)</option>" +
      "<option value='1.1' " + (s.default_speed === "1.1" ? "selected" : "") + ">1.1x (Veloce)</option></select></div>" +
      "<div class='field-group'><label>Tema grafico</label><select id='optTheme'>" +
      "<option value='dark' " + (s.theme === "dark" ? "selected" : "") + ">Cyber Dark (Consigliato)</option>" +
      "<option value='light' " + (s.theme === "light" ? "selected" : "") + ">Chiaro Luminoso</option>" +
      "<option value='auto' " + (s.theme === "auto" ? "selected" : "") + ">Automatico Sistema</option></select></div>" +
      "<div class='field-group'><label>Effetti sonori Web Audio</label><select id='optSfx'>" +
      "<option value='true' " + (s.sfx_enabled !== "false" ? "selected" : "") + ">Attivi</option>" +
      "<option value='false' " + (s.sfx_enabled === "false" ? "selected" : "") + ">Disattivati</option></select></div>" +
      "<button type='button' class='btn btn-primary btn-full' id='btnOptSave'>Salva Preferenze</button></div>" +

      "<div class='card'><h3 style='margin:0 0 8px;font-size:1rem;'>Sincronizza &amp; Aggiornamenti Automatici</h3>" +
      "<p class='muted' style='margin:0 0 10px;font-size:0.84rem;'>Formato JSON 100% compatibile con PC. Su iPhone l'app verifica automaticamente nuove versioni da GitHub a ogni apertura.</p>" +
      "<div class='row-gap'>" +
      "<button type='button' class='btn btn-secondary' id='btnLiteExport' style='flex:1;'>Esporta JSON</button>" +
      "<label class='btn btn-secondary' style='flex:1;margin:0;'>Importa JSON<input id='liteImportFile' type='file' accept='.json' class='hidden' /></label>" +
      "</div>" +
      "<div class='row-gap' style='justify-content:space-between;margin-top:12px;padding-top:10px;border-top:1px solid var(--border);'>" +
      "<div class='muted' style='font-size:0.78rem;'>Versione: <strong>v" + esc(appVersionInfo.version) + "</strong>" +
      (appVersionInfo.build ? " (" + esc(appVersionInfo.build.slice(-7)) + ")" : "") +
      "<br/>Cache PWA: <strong>" + (swActive ? "Attiva" : "Pronta su HTTPS") + "</strong></div>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnCheckUpdate'>&#8635; Verifica aggiornamenti</button>" +
      "</div></div>";

    el.querySelectorAll("[data-skin]").forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.getAttribute("data-skin");
        dbState.settings.nova_skin = sid;
        Mascot.setSkin(sid);
        saveState();
        Sfx.good();
        toast("Skin di Nova aggiornata!");
        renderSettings();
      };
    });

    document.getElementById("btnSaveAiCfg").onclick = () => {
      saveAiConfig({
        endpoint: document.getElementById("optAiUrl").value.trim(),
        model: document.getElementById("optAiModel").value.trim(),
        apiKey: document.getElementById("optAiKey").value.trim()
      });
      toast("Configurazione AI salvata localmente!");
    };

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

    document.getElementById("btnCheckUpdate").onclick = () => checkForAppUpdate(true);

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

  // ==================== INTERACTIVE PLAY OVERLAY LAUNCHERS ====================
  function openPlayOverlay(title, sub, showItBtn) {
    document.getElementById("playTitle").textContent = title;
    document.getElementById("playSub").textContent = sub;
    document.getElementById("btnPlayToggleIt").classList.toggle("hidden", !showItBtn);
    document.getElementById("playOverlay").classList.remove("hidden");
    window.clearInterval(playTimer);
    playTimer = window.setInterval(() => {
      if (play && !play.result) play.elapsed += 1;
    }, 1000);
    renderPlay();
  }

  function startNewsQuiz(article) {
    Sfx.unlock();
    const vocab = (article.vocab || []).filter((v) => v.term && v.translation_it).slice(0, 5);
    const quizCards = (article.quiz || []).map((q) => ({
      data: q,
      chosenIdx: null,
      checked: false,
      isCorrect: false
    }));

    play = {
      kind: "news_quiz",
      article,
      mode: "news_quiz",
      steps: vocab.length >= 3 ? ["news_match", "news_questions"] : ["news_questions"],
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      mascotMood: "excited",
      showIt: false,
      vocab,
      matchLeft: shuffle(vocab.map((v) => ({ id: v.id, text: v.term }))),
      matchRight: shuffle(vocab.map((v) => ({ id: v.id, text: v.translation_it }))),
      selLeft: null,
      selRight: null,
      matchedIds: new Set(),
      matchMistakes: 0,
      quizCards,
      quizIdx: 0,
      result: null
    };
    openPlayOverlay("AI News Quiz", article.category + " · " + article.level, true);
  }

  // #2 Shadowing Studio Launcher
  function startShadowing(article) {
    Sfx.unlock();
    const rawText = (article.paragraphs || []).map((p) => p.en).join(" ");
    const sentences = rawText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 25 && s.length <= 135);
    const lines = [article.title_en, ...sentences].slice(0, 3);

    play = {
      kind: "shadowing",
      article,
      mode: "shadowing",
      steps: ["shadowing"],
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      mascotMood: "idle",
      showIt: false,
      shadowLines: lines,
      shadowIdx: 0,
      recording: false,
      lastEval: null,
      shadowScores: [],
      result: null
    };
    openPlayOverlay("Shadowing Vocale", "Ripeti ad alta voce con Nova", false);
  }

  // #5 Free AI Chat with Nova Launcher
  function startNewsChat(article) {
    Sfx.unlock();
    const aiCfg = loadAiConfig();
    const opening = `Hey! I just read "${article.title_en}". What do you think about this AI development?`;
    play = {
      kind: "news_chat",
      article,
      mode: "news_chat",
      steps: ["news_chat"],
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      mascotMood: "excited",
      showIt: false,
      aiConnected: Boolean(aiCfg.endpoint),
      chatHistory: [{ role: "assistant", text: opening }],
      chatTip: aiCfg.endpoint
        ? "Modalità AI Live attiva! Scrivi liberamente in inglese."
        : "Modalità guidata offline attiva. Collega Ollama o OpenAI in Opzioni per risposte AI illimitate!",
      chatBusy: false,
      chatTurns: 0,
      result: null
    };
    openPlayOverlay("Discuti con Nova", article.category + " · AI Chat", false);
    Speech.say(opening);
  }

  // #12 Grammar Bite Quiz Launcher
  function startGrammarQuiz(bite) {
    Sfx.unlock();
    play = {
      kind: "grammar_bite",
      bite,
      mode: "grammar_bite",
      steps: ["news_questions"],
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      mascotMood: "thinking",
      showIt: false,
      quizCards: (bite.quiz || []).map((q) => ({ data: q, chosenIdx: null, checked: false, isCorrect: false })),
      quizIdx: 0,
      result: null
    };
    openPlayOverlay(bite.title, "Grammar Bite · " + bite.level, true);
  }

  // #9 Mistake Lab Launcher
  function startMistakeLab() {
    Sfx.unlock();
    const list = (dbState.mistakes || []).slice(0, 6);
    if (!list.length) {
      toast("Nessun errore nel Mistake Lab!");
      return;
    }
    play = {
      kind: "mistake_lab",
      mode: "mistake_lab",
      steps: ["news_questions"],
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      mascotMood: "thinking",
      showIt: false,
      quizCards: list.map((m) => ({ data: m, chosenIdx: null, checked: false, isCorrect: false, mistakeId: m.id })),
      quizIdx: 0,
      result: null
    };
    openPlayOverlay("Mistake Lab", "Riscatta i tuoi errori con Nova", true);
  }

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
    const shuffledStoryChoices = ((unit.interactive_story && unit.interactive_story.scenes) || []).map((sc) =>
      shuffle(sc.choices || [])
    );

    play = {
      kind: "unit",
      unit,
      mode,
      steps,
      stepIdx: 0,
      elapsed: 0,
      combo: 0,
      maxCombo: 0,
      liveXp: 0,
      mascotMood: "idle",
      showIt: false,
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
      shuffledStoryChoices,
      missionHistory: [{ role: "assistant", text: mission.opening_line_en }],
      completedGoals: [],
      missionTip: "",
      missionUserTurns: 0,
      missionTurnScores: [],
      result: null
    };

    openPlayOverlay(unit.title, unit.level + " · " + unit.context_label, false);
  }

  function closePlay() {
    Speech.stop();
    CoachFeatures.Shadowing.stop();
    window.clearInterval(playTimer);
    playTimer = null;
    play = null;
    document.getElementById("playOverlay").classList.add("hidden");
    document.getElementById("btnPlayToggleIt").classList.add("hidden");
    renderCurrentTab();
  }

  function addPlayCombo(ok) {
    if (!play) return;
    if (ok) {
      play.combo += 1;
      play.maxCombo = Math.max(play.maxCombo, play.combo);
      play.liveXp += 5 + Math.min(8, play.combo);
      play.mascotMood = play.combo >= 3 ? "excited" : "happy";
      Sfx.good();
    } else {
      play.combo = 0;
      play.mascotMood = "oops";
      Sfx.bad();
    }
    updatePlayHud();
  }

  function updatePlayHud() {
    if (!play) return;
    document.getElementById("playCombo").textContent = "x" + play.combo;
    document.getElementById("playXp").textContent = "+" + play.liveXp;
    document.getElementById("btnPlaySfx").textContent = dbState.settings.sfx_enabled !== "false" ? "Audio ON" : "Audio OFF";
    const itBtn = document.getElementById("btnPlayToggleIt");
    if (itBtn) {
      itBtn.textContent = play.showIt ? "IT: ON" : "IT: OFF";
      itBtn.classList.toggle("btn-primary", play.showIt);
      itBtn.classList.toggle("btn-secondary", !play.showIt);
    }

    let pct = 100;
    if (!play.result) {
      const cur = play.steps[play.stepIdx];
      let sub = 0;
      if (cur === "news_match") sub = play.matchedIds.size / Math.max(1, play.matchLeft.length);
      else if (cur === "news_questions") sub = play.quizIdx / Math.max(1, play.quizCards.length);
      else if (cur === "shadowing") sub = play.shadowIdx / Math.max(1, play.shadowLines.length);
      else if (cur === "news_chat") sub = Math.min(1, play.chatTurns / 3);
      else if (cur === "arcade") {
        if (play.arcadePhase === "match") sub = (play.matchedIds.size / Math.max(1, play.matchLeft.length)) * 0.4;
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
    play.mascotMood = "idle";
    if (play.stepIdx < play.steps.length - 1) {
      play.stepIdx += 1;
      renderPlay();
    } else {
      finishPlaySession();
    }
  }

  function finishPlaySession() {
    let scores;
    let lessonId;
    if (play.kind === "news_quiz" || play.kind === "grammar_bite" || play.kind === "mistake_lab") {
      const qTotal = Math.max(1, play.quizCards.length);
      const qRight = play.quizCards.filter((c) => c.isCorrect).length;
      const qPct = Math.round((qRight / qTotal) * 100);
      const matchPct = Math.max(50, 100 - (play.matchMistakes || 0) * 12);
      scores = {
        listening: qPct,
        reading: Math.round((qPct + matchPct) / 2),
        writing: qPct,
        speaking: matchPct
      };
      lessonId =
        play.kind === "news_quiz"
          ? "news_" + play.article.id
          : play.kind === "grammar_bite"
          ? play.bite.id
          : "mistake_lab";
    } else if (play.kind === "shadowing") {
      const avg = play.shadowScores.length
        ? Math.round(play.shadowScores.reduce((a, b) => a + b, 0) / play.shadowScores.length)
        : 75;
      scores = { listening: avg, reading: avg, writing: 80, speaking: avg };
      lessonId = "shadow_" + (play.article ? play.article.id : "daily");
    } else if (play.kind === "news_chat") {
      const sc = Math.min(100, 68 + play.chatTurns * 10);
      scores = { listening: sc, reading: sc, writing: sc, speaking: sc };
      lessonId = "chat_" + (play.article ? play.article.id : "daily");
    } else {
      const builders = play.arcadeCards.filter((c) => c.kind === "builder");
      const picks = play.arcadeCards.filter((c) => c.kind === "audio");
      const bScore = builders.length ? Math.round((builders.filter((c) => c.isCorrect).length / builders.length) * 100) : 80;
      const aScore = picks.length ? Math.round((picks.filter((c) => c.isCorrect).length / picks.length) * 100) : 80;
      const matchScore = Math.max(45, 100 - play.matchMistakes * 12);
      const storyAvg = play.storyScores.length
        ? Math.round(play.storyScores.reduce((a, b) => a + b, 0) / play.storyScores.length)
        : 78;
      const goals = play.unit.live_mission.goals || [];
      const goalPct = goals.length ? Math.round((play.completedGoals.length / goals.length) * 100) : 75;
      const turnAvg = play.missionTurnScores.length
        ? Math.round(play.missionTurnScores.reduce((a, b) => a + b, 0) / play.missionTurnScores.length)
        : 72;
      scores = {
        listening: Math.round((aScore + storyAvg) / 2),
        reading: Math.round((matchScore + storyAvg) / 2),
        writing: bScore,
        speaking: Math.round((goalPct + turnAvg) / 2)
      };
      lessonId = play.unit.id;
    }

    play.mascotMood = "celebrating";
    play.result = recordCompletedSession(lessonId, play.mode, play.elapsed, scores);
    Sfx.fanfare();
    Mascot.burstConfetti(32);
    renderPlay();
  }

  function renderPlay() {
    if (!play) return;
    updatePlayHud();
    const el = document.getElementById("playBody");

    if (play.result) {
      const celebMsg =
        play.result.average_score >= 85
          ? "Phenomenal job! Your English is leveling up fast!"
          : "Awesome practice! Every session makes you sharper!";
      el.innerHTML =
        "<div class='card card-hero' style='text-align:center;'>" +
        Mascot.renderStage({
          mood: "celebrating",
          size: 86,
          name: "Nova · Victory!",
          message: celebMsg,
          listenText: celebMsg
        }) +
        "<span class='pill pill-success'>&#127942; Completato!</span>" +
        "<h2 style='margin:10px 0 6px;'>+" + play.result.xp_earned + " XP</h2>" +
        "<p class='muted'>Combo max: <strong>x" + play.maxCombo + "</strong> &middot; Media <strong>" + play.result.average_score + "%</strong></p>" +
        (play.kind === "news_quiz" && play.article
          ? "<button type='button' class='btn btn-secondary btn-full' id='btnSaveNewsAfterQuiz' style='margin-bottom:10px;'>+ Salva tutte le parole della news in SRS</button>"
          : "") +
        "<button type='button' class='btn btn-primary btn-full' id='btnPlayDone'>Torna all'App</button></div>";

      Mascot.bindInteractions(el, (txt) => Speech.say(txt));
      const saveBtn = document.getElementById("btnSaveNewsAfterQuiz");
      if (saveBtn && play.article) {
        saveBtn.onclick = () => {
          let added = 0;
          (play.article.vocab || []).forEach((v) => {
            if (saveNewsVocabToSrs(v, play.article.title_en)) added += 1;
          });
          toast(added ? `Salvate ${added} parole AI nelle Flashcards!` : "Parole già salvate nel mazzo SRS!");
        };
      }
      document.getElementById("btnPlayDone").onclick = closePlay;
      return;
    }

    const act = play.steps[play.stepIdx];
    if (act === "news_match") renderPlaySpeedMatch(el, "AI News Vocab Match", "Match today's AI news keywords with their Italian meanings!");
    else if (act === "news_questions") renderPlayNewsQuiz(el);
    else if (act === "shadowing") renderPlayShadowing(el);
    else if (act === "news_chat") renderPlayNewsChat(el);
    else if (act === "arcade") renderPlayArcade(el);
    else if (act === "story") renderPlayStory(el);
    else renderPlayMission(el);
  }

  // #2 Shadowing Play View
  function renderPlayShadowing(el) {
    if (play.shadowIdx >= play.shadowLines.length) {
      advancePlayAct();
      return;
    }
    const target = play.shadowLines[play.shadowIdx];
    const supported = CoachFeatures.Shadowing.isSupported();
    const ev = play.lastEval;

    const evalHtml = ev
      ? "<div class='feedback-banner " + (ev.score >= 70 ? "ok" : "bad") + "'>" +
        "<div class='row-gap' style='justify-content:space-between;'><strong>Precisione pronuncia: " + ev.score + "%</strong>" +
        "<span class='muted' style='font-size:0.78rem;'>Hai detto: \"" + esc(ev.spoken) + "\"</span></div>" +
        "<div class='sp-words-wrap'>" +
        ev.words.map((w) => "<span class='sp-word " + (w.ok ? "ok" : "miss") + "'>" + esc(w.word) + "</span>").join("") +
        "</div></div>"
      : "";

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'>" +
      "<span class='pill pill-accent'>&#127897; Shadowing " + (play.shadowIdx + 1) + " / " + play.shadowLines.length + "</span></div>" +
      Mascot.renderStage({
        mood: play.recording ? "listening" : (ev ? (ev.score >= 70 ? "happy" : "oops") : "idle"),
        size: 74,
        name: "Nova · Speaking Coach",
        message: play.recording
          ? "I'm listening! Speak clearly in English..."
          : "Listen to the sentence, then tap the microphone and repeat it out loud!",
        listenText: target
      }) +
      "<div class='shadow-target-box'>" + esc(target) + "</div>" +
      "<div class='row-gap' style='margin-bottom:12px;'>" +
      "<button type='button' class='btn btn-secondary btn-xs' style='flex:1;' id='btnShPlayNorm'>&#128266; Ascolta (1x)</button>" +
      "<button type='button' class='btn btn-secondary btn-xs' style='flex:1;' id='btnShPlaySlow'>&#128034; Lento (0.8x)</button></div>" +
      (supported
        ? "<button type='button' class='mic-btn " + (play.recording ? "recording" : "") + "' id='btnShMic'>" +
          (play.recording ? "&#9209; Sto ascoltando... Parla ora!" : "&#127897; Premi e Ripeti in Inglese") +
          "</button>"
        : "<div class='feedback-banner bad'>Il riconoscimento vocale non è disponibile su questo browser. Puoi comunque ascoltare e ripetere ad alta voce, poi premere Avanti!</div>") +
      evalHtml +
      "<button type='button' class='btn " + (ev ? "btn-primary" : "btn-secondary") + " btn-full' id='btnShNext' style='margin-top:12px;'>" +
      (play.shadowIdx < play.shadowLines.length - 1 ? "Prossima frase &rarr;" : "Completa Shadowing &rarr;") +
      "</button></div>";

    Mascot.bindInteractions(el, (txt) => Speech.say(txt));
    document.getElementById("btnShPlayNorm").onclick = () => Speech.say(target, 0.95);
    document.getElementById("btnShPlaySlow").onclick = () => Speech.say(target, 0.78);

    const micBtn = document.getElementById("btnShMic");
    if (micBtn) {
      micBtn.onclick = () => {
        if (play.recording) {
          CoachFeatures.Shadowing.stop();
          play.recording = false;
          renderPlay();
          return;
        }
        Speech.stop();
        play.recording = true;
        renderPlay();
        CoachFeatures.Shadowing.listen(dbState.settings.accent || "en-US", {
          onResult: (spoken) => {
            play.recording = false;
            const res = CoachFeatures.Shadowing.compareSpoken(target, spoken);
            play.lastEval = res;
            play.shadowScores.push(res.score);
            addPlayCombo(res.score >= 70);
            renderPlay();
          },
          onError: (msg) => {
            play.recording = false;
            toast(msg);
            renderPlay();
          },
          onEnd: () => {
            if (play && play.recording) {
              play.recording = false;
              renderPlay();
            }
          }
        });
      };
    }

    document.getElementById("btnShNext").onclick = () => {
      CoachFeatures.Shadowing.stop();
      if (!play.lastEval) play.shadowScores.push(75);
      play.shadowIdx += 1;
      play.lastEval = null;
      play.recording = false;
      renderPlay();
    };
  }

  // #5 Free AI Chat with Nova Play View
  function renderPlayNewsChat(el) {
    const art = play.article;
    const chatHtml = play.chatHistory
      .map(
        (m, idx) =>
          "<div class='chat-bubble " + (m.role === "user" ? "user" : "ai") + "'>" +
          (m.role === "assistant"
            ? "<strong>Nova:</strong> " + esc(m.text) +
              " <button type='button' class='btn btn-secondary btn-xs' style='min-height:26px;padding:2px 8px;margin-left:4px;' data-ncs='" + idx + "'>&#128266;</button>"
            : esc(m.text)) +
          "</div>"
      )
      .join("");

    const starters = [
      "I think this AI breakthrough is super exciting because...",
      "In my opinion, the biggest benefit is...",
      "I'm a bit worried about privacy and safety here."
    ];

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'>" +
      "<span class='pill " + (play.aiConnected ? "pill-live" : "pill-accent") + "'>" +
      (play.aiConnected ? "&#9889; AI Live Endpoint" : "&#128172; Guided Offline Chat") + "</span>" +
      "<span class='muted' style='font-size:0.75rem;'>Turni: " + play.chatTurns + "</span></div>" +
      Mascot.renderStage({
        mood: play.chatBusy ? "thinking" : play.mascotMood,
        size: 68,
        compact: true,
        name: "Nova · AI Discussion",
        message: play.chatBusy ? "Thinking of a reply..." : art.title_en
      }) +
      "<div class='chat-feed' id='newsChatFeed'>" + chatHtml + "</div>" +
      "<div class='h-scroll'>" +
      starters.map((s) => "<button type='button' class='chip' data-nc-chip='" + esc(s) + "'>" + esc(s) + "</button>").join("") +
      "</div>" +
      "<div class='row-gap'>" +
      "<input id='newsChatInput' type='text' style='flex:1;' placeholder='Scrivi la tua opinione in inglese...' " + (play.chatBusy ? "disabled" : "") + " />" +
      "<button type='button' class='btn btn-primary' id='btnNewsChatSend' " + (play.chatBusy ? "disabled" : "") + ">Invia</button></div>" +
      (play.chatTip ? "<div class='feedback-banner ok' style='margin-top:10px;'><strong>Nova Tip:</strong> " + esc(play.chatTip) + "</div>" : "") +
      "<button type='button' class='btn " + (play.chatTurns >= 2 ? "btn-success" : "btn-secondary") + " btn-full' id='btnFinishNewsChat' style='margin-top:10px;'>Concludi Chat &amp; Incassa XP</button></div>";

    Mascot.bindInteractions(el, (txt) => Speech.say(txt));
    const feed = document.getElementById("newsChatFeed");
    if (feed) feed.scrollTop = feed.scrollHeight;

    el.querySelectorAll("[data-ncs]").forEach((b) => {
      b.onclick = () => {
        const msg = play.chatHistory[Number(b.getAttribute("data-ncs"))];
        if (msg) Speech.say(msg.text);
      };
    });
    el.querySelectorAll("[data-nc-chip]").forEach((b) => {
      b.onclick = () => {
        const inp = document.getElementById("newsChatInput");
        if (inp) { inp.value = b.getAttribute("data-nc-chip"); inp.focus(); }
      };
    });

    const send = async () => {
      const inp = document.getElementById("newsChatInput");
      const txt = (inp ? inp.value : "").trim();
      if (!txt || play.chatBusy) return;
      play.chatHistory.push({ role: "user", text: txt });
      play.chatBusy = true;
      play.chatTurns += 1;
      renderPlay();

      const res = await CoachFeatures.NovaChat.sendTurn({
        article: art,
        history: play.chatHistory,
        userMessage: txt,
        aiConfig: loadAiConfig()
      });
      if (!play) return;
      play.chatBusy = false;
      play.chatHistory.push({ role: "assistant", text: res.reply });
      play.chatTip = res.tip;
      addPlayCombo(true);
      Speech.say(res.reply);
      renderPlay();
    };

    document.getElementById("btnNewsChatSend").onclick = send;
    document.getElementById("newsChatInput").onkeydown = (e) => { if (e.key === "Enter") send(); };
    document.getElementById("btnFinishNewsChat").onclick = finishPlaySession;
  }

  function renderPlaySpeedMatch(el, badgeTitle, mascotPrompt) {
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
      Mascot.renderStage({
        mood: done ? "celebrating" : play.mascotMood,
        size: 70,
        compact: true,
        name: "Nova · Speed Match",
        message: done ? "Clean sweep! Ready for the next challenge?" : mascotPrompt,
        listenText: done ? "Clean sweep! Ready for the next challenge?" : mascotPrompt
      }) +
      "<div class='row-gap' style='justify-content:space-between;'>" +
      "<span class='pill pill-primary'>" + esc(badgeTitle) + "</span>" +
      "<span class='muted'>" + play.matchedIds.size + " / " + play.matchLeft.length + "</span></div>" +
      "<div class='match-grid'><div class='match-col'>" + lHtml + "</div><div class='match-col'>" + rHtml + "</div></div>" +
      (done ? "<button type='button' class='btn btn-primary btn-full' id='btnGoNextMatch'>Continua &rarr;</button>" : "") +
      "</div>";

    Mascot.bindInteractions(el, (txt) => Speech.say(txt));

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
        renderPlay();
      } else {
        const bl = el.querySelector("[data-ml='" + play.selLeft + "']");
        const br = el.querySelector("[data-mr='" + play.selRight + "']");
        play.matchMistakes += 1;
        play.selLeft = null;
        play.selRight = null;
        addPlayCombo(false);
        if (bl) bl.classList.add("shake-err");
        if (br) br.classList.add("shake-err");
        window.setTimeout(() => { if (play && !play.result) renderPlay(); }, 280);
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
        else renderPlay();
      };
    });
    el.querySelectorAll("[data-mr]").forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute("data-mr");
        play.selRight = play.selRight === id ? null : id;
        if (play.selLeft && play.selRight) checkPair();
        else renderPlay();
      };
    });

    const goBtn = document.getElementById("btnGoNextMatch");
    if (goBtn) {
      goBtn.onclick = () => {
        if (play.kind === "news_quiz") advancePlayAct();
        else {
          play.arcadePhase = "cards";
          play.arcadeIdx = 0;
          play.mascotMood = "idle";
          renderPlay();
        }
      };
    }
  }

  function renderPlayNewsQuiz(el) {
    if (play.quizIdx >= play.quizCards.length) {
      advancePlayAct();
      return;
    }
    const card = play.quizCards[play.quizIdx];
    const q = card.data;
    const typeLabel =
      play.kind === "mistake_lab"
        ? "Mistake Lab"
        : play.kind === "grammar_bite"
        ? "Grammar Quiz"
        : q.type === "cloze"
        ? "Fill in the Blank"
        : q.type === "vocab"
        ? "AI Vocabulary"
        : "Reading Comprehension";

    const optsHtml = (q.options_en || [])
      .map((optEn, oi) => {
        let cls = "quiz-opt";
        if (card.checked) {
          if (oi === q.answer_index) cls += " correct";
          else if (card.chosenIdx === oi) cls += " wrong";
        }
        const optIt = q.options_it && q.options_it[oi];
        return (
          "<button type='button' class='" + cls + "' data-nq='" + oi + "' " + (card.checked ? "disabled" : "") + ">" +
          esc(optEn) +
          (play.showIt && optIt ? "<span class='quiz-opt-it'><span class='it-tag'>IT</span> " + esc(optIt) + "</span>" : "") +
          "</button>"
        );
      })
      .join("");

    const mood = card.checked ? (card.isCorrect ? "happy" : "oops") : "thinking";

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'>" +
      "<span class='pill pill-accent'>" + esc(typeLabel) + "</span>" +
      "<span class='muted'>" + (play.quizIdx + 1) + " / " + play.quizCards.length + "</span></div>" +
      Mascot.renderStage({
        mood,
        size: 76,
        name: "Nova asks...",
        message: q.question_en,
        translationIt: q.question_it || "",
        showIt: play.showIt,
        listenText: q.question_en
      }) +
      "<div class='quiz-options'>" + optsHtml + "</div>" +
      (card.checked
        ? "<div class='feedback-banner " + (card.isCorrect ? "ok" : "bad") + "'>" +
          "<strong>" + (card.isCorrect ? "Spot on!" : "Almost!") + "</strong> " +
          esc(q.explanation_en || "") +
          (play.showIt && q.explanation_it
            ? "<div class='muted' style='font-size:0.82rem;margin-top:5px;'><span class='it-tag'>IT</span> " + esc(q.explanation_it) + "</div>"
            : "") +
          "</div>" +
          "<button type='button' class='btn btn-primary btn-full' id='btnNextNewsQ'>Continua &rarr;</button>"
        : "") +
      "</div>";

    Mascot.bindInteractions(el, (txt) => Speech.say(txt));

    el.querySelectorAll("[data-nq]").forEach((btn) => {
      btn.onclick = () => {
        card.chosenIdx = Number(btn.getAttribute("data-nq"));
        card.isCorrect = card.chosenIdx === q.answer_index;
        card.checked = true;
        addPlayCombo(card.isCorrect);
        if (card.isCorrect) {
          Speech.say(q.options_en[q.answer_index]);
          if (play.kind === "mistake_lab" && card.mistakeId) {
            removeMistake(card.mistakeId);
            toast("Errore riscattato dal Mistake Lab!");
          }
        } else if (play.kind !== "mistake_lab") {
          recordMistake({ ...q, source: typeLabel });
        }
        renderPlay();
      };
    });

    const nxt = document.getElementById("btnNextNewsQ");
    if (nxt) {
      nxt.onclick = () => {
        play.quizIdx += 1;
        play.mascotMood = "idle";
        renderPlay();
      };
    }
  }

  function renderPlayArcade(el) {
    if (play.arcadePhase === "match") {
      renderPlaySpeedMatch(el, "Speed Match", "Tap an English expression and match its Italian meaning!");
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
        "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'><span class='pill pill-primary'>Componi la frase</span><span class='muted'>" + (play.arcadeIdx + 1) + "/" + play.arcadeCards.length + "</span></div>" +
        Mascot.renderStage({
          mood: card.checked ? (card.isCorrect ? "happy" : "oops") : "thinking",
          size: 72,
          name: "Nova · Sentence Builder",
          message: `Build this in English: "${b.prompt_it}"`,
          translationIt: b.hint_it || "",
          showIt: Boolean(b.hint_it)
        }) +
        "<div class='tile-tray'>" + tray + "</div>" +
        "<div class='tile-bank'>" + bank + "</div>" +
        (card.checked
          ? "<div class='feedback-banner " + (card.isCorrect ? "ok" : "bad") + "'><strong>" + (card.isCorrect ? "Perfetto!" : "Frase corretta:") + "</strong><div>" + esc(b.target_en) + "</div></div>" +
            "<button type='button' class='btn btn-primary btn-full' id='btnNextCard'>Continua &rarr;</button>"
          : "<div class='row-gap'><button type='button' class='btn btn-secondary' id='btnClearT'>Svuota</button>" +
            "<button type='button' class='btn btn-primary' style='flex:1;' id='btnCheckT' " + (card.selectedIdxs.length ? "" : "disabled") + ">Controlla</button></div>") +
        "</div>";

      Mascot.bindInteractions(el, (txt) => Speech.say(txt));
      el.querySelectorAll("[data-bi]").forEach((btn) => {
        btn.onclick = () => {
          const i = Number(btn.getAttribute("data-bi"));
          if (!used.has(i)) { card.selectedIdxs.push(i); renderPlayArcade(el); }
        };
      });
      el.querySelectorAll("[data-tp]").forEach((btn) => {
        btn.onclick = () => { card.selectedIdxs.splice(Number(btn.getAttribute("data-tp")), 1); renderPlayArcade(el); };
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
      if (nxt) nxt.onclick = () => { play.arcadeIdx += 1; play.mascotMood = "idle"; renderPlay(); };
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
        "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'><span class='pill pill-primary'>Ascolto Lampo</span><span class='muted'>" + (play.arcadeIdx + 1) + "/" + play.arcadeCards.length + "</span></div>" +
        Mascot.renderStage({
          mood: card.checked ? (card.isCorrect ? "happy" : "oops") : "idle",
          size: 72,
          name: "Nova · Listening",
          message: a.prompt_it,
          listenText: a.audio_en
        }) +
        "<button type='button' class='btn btn-primary btn-full' id='btnHearPick' style='margin-bottom:10px;'>&#128266; Ascolta la frase da Nova</button>" +
        "<div class='quiz-options'>" + opts + "</div>" +
        (card.checked
          ? "<div class='feedback-banner " + (card.isCorrect ? "ok" : "bad") + "'><strong>" + (card.isCorrect ? "Esatto!" : "Quasi!") + "</strong> <em>\"" + esc(a.audio_en) + "\"</em><div class='muted' style='font-size:0.82rem;margin-top:4px;'>" + esc(a.explanation_it) + "</div></div>" +
            "<button type='button' class='btn btn-primary btn-full' id='btnNextCard'>Continua &rarr;</button>"
          : "") +
        "</div>";

      Mascot.bindInteractions(el, (txt) => Speech.say(txt));
      document.getElementById("btnHearPick").onclick = () => Speech.say(a.audio_en);
      el.querySelectorAll("[data-ap]").forEach((btn) => {
        btn.onclick = () => {
          card.chosenIdx = Number(btn.getAttribute("data-ap"));
          card.isCorrect = card.chosenIdx === a.answer_index;
          card.checked = true;
          addPlayCombo(card.isCorrect);
          if (!card.isCorrect) {
            recordMistake({
              question_en: `Listening: "${a.audio_en}" — ${a.prompt_it}`,
              options_en: a.options,
              answer_index: a.answer_index,
              explanation_en: a.explanation_it,
              source: "Listening"
            });
          }
          renderPlayArcade(el);
        };
      });
      const nxt = document.getElementById("btnNextCard");
      if (nxt) nxt.onclick = () => { play.arcadeIdx += 1; play.mascotMood = "idle"; renderPlay(); };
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
    const choices = (play.shuffledStoryChoices && play.shuffledStoryChoices[play.storyIdx]) || sc.choices || [];
    const feedHtml = play.storyFeed
      .map((m) => "<div class='chat-bubble " + (m.role === "user" ? "user" : "ai") + "'>" + esc(m.text) + "</div>")
      .join("");
    const curBubble = !play.storyChoice
      ? "<div class='chat-bubble ai'><strong>" + esc(story.partner_name) + ":</strong> " +
        (play.storyHideText ? "<em>(Solo audio: premi Ascolta)</em>" : esc(sc.partner_line)) + "</div>"
      : "";

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'>" +
      "<span class='pill pill-primary'>Storia " + (play.storyIdx + 1) + " / " + scenes.length + "</span>" +
      "<div class='row-gap-sm'>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnStHear'>&#128266; Ascolta</button>" +
      "<button type='button' class='btn btn-secondary btn-xs' id='btnStToggle'>" + (play.storyHideText ? "Mostra testo" : "Solo audio") + "</button></div></div>" +
      Mascot.renderStage({
        mood: play.storyChoice ? (play.storyChoice.quality === "awkward" ? "oops" : "happy") : "idle",
        size: 66,
        compact: true,
        name: "Nova · Story Guide",
        message: play.storyChoice
          ? (play.storyChoice.quality === "best" ? "Natural native choice!" : "Good try! Check the tip below.")
          : `You're talking with ${story.partner_name}. Pick the most natural reply!`,
        listenText: sc.partner_line
      }) +
      "<div class='chat-feed' id='liteStoryFeed'>" + feedHtml + curBubble + "</div>" +
      (!play.storyChoice
        ? "<div class='quiz-options'>" +
          choices.map((c, idx) => "<button type='button' class='quiz-opt' data-sc='" + idx + "'>" + esc(c.text_en) + "</button>").join("") +
          "</div>"
        : "<div class='feedback-banner " + (play.storyChoice.quality === "awkward" ? "bad" : "ok") + "'><strong>" +
          (play.storyChoice.quality === "best" ? "Scelta Top!" : (play.storyChoice.quality === "ok" ? "Funziona!" : "Un po' rigida!")) +
          "</strong> " + esc(play.storyChoice.feedback_it) + "</div>" +
          "<button type='button' class='btn btn-primary btn-full' id='btnStNext'>" +
          (play.storyIdx < scenes.length - 1 ? "Scena successiva &rarr;" : "Avanti &rarr;") + "</button>") +
      "</div>";

    Mascot.bindInteractions(el, (txt) => Speech.say(txt));
    const sf = document.getElementById("liteStoryFeed");
    if (sf) sf.scrollTop = sf.scrollHeight;
    document.getElementById("btnStHear").onclick = () => Speech.say(sc.partner_line);
    document.getElementById("btnStToggle").onclick = () => { play.storyHideText = !play.storyHideText; renderPlayStory(el); };
    el.querySelectorAll("[data-sc]").forEach((btn) => {
      btn.onclick = () => {
        const ch = choices[Number(btn.getAttribute("data-sc"))];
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
    if (nxt) nxt.onclick = () => { play.storyIdx += 1; play.storyChoice = null; play.mascotMood = "idle"; renderPlay(); };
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
        return "<div class='goal-pill " + (done ? "done" : "") + "'>" + (done ? "✓ " : "○ ") + esc(g.label_it) + "</div>";
      })
      .join("");
    const chatHtml = play.missionHistory
      .map(
        (msg, idx) =>
          "<div class='chat-bubble " + (msg.role === "user" ? "user" : "ai") + "'>" +
          (msg.role === "assistant"
            ? "<strong>" + esc(m.character_name) + ":</strong> " + esc(msg.text) +
              " <button type='button' class='btn btn-secondary btn-xs' style='min-height:26px;padding:2px 8px;margin-left:4px;' data-ms='" + idx + "'>&#128266;</button>"
            : esc(msg.text)) +
          "</div>"
      )
      .join("");
    const chipsHtml = (m.starter_chips || [])
      .map((c) => "<button type='button' class='chip' data-mc='" + esc(c) + "'>" + esc(c) + "</button>")
      .join("");

    el.innerHTML =
      "<div class='card'>" +
      "<div class='row-gap' style='justify-content:space-between;margin-bottom:8px;'>" +
      "<span class='pill pill-primary'>Missione · " + esc(m.character_name) + "</span>" +
      "<span class='pill'>" + play.completedGoals.length + "/" + goals.length + " obiettivi</span></div>" +
      Mascot.renderStage({
        mood: allDone ? "celebrating" : play.mascotMood,
        size: 64,
        compact: true,
        name: "Nova · Roleplay Coach",
        message: allDone ? "All mission goals complete! Claim your XP!" : m.setting_it
      }) +
      "<div class='goal-list'>" + goalsHtml + "</div>" +
      "<div class='chat-feed' id='liteMissionFeed'>" + chatHtml + "</div>" +
      "<div class='h-scroll'>" + chipsHtml + "</div>" +
      "<div class='row-gap'>" +
      "<input id='liteMissionInput' type='text' style='flex:1;' placeholder='Scrivi in inglese o usa dettatura...' />" +
      "<button type='button' class='btn btn-primary' id='btnLiteSend'>Invia</button></div>" +
      (play.missionTip ? "<div class='feedback-banner ok' style='margin-top:8px;'><strong>Tip:</strong> " + esc(play.missionTip) + "</div>" : "") +
      "<button type='button' class='btn " + (allDone || play.missionUserTurns >= 2 ? "btn-success" : "btn-secondary") + " btn-full' id='btnLiteFinish' style='margin-top:12px;'>" +
      (allDone ? "Missione compiuta! Incassa XP" : "Completa &amp; Incassa XP") + "</button></div>";

    Mascot.bindInteractions(el, (txt) => Speech.say(txt));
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
    document.getElementById("liteMissionInput").onkeydown = (e) => { if (e.key === "Enter") send(); };
    document.getElementById("btnLiteFinish").onclick = finishPlaySession;
  }

  async function checkForAppUpdate(manual = false) {
    if (navigator.onLine === false) {
      if (manual) toast("Sei offline: riprova quando torni connesso.");
      return;
    }
    try {
      const res = await fetch("./version.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("version fetch failed");
      const remote = await res.json();
      if (!remote || !remote.build) return;

      const savedBuild = window.localStorage.getItem(APP_BUILD_KEY);
      appVersionInfo = { version: remote.version || "2.1.0", build: remote.build };

      if (!savedBuild) {
        window.localStorage.setItem(APP_BUILD_KEY, remote.build);
        if (manual) toast("App già aggiornata (v" + appVersionInfo.version + ")!");
        if (activeTab === "settings") renderSettings();
        return;
      }

      if (savedBuild !== remote.build) {
        window.localStorage.setItem(APP_BUILD_KEY, remote.build);
        toast("Nuova versione v" + appVersionInfo.version + " trovata! Aggiornamento...");
        if (swRegistration) {
          try { await swRegistration.update(); } catch (_e) { /* ignore */ }
        }
        if ("caches" in window) {
          try {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          } catch (_e) { /* ignore */ }
        }
        if (!reloadingForUpdate) {
          reloadingForUpdate = true;
          window.setTimeout(() => window.location.reload(), 900);
        }
      } else if (manual) {
        if (swRegistration) swRegistration.update().catch(() => {});
        toast("Hai già l'ultima versione (v" + appVersionInfo.version + ")!");
      }
    } catch (_e) {
      if (manual) toast("Impossibile verificare aggiornamenti ora.");
    }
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
    document.getElementById("btnPlayToggleIt").onclick = async () => {
      if (!play) return;
      play.showIt = !play.showIt;
      if (play.showIt && play.quizCards && play.quizCards[play.quizIdx]) {
        await AiNewsEngine.ensureQuizItalian(play.quizCards[play.quizIdx].data);
      }
      renderPlay();
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => {
          swRegistration = reg;
          reg.update().catch(() => {});
        })
        .catch(() => {});

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloadingForUpdate) return;
        reloadingForUpdate = true;
        window.location.reload();
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        checkForAppUpdate(false);
      }
    });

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
    loadDailyAiNews(false);
    checkForAppUpdate(false);
  }

  window.addEventListener("DOMContentLoaded", init);
  return { switchTab };
})();
