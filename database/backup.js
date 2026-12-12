// ---------------------------------------------------------------
// Copia di sicurezza del database.
// Si lancia con:  npm run backup   (anche mentre il sito è acceso)
// Crea un file tipo backup/linfa-2026-12-12_2230.db
// Per ripristinare: ferma il server e copia il file di backup al posto
// di database/linfa.db (rinominandolo linfa.db).
// ---------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const FILE_DB = path.join(__dirname, 'linfa.db');
const CARTELLA = path.join(__dirname, '..', 'backup');

if (!fs.existsSync(FILE_DB)) {
  console.error('Non trovo database/linfa.db: avvia prima il sito con npm start.');
  process.exit(1);
}
fs.mkdirSync(CARTELLA, { recursive: true });

const ora = new Date();
const due = (n) => String(n).padStart(2, '0');
const nome = `linfa-${ora.getFullYear()}-${due(ora.getMonth() + 1)}-${due(ora.getDate())}_${due(ora.getHours())}${due(ora.getMinutes())}.db`;
const destinazione = path.join(CARTELLA, nome);
if (fs.existsSync(destinazione)) fs.unlinkSync(destinazione);

// "VACUUM INTO" è il comando SQLite che crea una copia completa e coerente del database
const db = new DatabaseSync(FILE_DB);
db.exec(`VACUUM INTO '${destinazione.replace(/'/g, "''")}'`);
db.close();
console.log('Backup creato: backup/' + nome);
