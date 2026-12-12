// ---------------------------------------------------------------
// Crea il database "linfa" e lo riempie con i dati di esempio.
// Si lancia con:  npm run db:init
// (fa la stessa cosa che importare schema.sql e seed.sql da
//  phpMyAdmin o da MySQL Workbench)
// ---------------------------------------------------------------
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
  // Ci colleghiamo a MySQL SENZA scegliere un database, perché lo creiamo noi
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true // permette di eseguire un file .sql intero
  });

  for (const file of ['schema.sql', 'seed.sql']) {
    const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
    console.log('Eseguo ' + file + '...');
    await conn.query(sql);
  }

  await conn.end();
  console.log('Fatto! Database "linfa" pronto. Ora avvia il sito con: npm start');
}

main().catch((err) => {
  console.error('ERRORE durante la creazione del database:');
  console.error(err.message);
  console.error('Controlla che MySQL sia acceso e che i dati nel file .env siano giusti.');
  process.exit(1);
});
