# Progetto gestionale – LINFA Ristorante • Pizzeria (Vegano)

**Versione:** 2.0  
**Data:** 12 dicembre 2026  
**Stato:** specifiche funzionali e identità visiva consolidate; fase di progettazione tecnica esecutiva e sviluppo avviata.

---

## 1. Obiettivo

Realizzare un gestionale completo per **LINFA – Ristorante • Pizzeria**, locale vegano con servizio esclusivamente al tavolo, utilizzabile in rete locale (LAN). Il sistema comprende una landing page mobile per i clienti, una postazione cassa touch per il super-user, la gestione delle comande per reparto, la stampa automatica su stampanti di rete e la gestione dei pagamenti. Il documento commerciale fiscale è emesso da un registratore telematico (RT) compatibile.

---

## 2. Perimetro e vincoli confermati

- **Capienza:** 10 tavoli interni.
- **Modalità di servizio:** esclusivamente al tavolo (nessun servizio di asporto, delivery o area esterna).
- **Reparti operativi:** tre reparti (**Pizzeria**, **Ristorante**, **Bar**).
- **Catalogo:** massimo 10 prodotti per reparto (massimo 30 prodotti complessivi).
- **Utenti gestionali:** un solo utente operativo con ruolo **super-user/cassa**, responsabile dell'intera gestione.
- **Accesso clienti:** registrazione obbligatoria dalla landing page per consultare il menù e inviare ordini.
- **Localizzazione:** landing page bilingue (**Italiano** e **Inglese**).
- **Accessibilità visiva:** tema chiaro/scuro sia per il gestionale sia per la landing page, con preferenza salvata in modo indipendente per ciascuna interfaccia.
- **Privacy e comunicazioni:** nessuna newsletter clienti; conservazione dati strettamente legata alla sessione/normativa vigente.
- **Pagamenti:** regolamento esclusivamente alla cassa tramite **contanti, carta di debito, carta di credito, Satispay**, con supporto ai **pagamenti misti**.
- **Fiscalità:** documento commerciale fiscale emesso dal RT, nettamente distinto dal pre-conto riepilogativo.

---

## 3. Regole operative

### 3.1 Tavoli e clienti

1. Il super-user apre un tavolo e abilita le ordinazioni, generando/attivando il QR code dedicato.
2. Il cliente inquadra il QR, accede alla landing page e completa la registrazione obbligatoria.
3. Il cliente visualizza il menù bilingue associato al tavolo autorizzato.
4. Ogni cliente invia ordini individuali; il sistema li associa sia al singolo cliente sia al conto condiviso del tavolo.
5. Il cliente può consultare in autonomia, in qualsiasi momento, il proprio riepilogo ordini e il pre-conto complessivo del tavolo.
6. Nel conto condiviso non devono mai essere esposti dati personali (es. nome/contatti) degli altri partecipanti al tavolo.

### 3.2 Comande e preparazione

- Le righe d'ordine vengono instradate automaticamente al reparto corretto in base al prodotto.
- Ogni reparto dispone di una stampante termica Ethernet LAN dedicata.
- Una riga può essere modificata o annullata solo prima dell'inizio della sua preparazione (stato `Ricevuto`).
- Per ordini multi-reparto, lo stato e il blocco sono gestiti per singola riga/ticket di reparto: le righe non ancora avviate restano modificabili; quelle in lavorazione sono bloccate.
- Stati operativi previsti: **Ricevuto**, **In preparazione**, **Pronto**, **Consegnato** (oltre ad **Annullato** prima della preparazione).
- Le modifiche successive non devono alterare retroattivamente una comanda già avviata o stampata.

### 3.3 Conto e pagamenti

Sono previste tre modalità di chiusura conto:

- **Unico:** un unico pagamento per l'intero importo del tavolo.
- **Alla romana:** il totale del tavolo viene suddiviso in quote uguali tra i partecipanti selezionati.
- **Alla genovese:** ogni cliente paga esclusivamente le proprie consumazioni individuali.

