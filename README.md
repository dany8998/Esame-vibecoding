# LINFA · Gestionale per ristorante-pizzeria vegano

![Logo LINFA](public/img/logo-linfa.jpeg)

Web app gestionale per un ristorante-pizzeria vegano con ordinazioni dal tavolo tramite QR code e gestione dei reparti.
È composta da due parti che usano lo stesso server e lo stesso database:

- **Landing page clienti** (`http://localhost:3000/`): il cliente si registra, inquadra il QR del tavolo, sfoglia il menù in italiano o inglese, ordina e controlla il proprio ordine e il conto del tavolo.
- **Gestionale / cassa** (`http://localhost:3000/cassa/`): il super-user apre i tavoli, segue le comande dei reparti, gestisce stampanti, menù, conto, pagamenti e documento fiscale.

Progetto scolastico. Le specifiche complete sono in [`docs/specifiche_v1.md`](docs/specifiche_v1.md).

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
- Registrazione obbligatoria (nome, cognome, email, password) e login.
- Lingua **italiano / inglese** e tema **chiaro / scuro**.
- Accesso al tavolo con QR code o con il codice di 6 caratteri.
- Menù diviso per reparto (Pizzeria, Ristorante, Bar) e carrello con note.
- **Il mio ordine**: le proprie righe con lo stato (Ricevuto, In preparazione, Pronto, Consegnato). Si possono modificare o annullare solo le righe ancora "Ricevuto".
- **Conto del tavolo**: il pre-conto di tutto il tavolo, **senza i nomi degli altri clienti**.

### Gestionale / cassa
- Dashboard dei **10 tavoli**: apertura, codice/QR, abilitazione o blocco delle ordinazioni.
- **Comande** per reparto: ogni ordine viene diviso in automatico in un ticket per reparto. Ogni riga avanza di stato; quando è "In preparazione" il cliente non la può più toccare.
- **Stampanti** (simulate): coda di stampa, stato online/offline, ristampa.
- **Menù**: prodotti con nome e descrizione in IT/EN, prezzo, disponibilità (massimo 10 per reparto).
- **Conto**: unico, alla romana (quote uguali, i centesimi in più vanno alle prime quote) o alla genovese (ognuno paga il suo).
- **Pagamenti misti**: contanti, carta di debito, carta di credito, Satispay, anche più metodi sulla stessa quota. Calcolo del resto per i contanti.
- I pagamenti elettronici valgono solo dopo l'**esito "approvato"** del terminale.
- Il conto si chiude **solo con saldo zero**; poi viene emesso il **documento commerciale** dal registratore telematico (simulato).
- **Storico** delle transazioni e **registro delle operazioni** importanti (apertura tavolo, ordini, annulli, pagamenti, chiusure).

### Screenshot

| Landing | Menù | Il mio ordine (tema scuro, inglese) |
|---|---|---|
| ![](docs/screenshot/01-landing.png) | ![](docs/screenshot/02-menu.png) | ![](docs/screenshot/03-mio-ordine-scuro-en.png) |

| Tavolo con QR | Comande | Pagamento | Documento |
|---|---|---|---|
| ![](docs/screenshot/04-cassa-tavolo.png) | ![](docs/screenshot/05-comande.png) | ![](docs/screenshot/06-pagamento.png) | ![](docs/screenshot/07-documento-fiscale.png) |

---

## 2. Tecnologie usate

