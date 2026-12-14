// ---------------------------------------------------------------
// API DELLA CASSA (super-user)
// Tutte le rotte iniziano con /api/cassa
// ---------------------------------------------------------------
const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const os = require('os');

// Indirizzo da mettere nel QR del tavolo.
// Online (es. Render) è quello da cui è aperta la cassa: https://nome.onrender.com
// In locale invece "localhost" vuol dire "questo computer": sul telefono non
// funzionerebbe. Allora usiamo l'indirizzo del computer nella rete Wi-Fi
// (es. http://192.168.1.20:3000), che il telefono collegato alla stessa rete può aprire.
function indirizzoPerTelefono(req) {
  const host = req.get('host') || '';
  const [nome, porta] = host.split(':');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(nome)) return `${req.protocol}://${host}`;
  // Tra gli indirizzi del computer preferiamo quelli tipici del Wi-Fi di casa (192.168.x.x)
  const indirizzi = Object.values(os.networkInterfaces()).flat()
    .filter((s) => s && s.family === 'IPv4' && !s.internal).map((s) => s.address);
  const migliore = indirizzi.find((a) => a.startsWith('192.168.')) || indirizzi.find((a) => a.startsWith('10.')) || indirizzi[0];
  if (migliore) return `${req.protocol}://${migliore}${porta ? ':' + porta : ''}`;
  return `${req.protocol}://${host}`; // nessuna rete trovata: resta localhost
}
const db = require('../db');
const { ErroreApp, gestisci, registra, registraStato, ALLERGENI, generaCodiceTavolo, inCentesimi, inEuro } = require('../utils');
const { richiediCassa } = require('../auth');
const { accodaVariazione } = require('../servizi/stampa');
const conto = require('../servizi/conto');
const { emettiDocumento } = require('../servizi/fiscale');

const router = express.Router();

// ---------------- LOGIN ----------------

router.post('/login', gestisci(async (req, res) => {
  const { username, password } = req.body;
  const [u] = await db.query('SELECT * FROM staff_users WHERE username = ?', [String(username || '')]);
  if (!u || !(await bcrypt.compare(String(password || ''), u.password_hash))) {
    throw new ErroreApp(401, 'Utente o password errati');
  }
  req.session.staffId = u.id;
  await registra('cassa', 'login_cassa', u.username);
  res.json({ ok: true });
}));

router.post('/logout', (req, res) => {
  delete req.session.staffId;
  res.json({ ok: true });
});

router.get('/me', gestisci(async (req, res) => {
  if (!req.session.staffId) return res.json({ autenticato: false });
  const [pref] = await db.query(
    "SELECT theme FROM interface_preferences WHERE interface = 'cassa' AND user_id = ?", [req.session.staffId]);
  res.json({ autenticato: true, tema: pref ? pref.theme : null });
}));

// Da qui in poi serve il login della cassa
router.use(richiediCassa);

// Salva il tema chiaro/scuro della cassa (indipendente da quello dei clienti)
router.patch('/tema', gestisci(async (req, res) => {
  const tema = req.body.tema === 'scuro' ? 'scuro' : 'chiaro';
  await db.query(
    `INSERT INTO interface_preferences (interface, user_id, theme) VALUES ('cassa', ?, ?)
     ON CONFLICT (interface, user_id) DO UPDATE SET theme = excluded.theme`, [req.session.staffId, tema]);
  res.json({ ok: true });
}));

// ---------------- TAVOLI ----------------

// Situazione dei 10 tavoli per la dashboard
router.get('/tavoli', gestisci(async (req, res) => {
  const tavoli = await db.query(
    `SELECT rt.id, rt.number, rt.seats,
            s.id AS session_id, s.code, s.orders_enabled, s.status, s.opened_at,
            (SELECT COUNT(*) FROM table_members m WHERE m.session_id = s.id) AS clienti,
            (SELECT COALESCE(SUM(oi.unit_price * oi.quantity), 0)
               FROM order_items oi JOIN orders o ON o.id = oi.order_id
              WHERE o.session_id = s.id AND oi.status <> 'annullato') AS totale,
            (SELECT COUNT(*) FROM order_items oi JOIN orders o ON o.id = oi.order_id
              WHERE o.session_id = s.id AND oi.status IN ('ricevuto','in_preparazione','pronto')) AS righe_aperte,
            (SELECT GROUP_CONCAT(DISTINCT r.kind) FROM table_requests r
              WHERE r.session_id = s.id AND r.status = 'aperta') AS richieste
       FROM restaurant_tables rt
       LEFT JOIN table_sessions s ON s.table_id = rt.id AND s.status <> 'chiusa'
      ORDER BY rt.number`);
  res.json(tavoli);
}));

// Apre un tavolo: crea una nuova sessione con un codice casuale
router.post('/tavoli/:id/apri', gestisci(async (req, res) => {
  const tableId = parseInt(req.params.id, 10);
  const sessionId = await db.transaction(async (conn) => {
    const [[t]] = await conn.query('SELECT * FROM restaurant_tables WHERE id = ?', [tableId]);
    if (!t) throw new ErroreApp(404, 'Tavolo inesistente');
    const [aperte] = await conn.query("SELECT id FROM table_sessions WHERE table_id = ? AND status <> 'chiusa'", [tableId]);
    if (aperte.length) throw new ErroreApp(400, 'Il tavolo è già aperto');
    const [ris] = await conn.query(
      'INSERT INTO table_sessions (table_id, code, orders_enabled) VALUES (?, ?, TRUE)', [tableId, generaCodiceTavolo()]);
    await registra('cassa', 'apertura_tavolo', `tavolo ${t.number}`, conn, { sessione: ris.insertId });
    return ris.insertId;
  });
  res.status(201).json({ ok: true, session_id: sessionId });
}));

// Abilita / disabilita le ordinazioni di un tavolo aperto
router.patch('/sessioni/:id/ordini', gestisci(async (req, res) => {
  const abilita = !!req.body.enabled;
  const ris = await db.query(
    "UPDATE table_sessions SET orders_enabled = ? WHERE id = ? AND status = 'aperta'", [abilita, req.params.id]);
  if (!ris.affectedRows) throw new ErroreApp(400, 'Tavolo non aperto');
  await registra('cassa', abilita ? 'abilita_ordini' : 'disabilita_ordini', `sessione #${req.params.id}`, null, { sessione: req.params.id });
  res.json({ ok: true });
}));

