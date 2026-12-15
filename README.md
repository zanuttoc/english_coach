# English Coach Lite — Guida Rapida per iPhone 17

**English Coach Lite** è la versione tascabile e **100% offline** pensata per iPhone 17 (zero server e zero AI richiesti dopo l'installazione).

## 1. Pubblicazione gratuita in HTTPS (necessaria per Safari iOS offline)
Safari su iPhone attiva la cache offline completa e l'installazione da schermata Home solo su **HTTPS**:

### Opzione A: GitHub Pages (consigliata, 2 minuti)
1. Crea un repository GitHub (anche privato o pubblico) e carica **il contenuto della cartella `mobile_lite\`** nella root (o nella cartella `/docs`).
2. Vai su **Settings → Pages** e attiva **Deploy from a branch**.
3. Apri l'URL `https://<tuo-utente>.github.io/<repo>/` da **Safari** su iPhone 17.

### Opzione B: Cloudflare Pages / Netlify Drop
1. Trascina la cartella `mobile_lite\` su **Cloudflare Pages** (Direct Upload) o **Netlify Drop**.
2. Ottieni subito un indirizzo `https://...` pronto per Safari.

### Opzione C: Test rapido dal PC locale
Con il server PC avviato (`lancio.cmd`), apri `http://127.0.0.1:8765/lite/` sul browser del PC oppure `http://<IP_LAN_PC>:8765/lite/` in Wi-Fi (nota: in HTTP semplice Safari non attiva la cache offline del Service Worker).

---

## 2. Installazione su iPhone 17
1. Apri l'URL HTTPS in **Safari** su iPhone 17.
2. Tocca **Condividi** (icona quadrato con freccia in su) → **Aggiungi a schermata Home**.
3. Apri l'icona **English Lite** dalla Home: funziona anche in modalità aereo!

---

## 3. Sincronizzazione con la versione PC
- Su iPhone: **Opzioni → Esporta JSON (per PC)** scarica `english_coach_backup_YYYY-MM-DD.json`.
- Su PC: **Impostazioni → Importa Backup JSON** carica lo stesso file mantenendo invariate le impostazioni AI locali (come `Qwen4-35B-A3B`).
- Il trasferimento funziona allo stesso modo anche da PC → iPhone.
