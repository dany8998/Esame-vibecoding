// ---------------------------------------------------------------
// Collegamento al database SQLite.
//
// SQLite è un database salvato in UN SOLO FILE (database/linfa.db).
// È già incluso in Node.js (modulo "node:sqlite"): non serve
// installare nessun programma come MySQL o XAMPP.
// Il linguaggio è sempre SQL: SELECT, INSERT, UPDATE, DELETE...
// ---------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const FILE_DB = path.join(__dirname, '..', 'database', 'linfa.db');

// Crea il database da zero leggendo schema.sql e seed.sql
function creaDatabase() {
  if (fs.existsSync(FILE_DB)) fs.unlinkSync(FILE_DB);
  const nuovo = new DatabaseSync(FILE_DB);
  for (const file of ['schema.sql', 'seed.sql']) {
    nuovo.exec(fs.readFileSync(path.join(__dirname, '..', 'database', file), 'utf8'));
  }
  nuovo.close();
}

// Al primo avvio il file non esiste ancora: lo creiamo in automatico
if (!fs.existsSync(FILE_DB)) {
  console.log('Primo avvio: creo il database con i dati di esempio...');
  creaDatabase();
}

const database = new DatabaseSync(FILE_DB);
database.exec('PRAGMA foreign_keys = ON;'); // fa rispettare le FOREIGN KEY

// ---------------------------------------------------------------
// Aggiornamento automatico dei database creati con una versione precedente:
// aggiunge le colonne e le tabelle nuove senza cancellare i dati.
// ---------------------------------------------------------------
function aggiungiColonna(tabella, colonna, definizione) {
  const colonne = database.prepare(`PRAGMA table_info(${tabella})`).all().map((c) => c.name);
  if (colonne.includes(colonna)) return false;
  database.exec(`ALTER TABLE ${tabella} ADD COLUMN ${colonna} ${definizione}`);
  return true;
}
aggiungiColonna('products', 'gluten_free', 'INTEGER NOT NULL DEFAULT 0');
aggiungiColonna('products', 'spicy', 'INTEGER NOT NULL DEFAULT 0');
aggiungiColonna('products', 'allergens', "TEXT NOT NULL DEFAULT ''");
aggiungiColonna('customers', 'privacy_accepted_at', 'TEXT NULL');
aggiungiColonna('printer_configurations', 'port', 'INTEGER NOT NULL DEFAULT 9100');
aggiungiColonna('audit_log', 'session_id', 'INTEGER NULL');
if (aggiungiColonna('products', 'image', "TEXT NOT NULL DEFAULT ''")) {
  // Database creato prima delle immagini: copiamo le immagini dei piatti dal seed
  const righe = fs.readFileSync(path.join(__dirname, '..', 'database', 'seed.sql'), 'utf8')
    .split('\n').filter((r) => r.startsWith('UPDATE products SET image'));
  database.exec(righe.join('\n'));
}

