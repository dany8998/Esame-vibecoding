// ---------------------------------------------------------------
// API DEL CLIENTE (landing page)
// Tutte le rotte iniziano con /api/cliente
// ---------------------------------------------------------------
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { ErroreApp, gestisci, registra, registraStato, inCentesimi, inEuro } = require('../utils');
const { richiediCliente } = require('../auth');
const { accodaComanda, accodaVariazione } = require('../servizi/stampa');

const router = express.Router();

// ---------------- REGISTRAZIONE E LOGIN ----------------

router.post('/registrazione', gestisci(async (req, res) => {
  const { first_name, last_name, email, password, lang, privacy } = req.body;
  if (!first_name || !last_name || !email || !password) {
    throw new ErroreApp(400, 'Compila tutti i campi', 'CAMPI_MANCANTI');
  }
  // Senza aver letto e accettato l'informativa privacy non ci si può registrare
  if (privacy !== true) {
    throw new ErroreApp(400, "Devi accettare l'informativa privacy", 'PRIVACY_MANCANTE');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErroreApp(400, 'Email non valida', 'EMAIL_NON_VALIDA');
  }
  if (String(password).length < 8) {
    throw new ErroreApp(400, 'La password deve avere almeno 8 caratteri', 'PASSWORD_CORTA');
  }
  const esiste = await db.query('SELECT id FROM customers WHERE email = ?', [email.toLowerCase()]);
  if (esiste.length) throw new ErroreApp(409, 'Email già registrata', 'EMAIL_ESISTENTE');

  // La password NON si salva mai in chiaro: salviamo solo il suo "hash" bcrypt
  const hash = await bcrypt.hash(String(password), 10);
  const ris = await db.query(
    `INSERT INTO customers (first_name, last_name, email, password_hash, preferred_lang, privacy_accepted_at)
     VALUES (?, ?, ?, ?, ?, datetime('now', 'localtime'))`,
    [first_name.trim(), last_name.trim(), email.toLowerCase().trim(), hash, lang === 'en' ? 'en' : 'it']);

  req.session.customerId = ris.insertId;
  await registra(`cliente #${ris.insertId}`, 'registrazione_cliente', '');
  res.status(201).json({ ok: true });
}));

router.post('/login', gestisci(async (req, res) => {
  const { email, password } = req.body;
  const [cliente] = await db.query('SELECT * FROM customers WHERE email = ?', [String(email || '').toLowerCase().trim()]);
  if (!cliente || !(await bcrypt.compare(String(password || ''), cliente.password_hash))) {
    throw new ErroreApp(401, 'Email o password errate', 'LOGIN_ERRATO');
  }
  req.session.customerId = cliente.id;
  res.json({ ok: true });
}));

router.post('/logout', (req, res) => {
  delete req.session.customerId;
  res.json({ ok: true });
});

// Da qui in poi serve essere loggati
router.use(richiediCliente);

// Trova il tavolo (sessione aperta o in pagamento) a cui il cliente è seduto
async function tavoloDelCliente(customerId) {
  const [t] = await db.query(
    `SELECT s.id AS session_id, s.code, s.orders_enabled, s.status, rt.number AS table_number
       FROM table_members m
       JOIN table_sessions s ON s.id = m.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
      WHERE m.customer_id = ? AND s.status <> 'chiusa'
      ORDER BY m.joined_at DESC LIMIT 1`, [customerId]);
  return t || null;
}

// Chi sono? + a quale tavolo sono seduto
router.get('/me', gestisci(async (req, res) => {
  const [c] = await db.query(
    'SELECT id, first_name, last_name, email, preferred_lang FROM customers WHERE id = ?', [req.session.customerId]);
  if (!c) { delete req.session.customerId; throw new ErroreApp(401, 'Sessione scaduta', 'NON_AUTENTICATO'); }
  const [pref] = await db.query(
    "SELECT theme FROM interface_preferences WHERE interface = 'cliente' AND user_id = ?", [c.id]);
  res.json({ cliente: c, tavolo: await tavoloDelCliente(c.id), tema: pref ? pref.theme : null });
}));

// Salva il tema chiaro/scuro scelto dal cliente (tabella interface_preferences)
router.patch('/tema', gestisci(async (req, res) => {
  const tema = req.body.tema === 'scuro' ? 'scuro' : 'chiaro';
  await db.query(
    `INSERT INTO interface_preferences (interface, user_id, theme) VALUES ('cliente', ?, ?)
     ON CONFLICT (interface, user_id) DO UPDATE SET theme = excluded.theme`, [req.session.customerId, tema]);
  res.json({ ok: true });
}));

// Salva la lingua preferita del cliente
router.patch('/lingua', gestisci(async (req, res) => {
  const lang = req.body.lang === 'en' ? 'en' : 'it';
  await db.query('UPDATE customers SET preferred_lang = ? WHERE id = ?', [lang, req.session.customerId]);
  res.json({ ok: true });
}));