// Dettaglio completo di un tavolo aperto (per la schermata della cassa)
router.get('/sessioni/:id', gestisci(async (req, res) => {
  const [s] = await db.query(
    `SELECT s.*, rt.number AS table_number FROM table_sessions s
       JOIN restaurant_tables rt ON rt.id = s.table_id WHERE s.id = ?`, [req.params.id]);
  if (!s) throw new ErroreApp(404, 'Sessione non trovata');

  const clienti = await db.query(
    `SELECT c.id, c.first_name, c.last_name FROM table_members m
       JOIN customers c ON c.id = m.customer_id WHERE m.session_id = ? ORDER BY m.joined_at`, [s.id]);
  const righe = await db.query(
    `SELECT oi.id, oi.product_name, oi.unit_price, oi.quantity, oi.note, oi.status, oi.ticket_id,
            d.name_it AS reparto, o.customer_id, o.created_at,
            (SELECT q.status FROM print_queue q WHERE q.ticket_id = oi.ticket_id AND q.kind = 'comanda' ORDER BY q.id DESC LIMIT 1) AS esito_stampa,
            EXISTS (SELECT 1 FROM payment_items pi JOIN payments p ON p.id = pi.payment_id
                     WHERE pi.order_item_id = oi.id AND p.status IN ('approvato','in_attesa')) AS pagata
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN departments d ON d.id = oi.department_id
      WHERE o.session_id = ? ORDER BY oi.id`, [s.id]);

  const [b] = await db.query('SELECT id FROM table_bills WHERE session_id = ?', [s.id]);
  const statoConto = b ? await conto.statoConto(null, b.id) : null;

  // Link e QR code che il cliente inquadra per sedersi al tavolo
  const link = `${indirizzoPerTelefono(req)}/?t=${s.code}`;
  const qr = await QRCode.toDataURL(link, { margin: 1, width: 220 });

  // Richieste ancora aperte (cameriere / conto) fatte dai clienti di questo tavolo
  const richieste = await db.query(
    `SELECT r.id, r.kind, r.created_at, c.first_name || ' ' || c.last_name AS cliente
       FROM table_requests r JOIN customers c ON c.id = r.customer_id
      WHERE r.session_id = ? AND r.status = 'aperta' ORDER BY r.id`, [s.id]);

  const { totale } = await conto.totaliSessione(db.conn, s.id);
  res.json({ sessione: s, clienti, righe, totale: inEuro(totale), conto: statoConto, link, qr, richieste });
}));

// Chiude un tavolo aperto per sbaglio o dove nessuno ha ordinato
router.post('/sessioni/:id/chiudi-vuoto', gestisci(async (req, res) => {
  await db.transaction(async (conn) => {
    const [[s]] = await conn.query("SELECT * FROM table_sessions WHERE id = ? AND status = 'aperta'", [req.params.id]);
    if (!s) throw new ErroreApp(400, 'Tavolo non aperto');
    const { totale } = await conto.totaliSessione(conn, s.id);
    if (totale > 0) throw new ErroreApp(400, 'Il tavolo ha consumazioni: crea il conto per chiuderlo');
    await conn.query("UPDATE table_sessions SET status = 'chiusa', orders_enabled = FALSE, closed_at = datetime('now', 'localtime') WHERE id = ?", [s.id]);
    await registra('cassa', 'chiusura_tavolo_vuoto', `sessione #${s.id}`, conn, { sessione: s.id });
  });
  res.json({ ok: true });
}));

// ---------------- COMANDE PER REPARTO ----------------

// Righe ancora da completare dei tavoli aperti
// (filtri facoltativi: reparto e tavolo; senza filtro tavolo è la vista globale)
router.get('/comande', gestisci(async (req, res) => {
  const reparto = parseInt(req.query.reparto, 10) || null;
  const tavolo = parseInt(req.query.tavolo, 10) || null;
  const righe = await db.query(
    `SELECT oi.id, oi.ticket_id, oi.product_id, oi.product_name, oi.quantity, oi.note, oi.status, oi.department_id,
            d.name_it AS reparto, rt.number AS tavolo, pt.created_at,
            c.first_name || ' ' || c.last_name AS cliente,
            (SELECT q.status FROM print_queue q WHERE q.ticket_id = oi.ticket_id AND q.kind = 'comanda' ORDER BY q.id DESC LIMIT 1) AS esito_stampa
       FROM order_items oi
       JOIN preparation_tickets pt ON pt.id = oi.ticket_id
       JOIN departments d ON d.id = oi.department_id
       JOIN orders o ON o.id = oi.order_id
       JOIN table_sessions s ON s.id = o.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
       JOIN customers c ON c.id = o.customer_id
      WHERE s.status <> 'chiusa' AND oi.status IN ('ricevuto','in_preparazione','pronto')
        AND (? IS NULL OR oi.department_id = ?)
        AND (? IS NULL OR rt.number = ?)
      ORDER BY pt.id, oi.id`, [reparto, reparto, tavolo, tavolo]);
  res.json(righe);
}));

// ---------------- RICHIESTE DAI TAVOLI ----------------

// Richieste aperte di tutti i tavoli (la cassa le controlla ogni pochi secondi)
router.get('/richieste', gestisci(async (req, res) => {
  const richieste = await db.query(
    `SELECT r.id, r.kind, r.created_at, r.session_id, rt.number AS tavolo,
            c.first_name || ' ' || c.last_name AS cliente
       FROM table_requests r
       JOIN table_sessions s ON s.id = r.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
       JOIN customers c ON c.id = r.customer_id
      WHERE r.status = 'aperta' AND s.status <> 'chiusa'
      ORDER BY r.id`);
  res.json(richieste);
}));

// Segna una richiesta come gestita ("Fatto")
router.patch('/richieste/:id', gestisci(async (req, res) => {
  const ris = await db.query(
    "UPDATE table_requests SET status = 'gestita', handled_at = datetime('now', 'localtime') WHERE id = ? AND status = 'aperta'",
    [req.params.id]);
  if (!ris.affectedRows) throw new ErroreApp(404, 'Richiesta non trovata o già gestita');
  const [r] = await db.query('SELECT session_id, kind FROM table_requests WHERE id = ?', [req.params.id]);
  await registra('cassa', 'richiesta_gestita', r.kind === 'conto' ? 'richiesta del conto' : 'chiamata cameriere', null, { sessione: r.session_id });
  res.json({ ok: true });
}));

// Passaggi di stato consentiti per una riga
const PROSSIMO_STATO = { ricevuto: 'in_preparazione', in_preparazione: 'pronto', pronto: 'consegnato' };

// Avanza lo stato di una riga (Ricevuto -> In preparazione -> Pronto -> Consegnato)
router.patch('/righe/:id/stato', gestisci(async (req, res) => {
  await db.transaction(async (conn) => {
    const [[r]] = await conn.query('SELECT * FROM order_items WHERE id = ?', [req.params.id]);
    if (!r) throw new ErroreApp(404, 'Riga non trovata');
    const nuovo = PROSSIMO_STATO[r.status];
    if (!nuovo || req.body.status !== nuovo) throw new ErroreApp(400, `Passaggio di stato non consentito da "${r.status}"`);
    await conn.query('UPDATE order_items SET status = ? WHERE id = ?', [nuovo, r.id]);
    await registraStato(conn, r.id, r.status, nuovo, 'cassa');
    if (nuovo === 'in_preparazione') await registra('cassa', 'blocco_preparazione', `riga #${r.id} ${r.product_name}`, conn, { riga: r.id });
  });
  res.json({ ok: true });
}));

