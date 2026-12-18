const CoachFeatures = (() => {
  // ==================== #12 GRAMMAR BITES & TECH PHRASAL VERBS ====================
  const GRAMMAR_BITES = [
    {
      id: "gb_phrasal_tech",
      level: "B1+",
      emoji: "🚀",
      title: "Tech & AI Phrasal Verbs",
      subtitle: "roll out · scale up · break down · figure out",
      summary_it: "Nelle notizie AI i madrelingua preferiscono quasi sempre i phrasal verbs ai verbi latini.",
      points: [
        { en: "roll out = rilasciare gradualmente", it: "OpenAI rolled out the new voice mode today." },
        { en: "scale up = aumentare su larga scala", it: "They need more GPUs to scale up training." },
        { en: "break down = scomporre (o guastarsi)", it: "The agent breaks down complex tasks into steps." },
        { en: "figure out = capire / trovare la soluzione", it: "Researchers figured out why the model hallucinated." }
      ],
      quiz: [
        {
          question_en: "Which phrasal verb means 'to launch a feature gradually to users'?",
          question_it: "Quale phrasal verb significa 'rilasciare una funzione gradualmente agli utenti'?",
          options_en: ["roll out", "break down", "hang up", "drop off"],
          options_it: ["roll out", "break down", "hang up", "drop off"],
          answer_index: 0,
          explanation_en: "'Roll out' is the standard verb for releasing new software or AI features.",
          explanation_it: "'Roll out' è il verbo standard per il rilascio graduale di nuove funzioni software o AI."
        },
        {
          question_en: "Complete: \"Autonomous agents _____ big projects into tiny steps.\"",
          question_it: "Completa: \"Gli agenti autonomi _____ grandi progetti in piccoli passi.\"",
          options_en: ["break down", "turn off", "look after", "give away"],
          options_it: ["break down (scompongono)", "turn off", "look after", "give away"],
          answer_index: 0,
          explanation_en: "'Break down' means dividing something complex into smaller parts.",
          explanation_it: "'Break down' significa dividere qualcosa di complesso in parti più piccole."
        },
        {
          question_en: "Complete: \"I finally _____ how to run the model offline!\"",
          question_it: "Completa: \"Ho finalmente _____ come far girare il modello offline!\"",
          options_en: ["figured out", "scaled down", "checked in", "ran out"],
          options_it: ["figured out (capito)", "scaled down", "checked in", "ran out"],
          answer_index: 0,
          explanation_en: "'Figure out' = understand or solve a problem.",
          explanation_it: "'Figure out' = capire o risolvere un problema."
        }
      ]
    },
    {
      id: "gb_false_friends",
      level: "B1",
      emoji: "🎭",
      title: "False Friends per Italiani",
      subtitle: "actually · eventually · sensible · library",
      summary_it: "Le 4 parole inglesi che ingannano quasi tutti gli italiani (soprattutto nel tech!).",
      points: [
        { en: "actually = in realtà / effettivamente (NON 'attualmente'!)", it: "Actually, the small model is faster. (Attualmente = currently)" },
        { en: "eventually = alla fine / prima o poi (NON 'eventualmente'!)", it: "AI agents will eventually handle routine emails." },
        { en: "sensible = sensato / ragionevole (NON 'sensibile'!)", it: "That's a very sensible architecture choice. (Sensibile = sensitive)" },
        { en: "library = biblioteca o libreria software (NON 'libreria negozio'!)", it: "Install this Python library. (Negozio di libri = bookshop)" }
      ],
      quiz: [
        {
          question_en: "How do you say 'Attualmente lavoro sull'AI' in natural English?",
          question_it: "Come si dice 'Attualmente lavoro sull'AI' in inglese naturale?",
          options_en: [
            "I am currently working on AI",
            "I am actually working on AI",
            "I am eventually working on AI",
            "I am sensibly working on AI"
          ],
          options_it: [
            "I am currently working on AI",
            "I am actually working on AI",
            "I am eventually working on AI",
            "I am sensibly working on AI"
          ],
          answer_index: 0,
          explanation_en: "'Currently' means 'at the moment'; 'actually' means 'in fact'.",
          explanation_it: "'Currently' significa 'attualmente'; 'actually' significa 'in realtà'."
        },
        {
          question_en: "What does 'eventually' mean in: \"The bug was eventually fixed\"?",
          question_it: "Cosa significa 'eventually' in: \"The bug was eventually fixed\"?",
          options_en: ["In the end / finally", "Maybe / possibly", "By accident", "Immediately"],
          options_it: ["Alla fine / finalmente", "Eventualmente / forse", "Per caso", "Subito"],
          answer_index: 0,
          explanation_en: "'Eventually' always means 'after a long time / in the end'.",
          explanation_it: "'Eventually' significa sempre 'alla fine / dopo un po' di tempo'."
        },
        {
          question_en: "Choose the right word: \"Keep private keys safe—they are _____ data.\"",
          question_it: "Scegli la parola giusta: \"Tieni al sicuro le chiavi private—sono dati _____.\"",
          options_en: ["sensitive", "sensible", "sympathetic", "actual"],
          options_it: ["sensitive (sensibili)", "sensible (sensati)", "sympathetic", "actual"],
          answer_index: 0,
          explanation_en: "'Sensitive data' = dati sensibili. 'Sensible' means wise/reasonable.",
          explanation_it: "'Sensitive data' = dati sensibili. 'Sensible' significa sensato/ragionevole."
        }
      ]
    },
    {
      id: "gb_make_vs_do",
      level: "A2+",
      emoji: "⚙️",
      title: "Make vs Do (Zero Dubbi)",
      subtitle: "make progress · do research · make sense · do a test",
      summary_it: "Regola d'oro: MAKE crea/produce un risultato; DO indica un'azione, un compito o uno studio.",
      points: [
        { en: "MAKE a decision / mistake / progress / sense", it: "This explanation makes total sense!" },
        { en: "DO research / a test / homework / your best", it: "The lab is doing research on robotics." },
        { en: "MAKE an effort / a difference / money", it: "Daily 5-minute practice makes a huge difference." },
        { en: "DO business / work / an experiment", it: "We do business with global startups." }
      ],
      quiz: [
        {
          question_en: "Complete: \"Your idea _____ a lot of sense!\"",
          question_it: "Completa: \"La tua idea ha molto senso!\"",
          options_en: ["makes", "does", "takes", "gives"],
          options_it: ["makes", "does", "takes", "gives"],
          answer_index: 0,
          explanation_en: "The fixed collocation is always 'make sense'.",
          explanation_it: "La collocazione fissa è sempre 'make sense'."
        },
        {
          question_en: "Complete: \"Scientists are _____ research on protein folding.\"",
          question_it: "Completa: \"Gli scienziati stanno facendo ricerca sul ripiegamento proteico.\"",
          options_en: ["doing", "making", "building", "creating"],
          options_it: ["doing", "making", "building", "creating"],
          answer_index: 0,
          explanation_en: "We always say 'do research' (never 'make research').",
          explanation_it: "Si dice sempre 'do research' (mai 'make research')."
        },
        {
          question_en: "Complete: \"Don't worry if you _____ a mistake while speaking.\"",
          question_it: "Completa: \"Non preoccuparti se fai un errore mentre parli.\"",
          options_en: ["make", "do", "commit", "run"],
          options_it: ["make", "do", "commit", "run"],
          answer_index: 0,
          explanation_en: "Always 'make a mistake'!",
          explanation_it: "Sempre 'make a mistake'!"
        }
      ]
    },
    {
      id: "gb_present_perfect",
      level: "B1",
      emoji: "⏱️",
      title: "Present Perfect nelle News",
      subtitle: "has launched vs launched yesterday",
      summary_it: "Le notizie AI usano tantissimo il Present Perfect per novità recenti senza data precisa.",
      points: [
        { en: "Present Perfect (have/has + participio) = novità con effetto sul presente", it: "A startup has unveiled a new open model." },
        { en: "Past Simple = quando c'è un tempo chiuso (yesterday, in 2023, last week)", it: "They released version 1.0 last year." },
        { en: "Con 'just / already / yet / recently' → Present Perfect!", it: "Have you tried the new model yet?" }
      ],
      quiz: [
        {
          question_en: "Choose the correct sentence:",
          question_it: "Scegli la frase corretta:",
          options_en: [
            "They released the update yesterday.",
            "They have released the update yesterday.",
            "They has released the update yesterday.",
            "They releasing the update yesterday."
          ],
          options_it: [
            "They released the update yesterday.",
            "They have released the update yesterday.",
            "They has released the update yesterday.",
            "They releasing the update yesterday."
          ],
          answer_index: 0,
          explanation_en: "With 'yesterday' (finished time), you must use Past Simple ('released').",
          explanation_it: "Con 'yesterday' (tempo concluso), serve il Past Simple ('released')."
        },
        {
          question_en: "Complete: \"AI coding tools _____ rapidly over the past year.\"",
          question_it: "Completa: \"Gli strumenti AI per il coding _____ rapidamente nell'ultimo anno.\"",
          options_en: ["have improved", "improved yesterday", "were improve", "has improved"],
          options_it: ["have improved", "improved yesterday", "were improve", "has improved"],
          answer_index: 0,
          explanation_en: "'Over the past year' connects past to now → Present Perfect ('have improved').",
          explanation_it: "'Over the past year' collega il passato al presente → Present Perfect."
        },
        {
          question_en: "Complete: \"Have you read today's AI news _____?\"",
          question_it: "Completa: \"Hai già letto le AI news di oggi?\"",
          options_en: ["yet", "yesterday", "ago", "last"],
          options_it: ["yet", "yesterday", "ago", "last"],
          answer_index: 0,
          explanation_en: "In questions, 'yet' goes at the end with Present Perfect.",
          explanation_it: "Nelle domande, 'yet' va in fondo con il Present Perfect."
        }
      ]
    },
    {
      id: "gb_connectors",
      level: "B2",
      emoji: "🔗",
      title: "Connettori da Madrelingua",
      subtitle: "however · despite · meanwhile · therefore",
      summary_it: "Sostituisci i soliti 'but' e 'so' per parlare e scrivere in inglese a livello B2.",
      points: [
        { en: "However = Tuttavia (all'inizio di frase seguito da virgola)", it: "The model is fast. However, it still needs human review." },
        { en: "Despite + nome/-ing = Nonostante", it: "Despite being small, the model runs brilliantly." },
        { en: "Meanwhile = Nel frattempo", it: "Cloud models grow bigger. Meanwhile, edge AI runs on phones." },
        { en: "Therefore = Pertanto / Quindi", it: "Data stays local; therefore, privacy is stronger." }
      ],
      quiz: [
        {
          question_en: "Complete: \"_____ its tiny size, the model beats older giants.\"",
          question_it: "Completa: \"_____ le sue dimensioni minuscole, il modello batte i vecchi giganti.\"",
          options_en: ["Despite", "Although", "However", "Because"],
          options_it: ["Despite (Nonostante + nome)", "Although", "However", "Because"],
          answer_index: 0,
          explanation_en: "'Despite' is followed directly by a noun phrase ('its tiny size').",
          explanation_it: "'Despite' è seguito direttamente da un sostantivo ('its tiny size')."
        },
        {
          question_en: "Which connector means 'at the same time, in parallel'?",
          question_it: "Quale connettore significa 'nel frattempo, in parallelo'?",
          options_en: ["Meanwhile", "Therefore", "Unless", "Otherwise"],
          options_it: ["Meanwhile", "Therefore", "Unless", "Otherwise"],
          answer_index: 0,
          explanation_en: "'Meanwhile' connects two parallel trends or events.",
          explanation_it: "'Meanwhile' collega due eventi o tendenze parallele."
        },
        {
          question_en: "Complete: \"Latency is under 200ms; _____, conversations feel instant.\"",
          question_it: "Completa: \"La latenza è sotto i 200ms; _____, le conversazioni sembrano istantanee.\"",
          options_en: ["therefore", "despite", "although", "unless"],
          options_it: ["therefore (quindi/pertanto)", "despite", "although", "unless"],
          answer_index: 0,
          explanation_en: "'Therefore' introduces a logical consequence.",
          explanation_it: "'Therefore' introduce una conseguenza logica."
        }
      ]
    },
    {
      id: "gb_polite_english",
      level: "B1+",
      emoji: "🤝",
      title: "Inglese Cortese & Smart Work",
      subtitle: "Would you mind... · Could we... · Sounds good!",
      summary_it: "In inglese una frase troppo diretta può sembrare brusca. Usa questi 'ammorbidenti'!",
      points: [
        { en: "Could you possibly...? = Potresti gentilmente...?", it: "Could you possibly share the slide deck?" },
        { en: "Would you mind + -ing? = Ti dispiacerebbe...?", it: "Would you mind explaining that one more time?" },
        { en: "I was wondering if... = Mi chiedevo se...", it: "I was wondering if we could test this prompt." }
      ],
      quiz: [
        {
          question_en: "Complete: \"Would you mind _____ the audio again?\"",
          question_it: "Completa: \"Ti dispiacerebbe _____ di nuovo l'audio?\"",
          options_en: ["playing", "to play", "play", "played"],
          options_it: ["playing", "to play", "play", "played"],
          answer_index: 0,
          explanation_en: "'Would you mind' is ALWAYS followed by the -ing form!",
          explanation_it: "'Would you mind' vuole SEMPRE il verbo in -ing!"
        },
        {
          question_en: "Which sentence sounds most polite to a colleague?",
          question_it: "Quale frase suona più cortese verso un collega?",
          options_en: [
            "I was wondering if you have five minutes to review this.",
            "Review this right now.",
            "You must check my code immediately.",
            "Give me your opinion now."
          ],
          options_it: [
            "Mi chiedevo se avessi cinque minuti per rivedere questo.",
            "Rivedi questo subito.",
            "Devi controllare il mio codice immediatamente.",
            "Dammi la tua opinione adesso."
          ],
          answer_index: 0,
          explanation_en: "'I was wondering if...' is a classic polite opener.",
          explanation_it: "'I was wondering if...' è un'apertura cortese da madrelingua."
        },
        {
          question_en: "If someone asks 'Would you mind helping me?' and you want to say YES, say:",
          question_it: "Se qualcuno chiede 'Ti dispiacerebbe aiutarmi?' e vuoi dire SÌ volentieri, rispondi:",
          options_en: ["Not at all! Happy to help.", "Yes, I mind a lot.", "No, I hate it.", "Maybe tomorrow never."],
          options_it: ["Per niente! Felice di aiutare.", "Sì, mi dispiace molto.", "No, lo odio.", "Forse mai."],
          answer_index: 0,
          explanation_en: "'Not at all' = 'Non mi dispiace affatto' (cioè: certo, ti aiuto!).",
          explanation_it: "'Not at all' = 'Non mi dispiace affatto' (cioè: certo, volentieri!)."
        }
      ]
    }
  ];

  // ==================== #2 SHADOWING & SPEECH RECOGNITION ====================
  const Shadowing = (() => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    let activeRec = null;

    function isSupported() {
      return Boolean(Rec);
    }

    function normalizeWords(str) {
      return String(str || "")
        .toLowerCase()
        .replace(/[^a-z0-9'\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ")
        .filter(Boolean);
    }

    function compareSpoken(targetText, spokenText) {
      const targetRaw = String(targetText || "").trim().split(/\s+/).filter(Boolean);
      const spokenSet = new Set(normalizeWords(spokenText));
      let hits = 0;
      const words = targetRaw.map((orig) => {
        const clean = orig.toLowerCase().replace(/[^a-z0-9']/g, "");
        const ok = !clean || spokenSet.has(clean);
        if (ok && clean) hits += 1;
        return { word: orig, ok };
      });
      const total = targetRaw.filter((w) => w.replace(/[^a-z0-9']/gi, "").length > 0).length || 1;
      const score = Math.min(100, Math.round((hits / total) * 100));
      return { score, words, spoken: spokenText };
    }

    function stop() {
      if (activeRec) {
        try {
          activeRec.abort();
        } catch (_e) {
          // ignore
        }
        activeRec = null;
      }
    }

    function listen(lang, { onStart, onResult, onError, onEnd }) {
      if (!Rec) {
        if (onError) onError("Riconoscimento vocale non supportato su questo browser (prova Safari o Chrome).");
        return;
      }
      stop();
      const rec = new Rec();
      activeRec = rec;
      rec.lang = lang || "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => { if (onStart) onStart(); };
      rec.onresult = (ev) => {
        const transcript = (ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript) || "";
        if (onResult) onResult(transcript);
      };
      rec.onerror = (ev) => {
        const msg = ev.error === "not-allowed"
          ? "Permesso microfono negato. Abilitalo nelle impostazioni del browser."
          : ev.error === "no-speech"
          ? "Non ho sentito nulla: riprova parlando vicino al microfono!"
          : "Errore microfono: " + (ev.error || "riprova");
        if (onError) onError(msg);
      };
      rec.onend = () => {
        activeRec = null;
        if (onEnd) onEnd();
      };

      try {
        rec.start();
      } catch (_e) {
        activeRec = null;
        if (onError) onError("Impossibile avviare il microfono.");
      }
    }

    return { isSupported, compareSpoken, listen, stop };
  })();

  // ==================== #3 AI PODCAST / HANDS-FREE PLAYER ====================
  const PodcastPlayer = (() => {
    let tracks = [];
    let idx = 0;
    let playing = false;
    let pauseMs = 2500;
    let pauseTimer = null;
    let onUpdate = null;

    function notify() {
      if (typeof onUpdate === "function") {
        onUpdate(getState());
      }
    }

    function getState() {
      return {
        playing,
        idx,
        total: tracks.length,
        current: tracks[idx] || null,
        pauseMs
      };
    }

    function stop() {
      playing = false;
      window.clearTimeout(pauseTimer);
      pauseTimer = null;
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      if (typeof Mascot !== "undefined") Mascot.setSpeaking(false);
      notify();
    }

    function speakCurrent(settings) {
      if (!playing || !tracks[idx]) {
        stop();
        return;
      }
      if (!("speechSynthesis" in window)) {
        stop();
        return;
      }
      window.speechSynthesis.cancel();
      const item = tracks[idx];
      const u = new SpeechSynthesisUtterance(item.text);
      const accent = (settings && settings.accent) || "en-US";
      const voices = window.speechSynthesis.getVoices() || [];
      const pool = voices.filter((v) => (v.lang || "").toLowerCase().startsWith(accent.toLowerCase()));
      const enPool = pool.length ? pool : voices.filter((v) => (v.lang || "").toLowerCase().startsWith("en"));
      if (enPool.length) {
        u.voice = enPool.find((v) => /samantha|daniel|karen|natural|google|microsoft|aria/i.test(v.name)) || enPool[0];
        u.lang = u.voice.lang;
      } else {
        u.lang = accent;
      }
      u.rate = Math.max(0.75, Math.min(1.3, Number((settings && settings.default_speed) || 0.95)));
      u.onstart = () => {
        if (typeof Mascot !== "undefined") Mascot.setSpeaking(true);
        notify();
      };
      u.onend = () => {
        if (typeof Mascot !== "undefined") Mascot.setSpeaking(false);
        if (!playing) return;
        if (idx < tracks.length - 1) {
          pauseTimer = window.setTimeout(() => {
            if (!playing) return;
            idx += 1;
            notify();
            speakCurrent(settings);
          }, pauseMs);
        } else {
          playing = false;
          notify();
        }
      };
      u.onerror = () => {
        if (typeof Mascot !== "undefined") Mascot.setSpeaking(false);
        playing = false;
        notify();
      };
      window.speechSynthesis.speak(u);
    }

    function start(newTracks, settings, cb) {
      stop();
      tracks = Array.isArray(newTracks) ? newTracks : [];
      idx = 0;
      onUpdate = cb || onUpdate;
      if (!tracks.length) return;
      playing = true;
      notify();
      speakCurrent(settings);
    }

    function next(settings) {
      if (!tracks.length) return;
      window.clearTimeout(pauseTimer);
      idx = (idx + 1) % tracks.length;
      if (playing) speakCurrent(settings);
      else notify();
    }

    function prev(settings) {
      if (!tracks.length) return;
      window.clearTimeout(pauseTimer);
      idx = (idx - 1 + tracks.length) % tracks.length;
      if (playing) speakCurrent(settings);
      else notify();
    }

    function setPauseMs(ms) {
      pauseMs = Number(ms || 0);
      notify();
    }

    return { start, stop, next, prev, setPauseMs, getState };
  })();

  // ==================== #5 FREE AI CHAT WITH NOVA (BYOK / OLLAMA + OFFLINE) ====================
  const NovaChat = (() => {
    async function sendTurn({ article, history, userMessage, aiConfig }) {
      const endpoint = (aiConfig && aiConfig.endpoint || "").trim();
      const model = (aiConfig && aiConfig.model || "gpt-4o-mini").trim();
      const apiKey = (aiConfig && aiConfig.apiKey || "").trim();

      if (endpoint) {
        try {
          const sysPrompt =
            `You are Nova, a warm, upbeat AI English Coach for an Italian learner passionate about AI. ` +
            `You are discussing this AI news article: "${article.title_en}". Summary: "${article.summary_en}". ` +
            `Reply in natural, clear English (2-3 sentences max) reacting to the user's message and asking one engaging follow-up question. ` +
            `Then, on a new line starting with "Tip IT:", add a very short friendly Italian tip or gentle English correction if they made a mistake (or praise if great!).`;

          const messages = [
            { role: "system", content: sysPrompt },
            ...history.slice(-6).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text })),
            { role: "user", content: userMessage }
          ];

          const headers = { "Content-Type": "application/json" };
          if (apiKey) headers.Authorization = "Bearer " + apiKey;

          const ctrl = new AbortController();
          const t = window.setTimeout(() => ctrl.abort(), 14000);
          const res = await fetch(endpoint, {
            method: "POST",
            headers,
            body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 180 }),
            signal: ctrl.signal
          }).finally(() => window.clearTimeout(t));

          if (!res.ok) throw new Error("HTTP " + res.status);
          const data = await res.json();
          const raw =
            (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || "";
          if (raw) {
            const parts = raw.split(/Tip IT:/i);
            return {
              mode: "ai_live",
              reply: (parts[0] || raw).trim(),
              tip: (parts[1] || "Ottima conversazione live con Nova AI!").trim()
            };
          }
        } catch (err) {
          return {
            mode: "offline_fallback",
            reply: "I couldn't reach your AI endpoint right now, so let's keep chatting offline! What excites you most about this AI news?",
            tip: "Endpoint AI non raggiungibile (" + err.message + "). Controlla URL/CORS nelle Opzioni."
          };
        }
      }

      // Smart Offline Guided Discussion (when no AI endpoint is configured)
      const words = userMessage.trim().split(/\s+/).filter(Boolean);
      const lower = userMessage.toLowerCase();
      const usedVocab = (article.vocab || []).find((v) => lower.includes(v.term.toLowerCase()));
      const turnNum = history.filter((m) => m.role === "user").length;

      const followUps = [
        `Interesting take! Do you think this trend in ${article.category} will change your daily work within a year?`,
        `Great point! What do you see as the biggest risk or bottleneck here?`,
        `Love that perspective! If you could build a tool using this AI breakthrough, what would it do?`,
        `Awesome chat! You expressed your ideas clearly—try using one of the article's keywords in your next sentence!`
      ];

      let tip = "";
      if (usedVocab) {
        tip = `Fantastico! Hai usato la parola chiave "${usedVocab.term}" nel contesto giusto!`;
      } else if (words.length < 4) {
        tip = "Prova a scrivere una frase un po' più lunga (almeno 5-6 parole) usando 'I think that...' o 'In my opinion...'.";
      } else {
        tip = "Ottima frase! Configura un endpoint AI (es. Ollama locale o OpenAI) in Opzioni per risposte AI completamente libere.";
      }

      return {
        mode: "offline",
        reply: followUps[turnNum % followUps.length],
        tip
      };
    }

    return { sendTurn };
  })();

  // ==================== #8 HEATMAP 30 GIORNI & BADGE SBLOCCABILI ====================
  function buildHeatmap30(sessionLogs) {
    const map = {};
    (sessionLogs || []).forEach((l) => {
      const d = l.session_date;
      if (!d) return;
      map[d] = (map[d] || 0) + Math.max(1, Math.round(Number(l.duration_seconds || 60) / 60));
    });

    const cells = [];
    for (let i = 29; i >= 0; i -= 1) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const day = String(dt.getDate()).padStart(2, "0");
      const iso = `${y}-${m}-${day}`;
      const mins = map[iso] || 0;
      const lvl = mins === 0 ? 0 : mins < 4 ? 1 : mins < 10 ? 2 : 3;
      cells.push({ date: iso, mins, lvl });
    }
    return cells;
  }

  function computeBadges(dbState, streak) {
    const logs = dbState.session_logs || [];
    const totalXp = logs.reduce((s, r) => s + Number(r.xp_earned || 0), 0);
    const newsQuizzes = logs.filter((l) => l.mode === "news_quiz").length;
    const grammarCount = logs.filter((l) => l.mode === "grammar_bite").length;
    const shadowCount = logs.filter((l) => l.mode === "shadowing").length;
    const mistakeClears = Number(dbState.stats_mistake_clears || 0);
    const podcastUsed = Boolean(dbState.stats_podcast_used);
    const newsWords = (dbState.srs_cards || []).filter((c) => c.source === "ai_news").length;
    const hasPerfect = logs.some(
      (l) => Math.round((l.listening_score + l.reading_score + l.writing_score + l.speaking_score) / 4) >= 95
    );

    return [
      { id: "first", emoji: "🌟", title: "First Spark", desc: "Completa la tua prima sessione", unlocked: logs.length >= 1 },
      { id: "ai_news", emoji: "🤖", title: "AI News Reader", desc: "Completa un Quiz su una AI News", unlocked: newsQuizzes >= 1 },
      { id: "vocab_ai", emoji: "⚡", title: "AI Collector", desc: "Salva 5+ parole dalle AI News in SRS", unlocked: newsWords >= 5 },
      { id: "streak3", emoji: "🔥", title: "3-Day Fire", desc: "Mantieni una streak di 3 giorni", unlocked: streak >= 3 },
      { id: "streak7", emoji: "🏆", title: "Unstoppable 7", desc: "Mantieni una streak di 7 giorni", unlocked: streak >= 7 },
      { id: "shadow", emoji: "🎙️", title: "Voice Shadow", desc: "Completa una sfida Shadowing vocale", unlocked: shadowCount >= 1 },
      { id: "grammar", emoji: "🧠", title: "Grammar Ninja", desc: "Completa un Grammar Bite", unlocked: grammarCount >= 1 },
      { id: "mistake", emoji: "🧪", title: "Mistake Slayer", desc: "Riscatta 3 errori nel Mistake Lab", unlocked: mistakeClears >= 3 },
      { id: "podcast", emoji: "🎧", title: "Hands-Free Pro", desc: "Ascolta l'AI Podcast con Nova", unlocked: podcastUsed },
      { id: "perfect", emoji: "💎", title: "Perfectionist", desc: "Ottieni 95%+ in una sessione", unlocked: hasPerfect },
      { id: "xp500", emoji: "🚀", title: "500 XP Club", desc: "Raggiungi 500 XP totali", unlocked: totalXp >= 500 }
    ];
  }

  return {
    GRAMMAR_BITES,
    Shadowing,
    PodcastPlayer,
    NovaChat,
    buildHeatmap30,
    computeBadges
  };
})();