I pagamenti possono essere ripartiti tra più strumenti (es. contanti + carta, oppure carta + Satispay). Il sistema registra ogni transazione e le relative allocazioni alle quote/righe, gestisce gli importi residui e gli arrotondamenti ai centesimi e impedisce la chiusura del conto finché il saldo residuo non è pari a zero. L'esito di ogni pagamento elettronico deve essere verificato esplicitamente prima di contabilizzare l'incasso.

Il **pre-conto** è un riepilogo non fiscale, consultabile dal cliente e utilizzabile alla cassa; non sostituisce in alcun modo il documento commerciale emesso dal RT.

---

## 4. Identità visiva definita (Brand: LINFA)

La direzione creativa **Botanical / Elegant** è stata consolidata e approvata con le seguenti linee guida grafiche:

### 4.1 Naming e Logo
- **Nome del brand:** **LINFA**
- **Payoff / Descrittore:** `RISTORANTE · PIZZERIA`
- **Struttura del logo:** scritta principale in carattere *serif* elegante e contemporaneo, attraversata da elementi vegetali e linee organiche che richiamano il movimento della linfa, mantenendo la piena leggibilità delle cinque lettere:
  - **L:** un ramo sottile si sviluppa dalla base.
  - **I:** una piccola foglia accompagna il tratto verticale.
  - **N:** il ramo segue la diagonale senza coprirla.
  - **F:** una foglia nasce vicino al tratto superiore.
  - **A:** una curva vegetale accompagna la lettera senza nasconderne la forma.
- **Descrittore:** carattere *sans-serif* moderno, spaziato e ad alta leggibilità.

