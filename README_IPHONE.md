# English Coach Lite — Guida Rapida per iPhone 17

**English Coach Lite** è la versione tascabile e **100% offline** pensata per iPhone 17 (zero server e zero AI richiesti dopo l'installazione).

## 1. Pubblicazione gratuita in HTTPS (senza GitHub Premium)
Safari su iPhone attiva la cache offline completa e l'installazione da schermata Home solo su **HTTPS**:

### Opzione A: Cloudflare Pages — Direct Upload (consigliata, gratis e senza Git)
1. Accedi (gratis) su **dash.cloudflare.com → Workers & Pages → Create → Pages → Upload assets**.
2. Carica direttamente il file **`C:\Analisi\ENGLISH_COACH\english_coach_lite_pwa.zip`** (oppure la cartella `mobile_lite\`).
3. Ottieni subito un link `https://<nome>.pages.dev` con certificato HTTPS valido.

### Opzione B: Netlify Drop (gratis, drag & drop immediato)
1. Vai su **app.netlify.com/drop**.
2. Trascina la cartella `C:\Analisi\ENGLISH_COACH\mobile_lite\` nell'area di caricamento.
3. Apri il link `https://<nome>.netlify.app` su iPhone 17.

### Opzione C: GitHub Pages (solo repository pubblici su piano Free) o Tailscale Serve (HTTPS privato)
- Su GitHub Free, **GitHub Pages** è gratuito solo su repository **pubblici** (il bundle `mobile_lite\` contiene solo codice e lezioni generiche, senza dati personali né chiavi AI).
- In alternativa, se non vuoi pubblicare nulla su cloud pubblico, puoi esporre `http://127.0.0.1:8765/lite/` in HTTPS privato tra PC e iPhone usando **Tailscale Serve**.

### Test rapido dal PC locale
Con il server PC avviato (`lancio.cmd`), apri `http://127.0.0.1:8765/lite/` sul browser del PC oppure `http://<IP_LAN_PC>:8765/lite/` in Wi-Fi (nota: in HTTP semplice Safari non attiva la cache offline del Service Worker).

---

## 2. Installazione su iPhone 17 (poi funziona in modalità aereo)
1. Apri l'URL HTTPS in **Safari** su iPhone 17.
2. Tocca **Condividi** (icona quadrato con freccia in su) → **Aggiungi a schermata Home**.
3. Apri l'icona **English Lite** dalla Home almeno una volta mentre sei online: il Service Worker salva tutti i file in locale e da quel momento funziona **100% offline** senza scadenza.

---

## 3. Sincronizzazione con la versione PC
- Su iPhone: **Opzioni → Esporta JSON (per PC)** scarica `english_coach_backup_YYYY-MM-DD.json`.
- Su PC: **Impostazioni → Importa Backup JSON** carica lo stesso file mantenendo invariate le impostazioni AI locali (come `Qwen4-35B-A3B`).
- Il trasferimento funziona allo stesso modo anche da PC → iPhone.
