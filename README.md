

# 🤖 SwissKnifeBot![alt text](img.png)

SwissKnifeBot — un ponte tra **GitHub Copilot** e **Telegram**. Invia messaggi a Copilot direttamente da Telegram e ricevi risposte in tempo reale.

## Requisiti

- Node.js 20+
- Un token bot Telegram (da [@BotFather](https://t.me/BotFather))
- Un account GitHub con accesso a GitHub Copilot

## Installazione

```bash
git clone <repo-url>
cd SwissKnifeBot
npm install
```

## Configurazione

Crea un file `.env` nella root del progetto (usa `.env.example` come riferimento):

```env
TELEGRAM_BOT_TOKEN=il_tuo_token_qui
ALLOWED_CHAT_ID=il_tuo_chat_id_qui
COPILOT_ENABLED=false       # true per abilitare Copilot
CMD_ENABLED=false           # true per abilitare /cmd (solo in chat privata)
CLAUDE_HOOK_PORT=8787       # porta locale per le notifiche di Claude Code (opzionale)
CLAUDE_NOTIFY_MIN_SECONDS=60 # soglia sotto cui non notifica (opzionale)
```

### `TELEGRAM_BOT_TOKEN`

Ottieni il token da [@BotFather](https://t.me/BotFather) su Telegram:
1. Apri chat con @BotFather
2. Invia `/newbot` e segui le istruzioni
3. Copia il token ricevuto

### `ALLOWED_CHAT_ID`

ID della chat autorizzata a usare il bot. Puoi ottenerlo in due modi:

**Automatico:** Avvia il bot, mandagli un messaggio e lui ti comunicherà il tuo Chat ID nel messaggio di "Accesso non configurato".

**Manuale:** Usa [@userinfobot](https://t.me/userinfobot) su Telegram per ottenere il tuo ID.

## Utilizzo

```bash
npm start
```

Il bot partirà e resterà in ascolto su Telegram.

### Comandi

| Comando | Descrizione |
|---------|-------------|
| `/start` | Messaggio di benvenuto |
| `/help` | Elenco completo dei comandi |
| `/ipinfo` | Mostra IP pubblico, posizione, ISP e coordinate |
| `/weather <città>` | Meteo attuale per una città |
| `/translate <testo>` | Traduzione italiano → inglese |
| `/shorten <url>` | Abbrevia un URL con is.gd |
| `/qr <testo>` | Genera un QR code |
| `/define <parola>` | Definizione inglese da dizionario |
| `/sys` | Info sistema (uptime, RAM, CPU, hostname) |
| `/wakeon` | Mantiene il PC attivo (previene sospensione) |
| `/wakeoff` | Disattiva il mantenimento PC |
| `/claude` | Mostra stato Claude Code (in esecuzione / idle / CPU / processi figli) |
| `/opencode` | Mostra stato OpenCode (in esecuzione / idle / CPU / processi figli) |
| `/cmd <comando>` | Esegue un comando bash sul server (solo con `CMD_ENABLED=true` e in chat privata) |
| `/info` | Mostra le tue info Telegram (ID, username, chat) |
| *qualunque testo* | Invia il testo a Copilot e ricevi la risposta (solo se `COPILOT_ENABLED=true`)

### Caratteristiche

- ✅ Autorizzazione tramite Chat ID (solo utenti autorizzati)
- ✅ Flag di abilitazione per comandi sensibili (`CMD_ENABLED`, `COPILOT_ENABLED`)
- ✅ Comandi disabilitati nascosti da `/help`
- ✅ Risposte lunghe suddivise automaticamente (limite Telegram: 4096 caratteri)
- ✅ Indicatore "sta scrivendo..." durante l'attesa
- ✅ Gestione errori di base
- ✅ Arresto graceful (SIGINT)
- ✅ Monitoraggio automatico attività Claude (stay‑awake con `caffeinate`)
- ✅ Notifiche Telegram per i lavori lunghi di Claude Code e per le richieste di permesso (via hook)

## Struttura del progetto

```
SwissKnifeBot/
├── bot.js                 # Entry point — polling, autorizzazione, routing
├── lib/                   # Utility condivise
│   ├── commands.js        # Caricamento comandi + dispatcher (enabled/usage/typing/errori)
│   ├── http.js            # fetch con timeout che solleva errori su risposte non-OK
│   └── telegram.js        # Invio messaggi lunghi entro il limite di 4096 caratteri
├── commands/              # Comandi Telegram (un file per comando)
│   ├── start.js
│   ├── help.js
│   ├── ipinfo.js
│   ├── weather.js
│   ├── translate.js
│   ├── shorten.js
│   ├── qr.js
│   ├── sys.js
│   ├── define.js
│   ├── wakeon.js
│   ├── wakeoff.js
│   ├── claude.js
│   ├── cmd.js
│   └── info.js
├── services/               # Servizi automatici
│   ├── stayAwake.js        # Monitora Claude e blocca sleep Mac quando lavora
│   ├── claudeNotifier.js   # Server locale che riceve gli hook di Claude Code e notifica su Telegram
│   └── claudeUtils.js      # Utility per rilevare stato Claude (PID, CPU, processi figli)
├── hooks/
│   └── swissknife-notify.sh # Script richiamato dagli hook di Claude Code
├── package.json
├── .env.example
└── README.md
```

## Aggiungere un comando

Crea un file in `commands/` che esporta un oggetto. `command` e `handler` sono obbligatori, il resto è opzionale e viene gestito dal dispatcher:

```js
module.exports = {
    command: '/echo',
    icon: '🔊',
    description: 'Ripete il testo',   // se assente, il comando è nascosto da /help
    usage: '/echo <testo>',           // se manca l'argomento, risponde "❌ Usa: ..."
    typing: true,                     // invia l'indicatore "sta scrivendo..."
    enabled: () => process.env.ECHO_ENABLED !== 'false',
    handler: async (bot, msg, args, ctx) => {
        await bot.sendMessage(msg.chat.id, args);
    },
};
```

Gli errori sollevati dall'handler vengono intercettati e notificati automaticamente. I file che iniziano con `_` sono ignorati dal loader.

## Servizi automatici

### Claude Stay‑Awake

All'avvio del bot parte un monitor che controlla ogni 10 secondi se Claude Code o OpenCode stanno lavorando, misurando la CPU usata dalla CLI e dai processi che ha lanciato. Se sì, avvia `caffeinate` per impedire lo sleep del Mac. Lo sleep torna attivo dopo 5 minuti senza attività (`STAY_AWAKE_GRACE_MINUTES`, opzionale).

### Notifiche Claude Code (hook)

Il bot espone un endpoint locale (`127.0.0.1:8787`, cambiabile con `CLAUDE_HOOK_PORT`) che riceve gli eventi degli [hook di Claude Code](https://docs.claude.com/en/docs/claude-code/hooks) e li inoltra su Telegram, indicando il progetto: 🔴 sta lavorando (silenzioso), 🟡 ha finito con la durata e 🟠 attende un permesso (entrambi con suono). Per non inondare la chat i lavori brevi restano silenziosi: i messaggi 🔴/🟡 partono solo se Claude lavora da più di 60 secondi (`CLAUDE_NOTIFY_MIN_SECONDS`, opzionale). Richiede `ALLOWED_CHAT_ID` configurato e `curl`.

**Configurazione (una tantum, sulla macchina dove gira Claude Code):**

1. Copia lo script e rendilo eseguibile:

   ```bash
   mkdir -p ~/.claude/hooks
   cp hooks/swissknife-notify.sh ~/.claude/hooks/
   chmod +x ~/.claude/hooks/swissknife-notify.sh
   ```

2. Aggiungi in `~/.claude/settings.json`, sotto `"hooks"` (se hai già hook su questi eventi, aggiungi l'elemento all'array esistente):

   ```json
   {
     "hooks": {
       "UserPromptSubmit": [
         { "hooks": [{ "type": "command", "command": "~/.claude/hooks/swissknife-notify.sh start", "async": true }] }
       ],
       "Stop": [
         { "hooks": [{ "type": "command", "command": "~/.claude/hooks/swissknife-notify.sh stop", "async": true }] }
       ],
       "Notification": [
         { "hooks": [{ "type": "command", "command": "~/.claude/hooks/swissknife-notify.sh attention", "async": true }] }
       ]
     }
   }
   ```

3. Avvia il bot e apri una **nuova** sessione di Claude Code: gli hook vengono letti all'avvio della sessione.

Se hai cambiato `CLAUDE_HOOK_PORT`, esportala anche nell'ambiente da cui lanci Claude Code. Se il bot è spento, lo script fallisce in silenzio e Claude non ne risente.

## Dipendenze principali

- [`node-telegram-bot-api`](https://github.com/yagop/node-telegram-bot-api) — client Telegram
- [`@github/copilot-sdk`](https://www.npmjs.com/package/@github/copilot-sdk) — SDK ufficiale GitHub Copilot
- [`dotenv`](https://github.com/motdotla/dotenv) — gestione variabili d'ambiente
