// ===============================================================
//  LINFA - Ristorante Pizzeria vegano
//  Server principale (Node.js + Express)
//
//  Avvio:  npm start   ->   http://localhost:3000
//   - Landing page clienti:  http://localhost:3000/
//   - Cassa (super-user):    http://localhost:3000/cassa/
// ===============================================================
require('dotenv').config(); // legge le impostazioni dal file .env
const path = require('path');
const express = require('express');
const session = require('express-session');
const db = require('./src/db');
const { avviaPrintAgent } = require('./src/servizi/stampa');

const app = express();
const PORT = process.env.PORT || 3000;

// Il browser ci manda i dati in formato JSON
app.use(express.json());

// Sessioni: ricordano chi ha fatto il login tramite un cookie
app.use(session({
  secret: process.env.SESSION_SECRET || 'linfa-segreto-di-sviluppo',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8 } // 8 ore
}));

// File statici: HTML, CSS, JS, immagini nella cartella "public"
app.use(express.static(path.join(__dirname, 'public')));

// Le API (il "motore" che parla con il database)
app.use('/api/cliente', require('./src/routes/cliente'));
app.use('/api/cassa', require('./src/routes/cassa'));

// Rotta non trovata
app.use('/api', (req, res) => res.status(404).json({ errore: 'Indirizzo API inesistente' }));

// Gestore degli errori: risponde sempre in JSON con un messaggio chiaro
app.use((err, req, res, next) => {
  if (err.status) {
    return res.status(err.status).json({ errore: err.message, codice: err.codice });
  }
  console.error(err);
  res.status(500).json({ errore: 'Errore interno del server', codice: 'ERRORE_SERVER' });
});

// Prima controlliamo che il database risponda, poi avviamo il server
db.query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => {
      console.log(`LINFA è attivo!`);
      console.log(`  Clienti: http://localhost:${PORT}/`);
      console.log(`  Cassa:   http://localhost:${PORT}/cassa/`);
    });
    avviaPrintAgent();
  })
  .catch((err) => {
    console.error('Non riesco a collegarmi a MySQL:', err.message);
    console.error('Controlla che MySQL sia acceso, che il file .env sia giusto e di aver eseguito "npm run db:init".');
    process.exit(1);
  });