// Il cliente si "siede" a un tavolo inserendo il codice (o aprendo il link del QR)
router.post('/tavolo', gestisci(async (req, res) => {
  const codice = String(req.body.code || '').replace(/[\s-]/g, '').toUpperCase();
  const [s] = await db.query(
    "SELECT id, status FROM table_sessions WHERE code = ? AND status <> 'chiusa'", [codice]);
  if (!s) throw new ErroreApp(404, 'Codice tavolo non valido o tavolo chiuso', 'CODICE_NON_VALIDO');
  if (s.status !== 'aperta') throw new ErroreApp(400, 'Il conto di questo tavolo è già in pagamento', 'TAVOLO_IN_PAGAMENTO');

  await db.query('INSERT OR IGNORE INTO table_members (session_id, customer_id) VALUES (?, ?)', [s.id, req.session.customerId]);
  res.json({ ok: true, tavolo: await tavoloDelCliente(req.session.customerId) });
}));

// ---------------- MENÙ ----------------

router.get('/menu', gestisci(async (req, res) => {
  const lang = req.query.lang === 'en' ? 'en' : 'it';
  const reparti = await db.query('SELECT id, code, name_it, name_en FROM departments ORDER BY id');
  const prodotti = await db.query(
    `SELECT p.id, p.department_id, p.price, p.gluten_free, p.spicy, p.allergens, p.image, t.name, t.description
       FROM products p
       JOIN product_translations t ON t.product_id = p.id AND t.lang = ?
      WHERE p.available = TRUE
      ORDER BY p.department_id, p.sort_order, p.id`, [lang]);

  res.json(reparti.map((r) => ({
    id: r.id,
    code: r.code,
    name: lang === 'en' ? r.name_en : r.name_it,
    prodotti: prodotti.filter((p) => p.department_id === r.id)
  })));
}));

// ---------------- ORDINI ----------------