// Avvia la preparazione di tutto un ticket di reparto in un colpo solo
router.post('/ticket/:id/avvia', gestisci(async (req, res) => {
  const n = await db.transaction(async (conn) => {
    const [righe] = await conn.query("SELECT id FROM order_items WHERE ticket_id = ? AND status = 'ricevuto'", [req.params.id]);
    for (const r of righe) {
      await conn.query("UPDATE order_items SET status = 'in_preparazione' WHERE id = ?", [r.id]);
      await registraStato(conn, r.id, 'ricevuto', 'in_preparazione', 'cassa');
    }
    return righe.length;
  });
  await registra('cassa', 'blocco_preparazione', `ticket #${req.params.id} (${n} righe)`, null, { ticket: req.params.id });
  res.json({ ok: true });
}));

// Controlli comuni prima che la cassa modifichi o annulli una riga:
// come per il cliente, solo righe "Ricevuto" di un tavolo aperto, e serve un motivo breve
async function rigaModificabileCassa(conn, rigaId, motivo) {
  const [[r]] = await conn.query(
    `SELECT oi.*, s.status AS stato_tavolo FROM order_items oi
       JOIN orders o ON o.id = oi.order_id JOIN table_sessions s ON s.id = o.session_id
      WHERE oi.id = ?`, [rigaId]);
  if (!r) throw new ErroreApp(404, 'Riga non trovata');
  if (r.stato_tavolo !== 'aperta') throw new ErroreApp(400, 'Il conto è già in pagamento: annulla prima il conto');
  if (r.status !== 'ricevuto') throw new ErroreApp(409, 'La riga è già in preparazione: non si può più modificare né annullare');
  if (String(motivo || '').trim().length < 3) throw new ErroreApp(400, 'Scrivi un motivo breve (almeno 3 caratteri)');
  return r;
}

// La cassa modifica quantità e/o nota di una riga: { quantity, note, motivo }
router.patch('/righe/:id', gestisci(async (req, res) => {
  const quantita = parseInt(req.body.quantity, 10);
  if (!quantita || quantita < 1 || quantita > 20) throw new ErroreApp(400, 'Quantità non valida (da 1 a 20)');
  const nota = String(req.body.note || '').trim().slice(0, 200);
  const motivo = String(req.body.motivo || '').trim().slice(0, 120);
  await db.transaction(async (conn) => {
    const r = await rigaModificabileCassa(conn, req.params.id, motivo);
    if (r.quantity === quantita && (r.note || '') === nota) throw new ErroreApp(400, 'Nessuna modifica da salvare');
    await conn.query("UPDATE order_items SET quantity = ?, note = ?, updated_at = datetime('now', 'localtime') WHERE id = ?",
      [quantita, nota, r.id]);
    const cambi = [];
    if (r.quantity !== quantita) cambi.push(`quantità da ${r.quantity} a ${quantita}`);
    if ((r.note || '') !== nota) cambi.push(`nota: "${nota || '(nessuna)'}"`);
    await accodaVariazione(conn, r.id, cambi.join(', '));
    await registra('cassa', 'modifica_riga', `riga #${r.id} ${r.product_name}: ${cambi.join(', ')} · motivo: ${motivo}`, conn, { riga: r.id });
  });
  res.json({ ok: true });
}));

// La cassa annulla una riga (anche lei solo se non è ancora in preparazione): { motivo }
router.delete('/righe/:id', gestisci(async (req, res) => {
  const motivo = String(req.body.motivo || '').trim().slice(0, 120);
  await db.transaction(async (conn) => {
    const r = await rigaModificabileCassa(conn, req.params.id, motivo);
    await conn.query("UPDATE order_items SET status = 'annullato', updated_at = datetime('now', 'localtime') WHERE id = ?", [r.id]);
    await registraStato(conn, r.id, 'ricevuto', 'annullato', 'cassa');
    await accodaVariazione(conn, r.id, `ANNULLATO (${r.quantity} x) - ${motivo}`);
    await registra('cassa', 'annullo_riga', `riga #${r.id} ${r.product_name} · motivo: ${motivo}`, conn, { riga: r.id });
  });
  res.json({ ok: true });
}));

// Storico dei cambi di stato di una riga
router.get('/righe/:id/storico', gestisci(async (req, res) => {
  res.json(await db.query(
    'SELECT from_status, to_status, actor, created_at FROM preparation_status WHERE order_item_id = ? ORDER BY id', [req.params.id]));
}));

// ---------------- STAMPANTI ----------------

// Indicatori della barra in alto: stampanti, errori di stampa e registratore telematico
router.get('/stato', gestisci(async (req, res) => {
  const stampanti = await db.query(
    `SELECT p.id, p.online, d.name_it AS reparto FROM printer_configurations p
       JOIN departments d ON d.id = p.department_id ORDER BY p.department_id`);
  const errori = await db.query(
    `SELECT q.id, q.kind, q.ticket_id, d.name_it AS reparto, q.created_at FROM print_queue q
       JOIN departments d ON d.id = q.department_id WHERE q.status = 'errore' ORDER BY q.id`);
  const [{ n: inCoda }] = await db.query("SELECT COUNT(*) AS n FROM print_queue WHERE status = 'in_coda'");
  const [rt] = await db.query('SELECT online FROM fiscal_devices ORDER BY id LIMIT 1');
  res.json({ stampanti, errori, in_coda: inCoda, rt_online: !!(rt && rt.online) });
}));

router.get('/stampanti', gestisci(async (req, res) => {
  const stampanti = await db.query(
    `SELECT p.*, d.name_it AS reparto,
            (SELECT COUNT(*) FROM print_queue q WHERE q.department_id = p.department_id AND q.status = 'in_coda') AS in_coda
       FROM printer_configurations p JOIN departments d ON d.id = p.department_id ORDER BY p.department_id`);
  const coda = await db.query(
    `SELECT q.id, q.kind, q.status, q.attempts, q.content, q.created_at, q.printed_at, d.name_it AS reparto
       FROM print_queue q JOIN departments d ON d.id = q.department_id
      ORDER BY q.id DESC LIMIT 40`);
  res.json({ stampanti, coda });
}));

