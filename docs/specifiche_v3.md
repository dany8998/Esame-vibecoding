# Progetto gestionale – LINFA Ristorante • Pizzeria (Vegano)

**Versione:** 3.0  
**Data:** 12 dicembre 2026  
**Stato:** specifiche funzionali, identità visiva e architettura UX/UI consolidate; definizione puntuale delle decisioni hardware/fiscali e avvio sviluppo esecutivo.

## 1. Obiettivo

Realizzare un gestionale completo per **LINFA – Ristorante • Pizzeria**, locale vegano con servizio esclusivamente al tavolo, utilizzabile in rete locale (LAN). Il sistema comprende una landing page mobile per i clienti, una postazione cassa touch per il super-user, la gestione delle comande per reparto, la stampa automatica su stampanti di rete e la gestione dei pagamenti. Il documento commerciale fiscale è emesso da un registratore telematico (RT) compatibile.

## 2. Perimetro e vincoli confermati

* **Capienza:** 10 tavoli interni.
* **Modalità di servizio:** esclusivamente al tavolo (nessun servizio di asporto, delivery o area esterna).
* **Reparti operativi:** tre reparti (**Pizzeria**, **Ristorante**, **Bar**).
* **Catalogo:** massimo 10 prodotti per reparto (massimo 30 prodotti complessivi).
* **Utenti gestionali:** un solo utente operativo con ruolo **super-user/cassa**, responsabile dell'intera gestione.
* **Accesso clienti:** registrazione obbligatoria dalla landing page per consultare il menù e inviare ordini.
* **Localizzazione:** landing page bilingue (**Italiano** e **Inglese**).
* **Accessibilità visiva:** tema chiaro/scuro sia per il gestionale sia per la landing page, con preferenza salvata in modo indipendente per ciascuna interfaccia e obiettivo di contrasto elevato **WCAG AA**.
* **Privacy e comunicazioni:** nessuna newsletter clienti; conservazione dati strettamente legata alla sessione/normativa vigente.
* **Pagamenti:** regolamento esclusivamente alla cassa tramite **contanti, carta di debito, carta di credito, Satispay**, con supporto ai **pagamenti misti**.
* **Fiscalità:** documento commerciale fiscale emesso dal RT, nettamente distinto dal pre-conto riepilogativo.

## 3. Regole operative

### 3.1 Tavoli e clienti

1. Il super-user apre un tavolo e abilita le ordinazioni, generando/attivando il QR code dedicato.
2. Il cliente inquadra il QR, accede alla landing page e completa la registrazione obbligatoria.
3. Il cliente visualizza il menù bilingue associato al tavolo autorizzato.
4. Ogni cliente invia ordini individuali; il sistema li associa sia al singolo cliente sia al conto condiviso del tavolo.
5. Il cliente può consultare in autonomia, in qualsiasi momento, il proprio riepilogo ordini e il pre-conto complessivo del tavolo.
6. Nel conto condiviso non devono mai essere esposti dati personali (es. nome/contatti) degli altri partecipanti al tavolo.

### 3.2 Comande e preparazione

* Le righe d'ordine vengono instradate automaticamente al reparto corretto in base al prodotto.
* Ogni reparto dispone di una stampante termica Ethernet LAN dedicata.
* Una riga può essere modificata o annullata solo prima dell'inizio della sua preparazione (stato `Ricevuto`).
* Per ordini multi-reparto, lo stato e il blocco sono gestiti per singola riga/ticket di reparto: le righe non ancora avviate restano modificabili; quelle in lavorazione sono bloccate.
* Stati operativi previsti: **Ricevuto**, **In preparazione**, **Pronto**, **Consegnato** (oltre ad **Annullato** prima della preparazione).
* Le modifiche successive non devono alterare retroattivamente una comanda già avviata o stampata.

### 3.3 Conto e pagamenti

Sono previste tre modalità di chiusura conto:

* **Unico:** un unico pagamento per l'intero importo del tavolo.
* **Alla romana:** il totale del tavolo viene suddiviso in quote uguali tra i partecipanti selezionati.
* **Alla genovese:** ogni cliente paga esclusivamente le proprie consumazioni individuali.

I pagamenti possono essere ripartiti tra più strumenti (es. contanti + carta, oppure carta + Satispay). Il sistema registra ogni transazione e le relative allocazioni alle quote/righe, gestisce gli importi residui e gli arrotondamenti ai centesimi e impedisce la chiusura del conto finché il saldo residuo non è pari a zero. L'esito di ogni pagamento elettronico deve essere verificato esplicitamente prima di contabilizzare l'incasso.

