// ---------------------------------------------------------------
// Piccole funzioni di aiuto usate in tutto il server
// ---------------------------------------------------------------
const crypto = require('crypto');
const db = require('./db');

// Un errore "previsto" da mostrare all'utente (es. "tavolo non abilitato").
// status = codice HTTP, codice = parola chiave che il browser può tradurre IT/EN
class ErroreApp extends Error {
  constructor(status, messaggio, codice) {
    super(messaggio);
    this.status = status;
    this.codice = codice || 'ERRORE';
  }
}

// Express 4 non gestisce da solo gli errori delle funzioni "async":
// questo "involucro" li passa al gestore degli errori in server.js
function gestisci(funzione) {
  return (req, res, next) => funzione(req, res, next).catch(next);
}

// --- SOLDI ---------------------------------------------------------
// Per evitare errori di arrotondamento (0.1 + 0.2 = 0.30000000000000004)
// facciamo i conti in CENTESIMI interi e riconvertiamo in euro alla fine.
function inCentesimi(euro) {
  return Math.round(Number(euro) * 100);
}
function inEuro(centesimi) {
  return Math.round(centesimi) / 100;
}

// Codice tavolo casuale di 6 caratteri, senza lettere ambigue (0/O, 1/I)
function generaCodiceTavolo() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let codice = '';
  const casuali = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) codice += alfabeto[casuali[i] % alfabeto.length];
  return codice;
}

// Scrive nel registro delle operazioni importanti (audit_log)
async function registra(chi, azione, dettagli, conn) {
  const esecutore = conn || db.conn;
  await esecutore.query(
    'INSERT INTO audit_log (actor, action, details) VALUES (?, ?, ?)',
    [chi, azione, String(dettagli || '').slice(0, 255)]
  );
}

// Salva un cambio di stato di una riga nello storico (tabella preparation_status)
async function registraStato(conn, rigaId, daStato, aStato, chi) {
  await conn.query(
    'INSERT INTO preparation_status (order_item_id, from_status, to_status, actor) VALUES (?, ?, ?, ?)',
    [rigaId, daStato, aStato, chi]);
}

// I 14 allergeni del Regolamento UE 1169/2011 che possono esserci in una cucina vegana
// (latte, uova, pesce, crostacei e molluschi non ci sono per definizione)
const ALLERGENI = ['glutine', 'frutta_guscio', 'arachidi', 'soia', 'sedano', 'senape', 'sesamo', 'solfiti', 'lupini'];

// Data/ora in formato italiano, es. 12/12/2026 20:31
function dataOra(d) {
  const data = d ? new Date(d.replace(' ', 'T')) : new Date();
  return data.toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
}

module.exports = { ErroreApp, gestisci, inCentesimi, inEuro, generaCodiceTavolo, registra, registraStato, ALLERGENI, dataOra };