// Aggiornamenti da fare una volta sola: PRAGMA user_version ricorda a che punto è il database
const versione = database.prepare('PRAGMA user_version').get().user_version;
if (versione < 1) {
  // Versione 1: i 20 piatti di pizzeria e ristorante passano dai disegni SVG alle foto JPG
  const foto = ['marinara', 'margherita', 'orto', 'carbonara', 'bosco', 'parmigiana', 'diavola', 'zucca', 'friarielli', 'focaccia',
    'bruschetta', 'tagliere', 'tagliatelle', 'spaghettoni', 'risotto', 'lasagna', 'melanzana', 'polpette', 'tiramisu', 'pannacotta'];
  const aggiorna = database.prepare('UPDATE products SET image = ? WHERE image = ?');
  for (const nome of foto) aggiorna.run(`img/piatti/${nome}.jpg`, `img/piatti/${nome}.svg`);
  database.exec('PRAGMA user_version = 1');
}
if (versione < 2) {
  // Versione 2: anche le 10 bevande del bar passano dai disegni SVG alle foto JPG
  const bevande = ['acqua_naturale', 'acqua_frizzante', 'birra_chiara', 'birra_ambrata', 'vino_rosso', 'vino_bianco',
    'spritz', 'estratto', 'limonata', 'espresso'];
  const aggiorna = database.prepare('UPDATE products SET image = ? WHERE image = ?');
  for (const nome of bevande) aggiorna.run(`img/piatti/${nome}.jpg`, `img/piatti/${nome}.svg`);
  database.exec('PRAGMA user_version = 2');
}
// Indici per le ricerche dello storico (se mancano li crea)
database.exec(`CREATE INDEX IF NOT EXISTS idx_payments_data   ON payments (created_at);
CREATE INDEX IF NOT EXISTS idx_payments_conto  ON payments (bill_id);
CREATE INDEX IF NOT EXISTS idx_audit_data      ON audit_log (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_sessione  ON audit_log (session_id);
CREATE INDEX IF NOT EXISTS idx_sessioni_tavolo ON table_sessions (table_id);
`);
database.exec(`
  CREATE TABLE IF NOT EXISTS preparation_status (
    id INTEGER PRIMARY KEY AUTOINCREMENT, order_item_id INTEGER NOT NULL, from_status TEXT NULL,
    to_status TEXT NOT NULL, actor TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (order_item_id) REFERENCES order_items(id));
  CREATE TABLE IF NOT EXISTS interface_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    interface TEXT NOT NULL CHECK (interface IN ('cassa','cliente')), user_id INTEGER NOT NULL,
    theme TEXT NOT NULL DEFAULT 'chiaro' CHECK (theme IN ('chiaro','scuro')), UNIQUE (interface, user_id));
  CREATE TABLE IF NOT EXISTS payment_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, payment_id INTEGER NOT NULL, order_item_id INTEGER NOT NULL,
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
    FOREIGN KEY (order_item_id) REFERENCES order_items(id));
`);

// Tabelle aggiunte dopo (sezione 9 di schema.sql): se mancano le crea copiandole da lì
const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
database.exec(schema.slice(schema.indexOf('-- 9. RICHIESTE')));

// Prepara i parametri per SQLite:
//  - true/false diventano 1/0
//  - un array dentro "IN (?)" diventa "IN (?, ?, ?)"
function preparaParametri(sql, params = []) {
  const valori = [];
  let i = 0;
  const sqlFinale = sql.replace(/\?/g, () => {
    const p = params[i++];
    if (Array.isArray(p)) {
      valori.push(...p.map(converti));
      return p.map(() => '?').join(', ');
    }
    valori.push(converti(p));
    return '?';
  });
  return { sqlFinale, valori };
}
function converti(v) {
  if (v === true) return 1;
  if (v === false) return 0;
  if (v === undefined) return null;
  return v;
}

// Esegue una query:
//  - SELECT -> restituisce l'elenco delle righe
//  - INSERT/UPDATE/DELETE -> restituisce { insertId, affectedRows }
function esegui(sql, params) {
  const { sqlFinale, valori } = preparaParametri(sql, params);
  const istruzione = database.prepare(sqlFinale);
  if (/^\s*(SELECT|WITH)/i.test(sqlFinale)) {
    return istruzione.all(...valori);
  }
  const r = istruzione.run(...valori);
  return { insertId: Number(r.lastInsertRowid), affectedRows: r.changes };
}

// Scorciatoia usata nelle rotte: const righe = await db.query('SELECT ... WHERE id = ?', [id]);
async function query(sql, params) {
  return esegui(sql, params);
}

// Versione usata dentro le transazioni: restituisce [righe] (come faceva mysql2)
// così si può scrivere: const [[cliente]] = await conn.query('SELECT ...');
const conn = {
  query: async (sql, params) => [esegui(sql, params)]
};

// Esegue più comandi insieme: o vanno tutti a buon fine, o nessuno (transazione).
// Le transazioni vengono messe "in fila" una dopo l'altra, perché SQLite
// ne può avere una sola aperta alla volta.
let coda = Promise.resolve();
function transaction(lavoro) {
  const risultato = coda.then(async () => {
    database.exec('BEGIN');
    try {
      const r = await lavoro(conn);
      database.exec('COMMIT');
      return r;
    } catch (err) {
      database.exec('ROLLBACK');
      throw err;
    }
  });
  coda = risultato.catch(() => {}); // un errore non deve bloccare la fila
  return risultato;
}

module.exports = { query, transaction, conn, creaDatabase, FILE_DB };
