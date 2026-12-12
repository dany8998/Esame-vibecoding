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

// Aggiornamento automatico dei database creati con una versione precedente:
// se mancano le colonne "senza glutine" e "piccante" le aggiungiamo.
const colonneProdotti = database.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
for (const colonna of ['gluten_free', 'spicy']) {
  if (!colonneProdotti.includes(colonna)) {
    database.exec(`ALTER TABLE products ADD COLUMN ${colonna} INTEGER NOT NULL DEFAULT 0`);
  }
}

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