Il **pre-conto** è un riepilogo non fiscale, consultabile dal cliente e utilizzabile alla cassa; non sostituisce in alcun modo il documento commerciale emesso dal RT.

## 4. Identità visiva definita (Brand: LINFA)

La direzione creativa **Botanical / Elegant** è stata consolidata e approvata con le seguenti linee guida grafiche:

### 4.1 Naming e Logo

* **Nome del brand:** **LINFA**
* **Payoff / Descrittore:** `RISTORANTE · PIZZERIA`
* **Struttura del logo:** scritta principale in carattere *serif* elegante e contemporaneo, attraversata da elementi vegetali e linee organiche che richiamano il movimento della linfa, mantenendo la piena leggibilità delle cinque lettere:
  * **L:** un ramo sottile si sviluppa dalla base.
  * **I:** una piccola foglia accompagna il tratto verticale.
  * **N:** il ramo segue la diagonale senza coprirla.
  * **F:** una foglia nasce vicino al tratto superiore.
  * **A:** una curva vegetale accompagna la lettera senza nasconderne la forma.
* **Descrittore:** carattere *sans-serif* moderno, spaziato e ad alta leggibilità.

### 4.2 Palette Cromatica e Tipografia

* **Verde Bosco (`#244B3D`):** colore principale (logo, intestazioni, azioni primarie).
* **Verde Salvia (`#78916C`):** colore secondario (accenti botanici, stati positivi, dettagli UI).
* **Avorio (`#F0E8D8`):** colore di sfondo principale per il tema chiaro.
* **Tema Scuro:** superfici scure ad alto contrasto abbinate al Verde Salvia e all'Avorio. Tutti gli stati operativi abbinano sempre **etichetta testuale + icona** oltre al colore, rispettando lo standard **WCAG AA**.
* **Tipografia:** *serif* elegante per il brand **LINFA**; *sans-serif* moderna ad alta leggibilità per interfacce, tabelle, prezzi e controlli touch/mobile.

## 5. Architettura tecnica prevista

* **Server locale dedicato** nella LAN del locale.
* **Database locale PostgreSQL**.
* **Applicazione web:** stack moderno (es. Next.js/React) che ospita sia il gestionale cassa sia la landing page clienti.
* **Postazione Cassa:** terminale fisso Windows con schermo touchscreen.
* **Print Agent locale:** servizio dedicato alla gestione affidabile delle code di stampa e all'invio dei comandi ESC/POS alle stampanti di reparto.
* **Stampanti:** 3 stampanti termiche Ethernet LAN (Pizzeria, Ristorante, Bar).
* **Infrastruttura di rete:** Wi-Fi clienti isolato tramite VLAN dedicata; i dispositivi ospiti possono raggiungere esclusivamente l'endpoint della landing page, senza visibilità su database, stampanti o pannelli amministrativi.
* **Continuità operativa:** gruppo di continuità (UPS) per server, router/AP e stampanti; backup automatici giornalieri del database. Il sistema deve garantire l'operatività locale anche in assenza temporanea di connessione Internet (fatta eccezione per servizi cloud esterni come Satispay o invii telematici).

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

## 8. Progettazione UX/UI: Schermata Cassa (Super-User Touch)

Progettata per il terminale fisso Windows touchscreen con pulsanti ampi, gerarchia visiva chiara e protezione contro azioni accidentali o irreversibili.

### 8.1 Layout e Navigazione
* **Barra superiore fissa:** logo **LINFA** compatto, riferimento al tavolo selezionato e ritorno rapido alla **Mappa dei 10 Tavoli**, indicatori di stato rete/stampanti/RT e switch rapido **tema chiaro / scuro**.
* **Separazione visiva netta:** distinzione evidente tra **Pre-conto** (riepilogo non fiscale) ed **Emissione documento commerciale (RT)**, nonché tra righe modificabili (`Ricevuto`) e righe bloccate (`In preparazione` o successive).

