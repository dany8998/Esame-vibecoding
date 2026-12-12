// ---------------------------------------------------------------
// CONTO, QUOTE E PAGAMENTI
//
// Modalità:
//  - unico:    1 quota con tutto il totale
//  - romana:   N quote uguali (i centesimi che avanzano vanno alle prime quote)
//  - genovese: 1 quota per ogni cliente con le SUE consumazioni
//
// Tutti i conti si fanno in centesimi (vedi inCentesimi / inEuro in utils.js).
// ---------------------------------------------------------------
const db = require('../db');
const { ErroreApp, inCentesimi, inEuro } = require('../utils');

// Totale (in centesimi) delle righe non annullate di una sessione, diviso per cliente
async function totaliSessione(conn, sessionId) {
  const [righe] = await conn.query(
    `SELECT o.customer_id, c.first_name, c.last_name, oi.unit_price, oi.quantity
       FROM order_items oi
       JOIN orders o    ON o.id = oi.order_id
       JOIN customers c ON c.id = o.customer_id
      WHERE o.session_id = ? AND oi.status <> 'annullato'`, [sessionId]);

  let totale = 0;
  const perCliente = new Map();
  for (const r of righe) {
    const importo = inCentesimi(r.unit_price) * r.quantity;
    totale += importo;
    if (!perCliente.has(r.customer_id)) {
      perCliente.set(r.customer_id, { customer_id: r.customer_id, nome: `${r.first_name} ${r.last_name}`, centesimi: 0 });
    }
    perCliente.get(r.customer_id).centesimi += importo;
  }
  return { totale, perCliente: [...perCliente.values()] };
}

// Divide "totale" centesimi in "n" quote quasi uguali.
// Esempio: 1000 cent in 3 quote -> 334, 333, 333
function dividiInParti(totale, n) {
  const base = Math.floor(totale / n);
  const resto = totale - base * n;
  const quote = [];
  for (let i = 0; i < n; i++) quote.push(base + (i < resto ? 1 : 0));
  return quote;
}

// Crea il conto della sessione con le sue quote
async function creaConto(conn, sessionId, modalita, persone) {
  const { totale, perCliente } = await totaliSessione(conn, sessionId);
  if (totale <= 0) throw new ErroreApp(400, 'Il tavolo non ha consumazioni da pagare');

  let quote = [];
  if (modalita === 'unico') {
    quote = [{ label: 'Conto unico', customer_id: null, centesimi: totale }];
  } else if (modalita === 'romana') {
    const n = parseInt(persone, 10);
    if (!n || n < 1 || n > 30) throw new ErroreApp(400, 'Numero di persone non valido');
    quote = dividiInParti(totale, n).map((c, i) => ({ label: `Quota ${i + 1} di ${n}`, customer_id: null, centesimi: c }));
  } else if (modalita === 'genovese') {
    quote = perCliente
      .filter((p) => p.centesimi > 0)
      .map((p) => ({ label: p.nome, customer_id: p.customer_id, centesimi: p.centesimi }));
  } else {
    throw new ErroreApp(400, 'Modalità di conto non valida');
  }

  const [ris] = await conn.query(
    'INSERT INTO table_bills (session_id, mode, total) VALUES (?, ?, ?)',
    [sessionId, modalita, inEuro(totale)]);
  for (const q of quote) {
    await conn.query(
      'INSERT INTO bill_allocations (bill_id, label, customer_id, amount) VALUES (?, ?, ?, ?)',
      [ris.insertId, q.label, q.customer_id, inEuro(q.centesimi)]);
  }
  return ris.insertId;
}

