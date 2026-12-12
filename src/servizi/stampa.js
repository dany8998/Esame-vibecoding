// ---------------------------------------------------------------
// STAMPANTI DI REPARTO (SIMULATE) + "PRINT AGENT"
//
// Nella realtà ogni reparto ha una stampante di rete. Qui le simuliamo:
//  1. ogni comanda viene messa nella tabella print_queue ("in coda");
//  2. ogni 3 secondi il print agent prende i ticket in coda e li
//     "stampa" scrivendo un file di testo in stampe/<reparto>/;
//  3. se una stampante è "offline" (si può simulare dalla cassa)
//     il ticket resta in coda e verrà stampato quando torna online.
// ---------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const db = require('../db');
const { dataOra } = require('../utils');

const CARTELLA_STAMPE = path.join(__dirname, '..', '..', 'stampe');
const RIGA = '='.repeat(32);
const TRATTINI = '-'.repeat(32);
const TENTATIVI_MAX = 3; // tentativi prima di segnalare l'errore di stampa

// Crea il testo del ticket di reparto e lo mette in coda di stampa
async function accodaComanda(conn, ticketId) {
  const [[ticket]] = await conn.query(
    `SELECT pt.id, pt.department_id, d.name_it AS reparto, rt.number AS tavolo
       FROM preparation_tickets pt
       JOIN departments d    ON d.id = pt.department_id
       JOIN orders o         ON o.id = pt.order_id
       JOIN table_sessions s ON s.id = o.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
      WHERE pt.id = ?`, [ticketId]);
  const [righe] = await conn.query(
    'SELECT product_name, quantity, note FROM order_items WHERE ticket_id = ? ORDER BY id', [ticketId]);

  let testo = `${RIGA}\nLINFA - COMANDA ${ticket.reparto.toUpperCase()}\n`;
  testo += `Tavolo ${ticket.tavolo}   Ticket #${ticket.id}\n${dataOra()}\n${TRATTINI}\n`;
  for (const r of righe) {
    testo += `${r.quantity} x ${r.product_name}\n`;
    if (r.note) testo += `    Nota: ${r.note}\n`;
  }
  testo += RIGA + '\n';

  await conn.query(
    "INSERT INTO print_queue (ticket_id, department_id, kind, content) VALUES (?, ?, 'comanda', ?)",
    [ticket.id, ticket.department_id, testo]);
}

// Una riga modificata/annullata PRIMA della preparazione: non tocchiamo il
// ticket già stampato, ma mandiamo al reparto un nuovo foglio di VARIAZIONE.
async function accodaVariazione(conn, rigaId, descrizione) {
  const [[r]] = await conn.query(
    `SELECT oi.ticket_id, oi.department_id, oi.product_name, rt.number AS tavolo, d.name_it AS reparto
       FROM order_items oi
       JOIN orders o         ON o.id = oi.order_id
       JOIN table_sessions s ON s.id = o.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
       JOIN departments d    ON d.id = oi.department_id
      WHERE oi.id = ?`, [rigaId]);

  const testo = `${RIGA}\n*** VARIAZIONE ${r.reparto.toUpperCase()} ***\n` +
    `Tavolo ${r.tavolo}   Ticket #${r.ticket_id}\n${dataOra()}\n${TRATTINI}\n` +
    `${r.product_name}: ${descrizione}\n${RIGA}\n`;

  await conn.query(
    "INSERT INTO print_queue (ticket_id, department_id, kind, content) VALUES (?, ?, 'variazione', ?)",
    [r.ticket_id, r.department_id, testo]);
}

// Il "print agent": controlla la coda e stampa
async function elaboraCoda() {
  const daStampare = await db.query(
    `SELECT q.id, q.content, q.department_id, d.code AS reparto, p.online
       FROM print_queue q
       JOIN departments d ON d.id = q.department_id
       JOIN printer_configurations p ON p.department_id = q.department_id
      WHERE q.status = 'in_coda'
      ORDER BY q.id`);

  for (const t of daStampare) {
    if (!t.online) {
      // Stampante spenta: riproviamo al prossimo giro. Dopo 3 tentativi falliti
      // il ticket va in "errore" e la cassa mostra l'avviso con Ristampa / Verifica coda.
      await db.query(
        `UPDATE print_queue SET attempts = attempts + 1,
                status = CASE WHEN attempts + 1 >= ? THEN 'errore' ELSE status END WHERE id = ?`,
        [TENTATIVI_MAX, t.id]);
      continue;
    }
    try {
      const cartella = path.join(CARTELLA_STAMPE, t.reparto);
      fs.mkdirSync(cartella, { recursive: true });
      fs.writeFileSync(path.join(cartella, `ticket-${t.id}.txt`), t.content, 'utf8');
      await db.query(
        "UPDATE print_queue SET status = 'stampato', printed_at = datetime('now', 'localtime'), attempts = attempts + 1 WHERE id = ?",
        [t.id]);
    } catch (err) {
      console.error('Errore di stampa ticket', t.id, err.message);
      await db.query("UPDATE print_queue SET status = 'errore', attempts = attempts + 1 WHERE id = ?", [t.id]);
    }
  }
}

function avviaPrintAgent() {
  setInterval(() => {
    elaboraCoda().catch((err) => console.error('Print agent:', err.message));
  }, 3000);
  console.log('Print agent (stampanti simulate) avviato: i ticket finiscono nella cartella "stampe/"');
}

module.exports = { accodaComanda, accodaVariazione, avviaPrintAgent };