### 8.2 Gestione Comande e Annulli per Reparto (nella stessa schermata)
* **Vista a schede/colonne per reparto:** righe d'ordine organizzate per **Pizzeria**, **Ristorante** e **Bar** (con filtro per tavolo attivo o vista globale sala).
* **Dettagli per riga:** nome prodotto, quantità, riferimento all'ordine/partecipante, orario di invio, esito stampa LAN e badge di stato con **etichetta + icona**.
* **Regole operative in cassa:**
  * **Ricevuto:** abilitati i pulsanti *Modifica riga* e *Annulla riga* (con conferma controllata, motivo sintetico e registrazione nel log di audit) oltre all'avanzamento a *In preparazione*.
  * **In preparazione / Pronto / Consegnato:** modifica e annullamento disabilitati per la singola riga/ticket avviato; consentito solo l'avanzamento allo stato successivo (*Pronto* -> *Consegnato*).
  * **Diagnostica stampa:** alert immediato con azione **Ristampa ticket / Verifica coda** in caso di errore sulla stampante Ethernet di reparto.

### 8.3 Ripartizione Conto, Pagamenti Misti e Chiusura Fiscale
* **Testata totali in tempo reale:** visualizzazione costante di **Totale conto**, **Già pagato** e **Saldo residuo** (evidenziato finché $> 0,00\text{ €}$).
* **Selettore ripartizione:**
  * **Unico:** blocco unico sull'intero importo del tavolo.
  * **Alla romana:** divisione in quote uguali con gestione trasparente degli arrotondamenti al centesimo affinché la somma delle quote corrisponda al totale esatto.
  * **Alla genovese:** raggruppamento delle consumazioni per ciascun partecipante registrato al tavolo, con subtotale individuale, quota già versata e residuo.
* **Flusso pagamenti misti:**
  * Possibilità di combinare **Contanti**, **Carta di debito**, **Carta di credito** e **Satispay** sull'intero conto, su una quota o su specifiche righe.
  * **Verifica esito:** i pagamenti elettronici richiedono conferma esplicita dell'esito prima di scalare il saldo residuo e registrare la transazione.
  * **Blocco chiusura:** il pulsante di chiusura tavolo ed emissione documento commerciale su **RT** resta disabilitato finché il **saldo residuo non è pari a zero** e l'esito fiscale è gestito correttamente.

## 9. Progettazione UX/UI: Landing Page Cliente (Mobile)

Progettata per smartphone con navigazione essenziale, bilingue e priva di distrazioni.

### 9.1 Accesso, Registrazione e Menù
* **Controllo sessione tavolo:** se il tavolo non è ancora aperto/abilitato dal super-user, viene mostrato un avviso chiaro di attesa e l'invio ordini resta disabilitato.
* **Controlli in testata:** logo **LINFA**, selettore lingua **IT / EN** e toggle **tema chiaro / scuro** (indipendente dal gestionale).
* **Registrazione essenziale:** form rapido obbligatorio per associare l'ospite alla sessione del tavolo, con informativa privacy trasparente e nessuna newsletter.
* **Menù digitale per reparto:** suddivisione chiara tra **Pizzeria**, **Ristorante** e **Bar** (max 10 prodotti per reparto), con descrizioni localizzate, prezzi e carrello individuale.

### 9.2 Percorsi Utente Dettagliati (Scenari di Riferimento)

#### Scenario A: Ordine multi-reparto con modifica e annullo parziale
1. Un ospite invia un ordine contenente voci per **Pizzeria**, **Ristorante** e **Bar**; tutte le righe nascono in stato `Ricevuto` e vengono smistate alle rispettive stampanti.
2. La **Pizzeria** avvia subito la lavorazione (`In preparazione`): sulla landing page la riga della pizza mostra il badge/icona **In preparazione** e disabilita modifica e annullo.
3. Il **Ristorante** e il **Bar** non hanno ancora avviato le rispettive righe (`Ricevuto`): l'ospite può annullare il piatto del Ristorante (che passa ad `Annullato` ed esce dal conto) e modificare la quantità/nota della bevanda del Bar.
4. La **schermata Cassa** riflette in tempo reale gli stati aggiornati senza alterare retroattivamente il ticket già avviato in Pizzeria.

#### Scenario B: Consultazione pre-conto e regolamento alla cassa
1. In qualsiasi momento gli ospiti consultano due viste distinte sullo smartphone: **Mio riepilogo** (solo le proprie consumazioni) e **Pre-conto del tavolo** (totale aggregato aggiornato, contrassegnato come **riepilogo non fiscale** e privo di dati personali degli altri commensali).
2. Alla cassa (es. conto da $100,00\text{ €}$), gli ospiti scelgono la ripartizione (**Unico**, **Alla romana** o **Alla genovese**) ed effettuano un **pagamento misto** (es. $40,00\text{ €}$ Contanti + $35,00\text{ €}$ Satispay verificato + $25,00\text{ €}$ Carta di credito verificata).
3. Raggiunto il **saldo residuo pari a $0,00\text{ €}$**, il super-user avvia la chiusura definitiva con invio dei dati al **RT**, emissione del documento commerciale fiscale e archiviazione della sessione tavolo.

