# LINFA · Gestionale per ristorante-pizzeria vegano

![Logo LINFA](public/img/logo-linfa.jpeg)

Web app gestionale per un ristorante-pizzeria vegano con ordinazioni dal tavolo tramite QR code e gestione dei reparti.
È composta da due parti che usano lo stesso server e lo stesso database:

- **Landing page clienti** (`http://localhost:3000/`): il cliente si registra, inquadra il QR del tavolo, sfoglia il menù in italiano o inglese, ordina e controlla il proprio ordine e il conto del tavolo.
- **Gestionale / cassa** (`http://localhost:3000/cassa/`): il super-user apre i tavoli, segue le comande dei reparti, gestisce stampanti, menù, conto, pagamenti e documento fiscale.

Progetto scolastico. Le specifiche aggiornate sono in [`docs/specifiche_v2.md`](docs/specifiche_v2.md) (la prima versione è in [`docs/specifiche_v1.md`](docs/specifiche_v1.md)).

---

## Indice

1. [Cosa fa](#1-cosa-fa)
2. [Tecnologie usate](#2-tecnologie-usate)
3. [Struttura delle cartelle](#3-struttura-delle-cartelle)
4. [Installazione passo passo](#4-installazione-passo-passo)
5. [Prova guidata](#5-prova-guidata)
6. [Cosa è simulato](#6-cosa-è-simulato)
7. [Database](#7-database)
8. [Scelte fatte e differenze dalle specifiche](#8-scelte-fatte-e-differenze-dalle-specifiche)
9. [Problemi frequenti](#9-problemi-frequenti)

---

## 1. Cosa fa

### Landing page cliente
- Registrazione obbligatoria (nome, cognome, email, password) con **informativa privacy** essenziale da accettare, e login.
- Lingua **italiano / inglese** e tema **chiaro / scuro**.
- Accesso al tavolo con QR code o con il codice di 6 caratteri.
- Menù diviso per reparto (Pizzeria, Ristorante, Bar) e carrello con note.
- **Allergeni** indicati su ogni piatto (glutine, frutta a guscio, soia, sesamo…), tradotti in IT/EN.
- Icone 🌾 **Senza glutine** e 🌶️ **Piccante** sui piatti, con i pulsanti per filtrare il menù.
- **I miei ordini**: le proprie righe con lo stato (Ricevuto, In preparazione, Pronto, Consegnato). Si possono modificare o annullare solo le righe ancora "Ricevuto".
- **Conto del tavolo**: il pre-conto di tutto il tavolo, **senza i nomi degli altri clienti**.

### Gestionale / cassa
- **Mappa dei 10 tavoli a colori**: libero (bianco, bordo tratteggiato), occupato (verde), in pagamento (arancio), con icona e scritta oltre al colore. Apertura, codice/QR, pulsante "Copia link", abilitazione o blocco delle ordinazioni.
- **Comande** per reparto: ogni ordine viene diviso in automatico in un ticket per reparto. Ogni riga avanza di stato; quando è "In preparazione" il cliente non la può più toccare.
- **Timer sulle comande**: ogni ticket mostra da quanti minuti aspetta e diventa **rosso dopo 15 minuti** se ci sono ancora righe non pronte.
- **Stampanti** (simulate): coda di stampa, stato online/offline, ristampa.
- **Menù**: prodotti con nome e descrizione in IT/EN, prezzo, disponibilità, allergeni, senza glutine, piccante (massimo 10 per reparto).
- **Storico degli stati** di ogni riga (🕘): chi l'ha cambiata e quando (Ricevuto → In preparazione → …).
- **Conto**: unico, alla romana (quote uguali, i centesimi in più vanno alle prime quote) o alla genovese (ognuno paga il suo).
- **Pagamenti misti**: contanti, carta di debito, carta di credito, Satispay, anche più metodi sulla stessa quota. Calcolo del resto per i contanti.
- I pagamenti elettronici valgono solo dopo l'**esito "approvato"** del terminale.
- Il conto si chiude **solo con saldo zero**; poi viene emesso il **documento commerciale** dal registratore telematico (simulato).
- **Riepilogo della giornata** (scheda 📊 Oggi): incasso, conti chiusi, media per conto, tavoli aperti, clienti, incasso per metodo e i 5 piatti più venduti, con la scelta del giorno.
- **Storico** delle transazioni e **registro delle operazioni** importanti (apertura tavolo, ordini, annulli, pagamenti, chiusure).

### Screenshot

| Landing | Menù con allergeni | I miei ordini (tema scuro, inglese) |
|---|---|---|
| ![](docs/screenshot/01-landing.png) | ![](docs/screenshot/02-menu.png) | ![](docs/screenshot/03-mio-ordine-scuro-en.png) |

| Filtro senza glutine | Mappa dei tavoli | Mappa (tema scuro) |
|---|---|---|
| ![](docs/screenshot/11-filtro-senza-glutine.png) | ![](docs/screenshot/08-mappa-tavoli.png) | ![](docs/screenshot/12-mappa-tema-scuro.png) |

| Comande con timer | Riepilogo della giornata | Tavolo con QR |
|---|---|---|
| ![](docs/screenshot/09-timer-comande.png) | ![](docs/screenshot/10-riepilogo-giornata.png) | ![](docs/screenshot/04-cassa-tavolo.png) |

| Pagamento | Documento fiscale | Registrazione con privacy | Allergeni in cassa |
|---|---|---|---|
| ![](docs/screenshot/06-pagamento.png) | ![](docs/screenshot/07-documento-fiscale.png) | ![](docs/screenshot/13-registrazione-privacy.png) | ![](docs/screenshot/14-allergeni-cassa.png) |

---

## 2. Tecnologie usate

| Parte | Tecnologia | A cosa serve |
|---|---|---|
| Front-end | HTML, CSS, JavaScript (senza framework) | Le pagine che vede l'utente |
| Server | [Node.js](https://nodejs.org) + [Express](https://expressjs.com) | Riceve le richieste dal browser e parla con il database |
| Database | SQLite (incluso in Node.js, modulo `node:sqlite`) | Salva tavoli, clienti, ordini, pagamenti in un unico file: `database/linfa.db` |

Librerie npm: `express`, `express-session` (login), `bcryptjs` (password cifrate), `qrcode` (QR dei tavoli), `dotenv` (impostazioni facoltative nel file `.env`).

**Perché SQLite?** È un database SQL vero (si usano `CREATE TABLE`, `SELECT`, `INSERT`, `JOIN`… come in MySQL), ma è salvato in un solo file e non richiede di installare un programma server: basta Node.js.

---

## 3. Struttura delle cartelle

```
esame-vibecoding/
├── server.js                 ← avvio del server
├── package.json              ← elenco librerie e comandi npm
├── .env.example              ← impostazioni facoltative (porta, frase segreta)
├── database/
│   ├── schema.sql            ← crea tutte le tabelle
│   ├── seed.sql              ← dati di esempio (10 tavoli, 3 reparti, menù)
│   ├── init-db.js            ← ricrea il database da zero (npm run db:init)
│   ├── backup.js             ← copia di sicurezza del database (npm run backup)
│   └── linfa.db              ← il database SQLite (si crea da solo al primo avvio)
├── src/                      ← codice del server
│   ├── db.js                 ← collegamento al database SQLite
│   ├── auth.js               ← controlli di login
│   ├── utils.js              ← funzioni di aiuto (soldi in centesimi, codici…)
│   ├── routes/
│   │   ├── cliente.js        ← API della landing page  (/api/cliente/…)
│   │   └── cassa.js          ← API del gestionale       (/api/cassa/…)
│   └── servizi/
│       ├── stampa.js         ← stampanti simulate e coda di stampa
│       ├── conto.js          ← quote del conto e pagamenti
│       └── fiscale.js        ← registratore telematico simulato
├── public/                   ← tutto ciò che va al browser
│   ├── index.html            ← landing page
│   ├── cassa/index.html      ← gestionale
│   ├── css/style.css         ← stile comune + tema chiaro/scuro
│   ├── js/                   ← comune.js, traduzioni.js, cliente.js, cassa.js
│   └── img/logo-linfa.jpeg   ← logo
└── docs/
    ├── specifiche_v2.md      ← specifiche aggiornate (v2)
    ├── specifiche_v1.md      ← prima versione delle specifiche
    └── screenshot/           ← immagini per questo README
```

---

## 4. Installazione passo passo

> Serve **un solo programma: Node.js**. Il database SQLite è già incluso, non va installato niente altro.
> Le istruzioni sono per **Windows**; su Mac/Linux i comandi sono gli stessi (si usa il Terminale).

### 4.1 Installa Node.js (una volta sola)

Scarica la versione **LTS** da <https://nodejs.org> e installala lasciando le opzioni predefinite.
Per controllare, apri il *Prompt dei comandi* e scrivi `node -v`: deve comparire un numero uguale o superiore a `v22.13`.

### 4.2 Scarica il progetto

Su GitHub premi **Code → Download ZIP**, poi estrai la cartella (tasto destro → *Estrai tutto*), per esempio sul Desktop.

Oppure, se hai Git:
```bash
git clone https://github.com/dany8998/Esame-vibecoding.git
```

### 4.3 Apri il Prompt dei comandi nella cartella

Apri la cartella estratta (quella che contiene `package.json`), clicca sulla barra dell'indirizzo in alto, scrivi `cmd` e premi Invio.

### 4.4 Installa le librerie e avvia

```bash
npm install
npm start
```
`npm install` crea la cartella `node_modules` (non va su GitHub, si ricrea sempre con questo comando).
Al primo `npm start` viene creato in automatico il database `database/linfa.db` con i dati di esempio.

Apri il browser su:
- **Clienti**: <http://localhost:3000/>
- **Cassa**: <http://localhost:3000/cassa/> → utente **`cassa`**, password **`linfa2026`**

### Account di prova

| Dove | Email / utente | Password |
|---|---|---|
| Cassa | `cassa` | `linfa2026` |
| Sito clienti | `cliente@linfa.it` (Mario Rossi) | `cliente2026` |
| Sito clienti | `cliente2@linfa.it` (Giulia Verdi) | `cliente2026` |

Ci sono due clienti così puoi provare il conto alla genovese (apri il secondo in un altro browser). Puoi comunque registrare nuovi clienti dalla landing page.

> Se avevi già avviato il progetto prima di questo aggiornamento, lancia `npm run db:init` per ricreare il database con i clienti di prova e le icone senza glutine/piccante dei piatti di esempio.

Per fermare il server premi `Ctrl + C` nel Prompt dei comandi.

### 4.5 Copia di sicurezza (backup)

```bash
npm run backup
```
Crea una copia del database nella cartella `backup/`, con data e ora nel nome (funziona anche con il sito acceso). Per ripristinarla: ferma il server, copia il file al posto di `database/linfa.db` e rinominalo `linfa.db`.

> Se avevi già un database creato con una versione precedente, all'avvio il server aggiunge da solo le colonne e le tabelle nuove senza cancellare niente. Per avere anche gli allergeni dei piatti di esempio usa `npm run db:init`.

### 4.6 Ripartire da zero (facoltativo)

Per cancellare ordini, clienti e pagamenti di prova e tornare ai dati di esempio, ferma il server e scrivi:
```bash
npm run db:init
```

> Vuoi guardare dentro il database? Puoi aprire `database/linfa.db` con il programma gratuito [DB Browser for SQLite](https://sqlitebrowser.org) oppure con l'estensione *SQLite Viewer* di VS Code.

---

## 5. Prova guidata

Per fare la parte del cliente e della cassa insieme usa **due browser diversi** (oppure una finestra normale e una in *navigazione anonima*): così i due login non si mescolano.

1. **Cassa**: entra, clicca su un tavolo libero (es. Tavolo 5) e conferma. Compaiono il **QR** e il **codice**.
2. **Cliente**: apri il link sotto il QR (o vai su <http://localhost:3000/> e inserisci il codice). Accedi con `cliente@linfa.it` / `cliente2026` oppure registrati.
3. **Cliente**: aggiungi qualche prodotto di reparti diversi (una pizza, una pasta, una birra) e premi **Invia ordine**.
4. **Cassa → Comande**: vedi un ticket per ogni reparto. Premi **🔥 Avvia** su una riga.
5. **Cliente → I miei ordini**: la riga avviata è bloccata 🔒, le altre si possono ancora modificare o annullare.
   Se annulli una riga, il reparto riceve un foglio di **VARIAZIONE** (vedi **Cassa → Stampanti**).
6. **Cassa → Stampanti**: i ticket risultano stampati; i file sono nella cartella `stampe/` del progetto. Prova **Simula guasto**: i nuovi ticket restano in coda finché non riaccendi la stampante.
7. **Cassa → Tavoli → Tavolo 5**: scegli la modalità di conto e premi **Crea conto**.
8. Seleziona una quota, scegli il metodo e registra il pagamento. Per carte e Satispay compare il **terminale simulato**: scegli *approvato* o *rifiutato*.
9. Quando il residuo è € 0,00 premi **Chiudi conto**: compare il documento commerciale e il tavolo torna libero.

### Usarlo dal telefono (stessa rete Wi-Fi)

1. Trova l'indirizzo IP del computer: nel Prompt dei comandi scrivi `ipconfig` e cerca *Indirizzo IPv4* (es. `192.168.1.10`).
2. Apri la cassa usando quell'indirizzo: `http://192.168.1.10:3000/cassa/`. Così anche il QR conterrà l'indirizzo giusto.
3. Inquadra il QR con il telefono. Se non si apre, può darsi che il firewall di Windows blocchi Node.js: consenti l'accesso quando te lo chiede.

---

## 6. Cosa è simulato

Il gestionale funziona davvero (database, login, ordini, conti), ma i dispositivi fisici non ci sono e vengono **simulati**:

| Nella realtà | Nel progetto |
|---|---|
| 3 stampanti di rete, una per reparto | Coda di stampa nel database + file di testo in `stampe/<reparto>/`. Si può simulare una stampante spenta. |
| Terminale POS e Satispay | Il pagamento resta "in attesa" finché la cassa non sceglie l'esito *approvato* / *rifiutato*. |
| Registratore telematico (RT) | Documento numerato salvato nel database con la scritta "NON VALIDO AI FINI FISCALI". Si può simulare un RT non raggiungibile: il conto non si chiude. |
| Postazioni dei reparti | Lo stato delle righe si cambia dalla scheda **Comande** della cassa. |

---

## 7. Database

Il database è il file `database/linfa.db` (SQLite). Le tabelle sono in [`database/schema.sql`](database/schema.sql), con un commento per ognuna. In breve:

- **Utenti**: `staff_users` (cassa), `customers` (clienti).
- **Tavoli**: `restaurant_tables`, `table_sessions` (un tavolo dall'apertura alla chiusura, con il codice del QR), `table_members` (chi è seduto al tavolo).
- **Menù**: `departments`, `products` (con allergeni, senza glutine, piccante), `product_translations` (testi IT/EN), `printer_configurations` (IP e porta).
- **Ordini**: `orders` (un invio di un cliente), `preparation_tickets` (un ticket per reparto), `order_items` (le righe, con nome e prezzo copiati al momento dell'ordine), `preparation_status` (storico dei cambi di stato), `print_queue`.
- **Conto**: `table_bills`, `bill_allocations` (le quote), `payment_methods`, `payments`, `payment_allocations` (quale pagamento copre quale quota).
- **Fiscale**: `fiscal_devices`, `fiscal_documents`.
- **Preferenze**: `interface_preferences` (tema chiaro/scuro salvato separatamente per la cassa e per ogni cliente).
- **Tracciamento**: `audit_log`; `customers.privacy_accepted_at` registra quando il cliente ha accettato l'informativa.

Tutti i calcoli dei soldi sono fatti in **centesimi interi**, per evitare errori di arrotondamento.

---

## 8. Scelte fatte e differenze dalle specifiche

### 8.1 Cosa segue le specifiche v2

- **Identità visiva (par. 4)**: palette ufficiale Verde Bosco `#244B3D`, Verde Salvia `#78916C`, Avorio `#F0E8D8` (sfondo del tema chiaro); tema scuro derivato con superfici verde notte, Salvia e Avorio. Tutti i testi rispettano il contrasto **WCAG AA** (i rapporti sono scritti in `public/css/style.css`). Titoli in serif elegante, interfaccia in sans-serif. Gli stati non dipendono mai solo dal colore: c'è sempre anche un'icona e una scritta.
- **Landing page (par. 8.2)**: informativa privacy alla registrazione, lingua IT/EN, menù con allergeni e descrizioni, "I miei ordini" con annullo finché la riga è "Ricevuto", pre-conto senza dati degli altri clienti, tema chiaro/scuro.
- **Cassa (par. 8.1)**: tutte le funzioni elencate, compresa la ristampa manuale e la diagnostica delle stampanti (IP e porta 9100).
- **Modello dati (par. 9)**: ci sono tutte le tabelle indicate, comprese `preparation_status` e `interface_preferences`. Unica differenza: la tabella dei tavoli si chiama `restaurant_tables` (vedi sotto).
- **Criteri di accettazione (par. 11)**: sono tutti verificabili con la prova guidata della sezione 5.

### 8.2 Differenze rispetto al progetto reale (par. 5 e 10)

Un progetto scolastico deve girare su un normale computer, quindi alcune parti sono fatte in modo più semplice o vengono simulate:

| Progetto reale (specifiche v2) | In questo progetto | Perché |
|---|---|---|
| Database **PostgreSQL** | **SQLite** (un file, incluso in Node.js) | Non serve installare un server di database. L'SQL è quasi identico: per passare a PostgreSQL basterebbe cambiare `src/db.js` e piccole parti di `schema.sql`. |
| **Next.js / React** | **Node.js + Express** e HTML/CSS/JavaScript | Tecnologie studiate a scuola, nessun passaggio di compilazione. |
| Aggiornamenti in tempo reale (WebSocket) | La pagina si aggiorna da sola ogni 10-15 secondi | Più semplice e senza librerie in più. |
| **Print Agent** con comandi **ESC/POS** a 3 stampanti termiche | Coda di stampa nel database e "stampa" su file di testo in `stampe/` | Non ci sono stampanti reali. La coda funziona allo stesso modo, comprese stampante offline, tentativi e ristampa. |
| **Registratore telematico** reale | RT simulato con documenti "non validi ai fini fiscali" | Marca, modello e protocollo dell'RT non sono ancora definiti (par. 10, step 1). |
| **POS** e **Satispay** | Esito "approvato/rifiutato" scelto in cassa | Corrisponde alla "conferma manuale su cassa" prevista dalle specifiche. |
| **VLAN** con Wi-Fi clienti isolato | Non gestito dal codice | Si configura sull'access point e sul router del locale. Il codice però separa già le API: i clienti non possono usare le funzioni della cassa senza login. |
| **UPS** e backup automatici giornalieri | `npm run backup` manuale | L'UPS è hardware. Il backup si può rendere automatico con l'*Utilità di pianificazione* di Windows che lancia `npm run backup` ogni sera. |
| Informativa privacy validata dal consulente | Testo di esempio | Il testo definitivo va scritto con il consulente (par. 10, step 1.4). |

### 8.3 Altre scelte

- La tabella dei tavoli si chiama `restaurant_tables` invece di `tables`, perché `tables` è una parola riservata in diversi database.
- Per far "sedere" il cliente il QR contiene un **codice casuale di 6 caratteri** generato a ogni apertura del tavolo.
- Quando il conto viene creato il tavolo passa **"in pagamento"**: niente più ordini o modifiche. Se serve cambiare modalità si può **annullare il conto**, ma solo se non ci sono ancora pagamenti.
- Un tavolo aperto senza consumazioni si può chiudere con **"Chiudi tavolo"**.
- Il tema è salvato nel browser e, dopo il login, anche nel database: così il cliente lo ritrova su un altro dispositivo.
- I login sono tenuti in memoria dal server: se riavvii il server bisogna rifare l'accesso.
- SQLite gestisce una sola transazione alla volta: il server le mette in fila (vedi `src/db.js`). Per un locale con 10 tavoli è più che sufficiente.
- **Logo**: le specifiche v2 descrivono una "I" con una piccola foglia, ma nel file attuale la "I" sembra una "H". Il file è usato così com'è; basta sostituire `public/img/logo-linfa.jpeg` quando c'è la versione corretta.

---

## 9. Problemi frequenti

| Messaggio | Soluzione |
|---|---|
| `'npm' non è riconosciuto…` | Node.js non è installato, oppure va chiuso e riaperto il Prompt dei comandi dopo l'installazione. |
| `No such built-in module: node:sqlite` | La versione di Node.js è troppo vecchia: installa l'ultima **LTS** da nodejs.org. |
| `npm ERR! enoent … package.json` | Il Prompt dei comandi non è nella cartella giusta: deve essere quella che contiene `package.json`. |
| `EADDRINUSE :3000` | Il server è già aperto in un'altra finestra, oppure cambia `PORT` nel file `.env`. |
| Il cliente vede "Ordinazioni non abilitate" | Nella cassa apri il tavolo e premi *Abilita ordini*. |
