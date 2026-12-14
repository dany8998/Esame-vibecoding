# LINFA · Gestionale per ristorante-pizzeria vegano

![Logo LINFA](public/img/logo-linfa.jpeg)

Web app gestionale per un ristorante-pizzeria vegano con ordinazioni dal tavolo tramite QR code e gestione dei reparti.
È composta da due parti che usano lo stesso server e lo stesso database:

- **Landing page clienti** (`http://localhost:3000/`): il cliente si registra, inquadra il QR del tavolo, sfoglia il menù in italiano o inglese, ordina e controlla il proprio ordine e il conto del tavolo.
- **Gestionale / cassa** (`http://localhost:3000/cassa/`): il super-user apre i tavoli, segue le comande dei reparti, gestisce stampanti, menù, conto, pagamenti e documento fiscale.

Progetto scolastico. Le specifiche aggiornate sono in [`docs/specifiche_v3.md`](docs/specifiche_v3.md) (le versioni precedenti: [`v2`](docs/specifiche_v2.md), [`v1`](docs/specifiche_v1.md)). Il menù è quello ufficiale del PDF *Menù LINFA Ristorante Pizzeria Vegano*.

🌐 **Provalo online (solo il 14/12/2026)**: [sito clienti](https://linfa-gestionale.onrender.com/) · [cassa](https://linfa-gestionale.onrender.com/cassa/) (utente `cassa`, la password la comunica Danya). I link restano attivi fino alla mezzanotte del 14/12/2026; dopo compare la pagina "Demo terminata". La prima apertura può richiedere circa un minuto, perché il server gratuito si "risveglia".

📘 **Guida per principianti (PDF)**: [`docs/guida-progetto-linfa.pdf`](docs/guida-progetto-linfa.pdf) spiega passo per passo come funzionano il sito clienti e il gestionale, con schemi, screenshot, il database e le domande che potrebbero fare (con le risposte).

---

## Indice

1. [Cosa fa](#1-cosa-fa)
2. [Tecnologie usate](#2-tecnologie-usate)
3. [Struttura delle cartelle](#3-struttura-delle-cartelle)
4. [Installazione passo passo](#4-installazione-passo-passo) (oppure [online con Codespaces](#provalo-online-senza-installare-niente-github-codespaces) o [su Render](#pubblicarlo-online-per-un-giorno-render), senza installare niente)
5. [Prova guidata](#5-prova-guidata) (con il [percorso demo di 5 minuti](#percorso-demo-di-5-minuti-per-la-presentazione))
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
- **Menù ufficiale** (dal PDF): 10 piatti per reparto (Pizzeria, Ristorante, Bar), con prezzi, descrizioni IT/EN, allergeni e un'**immagine** per ogni piatto (foto generate con IA per pizze e piatti, disegni per le bevande). Carrello con note.
- Pensato per il **telefono**: pulsanti grandi e facili da toccare, schede che scorrono di lato.
- Se la cassa non ha ancora abilitato il tavolo compare un **avviso di attesa** chiaro e il pulsante "Aggiungi" è disattivato.
- **Allergeni** indicati su ogni piatto ("Contiene: glutine, frutta a guscio…"), tradotti in IT/EN, e un riquadro **Informazioni sugli allergeni** sopra il menù: i 14 allergeni UE, cucina 100% vegetale, possibili tracce, avviso per i celiaci e invito a scrivere le allergie nella nota e ad avvisare il personale.
- Icone 🌾 **Senza glutine** e 🌶️ **Piccante** sui piatti. Per filtrare: i pulsanti "Nascondi i piatti che contengono" (per esempio **glutine**) e il pulsante **Solo piatti piccanti**.
- **Mio riepilogo**: le proprie righe con lo stato (icona + scritta: Ricevuto, In preparazione, Pronto, Consegnato). Finché una riga è "Ricevuto" si possono cambiare **quantità e nota** o annullarla; poi è bloccata 🔒.
- **Pre-conto del tavolo**: tutto il tavolo, **senza i nomi degli altri clienti**. Entrambe le viste sono marcate "Riepilogo non fiscale".
- **🙋 Chiama il cameriere** e **💳 Chiedi il conto**: un tocco e la cassa riceve subito un avviso con suono. Il pulsante diventa "✓ Richiesta inviata" finché lo staff non la segna come fatta (non si possono mandare doppioni).
- **Ricerca nel menù** (per nome o ingredienti, es. "funghi") e filtro **"Nascondi i piatti che contengono:"** per ognuno dei 9 allergeni.
- Piatti **esauriti** in grigio con l'etichetta "Esaurito": si vedono ma non si possono ordinare. Se un piatto finisce mentre è nel carrello, viene tolto con un avviso.
- **↻ Riordina** in "Mio riepilogo": rimette lo stesso piatto nel carrello con un tocco.
- **Valutazione dei piatti** da 1 a 5 stelle ⭐, per i piatti già consegnati (il voto si può cambiare).
- **Password dimenticata?**: recupero con un link valido 30 minuti e usabile una volta sola. L'email è **simulata** (vedi sezione 6).
- **👤 Profilo**: modifica di nome e cognome, cambio password (serve quella attuale) e l'elenco delle proprie **visite** (data, tavolo, piatti, quanto si è speso).

### Gestionale / cassa
- **Avvisi**: quando arriva una nuova comanda o un piatto diventa "Pronto" compare una notifica e si sente un suono (🔔 in alto per silenziarlo). Sulla scheda Comande un numero rosso dice quante comande aspettano di essere avviate.
- **Notifiche a comparsa** per ogni azione riuscita o fallita, e una **finestra di conferma** prima delle azioni importanti (aprire o chiudere un tavolo, annullare un conto, eliminare un prodotto). Sul sito clienti anche prima di annullare una riga o svuotare il carrello.
- **Scorciatoie da tastiera**: `1`–`7` per le schede (`1` è anche il ritorno alla mappa dei tavoli), `R` apre il tavolo che chiama il cameriere o chiede il conto, `S` suoni, `T` tema, `?` aiuto, `Esc` chiude le finestre (pulsante ⌨️ in alto).
- Funziona anche su **tablet**: pulsanti più grandi, soprattutto nelle Comande.
- **Barra di stato in alto** sempre visibile: tavolo selezionato, pulsante 🗺️ per tornare alla mappa, indicatori di **rete**, **stampanti** e **registratore telematico** (verde = ok, rosso = problema).
- **Avviso di errore stampa**: se un ticket non viene stampato (stampante spenta per 3 tentativi) compare un avviso con **🔁 Ristampa** e **🔎 Verifica coda**.
- **Mappa dei 10 tavoli a colori**: libero (bianco, bordo tratteggiato), occupato (verde), in pagamento (arancio), con icona e scritta oltre al colore. Apertura, codice/QR, pulsante "Copia link", abilitazione o blocco delle ordinazioni.
- **Comande** per reparto: ogni ordine viene diviso in automatico in un ticket per reparto. Filtro per reparto e per **tavolo** (o vista globale); per ogni riga si vede il cliente e l'esito della stampa. Ogni riga avanza di stato; quando è "In preparazione" né il cliente né la cassa la possono più toccare.
- **Dettaglio del tavolo**: per ogni riga prodotto, quantità, cliente, ora di invio, esito di stampa e stato. Le righe "Ricevuto" si possono **modificare** (quantità e nota) o **annullare** anche dalla cassa, con conferma e **motivo obbligatorio** che finisce nel registro attività.
- **Timer sulle comande**: ogni ticket mostra da quanti minuti aspetta e diventa **rosso dopo 15 minuti** se ci sono ancora righe non pronte.
- **Perché conviene seguire le comande** (non è obbligatorio: le comande arrivano comunque stampate ai reparti e il conto si chiude lo stesso):
  1. si vedono subito i **ritardi in rosso** e si può avvisare il reparto o il cliente;
  2. il cliente vede **a che punto è il suo piatto** nel "Mio riepilogo" e chiede meno spesso al cameriere (e può votarlo quando è consegnato);
  3. prima di chiudere il tavolo si sa **se è stato consegnato tutto** (sulla mappa c'è il numero delle righe ancora in corso).

  In un ristorante vero gli stati li aggiornerebbero la cucina, la pizzeria e il bar dai loro schermi; qui lo fa la cassa, perché è l'unico utente (super-user) previsto dalle specifiche.
- **Stampanti** (simulate): coda di stampa, stato online/offline, ristampa.
- **Menù**: prodotti con nome e descrizione in IT/EN, prezzo, disponibilità, allergeni, senza glutine, piccante (massimo 10 per reparto).
- **Storico degli stati** di ogni riga (🕘): chi l'ha cambiata e quando (Ricevuto → In preparazione → …).
- **Conto**: unico, alla romana (quote uguali, i centesimi in più vanno alle prime quote) o alla genovese (ognuno paga il suo).
- In cima al conto: **Totale conto / Già pagato / Saldo residuo** (il residuo è evidenziato finché non è zero). Alla genovese si vedono subtotale, pagato e residuo di ogni partecipante.
- **Pagamenti misti**: contanti, carta di debito, carta di credito, Satispay, anche più metodi sulla stessa quota. Si può pagare **tutto il conto, una quota o righe specifiche** (colonna "Paga"). Calcolo del resto per i contanti.
- I pagamenti elettronici valgono solo dopo l'**esito "approvato"** del terminale.
- Il conto si chiude **solo con saldo zero**; poi viene emesso il **documento commerciale** dal registratore telematico (simulato).
- **Richieste dai tavoli**: quando un cliente chiama il cameriere o chiede il conto, compaiono una notifica con suono, un numero sulla scheda Tavoli e un'etichetta lampeggiante sul tavolo. Nel dettaglio del tavolo si preme **✓ Fatto**.
- **Prodotto esaurito con un clic**: nelle Comande, accanto a ogni riga, il pulsante **🚫 Esaurito**; sopra le comande c'è l'elenco degli esauriti con **↩ Rimetti disponibile**. Lo stesso si può fare dalla scheda Menù.
- **📈 Andamento degli incassi** (in Oggi): grafico a barre dell'incasso di ogni giorno negli **ultimi 7 o 30 giorni**, con il **confronto con il periodo precedente** (incasso, media al giorno, conti chiusi e variazione in %). Passando il mouse su una barra si vedono importo e numero di conti; c'è anche la versione a tabella.
- **⭐ Valutazioni dei clienti** (in Oggi): media delle stelle e numero di voti per ogni piatto del giorno.
- **⭐ Storico delle valutazioni** (scheda Storico, oppure pulsante in Oggi): per ogni piatto la **media delle stelle nel periodo scelto**, il numero di voti, quanti voti da 1-2 stelle e il **confronto con il periodo precedente** (▲/▼). Periodi rapidi (7 giorni, 30 giorni, da sempre), date libere e filtro per reparto. I piatti che piacciono meno sono in alto e quelli con media sotto 3,5 (con almeno 3 voti) sono segnati **"da migliorare"**. Lo vede **solo la cassa**: il cliente vede soltanto le stelle che ha dato lui.
- **Riepilogo della giornata** (scheda 📊 Oggi): incasso, conti chiusi, media per conto, tavoli aperti, clienti, incasso per metodo, i 5 piatti più venduti in totale **e dentro ogni reparto** (Pizzeria, Ristorante, Bar) e una tabella delle vendite per reparto, con la scelta del giorno.
- **Storico** delle transazioni e **registro delle operazioni** importanti (apertura tavolo, ordini, annulli, pagamenti, chiusure), con **filtri** che si applicano da soli appena cambi un campo: le transazioni per periodo (dal/al, oppure i pulsanti Oggi, Ieri, Ultimi 7 giorni), orario, tavolo, modalità di conto, metodo e importo; il registro per periodo, orario, tavolo e modalità di conto (unico, alla romana, alla genovese). Sopra la tabella c'è il numero dei risultati (e per le transazioni l'incasso approvato); i risultati sono divisi in **pagine** da 50 e si possono **esportare in CSV** per aprirli in Excel. Le ricerche usano degli **indici** nel database, così restano veloci anche con tanti dati.

### Screenshot

| Landing | Menù con allergeni | Mio riepilogo (tema scuro, inglese) |
|---|---|---|
| ![](docs/screenshot/01-landing.png) | ![](docs/screenshot/02-menu.png) | ![](docs/screenshot/03-mio-ordine-scuro-en.png) |

| Bar con le foto delle bevande | Mappa dei tavoli | Mappa (tema scuro) |
|---|---|---|
| ![](docs/screenshot/40-bevande.png) | ![](docs/screenshot/08-mappa-tavoli.png) | ![](docs/screenshot/12-mappa-tema-scuro.png) |

| Storico delle valutazioni (solo cassa) |
|---|
| ![](docs/screenshot/41-storico-valutazioni.png) |

| Comande con timer | Riepilogo della giornata | Tavolo con QR |
|---|---|---|
| ![](docs/screenshot/09-timer-comande.png) | ![](docs/screenshot/10-riepilogo-giornata.png) | ![](docs/screenshot/04-cassa-tavolo.png) |

| Pagamento | Documento fiscale | Registrazione con privacy | Allergeni in cassa |
|---|---|---|---|
| ![](docs/screenshot/06-pagamento.png) | ![](docs/screenshot/07-documento-fiscale.png) | ![](docs/screenshot/13-registrazione-privacy.png) | ![](docs/screenshot/14-allergeni-cassa.png) |

**Novità delle specifiche v3**

| Tavolo in attesa | Mio riepilogo (quantità e nota) | Pre-conto del tavolo |
|---|---|---|
| ![](docs/screenshot/15-tavolo-in-attesa.png) | ![](docs/screenshot/16-mio-riepilogo.png) | ![](docs/screenshot/17-preconto-tavolo.png) |

| Barra di stato ed errore di stampa | Modifica riga con motivo | Comande filtrate per tavolo |
|---|---|---|
| ![](docs/screenshot/18-barra-stato-errore-stampa.png) | ![](docs/screenshot/19-modifica-riga-motivo.png) | ![](docs/screenshot/21-comande-per-tavolo.png) |

**Migliorie all'interfaccia**

| Menù con immagini (telefono) | Avviso di nuova comanda | Conferma prima delle azioni |
|---|---|---|
| ![](docs/screenshot/23-menu-con-immagini.png) | ![](docs/screenshot/24-avviso-nuova-comanda.png) | ![](docs/screenshot/25-conferma.png) |

| Scorciatoie da tastiera | Comande su tablet | Stato vuoto |
|---|---|---|
| ![](docs/screenshot/26-scorciatoie-tastiera.png) | ![](docs/screenshot/27-comande-tablet.png) | ![](docs/screenshot/28-stato-vuoto.png) |

| Informazioni sugli allergeni e foto dei piatti |
|---|
| ![](docs/screenshot/29-info-allergeni.png) |

Gli screenshot 01, 02, 04, 08, 09, 10, 12 e dal 28 in poi mostrano la grafica attuale; gli altri sono di versioni precedenti (le funzioni sono le stesse, cambiano solo icone e pulsanti).

**Nuove funzioni per cassa e clienti**

| Andamento degli incassi (dati di prova) | Valutazioni in Oggi |
|---|---|
| ![](docs/screenshot/30-grafico-incassi.png) | ![](docs/screenshot/31-valutazioni.png) |

| Esaurito con un clic (cassa) | Richiesta sulla mappa dei tavoli |
|---|---|
| ![](docs/screenshot/32-esaurito-cassa.png) | ![](docs/screenshot/35-richiesta-mappa.png) |

| Piatto esaurito (cliente) | Chiama il cameriere | Ricerca e allergeni | Riordina e stelle | Email simulata | Profilo |
|---|---|---|---|---|---|
| ![](docs/screenshot/33-esaurito-cliente.png) | ![](docs/screenshot/34-chiama-cameriere.png) | ![](docs/screenshot/36-ricerca-allergeni.png) | ![](docs/screenshot/37-riordina-stelle.png) | ![](docs/screenshot/38-email-simulata.png) | ![](docs/screenshot/39-profilo.png) |

| Totale / Già pagato / Saldo residuo e pagamento su righe | Storico con filtri |
|---|---|
| ![](docs/screenshot/20-conto-totali-righe.png) | ![](docs/screenshot/22-storico-filtri.png) |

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
│   ├── demo.js               ← dati di prova degli ultimi 30 giorni (npm run demo)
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
│   └── img/                  ← logo, foto dei piatti (piatti/) e icone (icone.svg)
└── docs/
    ├── specifiche_v2.md      ← specifiche v2
    ├── specifiche_v3.md      ← specifiche aggiornate (v3)
    ├── specifiche_v1.md      ← prima versione delle specifiche
    └── screenshot/           ← immagini per questo README
```

---

## Provalo online senza installare niente (GitHub Codespaces)

Per vedere il progetto basta un account GitHub gratuito: non serve installare Node.js.

1. In questa pagina premi il pulsante verde **Code**, poi la scheda **Codespaces**, poi **Create codespace on main**.
2. Aspetta 2-3 minuti: si apre un editor nel browser che scarica le librerie, crea 30 giorni di dati di prova e avvia il server da solo.
3. Quando compare l'avviso della **porta 3000**, premi **Open in Browser**. Se l'avviso non compare, apri la scheda **PORTS** (in basso), poi sulla riga 3000 premi l'icona del globo.
4. Si apre il sito dei clienti. Per la cassa aggiungi **`/cassa/`** in fondo all'indirizzo (utente `cassa`, password `linfa2026`).

> Se il server non parte, nel terminale in basso scrivi `npm start`.
> Per provare il QR da un telefono, nella scheda **PORTS** fai clic destro sulla porta 3000 e scegli **Port Visibility → Public**.
> Il Codespace si spegne da solo dopo 30 minuti senza uso; GitHub offre ogni mese alcune ore gratis.

## Pubblicarlo online per un giorno (Render)

Per mandare a qualcuno **un link** da aprire nel browser, il progetto si può pubblicare gratis su [Render](https://render.com). Il file [`render.yaml`](render.yaml) contiene già tutta la configurazione.

1. Su render.com premi **Get Started** e scegli **GitHub** per entrare con il tuo account GitHub.
2. Nel menu **New** scegli **Blueprint**. Quando GitHub chiede a quali repository dare accesso, scegli **Only select repositories** e solo `Esame-vibecoding`.
3. Seleziona la repository: Render legge `render.yaml` e chiede **CASSA_PASSWORD**, cioè la password della cassa online (sceglila tu, non usare quella del README). Poi premi **Deploy Blueprint**.
4. Dopo qualche minuto il servizio è "Live" (quello del progetto è su [linfa-gestionale.onrender.com](https://linfa-gestionale.onrender.com/)). I link da mandare sono l'indirizzo del servizio (es. `https://linfa-gestionale.onrender.com/`) per i clienti e lo stesso con **`/cassa/`** in fondo per la cassa.

Da sapere:
- **Scadenza automatica**: la variabile `DEMO_SCADENZA` (in `render.yaml`, ora `2026-12-15`) fa sì che da quel giorno il sito mostri solo la pagina **"Demo terminata"**. Per spostarla basta cambiarla in Render, in **Environment**.
- **Dati che si azzerano**: sul piano gratuito il server si spegne dopo 15 minuti senza visite e al riavvio il database torna ai dati di prova. La prima apertura dopo una pausa può richiedere circa un minuto.
- **Per toglierlo del tutto**: in Render apri il servizio, **Settings** → in fondo **Delete Web Service**. Poi si può cancellare anche il Blueprint.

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

### Dati di prova per la presentazione

```bash
npm run demo
```
Aggiunge le serate degli **ultimi 30 giorni** (dati inventati, oggi escluso): tavoli chiusi, ordini, conti, pagamenti e valutazioni. Così il grafico degli incassi, lo Storico e la scheda Oggi dei giorni passati non sono vuoti. Si può lanciare anche con il sito acceso; per tornare a un database pulito usa `npm run db:init`.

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

### Percorso demo di 5 minuti (per la presentazione)

Prima: `npm run db:init`, poi `npm run demo` e `npm start`. Apri la **cassa** in una finestra normale e il **sito clienti** in una finestra in incognito, una accanto all'altra (o il sito clienti sul telefono).

| Minuto | Cosa mostrare | Dove |
|---|---|---|
| 0:00 | **Oggi**: grafico degli incassi con il confronto con la settimana prima; passa il mouse su una barra | Cassa → Oggi |
| 0:45 | **Apri un tavolo**: compaiono QR e codice. Il cliente entra con il codice e vede il menù con foto, ricerca e filtro allergeni | Cassa → Tavoli · Cliente |
| 1:45 | Il cliente **ordina** una pizza, un primo e una bevanda. In cassa arriva l'avviso con suono e la comanda è divisa per reparto | Cliente · Cassa → Comande |
| 2:30 | **Avvia** e porta a "Consegnato" un piatto; il cliente vede lo stato cambiare, lo **valuta** con le stelle e preme **Chiedi il conto** | Cassa → Comande · Cliente → Mio riepilogo |
| 3:15 | In cassa il tavolo **lampeggia**: premi "Fatto", crea il conto **alla romana** e paga una quota con la carta (terminale simulato: *approvato*) e il resto in contanti | Cassa → Tavoli |
| 4:15 | **Chiudi il conto**: documento commerciale simulato, il tavolo torna libero. Mostra lo **Storico** con i filtri e l'esportazione CSV | Cassa → Storico |
| 4:45 | Per finire: **tema scuro** (tasto `T`), inglese sul sito clienti e il codice in `src/` e `database/schema.sql` | — |

Frasi utili: "il prezzo arriva sempre dal database, mai dal browser"; "i soldi sono calcolati in centesimi interi"; "stampanti, POS, registratore telematico ed email sono simulati e lo dico chiaramente nell'interfaccia".

### Tutte le funzioni, passo per passo

Per fare la parte del cliente e della cassa insieme usa **due browser diversi** (oppure una finestra normale e una in *navigazione anonima*): così i due login non si mescolano.

1. **Cassa**: entra, clicca su un tavolo libero (es. Tavolo 5) e conferma. Compaiono il **QR** e il **codice**.
2. **Cliente**: apri il link sotto il QR (o vai su <http://localhost:3000/> e inserisci il codice). Accedi con `cliente@linfa.it` / `cliente2026` oppure registrati.
3. **Cliente**: aggiungi qualche prodotto di reparti diversi (una pizza, una pasta, una birra) e premi **Invia ordine**.
4. **Cassa → Comande**: vedi un ticket per ogni reparto. Premi **🔥 Avvia** su una riga.
5. **Cliente → Mio riepilogo**: la riga avviata è bloccata 🔒, le altre si possono ancora modificare (quantità e nota) o annullare. Anche la cassa può farlo dal dettaglio del tavolo (✏️ Modifica / Annulla, con un motivo).
   Se annulli una riga, il reparto riceve un foglio di **VARIAZIONE** (vedi **Cassa → Stampanti**).
6. **Cassa → Stampanti**: i ticket risultano stampati; i file sono nella cartella `stampe/` del progetto. Prova **Simula guasto** e fai un nuovo ordine: l'indicatore 🖨️ in alto diventa rosso e dopo qualche secondo compare l'**avviso di errore stampa**. Riaccendi la stampante e premi **🔁 Ristampa**.
7. **Cassa → Tavoli → Tavolo 5**: scegli la modalità di conto e premi **Crea conto**.
8. In alto vedi **Totale / Già pagato / Saldo residuo**. Seleziona una quota (oppure spunta delle righe nella colonna "Paga"), scegli il metodo e registra il pagamento. Per carte e Satispay compare il **terminale simulato**: scegli *approvato* o *rifiutato*.
9. Quando il residuo è € 0,00 premi **Chiudi conto**: compare il documento commerciale e il tavolo torna libero.

**Le nuove funzioni**

10. **Cliente**: premi **🙋 Chiama il cameriere**. Entro qualche secondo la **cassa** mostra un avviso con suono e il tavolo ha l'etichetta lampeggiante; apri il tavolo e premi **✓ Fatto**.
11. **Cassa → Comande**: premi **🚫 Esaurito** accanto a una riga. Sul telefono del cliente (cambia scheda e torna al Menù) quel piatto è in grigio. Rimettilo con **↩ Rimetti disponibile**.
12. **Cliente → Menù**: scrivi "funghi" nella ricerca, oppure tocca "glutine" sotto "Nascondi i piatti che contengono".
13. **Cassa → Comande**: porta una riga fino a **Consegnato**. **Cliente → Mio riepilogo**: dai le stelle al piatto e prova **↻ Riordina**. In **Cassa → Oggi** vedi la valutazione nella tabella **⭐ Valutazioni**.
14. **Cassa → Oggi**: il grafico **📈 Andamento degli incassi** mostra gli ultimi 7 o 30 giorni. Con un database nuovo c'è solo la barra di oggi: chiudi qualche conto per vederla crescere.
15. **Recupero password**: esci, premi **Password dimenticata?**, scrivi `cliente@linfa.it` e premi **Invia il link**. Compare l'**email simulata** con il link: aprilo e scegli una nuova password (poi accedi con quella).
16. **Cliente → 👤 Profilo**: cambia nome, password e guarda le tue visite.

### Usarlo dal telefono (stessa rete Wi-Fi)

Il telefono non può aprire `localhost`, perché per il telefono "localhost" è il telefono stesso. Per questo, se la cassa è aperta su `localhost`, il QR del tavolo usa da solo **l'indirizzo del computer nella rete Wi-Fi** (es. `http://192.168.1.10:3000/?t=…`).

1. Collega il telefono **alla stessa rete Wi-Fi** del computer.
2. Inquadra il QR del tavolo: si apre il sito clienti.
3. Se non si apre, può darsi che il firewall di Windows blocchi Node.js: consenti l'accesso alle "reti private" quando te lo chiede. Se il computer ha più reti (VPN, macchine virtuali), trova l'indirizzo giusto con `ipconfig` (*Indirizzo IPv4*) e apri la cassa con quello: `http://192.168.1.10:3000/cassa/`.

Online (Render o Codespaces con la porta pubblica) il QR contiene già l'indirizzo del sito e funziona da qualsiasi rete.

---

## 6. Cosa è simulato

Il gestionale funziona davvero (database, login, ordini, conti), ma i dispositivi fisici non ci sono e vengono **simulati**:

| Nella realtà | Nel progetto |
|---|---|
| 3 stampanti di rete, una per reparto | Coda di stampa nel database + file di testo in `stampe/<reparto>/`. Si può simulare una stampante spenta. |
| Terminale POS e Satispay | Il pagamento resta "in attesa" finché la cassa non sceglie l'esito *approvato* / *rifiutato*. |
| Registratore telematico (RT) | Documento numerato salvato nel database con la scritta "NON VALIDO AI FINI FISCALI". Si può simulare un RT non raggiungibile: il conto non si chiude. |
| Postazioni dei reparti | Lo stato delle righe si cambia dalla scheda **Comande** della cassa. |
| Email del recupero password | Nessuna email parte davvero: il testo viene salvato in un file nella cartella `email-simulate/` (esclusa da GitHub) e il link compare direttamente nella pagina, nel riquadro "📧 Email simulata". Nel database si salva solo l'impronta (hash) del codice, che vale 30 minuti e una volta sola. |

---

## 7. Database

Il database è il file `database/linfa.db` (SQLite). Le tabelle sono in [`database/schema.sql`](database/schema.sql), con un commento per ognuna. In breve:

- **Utenti**: `staff_users` (cassa), `customers` (clienti).
- **Tavoli**: `restaurant_tables`, `table_sessions` (un tavolo dall'apertura alla chiusura, con il codice del QR), `table_members` (chi è seduto al tavolo).
- **Menù**: `departments`, `products` (con allergeni, senza glutine, piccante), `product_translations` (testi IT/EN), `printer_configurations` (IP e porta).
- **Ordini**: `orders` (un invio di un cliente), `preparation_tickets` (un ticket per reparto), `order_items` (le righe, con nome e prezzo copiati al momento dell'ordine), `preparation_status` (storico dei cambi di stato), `print_queue`.
- **Conto**: `table_bills`, `bill_allocations` (le quote), `payment_methods`, `payments`, `payment_allocations` (quale pagamento copre quale quota), `payment_items` (quali righe ha pagato un pagamento "su righe").
- **Fiscale**: `fiscal_devices`, `fiscal_documents`.
- **Preferenze**: `interface_preferences` (tema chiaro/scuro salvato separatamente per la cassa e per ogni cliente).
- **Richieste, password e voti**: `table_requests` (chiama il cameriere / chiedi il conto), `password_resets` (codici per il recupero password), `ratings` (stelle date ai piatti consegnati).
- **Tracciamento**: `audit_log`; `customers.privacy_accepted_at` registra quando il cliente ha accettato l'informativa.

Tutti i calcoli dei soldi sono fatti in **centesimi interi**, per evitare errori di arrotondamento.

---

## 8. Scelte fatte e differenze dalle specifiche

### 8.1 Cosa segue le specifiche v3

Le specifiche v3 aggiungono soprattutto indicazioni sull'esperienza d'uso (par. 8 e 9). Sono tutte implementate:

- **Cassa (par. 8)**: barra in alto con logo, tavolo selezionato, ritorno alla mappa, indicatori rete/stampanti/RT e tema; dettaglio righe con prodotto, quantità, cliente, ora di invio, esito di stampa e stato con icona + scritta; righe modificabili (✏️) separate da quelle bloccate (🔒); **Modifica riga** e **Annulla riga** con conferma, motivo breve e registro attività; avviso di errore stampa con Ristampa / Verifica coda; vista comande per reparto con filtro per tavolo o globale; intestazione Totale / Già pagato / Saldo residuo; pagamento su conto intero, quota o righe specifiche; pre-conto (non fiscale) separato dall'emissione al registratore telematico.
- **Cliente (par. 9)**: avviso di attesa se il tavolo non è aperto o abilitato, con invio disattivato; scenario A (quantità e nota modificabili finché la riga è "Ricevuto"); scenario B (viste "Mio riepilogo" e "Pre-conto del tavolo" marcate "riepilogo non fiscale").
- **Menù**: i 30 prodotti del PDF ufficiale con prezzi, descrizioni IT/EN e allergeni (GLU, FRU, SOY, SED, SOL). "Senza glutine" vale per i prodotti senza GLU; "piccante" per la Diavola Mediterranea. Le foto del PDF non sono state usate.
- **Pagamento su righe** (tabella `payment_items`): il server calcola l'importo delle righe scelte e impedisce di pagare due volte la stessa riga; se il pagamento con carta viene rifiutato la riga torna libera.

Restano valide anche le scelte fatte con le specifiche v2:

- **Identità visiva (par. 4)**: palette ufficiale Verde Bosco `#244B3D`, Verde Salvia `#78916C`, Avorio `#F0E8D8` (sfondo del tema chiaro); tema scuro derivato con superfici verde notte, Salvia e Avorio. Tutti i testi rispettano il contrasto **WCAG AA** (i rapporti sono scritti in `public/css/style.css`). Titoli in serif elegante, interfaccia in sans-serif. Gli stati non dipendono mai solo dal colore: c'è sempre anche un'icona e una scritta.
- **Landing page (par. 8.2)**: informativa privacy alla registrazione, lingua IT/EN, menù con allergeni e descrizioni, "Mio riepilogo" con modifica e annullo finché la riga è "Ricevuto", pre-conto senza dati degli altri clienti, tema chiaro/scuro.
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

- **Grafica**: le azioni hanno una gerarchia (un solo pulsante pieno verde per l'azione principale, pulsanti "tonali" chiari per le altre, rosso solo per annullare o eliminare). Le schede sono un "controllo segmentato" e i colori di stato (verde ok, ocra attenzione, rosso errore) sono sempre accompagnati da un'icona e da un testo. Sul telefono l'intestazione mostra solo icone (con il nome per i lettori di schermo) e le schede del tavolo stanno tutte sullo schermo.
- **Icone**: set **[Lucide](https://lucide.dev)** (licenza ISC, uso libero). I disegni SVG sono scritti una volta all'inizio delle pagine HTML (e raccolti anche in `public/img/icone.svg`) e si richiamano con la funzione `icona('nome')` in `public/js/comune.js`. Prendono il colore del testo, quindi funzionano con il tema chiaro e scuro.

- **Immagini dei piatti** (`public/img/piatti/`): le foto dei 20 piatti di pizzeria e ristorante sono **immagini generate con l'intelligenza artificiale (Google Gemini)**: non sono foto reali dei piatti del locale. Sono state ritagliate e compresse per il web (800×520, JPG). Anche le foto delle 10 bevande del bar sono **generate con l'intelligenza artificiale (Google Gemini)**: sono intere, senza tagli (le foto quadrate hanno ai lati la stessa immagine sfocata, per riempire il riquadro); ogni foto ha il nome della sua bevanda (es. `vino_rosso.jpg`). I vecchi disegni SVG restano nella cartella ma non sono più usati. Per cambiare un'immagine basta copiare il file in quella cartella e sceglierlo dalla cassa: **Menù → Modifica → Immagine del piatto**.
- **Suoni**: sono generati dal browser (Web Audio API), senza file audio. Alcuni browser li fanno partire solo dopo il primo clic sulla pagina (per esempio dopo il login).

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
