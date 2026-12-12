// ---------------------------------------------------------------
// Ricrea da zero il database (database/linfa.db) con i dati di esempio.
// Si lancia con:  npm run db:init
// ATTENZIONE: cancella tutti gli ordini, i clienti e i pagamenti fatti.
// (Non serve al primo avvio: npm start crea il database da solo.)
// ---------------------------------------------------------------
const path = require('path');
const fs = require('fs');
const FILE_DB = path.join(__dirname, 'linfa.db');

// Cancelliamo il file PRIMA di caricare db.js, che altrimenti lo aprirebbe
if (fs.existsSync(FILE_DB)) fs.unlinkSync(FILE_DB);
require('../src/db'); // vedendo che il file manca, lo ricrea con schema.sql e seed.sql
console.log('Fatto! Database ricreato in database/linfa.db. Ora avvia il sito con: npm start');