| Parte | Tecnologia | A cosa serve |
|---|---|---|
| Front-end | HTML, CSS, JavaScript (senza framework) | Le pagine che vede l'utente |
| Server | [Node.js](https://nodejs.org) + [Express](https://expressjs.com) | Riceve le richieste dal browser e parla con il database |
| Database | MySQL (va bene anche MariaDB, quello di XAMPP) | Salva tavoli, clienti, ordini, pagamenti |

Librerie npm: `express`, `express-session` (login), `mysql2` (collegamento a MySQL), `bcryptjs` (password cifrate), `qrcode` (QR dei tavoli), `dotenv` (impostazioni nel file `.env`).

---

## 3. Struttura delle cartelle

```
esame-vibecoding/
├── server.js                 ← avvio del server
├── package.json              ← elenco librerie e comandi npm
├── .env.example              ← modello delle impostazioni (da copiare in .env)
├── database/
│   ├── schema.sql            ← crea tutte le tabelle
│   ├── seed.sql              ← dati di esempio (10 tavoli, 3 reparti, menù)
│   └── init-db.js            ← esegue i due file sopra (npm run db:init)
├── src/                      ← codice del server
│   ├── db.js                 ← collegamento a MySQL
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
    ├── specifiche_v1.md      ← specifiche del progetto
    └── screenshot/           ← immagini per questo README
```

---

## 4. Installazione passo passo

> Le istruzioni sono pensate per **Windows**; su Mac/Linux i passaggi sono gli stessi.

### 4.1 Installa i programmi (una volta sola)

1. **Node.js**: scarica la versione **LTS** da <https://nodejs.org> e installala lasciando le opzioni predefinite.
   Per controllare, apri il *Prompt dei comandi* e scrivi `node -v`: deve comparire un numero tipo `v22.x.x`.
2. **MySQL**: hai due possibilità.
   - **XAMPP** (più semplice): scaricalo da <https://www.apachefriends.org>, aprilo e premi **Start** accanto a **MySQL**. L'utente è `root` senza password.
   - **MySQL Community Server** da <https://dev.mysql.com/downloads/installer/>: durante l'installazione scegli una password per `root` e annotala.
3. **Git** (facoltativo, per scaricare il progetto): <https://git-scm.com>.

### 4.2 Scarica il progetto

Con Git:
```bash
git clone https://github.com/dany8998/Esame-vibecoding.git
cd Esame-vibecoding
```
Oppure su GitHub premi **Code → Download ZIP**, estrai la cartella e aprila nel Prompt dei comandi (`cd` seguito dal percorso della cartella).

### 4.3 Installa le librerie

```bash
npm install
```
Crea la cartella `node_modules` (non va su GitHub, si ricrea sempre con questo comando).

### 4.4 Imposta il file `.env`

Copia il file `.env.example` e rinomina la copia in **`.env`**. Aprilo con un editor (es. VS Code) e controlla i dati di MySQL:

```
DB_USER=root
DB_PASSWORD=          ← vuota con XAMPP, oppure la password scelta installando MySQL
```

### 4.5 Crea il database

Con MySQL acceso:
```bash
npm run db:init
```
Deve comparire `Fatto! Database "linfa" pronto.`
In alternativa puoi importare a mano `database/schema.sql` e poi `database/seed.sql` da phpMyAdmin (XAMPP) o da MySQL Workbench.

> ⚠️ `db:init` cancella e ricrea il database `linfa`: usalo anche quando vuoi ripartire da zero.

### 4.6 Avvia

```bash
npm start
```
Apri il browser su:
- **Clienti**: <http://localhost:3000/>
- **Cassa**: <http://localhost:3000/cassa/> → utente **`cassa`**, password **`linfa2026`**

Per fermare il server premi `Ctrl + C` nel Prompt dei comandi.

---

## 5. Prova guidata

Per fare la parte del cliente e della cassa insieme usa **due browser diversi** (oppure una finestra normale e una in *navigazione anonima*): così i due login non si mescolano.

1. **Cassa**: entra, clicca su un tavolo libero (es. Tavolo 5) e conferma. Compaiono il **QR** e il **codice**.
2. **Cliente**: apri il link sotto il QR (o vai su <http://localhost:3000/> e inserisci il codice). Registrati.
3. **Cliente**: aggiungi qualche prodotto di reparti diversi (una pizza, una pasta, una birra) e premi **Invia ordine**.
4. **Cassa → Comande**: vedi un ticket per ogni reparto. Premi **🔥 Avvia** su una riga.
5. **Cliente → Il mio ordine**: la riga avviata è bloccata 🔒, le altre si possono ancora modificare o annullare.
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

Le tabelle sono in [`database/schema.sql`](database/schema.sql), con un commento per ognuna. In breve:

- **Utenti**: `staff_users` (cassa), `customers` (clienti).
- **Tavoli**: `restaurant_tables`, `table_sessions` (un tavolo dall'apertura alla chiusura, con il codice del QR), `table_members` (chi è seduto al tavolo).
- **Menù**: `departments`, `products`, `product_translations` (testi IT/EN), `printer_configurations`.
- **Ordini**: `orders` (un invio di un cliente), `preparation_tickets` (un ticket per reparto), `order_items` (le righe, con nome e prezzo copiati al momento dell'ordine), `print_queue`.
- **Conto**: `table_bills`, `bill_allocations` (le quote), `payment_methods`, `payments`, `payment_allocations` (quale pagamento copre quale quota).
- **Fiscale**: `fiscal_devices`, `fiscal_documents`.
- **Tracciamento**: `audit_log`.

Tutti i calcoli dei soldi sono fatti in **centesimi interi**, per evitare errori di arrotondamento.

---

## 8. Scelte fatte e differenze dalle specifiche

- **MySQL al posto di PostgreSQL** e **Node.js/Express + HTML/CSS/JS al posto di Next.js/React**: le specifiche lasciavano lo stack "da confermare"; queste sono le tecnologie studiate a scuola.
- La **preferenza di tema** (chiaro/scuro) è salvata nel browser (`localStorage`), separata per cassa e landing. La **lingua** del cliente è salvata anche nel database (`customers.preferred_lang`). Per questo non c'è la tabella `interface_preferences`.
- Lo **stato di preparazione** è salvato direttamente su ogni riga (`order_items.status`) invece che in una tabella `preparation_status` separata.
- Per far "sedere" il cliente il QR contiene un **codice casuale di 6 caratteri** generato a ogni apertura del tavolo.
- Quando il conto viene creato il tavolo passa **"in pagamento"**: niente più ordini o modifiche. Se serve cambiare modalità si può **annullare il conto**, ma solo se non ci sono ancora pagamenti.
- Un tavolo aperto senza consumazioni si può chiudere con **"Chiudi tavolo"**.
- I login sono tenuti in memoria dal server: se riavvii il server bisogna rifare l'accesso.
- La **separazione delle reti** (Wi-Fi clienti isolato), i **backup** e l'**UPS** sono aspetti di installazione nel locale e non fanno parte del codice.
- **Logo**: nel file attuale la "I" di LINFA sembra una "H". Il file è usato così com'è; va sostituito `public/img/logo-linfa.jpeg` quando c'è la versione corretta.

---

## 9. Problemi frequenti

| Messaggio | Soluzione |
|---|---|
| `Non riesco a collegarmi a MySQL` | MySQL non è acceso (in XAMPP premi *Start*) oppure utente/password nel file `.env` sono sbagliati. |
| `Unknown database 'linfa'` | Non hai creato il database: esegui `npm run db:init`. |
| `'npm' non è riconosciuto…` | Node.js non è installato o va riavviato il Prompt dei comandi dopo l'installazione. |
| `EADDRINUSE :3000` | Il server è già aperto in un'altra finestra, oppure cambia `PORT` nel file `.env`. |
| Il cliente vede "Ordinazioni non abilitate" | Nella cassa apri il tavolo e premi *Abilita ordini*. |