// Situazione completa di un conto: quote con pagato/in attesa/residuo, pagamenti
async function statoConto(conn, billId) {
  const esecutore = conn || db.conn;
  const [[conto]] = await esecutore.query('SELECT * FROM table_bills WHERE id = ?', [billId]);
  if (!conto) return null;

  const [quote] = await esecutore.query(
    `SELECT a.id, a.label, a.customer_id, a.amount,
            COALESCE(SUM(CASE WHEN p.status = 'approvato' THEN pa.amount END), 0) AS pagato,
            COALESCE(SUM(CASE WHEN p.status = 'in_attesa' THEN pa.amount END), 0) AS in_attesa
       FROM bill_allocations a
       LEFT JOIN payment_allocations pa ON pa.allocation_id = a.id
       LEFT JOIN payments p ON p.id = pa.payment_id
      WHERE a.bill_id = ?
      GROUP BY a.id, a.label, a.customer_id, a.amount
      ORDER BY a.id`, [billId]);

  let residuoTotale = 0;
  for (const q of quote) {
    q.residuo = inEuro(inCentesimi(q.amount) - inCentesimi(q.pagato));
    residuoTotale += inCentesimi(q.residuo);
  }

  const [pagamenti] = await esecutore.query(
    `SELECT p.id, p.method_code, m.name AS metodo, m.electronic, p.amount, p.status, p.created_at,
            GROUP_CONCAT(a.label, ', ') AS quote
       FROM payments p
       JOIN payment_methods m ON m.code = p.method_code
       LEFT JOIN payment_allocations pa ON pa.payment_id = p.id
       LEFT JOIN bill_allocations a ON a.id = pa.allocation_id
      WHERE p.bill_id = ?
      GROUP BY p.id, p.method_code, m.name, m.electronic, p.amount, p.status, p.created_at
      ORDER BY p.id`, [billId]);

  return { ...conto, quote, pagamenti, residuo: inEuro(residuoTotale) };
}

// Registra un pagamento su una o più quote.
// Contanti -> subito "approvato". Carte e Satispay -> "in_attesa" finché
// il terminale (simulato) non dà l'esito.
async function registraPagamento(conn, billId, quoteScelte, metodo, importoEuro) {
  const [[m]] = await conn.query('SELECT * FROM payment_methods WHERE code = ?', [metodo]);
  if (!m) throw new ErroreApp(400, 'Metodo di pagamento non valido');

  const [[conto]] = await conn.query('SELECT * FROM table_bills WHERE id = ?', [billId]);
  if (!conto || conto.status !== 'da_pagare') throw new ErroreApp(400, 'Il conto non accetta pagamenti');

  let importo = inCentesimi(importoEuro);
  if (!importo || importo <= 0) throw new ErroreApp(400, 'Importo non valido');

  const stato = await statoConto(conn, billId);
  const selezionate = stato.quote.filter((q) => quoteScelte.includes(q.id));
  if (selezionate.length === 0) throw new ErroreApp(400, 'Scegli almeno una quota da pagare');

  // Quanto si può ancora pagare sulle quote scelte (tolti anche i pagamenti in attesa)
  const disponibile = selezionate.reduce(
    (tot, q) => tot + inCentesimi(q.amount) - inCentesimi(q.pagato) - inCentesimi(q.in_attesa), 0);
  if (importo > disponibile) {
    throw new ErroreApp(400, `Importo troppo alto: sulle quote scelte restano da pagare € ${inEuro(disponibile).toFixed(2).replace('.', ',')}`);
  }

  const statoPagamento = m.electronic ? 'in_attesa' : 'approvato';
  const [ris] = await conn.query(
    `INSERT INTO payments (bill_id, method_code, amount, status, confirmed_at)
     VALUES (?, ?, ?, ?, ${m.electronic ? 'NULL' : "datetime('now', 'localtime')"})`,
    [billId, metodo, inEuro(importo), statoPagamento]);

  // Distribuisce l'importo sulle quote scelte, in ordine
  for (const q of selezionate) {
    if (importo <= 0) break;
    const spazio = inCentesimi(q.amount) - inCentesimi(q.pagato) - inCentesimi(q.in_attesa);
    const parte = Math.min(spazio, importo);
    if (parte > 0) {
      await conn.query(
        'INSERT INTO payment_allocations (payment_id, allocation_id, amount) VALUES (?, ?, ?)',
        [ris.insertId, q.id, inEuro(parte)]);
      importo -= parte;
    }
  }

  await aggiornaStatoConto(conn, billId);
  return { id: ris.insertId, status: statoPagamento, elettronico: !!m.electronic };
}

// Se il residuo è zero e non ci sono pagamenti in attesa il conto diventa "pagato"
async function aggiornaStatoConto(conn, billId) {
  const stato = await statoConto(conn, billId);
  if (stato.status === 'chiuso') return;
  const attesa = stato.pagamenti.some((p) => p.status === 'in_attesa');
  const nuovo = stato.residuo === 0 && !attesa ? 'pagato' : 'da_pagare';
  await conn.query('UPDATE table_bills SET status = ? WHERE id = ?', [nuovo, billId]);
}

module.exports = { totaliSessione, creaConto, statoConto, registraPagamento, aggiornaStatoConto, dividiInParti };
