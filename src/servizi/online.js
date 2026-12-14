// ---------------------------------------------------------------
// Impostazioni per la versione ONLINE di prova (es. su Render).
// In locale queste variabili non ci sono e non cambia niente.
//
//  - CASSA_PASSWORD: password della cassa da usare online
//    (così non vale quella scritta nel README).
//  - DEMO_SCADENZA: data di fine della prova, es. 2026-12-15.
//    Da quel momento il sito mostra solo "Demo terminata".
// ---------------------------------------------------------------
const bcrypt = require('bcryptjs');
const db = require('../db');

// Cambia la password dell'utente "cassa" se è stata indicata
async function applicaPasswordCassa() {
  const nuova = process.env.CASSA_PASSWORD;
  if (!nuova) return;
  const hash = await bcrypt.hash(String(nuova), 10);
  await db.query('UPDATE staff_users SET password_hash = ? WHERE username = ?', [hash, 'cassa']);
  console.log('Password della cassa presa dalla variabile CASSA_PASSWORD.');
}

// Legge la data di scadenza: "2026-12-15" vuol dire dalla mezzanotte
// (ora italiana) di quel giorno. Si può dare anche data e ora complete.
function leggiScadenza() {
  const testo = (process.env.DEMO_SCADENZA || '').trim();
  if (!testo) return null;
  const data = /^\d{4}-\d{2}-\d{2}$/.test(testo)
    ? new Date(`${testo}T00:00:00+01:00`) // ora italiana d'inverno
    : new Date(testo);
  if (Number.isNaN(data.getTime())) {
    console.warn(`DEMO_SCADENZA non valida: "${testo}". La ignoro.`);
    return null;
  }
  return data;
}

const PAGINA_FINE = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>LINFA - Demo terminata</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #F0E8D8;
         font-family: system-ui, sans-serif; color: #1B2B23; text-align: center; padding: 24px; }
  h1 { font-family: Georgia, serif; color: #244B3D; margin: 0 0 8px; }
  p { max-width: 32em; line-height: 1.5; }
  a { color: #244B3D; }
</style></head>
<body><main>
  <h1>Demo terminata</h1>
  <p>La versione online di prova del gestionale LINFA non è più disponibile.</p>
  <p>Il codice del progetto resta su
    <a href="https://github.com/dany8998/Esame-vibecoding">GitHub</a>.</p>
</main></body></html>`;

// Middleware: dopo la scadenza risponde a tutto con la pagina di fine
function controlloScadenza() {
  const scadenza = leggiScadenza();
  if (scadenza) console.log(`Demo online valida fino a: ${scadenza.toISOString()}`);
  return (req, res, next) => {
    if (!scadenza || Date.now() < scadenza.getTime()) return next();
    if (req.path.startsWith('/api/')) {
      return res.status(410).json({ errore: 'Demo terminata', codice: 'DEMO_TERMINATA' });
    }
    res.status(410).type('html').send(PAGINA_FINE);
  };
}

module.exports = { applicaPasswordCassa, controlloScadenza };