// Accende/spegne una stampante (simulazione di un guasto)
router.patch('/stampanti/:id', gestisci(async (req, res) => {
  await db.query('UPDATE printer_configurations SET online = ? WHERE id = ?', [!!req.body.online, req.params.id]);
  await registra('cassa', 'stato_stampante', `stampante #${req.params.id} ${req.body.online ? 'online' : 'offline'}`);
  res.json({ ok: true });
}));

// Ristampa di un ticket. Se era andato in errore lo rimettiamo in coda,
// altrimenti ne stampiamo una copia marcata "(RISTAMPA)".
router.post('/stampa/:id/ristampa', gestisci(async (req, res) => {
  const [q] = await db.query('SELECT status FROM print_queue WHERE id = ?', [req.params.id]);
  if (!q) throw new ErroreApp(404, 'Ticket di stampa non trovato');
  if (q.status === 'errore') {
    await db.query("UPDATE print_queue SET status = 'in_coda', attempts = 0 WHERE id = ?", [req.params.id]);
    await registra('cassa', 'ristampa', `coda #${req.params.id} rimessa in coda dopo errore`);
    return res.json({ ok: true });
  }
  await db.query(
    `INSERT INTO print_queue (ticket_id, department_id, kind, content)
     SELECT ticket_id, department_id, kind, '(RISTAMPA)' || char(10) || content FROM print_queue WHERE id = ?`, [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- MENÙ / PRODOTTI ----------------

const MAX_PRODOTTI_PER_REPARTO = 10;

router.get('/prodotti', gestisci(async (req, res) => {
  const prodotti = await db.query(
    `SELECT p.id, p.department_id, p.price, p.available, p.sort_order, p.gluten_free, p.spicy, p.allergens, p.image,
            it.name AS name_it, it.description AS description_it,
            en.name AS name_en, en.description AS description_en
       FROM products p
       LEFT JOIN product_translations it ON it.product_id = p.id AND it.lang = 'it'
       LEFT JOIN product_translations en ON en.product_id = p.id AND en.lang = 'en'
      ORDER BY p.department_id, p.sort_order, p.id`);
  const reparti = await db.query('SELECT id, name_it FROM departments ORDER BY id');
  res.json({ prodotti, reparti, max: MAX_PRODOTTI_PER_REPARTO, allergeni: ALLERGENI, immagini: elencoImmagini() });
}));

// Immagini disponibili per i piatti: tutti i file in public/img/piatti
// (per usare una foto vera basta copiarla in quella cartella)
const CARTELLA_PIATTI = path.join(__dirname, '..', '..', 'public', 'img', 'piatti');
const FILE_IMMAGINE = /^[\w-]+\.(svg|png|jpe?g|webp)$/i;
function elencoImmagini() {
  try {
    return fs.readdirSync(CARTELLA_PIATTI).filter((f) => FILE_IMMAGINE.test(f)).sort().map((f) => 'img/piatti/' + f);
  } catch { return []; }
}

function leggiProdotto(body) {
  const p = {
    department_id: parseInt(body.department_id, 10),
    price: Number(body.price),
    available: body.available !== false,
    gluten_free: !!body.gluten_free,
    spicy: !!body.spicy,
    name_it: String(body.name_it || '').trim(),
    name_en: String(body.name_en || '').trim(),
    description_it: String(body.description_it || '').trim(),
    description_en: String(body.description_en || '').trim(),
    image: String(body.image || '')
  };
  if (p.image && !elencoImmagini().includes(p.image)) throw new ErroreApp(400, 'Immagine non trovata nella cartella public/img/piatti');
  // Allergeni: teniamo solo quelli dell'elenco ufficiale
  const scelti = Array.isArray(body.allergens) ? body.allergens : String(body.allergens || '').split(',');
  p.allergens = ALLERGENI.filter((a) => scelti.includes(a)).join(',');
  if (p.gluten_free && p.allergens.includes('glutine')) {
    throw new ErroreApp(400, 'Un prodotto con l\'allergene glutine non può essere "senza glutine"');
  }
  if (!p.department_id || !p.name_it || !p.name_en) throw new ErroreApp(400, 'Reparto e nomi IT/EN sono obbligatori');
  if (!(p.price > 0) || p.price > 999) throw new ErroreApp(400, 'Prezzo non valido');
  return p;
}

async function salvaTraduzioni(conn, id, p) {
  for (const lang of ['it', 'en']) {
    await conn.query(
      `INSERT INTO product_translations (product_id, lang, name, description) VALUES (?, ?, ?, ?)
       ON CONFLICT (product_id, lang) DO UPDATE SET name = excluded.name, description = excluded.description`,
      [id, lang, p['name_' + lang], p['description_' + lang]]);
  }
}

router.post('/prodotti', gestisci(async (req, res) => {
  const p = leggiProdotto(req.body);
  await db.transaction(async (conn) => {
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM products WHERE department_id = ?', [p.department_id]);
    if (n >= MAX_PRODOTTI_PER_REPARTO) throw new ErroreApp(400, `Massimo ${MAX_PRODOTTI_PER_REPARTO} prodotti per reparto`);
    const [ris] = await conn.query(
      'INSERT INTO products (department_id, price, available, sort_order, gluten_free, spicy, allergens, image) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [p.department_id, p.price, p.available, n + 1, p.gluten_free, p.spicy, p.allergens, p.image]);
    await salvaTraduzioni(conn, ris.insertId, p);
  });
  res.status(201).json({ ok: true });
}));

router.put('/prodotti/:id', gestisci(async (req, res) => {
  const p = leggiProdotto(req.body);
  await db.transaction(async (conn) => {
    const [[vecchio]] = await conn.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!vecchio) throw new ErroreApp(404, 'Prodotto non trovato');
    if (vecchio.department_id !== p.department_id) {
      const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM products WHERE department_id = ?', [p.department_id]);
      if (n >= MAX_PRODOTTI_PER_REPARTO) throw new ErroreApp(400, `Massimo ${MAX_PRODOTTI_PER_REPARTO} prodotti per reparto`);
    }
    await conn.query('UPDATE products SET department_id = ?, price = ?, available = ?, gluten_free = ?, spicy = ?, allergens = ?, image = ? WHERE id = ?',
      [p.department_id, p.price, p.available, p.gluten_free, p.spicy, p.allergens, p.image, vecchio.id]);
    await salvaTraduzioni(conn, vecchio.id, p);
  });
  res.json({ ok: true });
}));

// Prodotto esaurito / di nuovo disponibile con un clic: { available: false }
// Un prodotto esaurito resta nel menù del cliente, ma in grigio e non si può ordinare.
router.patch('/prodotti/:id/disponibile', gestisci(async (req, res) => {
  const disponibile = req.body.available === true;
  const ris = await db.query('UPDATE products SET available = ? WHERE id = ?', [disponibile, req.params.id]);
  if (!ris.affectedRows) throw new ErroreApp(404, 'Prodotto non trovato');
  const [p] = await db.query("SELECT name FROM product_translations WHERE product_id = ? AND lang = 'it'", [req.params.id]);
  await registra('cassa', disponibile ? 'prodotto_disponibile' : 'prodotto_esaurito', p ? p.name : `prodotto #${req.params.id}`);
  res.json({ ok: true });
}));

router.delete('/prodotti/:id', gestisci(async (req, res) => {
  // Le righe d'ordine già fatte conservano nome e prezzo (snapshot), quindi si può eliminare
  await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- CONTO E PAGAMENTI ----------------

// Crea il conto scegliendo la modalità: { mode: 'unico'|'romana'|'genovese', people: 3 }
router.post('/sessioni/:id/conto', gestisci(async (req, res) => {
  const billId = await db.transaction(async (conn) => {
    const [[s]] = await conn.query('SELECT * FROM table_sessions WHERE id = ?', [req.params.id]);
    if (!s || s.status !== 'aperta') throw new ErroreApp(400, 'Il tavolo non è aperto o ha già un conto');
    const id = await conto.creaConto(conn, s.id, req.body.mode, req.body.people);
    // Da ora il tavolo è "in pagamento": niente più ordini né modifiche
    await conn.query("UPDATE table_sessions SET status = 'in_pagamento', orders_enabled = FALSE WHERE id = ?", [s.id]);
    await registra('cassa', 'creazione_conto', `sessione #${s.id} modalità ${req.body.mode}`, conn, { sessione: s.id });
    return id;
  });
  res.status(201).json({ ok: true, bill_id: billId });
}));

// Annulla il conto (per cambiare modalità) se non ci sono pagamenti approvati
router.delete('/sessioni/:id/conto', gestisci(async (req, res) => {
  await db.transaction(async (conn) => {
    const [[b]] = await conn.query('SELECT * FROM table_bills WHERE session_id = ?', [req.params.id]);
    if (!b || b.status === 'chiuso') throw new ErroreApp(400, 'Nessun conto da annullare');
    const [[{ n }]] = await conn.query(
      "SELECT COUNT(*) AS n FROM payments WHERE bill_id = ? AND status IN ('approvato','in_attesa')", [b.id]);
    if (n > 0) throw new ErroreApp(400, 'Ci sono già pagamenti registrati: non si può annullare il conto');
    await conn.query('DELETE FROM table_bills WHERE id = ?', [b.id]);
    await conn.query("UPDATE table_sessions SET status = 'aperta' WHERE id = ?", [req.params.id]);
    await registra('cassa', 'annullo_conto', `sessione #${req.params.id}`, conn, { sessione: req.params.id });
  });
  res.json({ ok: true });
}));

// Nuovo pagamento: { allocation_ids: [1,2], method: 'contanti', amount: 12.50 }
// oppure su righe specifiche: { item_ids: [5,6], method: 'debito' } -> l'importo lo calcola il server
router.post('/conti/:id/pagamenti', gestisci(async (req, res) => {
  const billId = parseInt(req.params.id, 10);
  let quote = (req.body.allocation_ids || []).map(Number);
  const righeScelte = (req.body.item_ids || []).map(Number).filter(Boolean);
  const pagamento = await db.transaction(async (conn) => {
    let importo = req.body.amount;
    let righe = [];
    if (righeScelte.length) {
      [righe] = await conn.query(
        `SELECT oi.id, oi.product_name, oi.quantity, oi.unit_price FROM order_items oi
           JOIN orders o ON o.id = oi.order_id JOIN table_bills b ON b.session_id = o.session_id
          WHERE b.id = ? AND oi.id IN (?) AND oi.status <> 'annullato'
            AND NOT EXISTS (SELECT 1 FROM payment_items pi JOIN payments p ON p.id = pi.payment_id
                             WHERE pi.order_item_id = oi.id AND p.status IN ('approvato','in_attesa'))`,
        [billId, righeScelte]);
      if (righe.length !== righeScelte.length) throw new ErroreApp(400, 'Alcune righe scelte sono già pagate o non fanno parte di questo conto');
      importo = inEuro(righe.reduce((t, r) => t + inCentesimi(r.unit_price) * r.quantity, 0));
      // Se non è stata scelta una quota, l'importo si scala dalle quote del conto in ordine
      if (!quote.length) {
        const [tutte] = await conn.query('SELECT id FROM bill_allocations WHERE bill_id = ? ORDER BY id', [billId]);
        quote = tutte.map((q) => q.id);
      }
    }
    const p = await conto.registraPagamento(conn, billId, quote, req.body.method, importo);
    for (const r of righe) {
      await conn.query('INSERT INTO payment_items (payment_id, order_item_id) VALUES (?, ?)', [p.id, r.id]);
    }
    const dettaglioRighe = righe.length ? ` righe: ${righe.map((r) => `${r.quantity}x ${r.product_name}`).join(', ')}` : '';
    await registra('cassa', 'pagamento', `conto #${billId} ${req.body.method} € ${importo} (${p.status})${dettaglioRighe}`, conn, { conto: billId });
    return { ...p, importo };
  });
  res.status(201).json(pagamento);
}));

// Esito dal terminale POS / Satispay SIMULATO: { esito: 'approvato' | 'rifiutato' }
router.post('/pagamenti/:id/esito', gestisci(async (req, res) => {
  const esito = req.body.esito === 'approvato' ? 'approvato' : 'rifiutato';
  await db.transaction(async (conn) => {
    const [[p]] = await conn.query('SELECT * FROM payments WHERE id = ?', [req.params.id]);
    if (!p || p.status !== 'in_attesa') throw new ErroreApp(400, 'Pagamento non in attesa di esito');
    await conn.query("UPDATE payments SET status = ?, confirmed_at = datetime('now', 'localtime') WHERE id = ?", [esito, p.id]);
    await conto.aggiornaStatoConto(conn, p.bill_id);
    await registra('cassa', 'esito_pagamento', `pagamento #${p.id} ${esito}`, conn, { conto: p.bill_id });
  });
  res.json({ ok: true, esito });
}));

// Chiusura: solo con saldo zero. Invia al RT simulato e chiude il tavolo.
router.post('/conti/:id/chiudi', gestisci(async (req, res) => {
  const esito = await db.transaction(async (conn) => {
    const [[b]] = await conn.query('SELECT * FROM table_bills WHERE id = ?', [req.params.id]);
    if (!b) throw new ErroreApp(404, 'Conto non trovato');
    if (b.status === 'chiuso') throw new ErroreApp(400, 'Conto già chiuso');
    const stato = await conto.statoConto(conn, b.id);
    if (stato.pagamenti.some((p) => p.status === 'in_attesa')) {
      throw new ErroreApp(400, 'C\'è un pagamento elettronico in attesa di esito');
    }
    if (inCentesimi(stato.residuo) !== 0) {
      throw new ErroreApp(400, `Impossibile chiudere: restano da pagare € ${stato.residuo.toFixed(2).replace('.', ',')}`);
    }

    const doc = await emettiDocumento(conn, b.id);
    if (!doc.ok) {
      await registra('cassa', 'errore_rt', `conto #${b.id}`, conn, { conto: b.id });
      return doc; // salviamo comunque il tentativo fallito (commit), ma non chiudiamo
    }
    await conn.query("UPDATE table_bills SET status = 'chiuso' WHERE id = ?", [b.id]);
    await conn.query("UPDATE table_sessions SET status = 'chiusa', orders_enabled = FALSE, closed_at = datetime('now', 'localtime') WHERE id = ?", [b.session_id]);
    await registra('cassa', 'chiusura_conto', `conto #${b.id} doc. ${doc.numero}`, conn, { conto: b.id });
    return doc;
  });
  if (!esito.ok) {
    throw new ErroreApp(503, 'Il registratore telematico non risponde: il conto NON è stato chiuso. Controlla l\'RT e riprova.');
  }
  res.json(esito);
}));

// ---------------- REGISTRATORE TELEMATICO E DOCUMENTI ----------------

router.get('/rt', gestisci(async (req, res) => {
  const [rt] = await db.query('SELECT * FROM fiscal_devices ORDER BY id LIMIT 1');
  const documenti = await db.query(
    `SELECT f.id, f.doc_number, f.total, f.status, f.created_at, f.content, rt.number AS tavolo
       FROM fiscal_documents f
       JOIN table_bills b ON b.id = f.bill_id
       JOIN table_sessions s ON s.id = b.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
      ORDER BY f.id DESC LIMIT 50`);
  res.json({ rt, documenti });
}));

router.patch('/rt', gestisci(async (req, res) => {
  await db.query('UPDATE fiscal_devices SET online = ?', [!!req.body.online]);
  await registra('cassa', 'stato_rt', req.body.online ? 'online' : 'offline');
  res.json({ ok: true });
}));

// ---------------- RIEPILOGO DELLA GIORNATA ----------------

// ?data=2026-12-12 (se manca: oggi). Incasso, conti chiusi, clienti, piatti più venduti.
router.get('/riepilogo', gestisci(async (req, res) => {
  const oggi = new Date();
  const predefinita = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, '0')}-${String(oggi.getDate()).padStart(2, '0')}`;
  const data = /^\d{4}-\d{2}-\d{2}$/.test(req.query.data || '') ? req.query.data : predefinita;

  // Pagamenti approvati del giorno, divisi per metodo
  const perMetodo = await db.query(
    `SELECT m.name AS metodo, COUNT(*) AS numero, SUM(p.amount) AS totale
       FROM payments p JOIN payment_methods m ON m.code = p.method_code
      WHERE p.status = 'approvato' AND date(p.created_at) = ?
      GROUP BY m.name ORDER BY totale DESC`, [data]);
  const incasso = perMetodo.reduce((t, r) => t + inCentesimi(r.totale), 0);

  const [{ conti, totale_conti }] = await db.query(
    "SELECT COUNT(*) AS conti, COALESCE(SUM(total), 0) AS totale_conti FROM table_bills WHERE status = 'chiuso' AND date(created_at) = ?", [data]);
  const [{ clienti }] = await db.query(
    `SELECT COUNT(DISTINCT m.customer_id) AS clienti FROM table_members m
       JOIN table_sessions s ON s.id = m.session_id WHERE date(s.opened_at) = ?`, [data]);
  const [{ tavoli }] = await db.query(
    'SELECT COUNT(*) AS tavoli FROM table_sessions WHERE date(opened_at) = ?', [data]);

  // I 5 prodotti più ordinati (righe non annullate)
  const top = await db.query(
    `SELECT oi.product_name AS nome, d.name_it AS reparto, SUM(oi.quantity) AS quantita,
            SUM(oi.quantity * oi.unit_price) AS importo
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN departments d ON d.id = oi.department_id
      WHERE oi.status <> 'annullato' AND date(o.created_at) = ?
      GROUP BY oi.product_name, d.name_it
      ORDER BY quantita DESC, importo DESC LIMIT 5`, [data]);

  // I 5 più venduti DENTRO ogni reparto: ROW_NUMBER() numera i piatti di ogni reparto
  // dal più venduto, poi teniamo solo i primi 5 di ciascuno
  const topPerReparto = await db.query(
    `WITH vendite AS (
       SELECT oi.department_id, oi.product_name AS nome, SUM(oi.quantity) AS quantita,
              SUM(oi.quantity * oi.unit_price) AS importo
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE oi.status <> 'annullato' AND date(o.created_at) = ?
        GROUP BY oi.department_id, oi.product_name),
     classifica AS (
       SELECT *, ROW_NUMBER() OVER (PARTITION BY department_id ORDER BY quantita DESC, importo DESC) AS posto
         FROM vendite)
     SELECT department_id, nome, quantita, importo, posto FROM classifica WHERE posto <= 5
      ORDER BY department_id, posto`, [data]);
  const totaliReparto = await db.query(
    `SELECT oi.department_id, SUM(oi.quantity) AS quantita, SUM(oi.quantity * oi.unit_price) AS importo
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE oi.status <> 'annullato' AND date(o.created_at) = ?
      GROUP BY oi.department_id`, [data]);
  const reparti = await db.query('SELECT id, code, name_it FROM departments ORDER BY id');
  const perReparto = reparti.map((d) => {
    const tot = totaliReparto.find((t) => t.department_id === d.id);
    return {
      code: d.code,
      reparto: d.name_it,
      quantita: tot ? tot.quantita : 0,
      importo: tot ? inEuro(inCentesimi(tot.importo)) : 0,
      top: topPerReparto.filter((p) => p.department_id === d.id)
    };
  });

  // Valutazioni dei clienti per i piatti ordinati in questa giornata
  const valutazioni = await db.query(
    `SELECT oi.product_name AS nome, ROUND(AVG(v.stars), 1) AS media, COUNT(*) AS numero
       FROM ratings v
       JOIN order_items oi ON oi.id = v.order_item_id
       JOIN orders o ON o.id = oi.order_id
      WHERE date(o.created_at) = ?
      GROUP BY oi.product_name
      ORDER BY media DESC, numero DESC, nome`, [data]);

  res.json({
    data,
    incasso: inEuro(incasso),
    conti,
    tavoli,
    clienti,
    scontrino_medio: conti ? inEuro(inCentesimi(totale_conti) / conti) : 0, // media dei conti chiusi
    per_metodo: perMetodo,
    top,
    per_reparto: perReparto,
    valutazioni
  });
}));

// ---------------- ANDAMENTO DEGLI INCASSI (grafico) ----------------

// ?giorni=7|30&fine=2026-12-13 -> incasso di ogni giorno + confronto con il periodo precedente
// (es. ultimi 7 giorni contro i 7 giorni prima)
function dataIso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
router.get('/andamento', gestisci(async (req, res) => {
  const giorni = parseInt(req.query.giorni, 10) === 30 ? 30 : 7;
  const fine = /^\d{4}-\d{2}-\d{2}$/.test(req.query.fine || '') ? new Date(req.query.fine + 'T12:00:00') : new Date();
  const giorno = (n) => { const d = new Date(fine); d.setDate(d.getDate() - n); return dataIso(d); };
  const inizio = giorno(giorni - 1);        // primo giorno del periodo
  const inizioPrima = giorno(2 * giorni - 1); // primo giorno del periodo precedente
  const finePrima = giorno(giorni);

  // Incasso e numero di conti chiusi per ogni giorno dei due periodi
  const incassi = await db.query(
    `SELECT date(created_at) AS giorno, SUM(amount) AS incasso FROM payments
      WHERE status = 'approvato' AND date(created_at) BETWEEN ? AND ?
      GROUP BY date(created_at)`, [inizioPrima, dataIso(fine)]);
  const conti = await db.query(
    `SELECT date(created_at) AS giorno, COUNT(*) AS conti FROM table_bills
      WHERE status = 'chiuso' AND date(created_at) BETWEEN ? AND ?
      GROUP BY date(created_at)`, [inizioPrima, dataIso(fine)]);
  const incassoDi = (g) => inCentesimi((incassi.find((r) => r.giorno === g) || { incasso: 0 }).incasso);
  const contiDi = (g) => (conti.find((r) => r.giorno === g) || { conti: 0 }).conti;

  const serie = [];
  for (let n = giorni - 1; n >= 0; n--) {
    const g = giorno(n);
    serie.push({ giorno: g, incasso: inEuro(incassoDi(g)), conti: contiDi(g) });
  }
  let totale = 0; let totalePrima = 0; let contiTot = 0; let contiPrima = 0;
  for (let n = 0; n < giorni; n++) {
    totale += incassoDi(giorno(n)); contiTot += contiDi(giorno(n));
    totalePrima += incassoDi(giorno(n + giorni)); contiPrima += contiDi(giorno(n + giorni));
  }
  res.json({
    giorni, dal: inizio, al: dataIso(fine), serie,
    totale: inEuro(totale), conti: contiTot, media: inEuro(totale / giorni),
    precedente: { dal: inizioPrima, al: finePrima, totale: inEuro(totalePrima), conti: contiPrima, media: inEuro(totalePrima / giorni) }
  });
}));

// ---------------- STORICO E REGISTRO ----------------

// ---------------- STORICO CON FILTRI ----------------
// I filtri arrivano nella query string (tutti facoltativi):
//   data_da=2026-12-01  data_a=2026-12-12  ora_da=19:00  ora_a=23:30
//   tavolo=5  modo=romana  metodo=contanti  importo_min=10  importo_max=50
//   pagina=2 (50 righe per pagina)  formato=csv (scarica tutti i risultati)
// Ogni filtro compilato aggiunge una condizione al WHERE (sempre con i "?").
const RIGHE_PER_PAGINA = 50;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ORA = /^\d{2}:\d{2}$/;

function filtriComuni(q, colonnaData, condizioni, parametri) {
  const dal = DATA.test(q.data_da || '') ? q.data_da : (DATA.test(q.data || '') ? q.data : null);
  const al = DATA.test(q.data_a || '') ? q.data_a : (DATA.test(q.data || '') ? q.data : null);
  if (dal) { condizioni.push(`${colonnaData} >= ?`); parametri.push(dal + ' 00:00:00'); }
  if (al) { condizioni.push(`${colonnaData} <= ?`); parametri.push(al + ' 23:59:59'); }
  if (ORA.test(q.ora_da || '')) { condizioni.push(`time(${colonnaData}) >= ?`); parametri.push(q.ora_da + ':00'); }
  if (ORA.test(q.ora_a || '')) { condizioni.push(`time(${colonnaData}) <= ?`); parametri.push(q.ora_a + ':59'); }
  const tavolo = parseInt(q.tavolo, 10);
  if (tavolo) { condizioni.push('rt.number = ?'); parametri.push(tavolo); }
  if (['unico', 'romana', 'genovese'].includes(q.modo)) { condizioni.push('b.mode = ?'); parametri.push(q.modo); }
}

// Esegue la ricerca: conteggio totale + una pagina di risultati (o tutto, per il CSV)
async function cercaConPagine(req, sqlBase, colonne, parametri, ordine) {
  const [{ n }] = await db.query(`SELECT COUNT(*) AS n ${sqlBase}`, parametri);
  const pagine = Math.max(1, Math.ceil(n / RIGHE_PER_PAGINA));
  const pagina = Math.min(Math.max(parseInt(req.query.pagina, 10) || 1, 1), pagine);
  const tutto = req.query.formato === 'csv';
  const righe = await db.query(
    `SELECT ${colonne} ${sqlBase} ORDER BY ${ordine} ${tutto ? '' : `LIMIT ${RIGHE_PER_PAGINA} OFFSET ${(pagina - 1) * RIGHE_PER_PAGINA}`}`,
    parametri);
  return { righe, trovate: n, pagina, pagine, per_pagina: RIGHE_PER_PAGINA };
}

// Crea un file CSV che Excel in italiano apre bene: separatore ";", virgola decimale, BOM UTF-8
function inviaCsv(res, nomeFile, intestazioni, righe) {
  const cella = (v) => {
    const testo = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
    return /[;"\n]/.test(testo) ? `"${testo.replace(/"/g, '""')}"` : testo;
  };
  const testo = [intestazioni, ...righe].map((r) => r.map(cella).join(';')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${nomeFile}"`);
  res.send('﻿' + testo);
}

const NOMI_MODO = { unico: 'Unico', romana: 'Alla romana', genovese: 'Alla genovese' };
const dataIt = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

router.get('/transazioni', gestisci(async (req, res) => {
  const condizioni = [];
  const parametri = [];
  filtriComuni(req.query, 'p.created_at', condizioni, parametri);
  if (req.query.metodo) { condizioni.push('p.method_code = ?'); parametri.push(String(req.query.metodo)); }
  const min = parseFloat(String(req.query.importo_min || '').replace(',', '.'));
  const max = parseFloat(String(req.query.importo_max || '').replace(',', '.'));
  if (!isNaN(min)) { condizioni.push('p.amount >= ?'); parametri.push(min); }
  if (!isNaN(max)) { condizioni.push('p.amount <= ?'); parametri.push(max); }
  const sqlBase = `FROM payments p
       JOIN payment_methods m ON m.code = p.method_code
       JOIN table_bills b ON b.id = p.bill_id
       JOIN table_sessions s ON s.id = b.session_id
       JOIN restaurant_tables rt ON rt.id = s.table_id
      ${condizioni.length ? 'WHERE ' + condizioni.join(' AND ') : ''}`;
  const ris = await cercaConPagine(req, sqlBase,
    'p.id, p.amount, p.status, p.created_at, p.method_code, m.name AS metodo, rt.number AS tavolo, b.mode',
    parametri, 'p.id DESC');

  if (req.query.formato === 'csv') {
    return inviaCsv(res, 'transazioni-linfa.csv',
      ['N.', 'Data', 'Ora', 'Tavolo', 'Modalità', 'Metodo', 'Esito', 'Importo €'],
      ris.righe.map((p) => [p.id, dataIt(p.created_at), p.created_at.slice(11, 16), p.tavolo, NOMI_MODO[p.mode], p.metodo, p.status, p.amount]));
  }
  // Totale incassato dei risultati: contano solo i pagamenti approvati
  const [{ incasso }] = await db.query(
    `SELECT COALESCE(SUM(CASE WHEN p.status = 'approvato' THEN p.amount END), 0) AS incasso ${sqlBase}`, parametri);
  res.json({ ...ris, incasso: inEuro(inCentesimi(incasso)) });
}));

// ---------------- STORICO DELLE VALUTAZIONI (solo cassa) ----------------
// Media delle stelle di ogni piatto in un periodo, con il numero di voti e il
// confronto con il periodo precedente della stessa lunghezza.
//   data_da=2026-11-15  data_a=2026-12-14  (facoltativi: senza date = tutto)
//   reparto=1          (facoltativo)
// I piatti con la media più bassa vengono per primi: sono quelli da migliorare.
// Quelli con pochissimi voti finiscono in fondo, perché la loro media dice poco.
const VOTI_MINIMI = 3; // sotto questo numero di voti la media è poco affidabile

router.get('/valutazioni', gestisci(async (req, res) => {
  const dal = DATA.test(req.query.data_da || '') ? req.query.data_da : null;
  const al = DATA.test(req.query.data_a || '') ? req.query.data_a : null;
  const reparto = parseInt(req.query.reparto, 10) || null;

  // Media per piatto tra due date (comprese); il voto conta nel giorno in cui è stato dato
  const medie = async (da, a) => {
    const condizioni = [];
    const parametri = [];
    if (da) { condizioni.push('v.created_at >= ?'); parametri.push(da + ' 00:00:00'); }
    if (a) { condizioni.push('v.created_at <= ?'); parametri.push(a + ' 23:59:59'); }
    if (reparto) { condizioni.push('oi.department_id = ?'); parametri.push(reparto); }
    return db.query(
      `SELECT oi.product_name AS nome, d.name_it AS reparto, oi.department_id AS reparto_id,
              ROUND(AVG(v.stars), 1) AS media, COUNT(*) AS voti,
              SUM(CASE WHEN v.stars <= 2 THEN 1 ELSE 0 END) AS voti_bassi,
              MAX(v.created_at) AS ultimo_voto
         FROM ratings v
         JOIN order_items oi ON oi.id = v.order_item_id
         JOIN departments d ON d.id = oi.department_id
        ${condizioni.length ? 'WHERE ' + condizioni.join(' AND ') : ''}
        GROUP BY oi.product_name, oi.department_id
        ORDER BY (COUNT(*) < ${VOTI_MINIMI}), media ASC, voti DESC, nome`, parametri); // prima i piatti con abbastanza voti
  };
  const piatti = await medie(dal, al);

  // Periodo precedente: stessi giorni, subito prima (solo se ci sono entrambe le date)
  let precedente = null;
  if (dal && al && dal <= al) {
    const giorno = 24 * 60 * 60 * 1000;
    const inizio = new Date(dal + 'T12:00:00Z');
    const fine = new Date(al + 'T12:00:00Z');
    const lunghezza = Math.round((fine - inizio) / giorno) + 1;
    const iso = (d) => d.toISOString().slice(0, 10);
    const prDal = iso(new Date(inizio.getTime() - lunghezza * giorno));
    const prAl = iso(new Date(inizio.getTime() - giorno));
    const prima = new Map((await medie(prDal, prAl)).map((p) => [`${p.nome}|${p.reparto_id}`, p]));
    for (const p of piatti) {
      const vecchio = prima.get(`${p.nome}|${p.reparto_id}`);
      p.media_prima = vecchio ? vecchio.media : null;
      p.voti_prima = vecchio ? vecchio.voti : 0;
    }
    precedente = { dal: prDal, al: prAl };
  }
  for (const p of piatti) p.pochi_voti = p.voti < VOTI_MINIMI;

  const [tot] = await db.query(
    `SELECT COUNT(*) AS voti, ROUND(AVG(v.stars), 2) AS media
       FROM ratings v JOIN order_items oi ON oi.id = v.order_item_id
      WHERE (? IS NULL OR v.created_at >= ?) AND (? IS NULL OR v.created_at <= ?) AND (? IS NULL OR oi.department_id = ?)`,
    [dal, dal && dal + ' 00:00:00', al, al && al + ' 23:59:59', reparto, reparto]);

  res.json({ dal, al, reparto, precedente, voti_minimi: VOTI_MINIMI, voti: tot.voti, media: tot.media, piatti });
}));

// Registro operazioni: il tavolo e la modalità di conto si trovano dalla sessione collegata
router.get('/registro', gestisci(async (req, res) => {
  const condizioni = [];
  const parametri = [];
  filtriComuni(req.query, 'a.created_at', condizioni, parametri);
  const sqlBase = `FROM audit_log a
       LEFT JOIN table_sessions s ON s.id = a.session_id
       LEFT JOIN restaurant_tables rt ON rt.id = s.table_id
       LEFT JOIN table_bills b ON b.session_id = s.id
      ${condizioni.length ? 'WHERE ' + condizioni.join(' AND ') : ''}`;
  const ris = await cercaConPagine(req, sqlBase, 'a.*, rt.number AS tavolo, b.mode', parametri, 'a.id DESC');
  if (req.query.formato === 'csv') {
    return inviaCsv(res, 'registro-operazioni-linfa.csv',
      ['Data', 'Ora', 'Tavolo', 'Modalità', 'Chi', 'Operazione', 'Dettagli'],
      ris.righe.map((r) => [dataIt(r.created_at), r.created_at.slice(11, 16), r.tavolo || '', NOMI_MODO[r.mode] || '',
        r.actor, r.action.replace(/_/g, ' '), r.details]));
  }
  res.json(ris);
}));

module.exports = router;
