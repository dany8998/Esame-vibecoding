# Progetto gestionale – Ristorante-pizzeria vegano

**Versione:** 1.0  
**Data:** 12 dicembre 2026  
**Stato:** specifiche funzionali consolidate; progettazione grafica e tecnica esecutiva da avviare.

## 1. Obiettivo

Realizzare un gestionale per un ristorante-pizzeria vegano con servizio esclusivamente al tavolo, utilizzabile in rete locale (LAN). Il sistema comprende una landing page per i clienti, una postazione cassa per il super-user, la gestione delle comande per reparto, la stampa automatica e la gestione dei pagamenti. Il documento commerciale fiscale è emesso da un registratore telematico (RT) compatibile.

## 2. Perimetro e vincoli confermati

- 10 tavoli interni.
- Nessun servizio di asporto, delivery o area esterna.
- Tre reparti: **Pizzeria**, **Ristorante**, **Bar**.
- Massimo 10 prodotti per reparto (massimo 30 prodotti complessivi).
- Un solo utente operativo con ruolo **super-user/cassa**, responsabile dell'intera gestione.
- Il cliente deve registrarsi per consultare il menù e ordinare dalla landing page.
- Landing page bilingue: italiano e inglese.
- Tema chiaro/scuro sia per gestionale sia per landing page; preferenza indipendente per le due interfacce.
- Nessuna newsletter clienti.
- Pagamento alla cassa.
- Metodi: contanti, carta di debito, carta di credito, Satispay.
- Pagamenti misti ammessi.
- Documento commerciale fiscale emesso dal RT, distinto dal pre-conto.

## 3. Regole operative

### 3.1 Tavoli e clienti

1. Il super-user apre un tavolo e abilita le ordinazioni.
2. Il cliente si registra obbligatoriamente dalla landing page.
3. Il cliente accede al menù associato al tavolo autorizzato.
4. Ogni cliente invia ordini individuali; il sistema li associa al conto condiviso del tavolo.
5. Il cliente può consultare in autonomia, in qualsiasi momento, sia il proprio riepilogo sia il pre-conto complessivo del tavolo.
6. Nel conto condiviso non devono essere esposti dati personali degli altri clienti.

### 3.2 Comande e preparazione

- Le righe d'ordine vengono instradate automaticamente al reparto corretto in base al prodotto.
- Ogni reparto dispone di una stampante Ethernet LAN dedicata.
- Una riga può essere modificata o annullata solo prima dell'inizio della sua preparazione.
- Per ordini che coinvolgono più reparti, lo stato e il blocco sono gestiti per singola riga/ticket di reparto: le righe non ancora in preparazione restano modificabili; quelle già in preparazione sono bloccate.
- Stati operativi previsti: **Ricevuto**, **In preparazione**, **Pronto**, **Consegnato**.
- Le modifiche successive al blocco non devono alterare retroattivamente una comanda già avviata o stampata.

### 3.3 Conto e pagamenti

Sono previste tre modalità:

- **Unico:** un pagamento per l'intero conto del tavolo.
- **Alla romana:** il totale viene suddiviso in quote uguali tra i partecipanti.
- **Alla genovese:** ogni cliente paga le proprie consumazioni.

La modalità alla genovese è stata confermata dall'utente con questa interpretazione.

I pagamenti possono essere ripartiti tra più strumenti (ad esempio contanti + carta, oppure carta + Satispay). Il sistema deve registrare ogni transazione e le relative allocazioni alle quote/righe, gestire gli importi residui e gli arrotondamenti ai centesimi e impedire la chiusura del conto in presenza di saldo non pagato. L'esito di un pagamento elettronico deve essere verificato: la selezione del metodo o il semplice avvio dell'operazione non equivalgono a pagamento riuscito.

Il **pre-conto** è un riepilogo non fiscale, consultabile dal cliente e utilizzabile alla cassa. Non sostituisce il documento commerciale emesso dal RT.

## 4. Architettura prevista

- **Server locale dedicato** nella LAN del locale.
- **Database locale PostgreSQL**.
- Applicazione web per gestionale e landing page (stack proposto: Next.js/React, da confermare in progettazione esecutiva).
- **Cassa:** terminale fisso Windows con touchscreen, in modalità postazione gestionale.
- **Print Agent** locale per la gestione affidabile della coda di stampa.
- Tre stampanti Ethernet LAN, una per ciascun reparto.
- Wi-Fi clienti separato e isolato dalla rete interna; i clienti possono raggiungere soltanto il servizio menù/ordini autorizzato, non database, stampanti o pannelli amministrativi.
- Backup automatici e UPS per server e apparati di rete essenziali.
- Il flusso operativo locale deve continuare a funzionare anche senza Internet, nei limiti delle integrazioni esterne.

### Dipendenze esterne

Satispay, terminali POS, aggiornamenti o integrazioni del registratore telematico possono richiedere Internet o protocolli specifici. La compatibilità del RT non può essere presunta: occorre conoscere marca, modello, firmware e protocollo/API disponibili prima di definire l'integrazione.

## 5. Diagramma di flusso principale