### 4.2 Palette Cromatica Ufficiale
- **Verde Bosco (`#244B3D`):** colore principale (logo, intestazioni, azioni primarie).
- **Verde Salvia (`#78916C`):** colore secondario (accenti botanici, stati positivi, dettagli UI).
- **Avorio (`#F0E8D8`):** colore di sfondo principale per il tema chiaro.
- *(Nota per tema scuro: derivare superfici scure profonde abbinate al Verde Salvia e all'Avorio per garantire contrasto elevato).*

### 4.3 Tipografia e Personalità
- **Logo:** serif elegante e contemporaneo.
- **Interfacce e testi secondari:** sans-serif moderna e leggibile.
- **Personalità del marchio:** elegante, naturale, mediterranea, accogliente e contemporanea.

---

## 5. Architettura tecnica prevista

- **Server locale dedicato** nella LAN del locale.
- **Database locale PostgreSQL**.
- **Applicazione web:** stack moderno (es. Next.js/React) che ospita sia il gestionale cassa sia la landing page clienti.
- **Postazione Cassa:** terminale fisso Windows con schermo touchscreen.
- **Print Agent locale:** servizio dedicato alla gestione affidabile delle code di stampa e all'invio dei comandi ESC/POS alle stampanti di reparto.
- **Stampanti:** 3 stampanti termiche Ethernet LAN (Pizzeria, Ristorante, Bar).
- **Infrastruttura di rete:** Wi-Fi clienti isolato tramite VLAN dedicata; i dispositivi ospiti possono raggiungere esclusivamente l'endpoint della landing page, senza visibilità su database, stampanti o pannelli amministrativi.
- **Continuità operativa:** gruppo di continuità (UPS) per server, router/AP e stampanti; backup automatici giornalieri del database. Il sistema deve garantire l'operatività locale anche in assenza temporanea di connessione Internet (fatta eccezione per servizi cloud esterni come Satispay o invii telematici).

---

## 6. Diagramma di flusso principale

```mermaid
flowchart TD
    A[Avvio servizio] --> B[Super-user apre tavolo]
    B --> C[Abilita ordinazioni e attiva QR tavolo]
    C --> D[Cliente accede alla landing page LINFA]
    D --> E[Registrazione obbligatoria]
    E --> F[Accesso al menu IT/EN]
    F --> G[Cliente compone e invia ordine]
    G --> H[Ordine associato al cliente e al conto tavolo]
    H --> I[Smistamento automatico per reparto]
    I --> J1[Ticket Pizzeria]
    I --> J2[Ticket Ristorante]
    I --> J3[Ticket Bar]
    J1 --> K1[Stampa su stampante Pizzeria]
    J2 --> K2[Stampa su stampante Ristorante]
    J3 --> K3[Stampa su stampante Bar]
    K1 --> L[Reparto avvia preparazione]
    K2 --> L
    K3 --> L
    L --> M[Modifiche/annulli bloccati per le righe in preparazione]
    M --> N[Preparazione e stato Pronto]
    N --> O[Consegna al tavolo]
    O --> P[Pre-conto aggiornato e consultabile]
    P --> Q[Cliente/i si recano alla cassa]
    Q --> R{Modalità di pagamento}
    R --> S1[Unico]
    R --> S2[Alla romana: quote uguali]
    R --> S3[Alla genovese: consumazioni individuali]
    S1 --> T[Selezione uno o più metodi]
    S2 --> T
    S3 --> T
    T --> U[Registrazione pagamenti e verifica esiti]
    U --> V{Saldo tavolo = 0?}
    V -- No --> T
    V -- Sì --> W[Chiusura conto]
    W --> X[Invio dati al RT compatibile]
    X --> Y[Emissione documento commerciale fiscale]
    Y --> Z[Chiusura tavolo e archiviazione]
```

---

## 7. Diagramma degli stati di una riga d'ordine

```mermaid
stateDiagram-v2
    [*] --> Ricevuto
    Ricevuto --> In_preparazione: reparto avvia
    Ricevuto --> Annullato: annullo consentito
    In_preparazione --> Pronto
    Pronto --> Consegnato
    Annullato --> [*]
    Consegnato --> [*]
```

**Regola di blocco:** modifica e annullamento sono consentiti esclusivamente nello stato `Ricevuto`. Nei ticket multi-reparto la regola si applica in modo indipendente alle singole righe di ciascun reparto.

---

## 8. Schermate e funzioni principali

### 8.1 Gestionale / Cassa (Super-User)
- Dashboard panoramica con stato in tempo reale dei 10 tavoli.
- Apertura/chiusura tavolo e abilitazione/disabilitazione ordinazioni.
- Gestione partecipanti al tavolo e consultazione ordini.
- Gestione catalogo prodotti per i 3 reparti (max 10 prodotti/reparto) con testi IT/EN.
- Monitoraggio comande e avanzamento stati per reparto.
- Gestione coda di stampa, ristampa manuale e diagnostica stampanti LAN.
- Generazione pre-conto e ripartizione del conto (**Unico**, **Alla romana**, **Alla genovese**).
- Gestione pagamenti misti, calcolo resti/residui e storico transazioni.
- Configurazione Registratore Telematico (RT) e monitoraggio esiti documenti fiscali.
- Selettore tema chiaro/scuro indipendente.

### 8.2 Landing Page Cliente (Mobile)
- Schermata di registrazione obbligatoria con informativa privacy essenziale.
- Selettore lingua **IT / EN**.
- Menù digitale brandizzato **LINFA** suddiviso per reparti con allergeni e descrizioni.
- Carrello e invio comande al tavolo autorizzato.
- Sezione "I miei ordini" (con possibilità di annullo finché in stato `Ricevuto`).
- Sezione "Pre-conto tavolo" (totale aggregato e lista consumazioni senza dati personali altrui).
- Selettore tema chiaro/scuro indipendente.

---

## 9. Modello dati: aree principali (PostgreSQL)

- `tables`, `table_sessions`: anagrafica dei 10 tavoli e sessioni attive/archiviate.
- `customers`, `table_members`: dati minimi dei clienti registrati e associazione alla sessione tavolo.
- `departments`, `products`, `product_translations`: reparti (Pizzeria, Ristorante, Bar), prodotti (max 10 per reparto) e localizzazioni IT/EN.
- `orders`, `order_items`: testate ordini e singole righe con stato indipendente.
- `preparation_tickets`, `preparation_status`: ticket instradati ai reparti e log transizioni di stato.
- `printer_configurations`, `print_queue`: configurazione IP/porta delle stampanti e coda di stampa resiliente.
- `table_bills`, `bill_allocations`: conti tavolo e ripartizioni (unica, romana, genovese).
- `payment_methods`, `payments`, `payment_allocations`: metodi di pagamento, transazioni effettuate e allocazioni.
- `fiscal_devices`, `fiscal_documents`: parametri RT e registro documenti commerciali emessi.
- `interface_preferences`: impostazioni tema chiaro/scuro per cassa e client.

---

## 10. Piano d'azione: Prossimi passi esecutivi

Con le specifiche funzionali e l'identità visiva di **LINFA** consolidate, la fase successiva si articola nei seguenti step operativi:

### Step 1: Risoluzione dei vincoli hardware e fiscali
1. **Registratore Telematico (RT):** identificare marca, modello, firmware e protocollo di comunicazione disponibile (API HTTP/JSON, driver Windows o protocollo seriale/LAN) per definire il connettore fiscale.
2. **Terminali POS:** definire il modello dei POS fisici e la modalità di integrazione (collegamento diretto in LAN o conferma manuale su cassa).
3. **Hardware di rete e stampa:** finalizzare l'acquisto/configurazione di Mini PC server locale, UPS, Access Point con supporto VLAN e 3 stampanti termiche Ethernet ESC/POS.
4. **Validazione fiscale e privacy:** confrontarsi con il commercialista/fornitore RT per validare la gestione dei pagamenti misti/divisi e redigere l'informativa privacy per la registrazione al tavolo.

### Step 2: Progettazione Tecnica (System Design)
1. **Schema Database (ERD):** scrivere gli script SQL di migrazione per PostgreSQL con vincoli di integrità e indici.
2. **Specifiche API & Print Agent:** definire gli endpoint REST/WebSocket per gli aggiornamenti in tempo reale dei tavoli e progettare il demone locale per la coda di stampa ESC/POS.
3. **Architettura di Rete:** configurare la separazione VLAN (rete interna protetta vs Wi-Fi ospiti isolato).

### Step 3: Progettazione UI/UX e Prototipazione
1. **Design System LINFA:** tradurre la palette (`#244B3D`, `#78916C`, `#F0E8D8`) e la tipografia in token CSS (inclusa la variante Dark Mode conforme a WCAG AA).
2. **Wireframe Cassa Touch:** progettare la dashboard dei 10 tavoli e il flusso rapido di divisione conto (Unico, Romana, Genovese).
3. **Wireframe Landing Page Mobile:** progettare l'esperienza di registrazione rapida, navigazione menù IT/EN e consultazione pre-conto.

---

## 11. Criteri di accettazione essenziali

- Il super-user può aprire e abilitare ciascuno dei 10 tavoli.
- Un cliente non può ordinare su un tavolo chiuso o non abilitato.
- Ogni ordine è attribuito al cliente e aggregato nel conto condiviso del tavolo senza esporre dati personali altrui.
- Le righe sono instradate e stampate automaticamente sul reparto corretto (Pizzeria, Ristorante, Bar).
- Una riga in stato `In preparazione` o successivo non può essere modificata o annullata dal cliente.
- Il conto può essere saldato in modalità **Unico**, **Alla romana** o **Alla genovese**, anche con pagamenti misti.
- La chiusura del tavolo avviene esclusivamente a saldo zero e dopo l'esito positivo dell'emissione fiscale verso il RT.
- Il sistema opera regolarmente in rete locale (LAN) anche in caso di assenza temporanea di connessione Internet.
- Entrambe le interfacce (Cassa e Landing Page) supportano il cambio lingua IT/EN (lato cliente) e il tema chiaro/scuro in modo indipendente, rispettando il contrasto WCAG AA.