// Invia un ordine: { items: [ { product_id, quantity, note } ] }
router.post('/ordini', gestisci(async (req, res) => {
  const customerId = req.session.customerId;
  const tavolo = await tavoloDelCliente(customerId);
  if (!tavolo) throw new ErroreApp(400, 'Prima inserisci il codice del tavolo', 'NESSUN_TAVOLO');
  if (tavolo.status !== 'aperta' || !tavolo.orders_enabled) {
    throw new ErroreApp(403, 'Le ordinazioni per questo tavolo non sono abilitate', 'ORDINI_DISABILITATI');
  }

  const items = Array.isArray(req.body.items) ? req.body.items : [];
  const pulite = items
    .map((i) => ({ product_id: parseInt(i.product_id, 10), quantity: parseInt(i.quantity, 10), note: String(i.note || '').slice(0, 150) }))
    .filter((i) => i.product_id && i.quantity > 0 && i.quantity <= 20);
  if (pulite.length === 0) throw new ErroreApp(400, 'Il carrello è vuoto', 'CARRELLO_VUOTO');

  const orderId = await db.transaction(async (conn) => {
    // Prendiamo nome (in italiano, per la cucina) e prezzo ATTUALI dal database:
    // il prezzo non arriva mai dal browser, così il cliente non può cambiarlo.
    const ids = pulite.map((i) => i.product_id);
    const [prodotti] = await conn.query(
      `SELECT p.id, p.department_id, p.price, t.name
         FROM products p JOIN product_translations t ON t.product_id = p.id AND t.lang = 'it'
        WHERE p.id IN (?) AND p.available = TRUE`, [ids]);
    const mappa = new Map(prodotti.map((p) => [p.id, p]));
    if (pulite.some((i) => !mappa.has(i.product_id))) {
      throw new ErroreApp(400, 'Un prodotto non è più disponibile', 'PRODOTTO_NON_DISPONIBILE');
    }

    const [ordine] = await conn.query('INSERT INTO orders (session_id, customer_id) VALUES (?, ?)', [tavolo.session_id, customerId]);

    // Un ticket per ogni reparto coinvolto: smistamento automatico
    const ticketPerReparto = new Map();
    for (const i of pulite) {
      const p = mappa.get(i.product_id);
      if (!ticketPerReparto.has(p.department_id)) {
        const [t] = await conn.query('INSERT INTO preparation_tickets (order_id, department_id) VALUES (?, ?)', [ordine.insertId, p.department_id]);
        ticketPerReparto.set(p.department_id, t.insertId);
      }
      const [riga] = await conn.query(
        `INSERT INTO order_items (order_id, ticket_id, product_id, department_id, product_name, unit_price, quantity, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [ordine.insertId, ticketPerReparto.get(p.department_id), p.id, p.department_id, p.name, p.price, i.quantity, i.note]);
      await registraStato(conn, riga.insertId, null, 'ricevuto', `cliente #${customerId}`);
    }
    // Mettiamo in coda di stampa un ticket per reparto
    for (const ticketId of ticketPerReparto.values()) await accodaComanda(conn, ticketId);

    await registra(`cliente #${customerId}`, 'nuovo_ordine', `ordine #${ordine.insertId} tavolo ${tavolo.table_number}`, conn, { sessione: tavolo.session_id });
    return ordine.insertId;
  });

  res.status(201).json({ ok: true, order_id: orderId });
}));

// Il MIO riepilogo: tutte le mie righe con il loro stato
router.get('/riepilogo', gestisci(async (req, res) => {
  const tavolo = await tavoloDelCliente(req.session.customerId);
  if (!tavolo) return res.json({ righe: [], totale: 0 });
  const righe = await db.query(
    `SELECT oi.id, oi.product_id, oi.product_name, oi.unit_price, oi.quantity, oi.note, oi.status, o.created_at,
            t.name AS name_tradotto
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN product_translations t ON t.product_id = oi.product_id AND t.lang = ?
      WHERE o.session_id = ? AND o.customer_id = ?
      ORDER BY oi.id`, [req.query.lang === 'en' ? 'en' : 'it', tavolo.session_id, req.session.customerId]);
  const totale = righe.filter((r) => r.status !== 'annullato')
    .reduce((tot, r) => tot + inCentesimi(r.unit_price) * r.quantity, 0);
  res.json({ righe, totale: inEuro(totale), modificabile: tavolo.status === 'aperta' });
}));

// Il PRE-CONTO del tavolo: tutte le righe raggruppate, SENZA i nomi degli altri clienti
router.get('/preconto', gestisci(async (req, res) => {
  const tavolo = await tavoloDelCliente(req.session.customerId);
  if (!tavolo) return res.json({ righe: [], totale: 0 });
  const righe = await db.query(
    `SELECT COALESCE(t.name, oi.product_name) AS nome, oi.unit_price, SUM(oi.quantity) AS quantita
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN product_translations t ON t.product_id = oi.product_id AND t.lang = ?
      WHERE o.session_id = ? AND oi.status <> 'annullato'
      GROUP BY nome, oi.unit_price
      ORDER BY nome`, [req.query.lang === 'en' ? 'en' : 'it', tavolo.session_id]);
  let totale = 0;
  for (const r of righe) {
    r.quantita = Number(r.quantita);
    r.importo = inEuro(inCentesimi(r.unit_price) * r.quantita);
    totale += inCentesimi(r.importo);
  }
  res.json({ table_number: tavolo.table_number, righe, totale: inEuro(totale) });
}));

// Controlla che la riga sia mia e ancora modificabile (solo stato "ricevuto")
async function rigaModificabile(conn, rigaId, customerId) {
  const [[r]] = await conn.query(
    `SELECT oi.*, s.status AS stato_tavolo
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN table_sessions s ON s.id = o.session_id
      WHERE oi.id = ? AND o.customer_id = ?`, [rigaId, customerId]);
  if (!r) throw new ErroreApp(404, 'Riga non trovata', 'RIGA_NON_TROVATA');
  if (r.stato_tavolo !== 'aperta') throw new ErroreApp(400, 'Il conto è già in pagamento', 'TAVOLO_IN_PAGAMENTO');
  if (r.status !== 'ricevuto') {
    throw new ErroreApp(409, 'Questa riga è già in preparazione e non si può più modificare', 'RIGA_BLOCCATA');
  }
  return r;
}

// Cambia quantità e/o nota di una riga (solo se non è ancora in preparazione)
router.patch('/righe/:id', gestisci(async (req, res) => {
  const quantita = parseInt(req.body.quantity, 10);
  if (!quantita || quantita < 1 || quantita > 20) throw new ErroreApp(400, 'Quantità non valida', 'QUANTITA_NON_VALIDA');
  await db.transaction(async (conn) => {
    const r = await rigaModificabile(conn, req.params.id, req.session.customerId);
    // Se la nota non viene inviata resta quella di prima
    const nota = req.body.note === undefined ? (r.note || '') : String(req.body.note).trim().slice(0, 200);
    const cambi = [];
    if (r.quantity !== quantita) cambi.push(`quantità da ${r.quantity} a ${quantita}`);
    if ((r.note || '') !== nota) cambi.push(`nota: "${nota || '(nessuna)'}"`);
    if (!cambi.length) return;
    await conn.query("UPDATE order_items SET quantity = ?, note = ?, updated_at = datetime('now', 'localtime') WHERE id = ?",
      [quantita, nota, r.id]);
    await accodaVariazione(conn, r.id, cambi.join(', '));
    await registra(`cliente #${req.session.customerId}`, 'modifica_riga', `riga #${r.id}: ${cambi.join(', ')}`, conn, { riga: r.id });
  });
  res.json({ ok: true });
}));

// Annulla una riga (solo se non è ancora in preparazione)
router.delete('/righe/:id', gestisci(async (req, res) => {
  await db.transaction(async (conn) => {
    const r = await rigaModificabile(conn, req.params.id, req.session.customerId);
    await conn.query("UPDATE order_items SET status = 'annullato' WHERE id = ?", [r.id]);
    await registraStato(conn, r.id, 'ricevuto', 'annullato', `cliente #${req.session.customerId}`);
    await accodaVariazione(conn, r.id, `ANNULLATO (${r.quantity} x)`);
    await registra(`cliente #${req.session.customerId}`, 'annullo_riga', `riga #${r.id}`, conn, { riga: r.id });
  });
  res.json({ ok: true });
}));

module.exports = router;
