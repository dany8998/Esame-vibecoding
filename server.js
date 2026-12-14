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
require('./src/db'); // apre il database SQLite (e lo crea al primo avvio)
const { avviaPrintAgent } = require('./src/servizi/stampa');
const { applicaPasswordCassa, controlloScadenza } = require('./src/servizi/online');

const app = express();
// Dietro un proxy (es. GitHub Codespaces) i link del QR usano l'indirizzo https giusto
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// Versione online di prova: dopo DEMO_SCADENZA il sito mostra solo "Demo terminata"
app.use(controlloScadenza());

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

// Avviamo il server (il database viene aperto, o creato al primo avvio, da src/db.js)
app.listen(PORT, () => {
  console.log('LINFA è attivo!');
  console.log(`  Clienti: http://localhost:${PORT}/`);
  console.log(`  Cassa:   http://localhost:${PORT}/cassa/`);
  console.log('Per fermarlo premi Ctrl + C');
});
avviaPrintAgent();
applicaPasswordCassa().catch((e) => console.error('Password cassa non aggiornata:', e.message));