```mermaid
flowchart TD
    A[Avvio servizio] --> B[Super-user apre tavolo]
    B --> C[Abilita ordinazioni e associa QR/tavolo]
    C --> D[Cliente apre landing page]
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

## 6. Diagramma sintetico degli stati di una riga d'ordine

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

**Regola:** modifica e annullamento sono consentiti soltanto nello stato `Ricevuto`. In un ordine suddiviso tra reparti, la regola si applica separatamente alle righe/ticket dei singoli reparti.

## 7. Schermate e funzioni principali

### Gestionale / cassa
- Dashboard con stato dei 10 tavoli.
- Apertura/chiusura tavolo e abilitazione/disabilitazione ordini.
- Gestione clienti e partecipanti al tavolo.
- Menù e catalogo prodotti per reparto, con traduzioni IT/EN.
- Monitoraggio comande e stati per reparto.
- Coda di stampa e diagnostica stampanti.
- Pre-conto del tavolo.
- Ripartizione del conto: unico, romana, genovese.
- Pagamenti misti, saldo residuo e storico transazioni.
- Gestione configurazione RT e stato dei documenti fiscali.
- Impostazioni tema chiaro/scuro.

### Landing page cliente
- Registrazione obbligatoria.
- Selezione lingua italiano/inglese.
- Menù e dettaglio prodotti.
- Invio ordine per il tavolo autorizzato.
- Consultazione del proprio riepilogo.
- Consultazione del pre-conto aggregato del tavolo, senza dati personali degli altri clienti.
- Impostazione tema chiaro/scuro.

## 8. Modello dati: aree principali

Entità/tabelle previste (nomi indicativi):

- `tables`, `table_sessions`: tavoli e sessioni di servizio.
- `customers`, `table_members`: clienti registrati e associazione alla sessione/tavolo.
- `departments`, `products`, `product_translations`: reparti, prodotti e testi localizzati.
- `orders`, `order_items`: ordini individuali e relative righe.
- `preparation_tickets`, `preparation_status`: ticket di reparto e stati di preparazione.
- `printer_configurations`, `print_queue`: stampanti e coda di stampa.
- `table_bills`, `bill_allocations`: conto aggregato e ripartizioni.
- `payment_methods`, `payments`, `payment_allocations`: metodi, transazioni e allocazioni.
- `fiscal_devices`, `fiscal_documents`: registratore telematico e documenti emessi.
- `interface_preferences`: preferenze lingua/tema per interfaccia.

## 9. Sicurezza, affidabilità e accessibilità

- Separazione tra rete interna e rete Wi-Fi clienti.
- Autorizzazione server-side del tavolo e della sessione; QR con identificatore non prevedibile.
- Il client non deve poter accedere direttamente a database, stampanti o funzioni amministrative.
- Backup automatici verificati e procedura di ripristino.
- UPS per server e rete.
- Tracciamento delle operazioni critiche: apertura tavolo, ordini, blocco preparazione, annulli, pagamenti, chiusura e invio RT.
- In tema scuro, gli stati non devono dipendere soltanto dal colore: usare anche icone e testo/etichette, con contrasto elevato e obiettivo WCAG AA.

## 10. Identità visiva: fase successiva

La progettazione del logo e dell'identità del ristorante inizierà dopo questo documento. Direzioni creative preliminari da esplorare:

1. **Botanical:** botanico, naturale, essenziale.
2. **Artisan:** artigianale, materico, legato a forno e cucina.
3. **Contemporary:** contemporaneo, geometrico, minimale.
4. **Mediterranean:** caldo, conviviale, mediterraneo.

Palette di lavoro preliminare, non ancora definitiva:
- Forest `#244B3D`
- Sage `#78916C`
- Oat `#D7B98E`
- Terracotta `#B66F4C`

Deliverable previsti: logo principale, logo secondario, simbolo, versioni monocromatiche e per sfondo scuro, palette, tipografia, set icone, applicazioni su menù, insegna, stampa e interfacce.

## 11. Decisioni ancora da definire

1. Nome del ristorante e direzione creativa scelta per l'identità visiva.
2. Marca/modello del registratore telematico e disponibilità di protocollo d'integrazione.
3. Marca/modello dei terminali POS e modalità di collegamento.
4. Configurazione di rete e scelta hardware definitiva del server, UPS e stampanti.
5. Regole fiscali e operative da validare con il commercialista/fornitore RT, in particolare per gestione dei pagamenti e chiusura fiscale.
6. Dettagli UX della registrazione cliente e conservazione dei dati, da definire con informativa privacy e tempi di conservazione appropriati.

## 12. Criteri di accettazione essenziali

- Il super-user può aprire e abilitare ciascuno dei 10 tavoli.
- Un cliente non può ordinare su un tavolo non abilitato.
- Ogni ordine è attribuito al cliente e aggregato nel conto del tavolo.
- Le righe sono instradate e stampate sul reparto corretto.
- Una riga in preparazione non può essere modificata o annullata dal cliente.
- Il cliente può vedere il proprio riepilogo e il pre-conto condiviso in autonomia.
- Il conto può essere saldato in modalità unica, romana o genovese, anche con pagamenti misti.
- La chiusura avviene soltanto quando il saldo è zero e il flusso fiscale verso RT ha esito gestito correttamente.
- Il funzionamento essenziale in LAN non dipende dalla disponibilità di Internet, fatta eccezione per i servizi esterni.
- Le interfacce sono disponibili in italiano/inglese e in tema chiaro/scuro.
