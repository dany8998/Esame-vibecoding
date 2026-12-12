// ---------------------------------------------------------------
// REGISTRATORE TELEMATICO (RT) SIMULATO
//
// Nella realtà il documento commerciale lo emette un RT collegato in rete,
// con un protocollo che dipende da marca e modello. Qui lo simuliamo:
// creiamo un "documento" numerato e lo salviamo nel database.
// Dalla cassa si può mettere l'RT "offline" per provare il caso di errore.
// ---------------------------------------------------------------
const { ErroreApp, inCentesimi, inEuro, dataOra } = require('../utils');

async function emettiDocumento(conn, billId) {
  const [[rt]] = await conn.query('SELECT * FROM fiscal_devices ORDER BY id LIMIT 1');
  const [[conto]] = await conn.query(
    `SELECT b.*, rt.number AS tavolo FROM table_bills b
       JOIN table_sessions s ON s.id = b.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
      WHERE b.id = ?`, [billId]);

  // Righe raggruppate per prodotto e prezzo (il documento NON contiene nomi dei clienti)
  const [righe] = await conn.query(
    `SELECT oi.product_name, oi.unit_price, SUM(oi.quantity) AS qta
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE o.session_id = ? AND oi.status <> 'annullato'
      GROUP BY oi.product_name, oi.unit_price
      ORDER BY oi.product_name`, [conto.session_id]);
  const [pagamenti] = await conn.query(
    `SELECT m.name, SUM(p.amount) AS totale FROM payments p
       JOIN payment_methods m ON m.code = p.method_code
      WHERE p.bill_id = ? AND p.status = 'approvato'
      GROUP BY m.name`, [billId]);

  const [[{ n }]] = await conn.query("SELECT COUNT(*) AS n FROM fiscal_documents WHERE status = 'emesso'");
  const numero = String(n + 1).padStart(4, '0');

  let testo = 'LINFA - Ristorante Pizzeria\n';
  testo += 'DOCUMENTO COMMERCIALE\ndi vendita o prestazione\n';
  testo += '--------------------------------\n';
  for (const r of righe) {
    const importo = inEuro(inCentesimi(r.unit_price) * Number(r.qta)).toFixed(2);
    testo += `${r.qta} x ${r.product_name}`.padEnd(24) + importo.padStart(8) + '\n';
  }
  testo += '--------------------------------\n';
  testo += 'TOTALE COMPLESSIVO'.padEnd(24) + Number(conto.total).toFixed(2).padStart(8) + '\n';
  for (const p of pagamenti) {
    testo += `  ${p.name}`.padEnd(24) + Number(p.totale).toFixed(2).padStart(8) + '\n';
  }
  testo += '--------------------------------\n';
  testo += `Tavolo ${conto.tavolo}   ${dataOra()}\nDoc. N. ${numero}   RT ${rt.serial}\n`;
  testo += '*** SIMULAZIONE DIDATTICA ***\n*** NON VALIDO AI FINI FISCALI ***\n';

  if (!rt.online) {
    // L'RT non risponde: registriamo il tentativo fallito e blocchiamo la chiusura
    await conn.query(
      "INSERT INTO fiscal_documents (bill_id, device_id, doc_number, total, content, status) VALUES (?, ?, '-', ?, ?, 'errore')",
      [billId, rt.id, conto.total, testo]);
    return { ok: false };
  }

  const [ris] = await conn.query(
    "INSERT INTO fiscal_documents (bill_id, device_id, doc_number, total, content, status) VALUES (?, ?, ?, ?, ?, 'emesso')",
    [billId, rt.id, numero, conto.total, testo]);
  return { ok: true, id: ris.insertId, numero, testo };
}

module.exports = { emettiDocumento, ErroreApp };
