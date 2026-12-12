-- =====================================================================
--  LINFA - Ristorante Pizzeria vegano
--  Schema del database MySQL (crea tutte le tabelle)
--
--  ATTENZIONE: questo script CANCELLA e ricrea il database "linfa".
--  Usalo solo per installare (o reinstallare da zero) il progetto.
-- =====================================================================

DROP DATABASE IF EXISTS linfa;
CREATE DATABASE linfa CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE linfa;

-- ---------------------------------------------------------------------
-- 1. UTENTI
-- ---------------------------------------------------------------------

-- Il super-user della cassa (nelle specifiche ce n'è uno solo)
CREATE TABLE staff_users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,          -- password cifrata con bcrypt
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- I clienti che si registrano dalla landing page
CREATE TABLE customers (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  first_name     VARCHAR(60)  NOT NULL,
  last_name      VARCHAR(60)  NOT NULL,
  email          VARCHAR(120) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  preferred_lang ENUM('it','en') NOT NULL DEFAULT 'it',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 2. TAVOLI E SESSIONI
-- ("tables" è una parola riservata in MySQL, quindi usiamo restaurant_tables)
-- ---------------------------------------------------------------------

CREATE TABLE restaurant_tables (
  id     INT AUTO_INCREMENT PRIMARY KEY,
  number INT NOT NULL UNIQUE,                   -- numero del tavolo (1..10)
  seats  INT NOT NULL DEFAULT 4                 -- posti a sedere
);

-- Una "sessione" = il tavolo dal momento in cui viene aperto a quando viene chiuso
CREATE TABLE table_sessions (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  table_id       INT NOT NULL,
  code           CHAR(6) NOT NULL UNIQUE,       -- codice casuale non prevedibile (va nel QR)
  orders_enabled BOOLEAN NOT NULL DEFAULT TRUE, -- il cliente può ordinare?
  status         ENUM('aperta','in_pagamento','chiusa') NOT NULL DEFAULT 'aperta',
  opened_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at      DATETIME NULL,
  FOREIGN KEY (table_id) REFERENCES restaurant_tables(id)
);

-- Quali clienti sono seduti a quale tavolo (sessione)
CREATE TABLE table_members (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  session_id  INT NOT NULL,
  customer_id INT NOT NULL,
  joined_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_id, customer_id),
  FOREIGN KEY (session_id)  REFERENCES table_sessions(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- ---------------------------------------------------------------------
-- 3. REPARTI, STAMPANTI E MENÙ
-- ---------------------------------------------------------------------

CREATE TABLE departments (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  code    VARCHAR(20) NOT NULL UNIQUE,          -- pizzeria / ristorante / bar
  name_it VARCHAR(50) NOT NULL,
  name_en VARCHAR(50) NOT NULL
);

-- Una stampante di rete (simulata) per ogni reparto
CREATE TABLE printer_configurations (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  department_id INT NOT NULL UNIQUE,
  name          VARCHAR(60) NOT NULL,
  ip_address    VARCHAR(45) NOT NULL,
  online        BOOLEAN NOT NULL DEFAULT TRUE,  -- se FALSE simula una stampante spenta
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE products (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  department_id INT NOT NULL,
  price         DECIMAL(8,2) NOT NULL,
  available     BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order    INT NOT NULL DEFAULT 0,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- Nome e descrizione del prodotto in italiano e in inglese
CREATE TABLE product_translations (
  product_id  INT NOT NULL,
  lang        ENUM('it','en') NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (product_id, lang),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 4. ORDINI E COMANDE
-- ---------------------------------------------------------------------

-- Un ordine = un invio fatto da UN cliente
CREATE TABLE orders (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  session_id  INT NOT NULL,
  customer_id INT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id)  REFERENCES table_sessions(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- Il ticket di reparto: un ordine con pizza + birra crea 2 ticket (Pizzeria e Bar)
CREATE TABLE preparation_tickets (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  department_id INT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id)      REFERENCES orders(id),
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- Le righe dell'ordine. Nome e prezzo vengono COPIATI qui (snapshot):
-- se poi il prezzo nel menù cambia, il conto già fatto non cambia.
-- Lo stato è per singola riga (Ricevuto -> In preparazione -> Pronto -> Consegnato).
CREATE TABLE order_items (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  ticket_id     INT NOT NULL,
  product_id    INT NULL,
  department_id INT NOT NULL,
  product_name  VARCHAR(80)  NOT NULL,
  unit_price    DECIMAL(8,2) NOT NULL,
  quantity      INT NOT NULL,
  note          VARCHAR(150) NOT NULL DEFAULT '',
  status        ENUM('ricevuto','in_preparazione','pronto','consegnato','annullato') NOT NULL DEFAULT 'ricevuto',
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id)      REFERENCES orders(id),
  FOREIGN KEY (ticket_id)     REFERENCES preparation_tickets(id),
  FOREIGN KEY (product_id)    REFERENCES products(id) ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- Coda di stampa: ogni comanda (o variazione) da mandare alla stampante del reparto
CREATE TABLE print_queue (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id     INT NULL,
  department_id INT NOT NULL,
  kind          ENUM('comanda','variazione') NOT NULL DEFAULT 'comanda',
  content       TEXT NOT NULL,                  -- testo del ticket
  status        ENUM('in_coda','stampato','errore') NOT NULL DEFAULT 'in_coda',
  attempts      INT NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  printed_at    DATETIME NULL,
  FOREIGN KEY (ticket_id)     REFERENCES preparation_tickets(id),
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- ---------------------------------------------------------------------
-- 5. CONTO E PAGAMENTI
-- ---------------------------------------------------------------------

-- Il conto del tavolo, con la modalità scelta alla cassa
CREATE TABLE table_bills (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT NOT NULL UNIQUE,
  mode       ENUM('unico','romana','genovese') NOT NULL,
  total      DECIMAL(8,2) NOT NULL,
  status     ENUM('da_pagare','pagato','chiuso') NOT NULL DEFAULT 'da_pagare',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES table_sessions(id)
);

-- Le "quote" del conto: 1 quota (unico), N quote uguali (romana), 1 quota per cliente (genovese)
CREATE TABLE bill_allocations (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  bill_id     INT NOT NULL,
  label       VARCHAR(80)  NOT NULL,
  customer_id INT NULL,                         -- solo alla genovese
  amount      DECIMAL(8,2) NOT NULL,
  FOREIGN KEY (bill_id)     REFERENCES table_bills(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id)
);

CREATE TABLE payment_methods (
  code       VARCHAR(20) PRIMARY KEY,           -- contanti, debito, credito, satispay
  name       VARCHAR(40) NOT NULL,
  electronic BOOLEAN NOT NULL                   -- TRUE = serve l'esito del terminale
);

-- Ogni singola transazione. Un pagamento elettronico nasce "in_attesa" e vale
-- solo quando il terminale (simulato) risponde "approvato".
CREATE TABLE payments (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  bill_id      INT NOT NULL,
  method_code  VARCHAR(20) NOT NULL,
  amount       DECIMAL(8,2) NOT NULL,
  status       ENUM('in_attesa','approvato','rifiutato') NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confirmed_at DATETIME NULL,
  FOREIGN KEY (bill_id)     REFERENCES table_bills(id) ON DELETE CASCADE,
  FOREIGN KEY (method_code) REFERENCES payment_methods(code)
);

-- A quale quota va ogni pagamento (un pagamento può coprire una o più quote)
CREATE TABLE payment_allocations (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  payment_id    INT NOT NULL,
  allocation_id INT NOT NULL,
  amount        DECIMAL(8,2) NOT NULL,
  FOREIGN KEY (payment_id)    REFERENCES payments(id) ON DELETE CASCADE,
  FOREIGN KEY (allocation_id) REFERENCES bill_allocations(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 6. REGISTRATORE TELEMATICO (SIMULATO) E DOCUMENTI FISCALI
-- ---------------------------------------------------------------------

CREATE TABLE fiscal_devices (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(60) NOT NULL,
  model      VARCHAR(60) NOT NULL,
  serial     VARCHAR(40) NOT NULL,
  online     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE fiscal_documents (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  bill_id    INT NOT NULL,
  device_id  INT NOT NULL,
  doc_number VARCHAR(20) NOT NULL,
  total      DECIMAL(8,2) NOT NULL,
  content    TEXT NOT NULL,
  status     ENUM('emesso','errore') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (bill_id)   REFERENCES table_bills(id),
  FOREIGN KEY (device_id) REFERENCES fiscal_devices(id)
);

-- ---------------------------------------------------------------------
-- 7. REGISTRO DELLE OPERAZIONI IMPORTANTI (tracciamento)
-- ---------------------------------------------------------------------

CREATE TABLE audit_log (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  actor      VARCHAR(80)  NOT NULL,             -- es. "cassa" oppure "cliente #3"
  action     VARCHAR(50)  NOT NULL,             -- es. "apertura_tavolo"
  details    VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
