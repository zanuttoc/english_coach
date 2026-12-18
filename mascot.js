const Mascot = (() => {
  const CHEER_LINES = [
    "Hey! Ready to level up your English today?",
    "AI moves fast, and your English is getting faster too!",
    "Tap any sentence to hear me read it out loud!",
    "Small daily practice beats long study marathons!",
    "You've got this! Let's crush the next challenge!",
    "Pro tip: tap any word in AI News to translate and save it!"
  ];

  const SKINS = [
    {
      id: "cyber",
      name: "Cyber Nova",
      minXp: 0,
      desc: "Classica Indigo & Cyan",
      body: ["#818cf8", "#4f46e5", "#0ea5e9"],
      ear: "#312e81",
      accent: "#22d3ee",
      accessory: "none"
    },
    {
      id: "emerald",
      name: "Bio-Neural",
      minXp: 100,
      desc: "Smeraldo & Matrix Mint",
      body: ["#34d399", "#059669", "#0d9488"],
      ear: "#064e3b",
      accent: "#6ee7b7",
      accessory: "antenna_twin"
    },
    {
      id: "solar",
      name: "Neon Gold",
      minXp: 250,
      desc: "Oro Solare & Aura",
      body: ["#fbbf24", "#ea580c", "#f59e0b"],
      ear: "#7c2d12",
      accent: "#fde047",
      accessory: "halo"
    },
    {
      id: "quantum",
      name: "Quantum Shades",
      minXp: 500,
      desc: "Viola Quantico + Occhiali Tech",
      body: ["#c084fc", "#7c3aed", "#ec4899"],
      ear: "#4c1d95",
      accent: "#f472b6",
      accessory: "shades"
    },
    {
      id: "apex",
      name: "Apex Nova",
      minXp: 1000,
      desc: "Corona Olografica Leggendaria",
      body: ["#f43f5e", "#6366f1", "#06b6d4"],
      ear: "#1e1b4b",
      accent: "#fbbf24",
      accessory: "crown"
    }
  ];

  let speakingNow = false;
  let currentMood = "idle";
  let activeSkinId = "cyber";

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getSkin(skinId) {
    const id = skinId || activeSkinId;
    return SKINS.find((s) => s.id === id) || SKINS[0];
  }

  function setSkin(skinId) {
    if (SKINS.some((s) => s.id === skinId)) {
      activeSkinId = skinId;
    }
  }

  function buildAccessoryMarkup(skin) {
    if (skin.accessory === "halo") {
      return `<ellipse cx="50" cy="11" rx="20" ry="4.5" fill="none" stroke="#fde047" stroke-width="2.5" opacity="0.9" />`;
    }
    if (skin.accessory === "crown") {
      return `<path d="M 33 24 L 38 11 L 45 19 L 50 9 L 55 19 L 62 11 L 67 24 Z" fill="#fbbf24" stroke="#fef08a" stroke-width="1.4" stroke-linejoin="round" />`;
    }
    if (skin.accessory === "shades") {
      return `
        <g opacity="0.92">
          <rect x="27" y="43" width="20" height="12" rx="4" fill="rgba(244,114,182,0.28)" stroke="#f472b6" stroke-width="2" />
          <rect x="53" y="43" width="20" height="12" rx="4" fill="rgba(34,211,238,0.28)" stroke="#22d3ee" stroke-width="2" />
          <line x1="47" y1="48" x2="53" y2="48" stroke="#e2e8f0" stroke-width="2" />
        </g>
      `;
    }
    if (skin.accessory === "antenna_twin") {
      return `
        <line x1="36" y1="26" x2="31" y2="15" stroke="#6ee7b7" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="31" cy="14" r="3.2" fill="#6ee7b7" />
        <line x1="64" y1="26" x2="69" y2="15" stroke="#6ee7b7" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="69" cy="14" r="3.2" fill="#6ee7b7" />
      `;
    }
    return "";
  }

  function buildSvg(mood = "idle", size = 84, skinOverride = null) {
    const m = mood || "idle";
    const skin = getSkin(skinOverride);
    const isHappy = m === "happy" || m === "excited" || m === "celebrating";
    const isOops = m === "oops";
    const isThinking = m === "thinking";
    const isListening = m === "listening";
    const isSpeaking = m === "speaking" || speakingNow;

    const orbColor = isHappy
      ? "#10b981"
      : isOops
      ? "#f43f5e"
      : isThinking
      ? "#f59e0b"
      : isListening
      ? "#ec4899"
      : skin.accent;

    const eyeColor = isHappy
      ? "#34d399"
      : isOops
      ? "#fb7185"
      : isThinking
      ? "#fbbf24"
      : isListening
      ? "#f472b6"
      : skin.accent;

    let eyesMarkup = "";
    if (isHappy) {
      eyesMarkup = `
        <path d="M 32 54 Q 39 44 46 54" fill="none" stroke="${eyeColor}" stroke-width="4.5" stroke-linecap="round" />
        <path d="M 54 54 Q 61 44 68 54" fill="none" stroke="${eyeColor}" stroke-width="4.5" stroke-linecap="round" />
      `;
    } else if (isOops) {
      eyesMarkup = `
        <path d="M 33 47 L 44 55 M 44 47 L 33 55" fill="none" stroke="${eyeColor}" stroke-width="3.8" stroke-linecap="round" />
        <path d="M 56 47 L 67 55 M 67 47 L 56 55" fill="none" stroke="${eyeColor}" stroke-width="3.8" stroke-linecap="round" />
      `;
    } else if (isThinking) {
      eyesMarkup = `
        <circle cx="39" cy="51" r="5.5" fill="${eyeColor}" class="nova-eye-blink" />
        <circle cx="62" cy="48" r="6.5" fill="${eyeColor}" class="nova-eye-blink" />
        <circle cx="40.5" cy="49" r="1.8" fill="#ffffff" />
        <circle cx="63.8" cy="46" r="2.2" fill="#ffffff" />
      `;
    } else {
      eyesMarkup = `
        <g class="nova-eye-blink">
          <rect x="33" y="45" width="12" height="13" rx="6" fill="${eyeColor}" />
          <rect x="55" y="45" width="12" height="13" rx="6" fill="${eyeColor}" />
          <circle cx="37" cy="48.5" r="2.3" fill="#ffffff" />
          <circle cx="59" cy="48.5" r="2.3" fill="#ffffff" />
        </g>
      `;
    }

    let mouthMarkup = "";
    if (isSpeaking || isListening) {
      mouthMarkup = `
        <g class="nova-wave">
          <rect x="38" y="63" width="3.5" height="8" rx="1.7" fill="${orbColor}" class="nw-1" />
          <rect x="44" y="61" width="3.5" height="12" rx="1.7" fill="${orbColor}" class="nw-2" />
          <rect x="50" y="62" width="3.5" height="10" rx="1.7" fill="${orbColor}" class="nw-3" />
          <rect x="56" y="60" width="3.5" height="14" rx="1.7" fill="${orbColor}" class="nw-4" />
          <rect x="62" y="63" width="3.5" height="8" rx="1.7" fill="${orbColor}" class="nw-5" />
        </g>
      `;
    } else if (isHappy) {
      mouthMarkup = `<path d="M 41 64 Q 50 74 59 64" fill="none" stroke="${eyeColor}" stroke-width="3.6" stroke-linecap="round" />`;
    } else if (isOops) {
      mouthMarkup = `<path d="M 42 70 Q 50 64 58 70" fill="none" stroke="${eyeColor}" stroke-width="3.4" stroke-linecap="round" />`;
    } else if (isThinking) {
      mouthMarkup = `<circle cx="55" cy="67" r="3.4" fill="none" stroke="${eyeColor}" stroke-width="3" />`;
    } else {
      mouthMarkup = `<path d="M 43 65 Q 50 70 57 65" fill="none" stroke="${eyeColor}" stroke-width="3.2" stroke-linecap="round" />`;
    }

    const sparkles = isHappy
      ? `
        <g class="nova-sparkles">
          <path d="M 12 22 L 15 15 L 18 22 L 25 25 L 18 28 L 15 35 L 12 28 L 5 25 Z" fill="#fbbf24" />
          <path d="M 84 18 L 86 13 L 88 18 L 93 20 L 88 22 L 86 27 L 84 22 L 79 20 Z" fill="#34d399" />
        </g>
      `
      : "";

    const uid = "nv" + Math.random().toString(36).slice(2, 7);
    const accMarkup = buildAccessoryMarkup(skin);
    const showDefaultAntenna = skin.accessory !== "crown" && skin.accessory !== "antenna_twin";

    return `
      <svg class="nova-svg mood-${esc(m)} ${isSpeaking || isListening ? "is-speaking" : ""}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="${uid}_body" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${skin.body[0]}" />
            <stop offset="55%" stop-color="${skin.body[1]}" />
            <stop offset="100%" stop-color="${skin.body[2]}" />
          </linearGradient>
          <linearGradient id="${uid}_visor" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#0f172a" />
            <stop offset="100%" stop-color="#1e293b" />
          </linearGradient>
          <radialGradient id="${uid}_glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="${orbColor}" stop-opacity="0.7" />
            <stop offset="100%" stop-color="${orbColor}" stop-opacity="0" />
          </radialGradient>
        </defs>

        ${sparkles}
        <ellipse cx="50" cy="94" rx="22" ry="4" fill="rgba(15,23,42,0.22)" class="nova-shadow" />

        <g class="nova-body-group">
          ${
            showDefaultAntenna
              ? `<line x1="50" y1="26" x2="50" y2="13" stroke="#a5b4fc" stroke-width="3.5" stroke-linecap="round" />
                 <circle cx="50" cy="11" r="9" fill="url(#${uid}_glow)" class="nova-orb-glow" />
                 <circle cx="50" cy="11" r="4.8" fill="${orbColor}" />
                 <circle cx="48.5" cy="9.5" r="1.5" fill="#ffffff" opacity="0.85" />`
              : ""
          }
          ${skin.accessory !== "shades" ? accMarkup : ""}

          <rect x="11" y="45" width="9" height="22" rx="4.5" fill="${skin.ear}" />
          <rect x="13" y="50" width="3.5" height="12" rx="1.7" fill="${orbColor}" />
          <rect x="80" y="45" width="9" height="22" rx="4.5" fill="${skin.ear}" />
          <rect x="83.5" y="50" width="3.5" height="12" rx="1.7" fill="${orbColor}" />

          <rect x="18" y="25" width="64" height="58" rx="22" fill="url(#${uid}_body)" />
          <path d="M 32 31 Q 50 26 68 31" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3" stroke-linecap="round" />

          <rect x="24" y="37" width="52" height="39" rx="14" fill="url(#${uid}_visor)" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" />
          <ellipse cx="30" cy="60" rx="3.8" ry="2.2" fill="${orbColor}" opacity="0.35" />
          <ellipse cx="70" cy="60" rx="3.8" ry="2.2" fill="${orbColor}" opacity="0.35" />

          ${eyesMarkup}
          ${skin.accessory === "shades" ? accMarkup : ""}
          ${mouthMarkup}
        </g>
      </svg>
    `;
  }

  function renderStage(opts = {}) {
    const mood = opts.mood || "idle";
    const size = opts.size || 78;
    const name = opts.name || "Nova · AI Coach";
    const message = opts.message || "";
    const translationIt = opts.translationIt || "";
    const showIt = Boolean(opts.showIt);
    const listenText = opts.listenText || "";
    const compact = Boolean(opts.compact);
    currentMood = mood;

    return `
      <div class="mascot-stage ${compact ? "compact" : ""}" data-mascot-stage>
        <button type="button" class="mascot-avatar-btn" data-mascot-tap="1" title="Tocca Nova!" aria-label="Nova AI Coach">
          ${buildSvg(mood, size)}
        </button>
        <div class="mascot-bubble">
          <div class="mascot-bubble-head">
            <span class="mascot-name">${esc(name)}</span>
            ${
              listenText
                ? `<button type="button" class="mascot-say-btn" data-mascot-say="${esc(listenText)}" title="Ascolta Nova">&#128266; Listen</button>`
                : ""
            }
          </div>
          <div class="mascot-bubble-text">${esc(message)}</div>
          ${
            translationIt && showIt
              ? `<div class="mascot-bubble-it"><span class="it-tag">IT</span> ${esc(translationIt)}</div>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function setSpeaking(active) {
    speakingNow = Boolean(active);
    document.querySelectorAll(".nova-svg").forEach((svg) => {
      svg.classList.toggle("is-speaking", speakingNow);
    });
    document.querySelectorAll("[data-mascot-stage]").forEach((st) => {
      st.classList.toggle("speaking", speakingNow);
    });
  }

  function getRandomCheer() {
    return CHEER_LINES[Math.floor(Math.random() * CHEER_LINES.length)];
  }

  function bindInteractions(root, onSpeak) {
    if (!root) return;
    root.querySelectorAll("[data-mascot-say]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const txt = btn.getAttribute("data-mascot-say");
        if (txt && typeof onSpeak === "function") onSpeak(txt);
      };
    });
    root.querySelectorAll("[data-mascot-tap]").forEach((btn) => {
      btn.onclick = () => {
        btn.classList.remove("nova-hop");
        void btn.offsetWidth;
        btn.classList.add("nova-hop");
        const line = getRandomCheer();
        if (typeof onSpeak === "function") onSpeak(line);
      };
    });
  }

  function burstConfetti(count = 26) {
    const colors = ["#6366f1", "#22d3ee", "#10b981", "#f59e0b", "#ec4899", "#a855f7"];
    const container = document.createElement("div");
    container.className = "confetti-layer";
    for (let i = 0; i < count; i += 1) {
      const p = document.createElement("span");
      p.className = "confetti-piece";
      const left = 10 + Math.random() * 80;
      const dx = (Math.random() - 0.5) * 180;
      const rot = Math.round(Math.random() * 520 - 260);
      const delay = (Math.random() * 0.25).toFixed(2);
      const dur = (0.9 + Math.random() * 0.65).toFixed(2);
      p.style.left = left + "%";
      p.style.background = colors[i % colors.length];
      p.style.setProperty("--dx", dx.toFixed(0) + "px");
      p.style.setProperty("--rot", rot + "deg");
      p.style.animationDelay = delay + "s";
      p.style.animationDuration = dur + "s";
      container.appendChild(p);
    }
    document.body.appendChild(container);
    window.setTimeout(() => container.remove(), 1800);
  }

  return {
    SKINS,
    getSkin,
    setSkin,
    buildSvg,
    renderStage,
    setSpeaking,
    bindInteractions,
    burstConfetti,
    getRandomCheer,
    getCurrentMood: () => currentMood
  };
})();
