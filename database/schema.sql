-- =====================================================================
--  LINFA - Ristorante Pizzeria vegano
--  Schema del database SQLite (crea tutte le tabelle)
--
--  Viene eseguito in automatico al primo "npm start" (o con "npm run db:init").
--  Note su SQLite rispetto a MySQL:
--   - INTEGER PRIMARY KEY AUTOINCREMENT = AUTO_INCREMENT
--   - non c'è ENUM: usiamo TEXT con CHECK (...) per ammettere solo certi valori
--   - i booleani sono numeri: 1 = vero, 0 = falso
--   - le date sono testo nel formato 'AAAA-MM-GG hh:mm:ss'
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. UTENTI
-- ---------------------------------------------------------------------

-- Il super-user della cassa (nelle specifiche ce n'è uno solo)
CREATE TABLE staff_users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT  NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,          -- password cifrata con bcrypt
  created_at    TEXT     NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- I clienti che si registrano dalla landing page
CREATE TABLE customers (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name     TEXT  NOT NULL,
  last_name      TEXT  NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  preferred_lang  TEXT NOT NULL DEFAULT 'it' CHECK (preferred_lang IN ('it','en')),
  privacy_accepted_at TEXT NULL,                -- quando ha accettato l'informativa privacy
  created_at     TEXT     NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- ---------------------------------------------------------------------
-- 2. TAVOLI E SESSIONI
-- ("tables" è una parola riservata in MySQL, quindi usiamo restaurant_tables)
-- ---------------------------------------------------------------------

CREATE TABLE restaurant_tables (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER NOT NULL UNIQUE,                   -- numero del tavolo (1..10)
  seats  INTEGER NOT NULL DEFAULT 4                 -- posti a sedere
);

-- Una "sessione" = il tavolo dal momento in cui viene aperto a quando viene chiuso
CREATE TABLE table_sessions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id       INTEGER NOT NULL,
  code           TEXT NOT NULL UNIQUE,       -- codice casuale non prevedibile (va nel QR)
  orders_enabled INTEGER NOT NULL DEFAULT 1, -- il cliente può ordinare?
  status          TEXT NOT NULL DEFAULT 'aperta' CHECK (status IN ('aperta','in_pagamento','chiusa')),
  opened_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  closed_at      TEXT NULL,
  FOREIGN KEY (table_id) REFERENCES restaurant_tables(id)
);

-- Quali clienti sono seduti a quale tavolo (sessione)
CREATE TABLE table_members (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  joined_at   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE (session_id, customer_id),
  FOREIGN KEY (session_id)  REFERENCES table_sessions(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- ---------------------------------------------------------------------
-- 3. REPARTI, STAMPANTI E MENÙ
-- ---------------------------------------------------------------------

CREATE TABLE departments (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  code    TEXT NOT NULL UNIQUE,          -- pizzeria / ristorante / bar
  name_it TEXT NOT NULL,
  name_en TEXT NOT NULL
);

-- Una stampante di rete (simulata) per ogni reparto
CREATE TABLE printer_configurations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  department_id INTEGER NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  ip_address    TEXT NOT NULL,
  port          INTEGER NOT NULL DEFAULT 9100,   -- porta standard delle stampanti termiche di rete
  online        INTEGER NOT NULL DEFAULT 1,  -- se FALSE simula una stampante spenta
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  department_id INTEGER NOT NULL,
  price         REAL NOT NULL,
  available     INTEGER NOT NULL DEFAULT 1,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  gluten_free   INTEGER NOT NULL DEFAULT 0,      -- 1 = senza glutine
  spicy         INTEGER NOT NULL DEFAULT 0,      -- 1 = piccante
  allergens     TEXT NOT NULL DEFAULT '',        -- allergeni separati da virgola, es. 'glutine,soia'
  image         TEXT NOT NULL DEFAULT '',        -- immagine del piatto, es. 'img/piatti/margherita.svg'
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- Nome e descrizione del prodotto in italiano e in inglese
CREATE TABLE product_translations (
  product_id  INTEGER NOT NULL,
  lang         TEXT NOT NULL CHECK (lang IN ('it','en')),
  name        TEXT  NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (product_id, lang),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 4. ORDINI E COMANDE
-- ---------------------------------------------------------------------

-- Un ordine = un invio fatto da UN cliente
CREATE TABLE orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (session_id)  REFERENCES table_sessions(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- Il ticket di reparto: un ordine con pizza + birra crea 2 ticket (Pizzeria e Bar)
CREATE TABLE preparation_tickets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL,
  department_id INTEGER NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (order_id)      REFERENCES orders(id),
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- Le righe dell'ordine. Nome e prezzo vengono COPIATI qui (snapshot):
-- se poi il prezzo nel menù cambia, il conto già fatto non cambia.
-- Lo stato è per singola riga (Ricevuto -> In preparazione -> Pronto -> Consegnato).
CREATE TABLE order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL,
  ticket_id     INTEGER NOT NULL,
  product_id    INTEGER NULL,
  department_id INTEGER NOT NULL,
  product_name  TEXT  NOT NULL,
  unit_price    REAL NOT NULL,
  quantity      INTEGER NOT NULL,
  note          TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'ricevuto' CHECK (status IN ('ricevuto','in_preparazione','pronto','consegnato','annullato')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (order_id)      REFERENCES orders(id),
  FOREIGN KEY (ticket_id)     REFERENCES preparation_tickets(id),
  FOREIGN KEY (product_id)    REFERENCES products(id) ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- Storico dei cambi di stato di ogni riga (chi, quando, da quale stato a quale)
CREATE TABLE preparation_status (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_item_id INTEGER NOT NULL,
  from_status   TEXT NULL,                       -- NULL = riga appena creata
  to_status     TEXT NOT NULL,
  actor         TEXT NOT NULL,                   -- "cassa" oppure "cliente #3"
  created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id)
);

-- Coda di stampa: ogni comanda (o variazione) da mandare alla stampante del reparto
CREATE TABLE print_queue (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id     INTEGER NULL,
  department_id INTEGER NOT NULL,
  kind           TEXT NOT NULL DEFAULT 'comanda' CHECK (kind IN ('comanda','variazione')),
  content       TEXT NOT NULL,                  -- testo del ticket
  status         TEXT NOT NULL DEFAULT 'in_coda' CHECK (status IN ('in_coda','stampato','errore')),
  attempts      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  printed_at    TEXT NULL,
  FOREIGN KEY (ticket_id)     REFERENCES preparation_tickets(id),
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- ---------------------------------------------------------------------
-- 5. CONTO E PAGAMENTI
-- ---------------------------------------------------------------------

-- Il conto del tavolo, con la modalità scelta alla cassa
CREATE TABLE table_bills (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL UNIQUE,
  mode        TEXT NOT NULL CHECK (mode IN ('unico','romana','genovese')),
  total      REAL NOT NULL,
  status      TEXT NOT NULL DEFAULT 'da_pagare' CHECK (status IN ('da_pagare','pagato','chiuso')),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (session_id) REFERENCES table_sessions(id)
);

-- Le "quote" del conto: 1 quota (unico), N quote uguali (romana), 1 quota per cliente (genovese)
CREATE TABLE bill_allocations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id     INTEGER NOT NULL,
  label       TEXT  NOT NULL,
  customer_id INTEGER NULL,                         -- solo alla genovese
  amount      REAL NOT NULL,
  FOREIGN KEY (bill_id)     REFERENCES table_bills(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

CREATE TABLE payment_methods (
  code       TEXT PRIMARY KEY,           -- contanti, debito, credito, satispay
  name       TEXT NOT NULL,
  electronic INTEGER NOT NULL                   -- TRUE = serve l'esito del terminale
);

-- Ogni singola transazione. Un pagamento elettronico nasce "in_attesa" e vale
-- solo quando il terminale (simulato) risponde "approvato".
CREATE TABLE payments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id      INTEGER NOT NULL,
  method_code  TEXT NOT NULL,
  amount       REAL NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('in_attesa','approvato','rifiutato')),
  created_at   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  confirmed_at TEXT NULL,
  FOREIGN KEY (bill_id)     REFERENCES table_bills(id) ON DELETE CASCADE,
  FOREIGN KEY (method_code) REFERENCES payment_methods(code)
);

-- A quale quota va ogni pagamento (un pagamento può coprire una o più quote)
CREATE TABLE payment_allocations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id    INTEGER NOT NULL,
  allocation_id INTEGER NOT NULL,
  amount        REAL NOT NULL,
  FOREIGN KEY (payment_id)    REFERENCES payments(id) ON DELETE CASCADE,
  FOREIGN KEY (allocation_id) REFERENCES bill_allocations(id) ON DELETE CASCADE
);

-- Pagamento "su righe specifiche" (specifiche v3): quali righe ha pagato un pagamento
CREATE TABLE payment_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id    INTEGER NOT NULL,
  order_item_id INTEGER NOT NULL,
  FOREIGN KEY (payment_id)    REFERENCES payments(id) ON DELETE CASCADE,
  FOREIGN KEY (order_item_id) REFERENCES order_items(id)
);

-- ---------------------------------------------------------------------
-- 6. REGISTRATORE TELEMATICO (SIMULATO) E DOCUMENTI FISCALI
-- ---------------------------------------------------------------------

CREATE TABLE fiscal_devices (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  model      TEXT NOT NULL,
  serial     TEXT NOT NULL,
  online     INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE fiscal_documents (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id    INTEGER NOT NULL,
  device_id  INTEGER NOT NULL,
  doc_number TEXT NOT NULL,
  total      REAL NOT NULL,
  content    TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('emesso','errore')),
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (bill_id)   REFERENCES table_bills(id),
  FOREIGN KEY (device_id) REFERENCES fiscal_devices(id)
);

-- ---------------------------------------------------------------------
-- 7. REGISTRO DELLE OPERAZIONI IMPORTANTI (tracciamento)
-- ---------------------------------------------------------------------

CREATE TABLE audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  actor      TEXT  NOT NULL,             -- es. "cassa" oppure "cliente #3"
  action     TEXT  NOT NULL,             -- es. "apertura_tavolo"
  details    TEXT NOT NULL DEFAULT '',
  session_id INTEGER NULL,               -- tavolo (sessione) a cui si riferisce, per i filtri
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- Indici: rendono veloci le ricerche dello storico (per data e per tavolo)
CREATE INDEX IF NOT EXISTS idx_payments_data   ON payments (created_at);
CREATE INDEX IF NOT EXISTS idx_payments_conto  ON payments (bill_id);
CREATE INDEX IF NOT EXISTS idx_audit_data      ON audit_log (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_sessione  ON audit_log (session_id);
CREATE INDEX IF NOT EXISTS idx_sessioni_tavolo ON table_sessions (table_id);

-- ---------------------------------------------------------------------
-- 8. PREFERENZE DELLE INTERFACCE (tema chiaro/scuro)
-- Salvate separatamente per la cassa e per ogni cliente.
-- ---------------------------------------------------------------------

CREATE TABLE interface_preferences (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  interface TEXT NOT NULL CHECK (interface IN ('cassa','cliente')),
  user_id   INTEGER NOT NULL,                    -- id di staff_users (cassa) o di customers (cliente)
  theme     TEXT NOT NULL DEFAULT 'chiaro' CHECK (theme IN ('chiaro','scuro')),
  UNIQUE (interface, user_id)
);

-- ---------------------------------------------------------------------
-- 9. RICHIESTE DAL TAVOLO, RECUPERO PASSWORD E VALUTAZIONI
-- ---------------------------------------------------------------------

-- Il cliente chiama il cameriere o chiede il conto dal telefono
CREATE TABLE IF NOT EXISTS table_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('cameriere','conto')),
  status      TEXT NOT NULL DEFAULT 'aperta' CHECK (status IN ('aperta','gestita')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  handled_at  TEXT NULL,
  FOREIGN KEY (session_id)  REFERENCES table_sessions(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- Recupero password: un codice (token) casuale valido 30 minuti, usabile una volta sola
CREATE TABLE IF NOT EXISTS password_resets (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  token       TEXT NOT NULL UNIQUE,
  expires_at  TEXT NOT NULL,
  used_at     TEXT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- Valutazione (da 1 a 5 stelle) di un piatto già consegnato: una per riga d'ordine
CREATE TABLE IF NOT EXISTS ratings (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_item_id INTEGER NOT NULL UNIQUE,
  customer_id   INTEGER NOT NULL,
  product_id    INTEGER NULL,
  stars         INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (order_item_id) REFERENCES order_items(id),
  FOREIGN KEY (customer_id)   REFERENCES customers(id)
);
