

# 🤖 Copilot Telegram Bridge![alt text](img.png)

Bridge tra **GitHub Copilot** e **Telegram** — invia messaggi a Copilot direttamente da Telegram e ricevi le risposte in tempo reale.

## Requisiti

- Node.js 18+
- Un token bot Telegram (da [@BotFather](https://t.me/BotFather))
- Un account GitHub con accesso a GitHub Copilot

## Installazione

```bash
git clone <repo-url>
cd copilot-telegram-bridge
npm install
```

## Configurazione

Crea un file `.env` nella root del progetto (usa `.env.example` come riferimento):

```env
TELEGRAM_BOT_TOKEN=il_tuo_token_qui
ALLOWED_CHAT_ID=il_tuo_chat_id_qui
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
node bot.js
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
| `/cmd <comando>` | Esegue un comando bash sul server |
| *qualunque testo* | Invia il testo a Copilot e ricevi la risposta |

### Caratteristiche

- ✅ Autorizzazione tramite Chat ID (solo utenti autorizzati)
- ✅ Risposte lunghe suddivise automaticamente (limite Telegram: 4096 caratteri)
- ✅ Indicatore "sta scrivendo..." durante l'attesa
- ✅ Gestione errori di base
- ✅ Arresto graceful (SIGINT)

## Struttura del progetto

```
copilot-telegram-bridge/
├── bot.js           # Entry point — logica principale del bot
├── package.json     # Dipendenze e metadati
├── .env.example     # Esempio di configurazione
└── README.md        # Questa guida
```

## Dipendenze principali

- [`node-telegram-bot-api`](https://github.com/yagop/node-telegram-bot-api) — client Telegram
- [`@github/copilot-sdk`](https://www.npmjs.com/package/@github/copilot-sdk) — SDK ufficiale GitHub Copilot
- [`dotenv`](https://github.com/motdotla/dotenv) — gestione variabili d'ambiente