## 10. Modello dati: aree principali (PostgreSQL)

* `tables`, `table_sessions`: anagrafica dei 10 tavoli e sessioni attive/archiviate.
* `customers`, `table_members`: dati minimi dei clienti registrati e associazione alla sessione tavolo.
* `departments`, `products`, `product_translations`: reparti (Pizzeria, Ristorante, Bar), prodotti (max 10 per reparto) e localizzazioni IT/EN.
* `orders`, `order_items`: testate ordini e singole righe con stato indipendente.
* `preparation_tickets`, `preparation_status`: ticket instradati ai reparti e log transizioni di stato.
* `printer_configurations`, `print_queue`: configurazione IP/porta delle stampanti e coda di stampa resiliente.
* `table_bills`, `bill_allocations`: conti tavolo e ripartizioni (unica, romana, genovese).
* `payment_methods`, `payments`, `payment_allocations`: metodi di pagamento, transazioni effettuate e allocazioni.
* `fiscal_devices`, `fiscal_documents`: parametri RT e registro documenti commerciali emessi.
* `interface_preferences`: impostazioni tema chiaro/scuro per cassa e client.

## 11. Decisioni aperte da definire prima dello sviluppo

1. **Registratore Telematico (RT) e flusso fiscale:**
   * Definire marca, modello, firmware e protocollo di colloquio dell'RT (integrazione diretta in LAN via Print Agent/driver oppure flusso guidato con conferma esito).
   * Validare con il commercialista/fornitore RT la mappatura dei pagamenti misti/divisi e gli adempimenti normativi vigenti sul collegamento logico tra RT e strumenti di pagamento elettronico.
2. **Terminali POS e pagamenti elettronici:**
   * Scegliere i terminali POS (carte di debito/credito e Satispay) e definire la modalità di verifica dell'esito in cassa (riscontro automatizzato o conferma esplicita operatore), oltre alla procedura operativa in caso di temporanea assenza di connettività Internet.
3. **Rete locale (LAN), hardware e stampanti:**
   * Finalizzare le specifiche di server locale dedicato (Mini PC), terminale touch Windows per la cassa, UPS per server e apparati di rete, access point con segmentazione VLAN (rete interna protetta vs Wi-Fi clienti isolato) e 3 stampanti termiche Ethernet ESC/POS con IP statico.
4. **Registrazione clienti, privacy e conservazione dati:**
   * Definire i campi minimi obbligatori per la registrazione al tavolo (principio di minimizzazione), i tempi di conservazione/anonimizzazione dei dati personali a fine sessione e il testo dell'informativa privacy.
5. **Applicazioni finali dell'identità visiva LINFA:**
   * Consolidare le declinazioni pratiche del brand (versioni monocromatiche e su sfondo scuro del logo, set di icone di stato per WCAG AA, layout grafico del pre-conto e del menù).

## 12. Criteri di accettazione essenziali

* Il super-user può aprire e abilitare ciascuno dei 10 tavoli.
* Un cliente non può ordinare su un tavolo chiuso o non abilitato.
* Ogni ordine è attribuito al cliente e aggregato nel conto condiviso del tavolo senza esporre dati personali altrui.
* Le righe sono instradate e stampate automaticamente sul reparto corretto (Pizzeria, Ristorante, Bar).
* Una riga in stato `In preparazione` o successivo non può essere modificata o annullata dal cliente o dalla cassa, mentre le righe dello stesso ordine ancora in `Ricevuto` restano gestibili.
* Il conto può essere saldato in modalità **Unico**, **Alla romana** o **Alla genovese**, anche con pagamenti misti e verifica esplicita degli esiti elettronici.
* La chiusura del tavolo avviene esclusivamente a saldo zero e dopo l'esito positivo dell'emissione fiscale verso il RT.
* Il sistema opera regolarmente in rete locale (LAN) anche in caso di assenza temporanea di connessione Internet (salvo dipendenze esterne).
* Entrambe le interfacce (Cassa e Landing Page) supportano il cambio lingua IT/EN (lato cliente) e il tema chiaro/scuro in modo indipendente, rispettando il contrasto WCAG AA.