// ---------------------------------------------------------------
// DATI DI PROVA per la presentazione:  npm run demo
//
// Riempie il database con le serate degli ultimi 30 giorni (oggi escluso):
// tavoli aperti e chiusi, ordini, conti, pagamenti, valutazioni e registro.
// Così il grafico degli incassi, lo storico e la scheda Oggi dei giorni
// passati non sono vuoti. I dati sono INVENTATI: servono solo per la demo.
//
// Si può lanciare una volta sola: se trova già i dati di prova si ferma.
// Per tornare al database pulito: npm run db:init
// ---------------------------------------------------------------
const db = require('../src/db');

// Numeri "casuali" ma sempre uguali a ogni lancio (così la demo è ripetibile)
let seme = 42;
function casuale() {
  seme = (seme * 1103515245 + 12345) % 2147483648;
  return seme / 2147483648;
}
const intero = (min, max) => min + Math.floor(casuale() * (max - min + 1));
const scegli = (elenco) => elenco[Math.floor(casuale() * elenco.length)];

// "AAAA-MM-GG hh:mm:ss" di n giorni fa, all'ora indicata
function quando(giorniFa, ore, minuti) {
  const d = new Date();
  d.setDate(d.getDate() - giorniFa);
  d.setHours(ore, minuti, 0, 0);
  const due = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())} ${due(d.getHours())}:${due(d.getMinutes())}:00`;
}

// Piatti con voti più bassi nei dati di prova: Spaghettoni Cacio, Pepe e Lime (14) e Zucca e Rosmarino (8)
const PIATTI_MENO_AMATI = [8, 14];

async function main() {
  const [{ n }] = await db.query("SELECT COUNT(*) AS n FROM table_sessions WHERE code LIKE 'DEMO%'");
  if (n > 0) {
    console.log('I dati di prova ci sono già. Per ricominciare da zero: npm run db:init, poi npm run demo');
    return;
  }
  const prodotti = await db.query(
    `SELECT p.id, p.department_id, p.price, t.name FROM products p
       JOIN product_translations t ON t.product_id = p.id AND t.lang = 'it' WHERE p.available = 1`);
  const clienti = (await db.query('SELECT id FROM customers ORDER BY id')).map((c) => c.id);
  const metodi = ['contanti', 'contanti', 'debito', 'credito', 'satispay'];
  let serate = 0; let conti = 0;

  await db.transaction(async (conn) => {
    for (let giorniFa = 30; giorniFa >= 1; giorniFa--) {
      // Il lunedì il ristorante è chiuso; nel fine settimana ci sono più tavoli
      const giorno = new Date(); giorno.setDate(giorno.getDate() - giorniFa);
      if (giorno.getDay() === 1) continue;
      const weekend = giorno.getDay() === 5 || giorno.getDay() === 6 || giorno.getDay() === 0;
      const tavoli = intero(weekend ? 5 : 2, weekend ? 9 : 5);
      serate++;

      for (let k = 0; k < tavoli; k++) {
        const tavolo = intero(1, 10);
        const ora = intero(19, 21); const min = intero(0, 59);
        const apertura = quando(giorniFa, ora, min);
        const chiusura = quando(giorniFa, ora + 1, intero(30, 59));
        const [s] = await conn.query(
          `INSERT INTO table_sessions (table_id, code, orders_enabled, status, opened_at, closed_at)
           VALUES (?, ?, 0, 'chiusa', ?, ?)`, [tavolo, `DEMO${giorniFa}-${k}`, apertura, chiusura]);
        const cliente = scegli(clienti);
        await conn.query('INSERT INTO table_members (session_id, customer_id, joined_at) VALUES (?, ?, ?)', [s.insertId, cliente, apertura]);
        await conn.query("INSERT INTO audit_log (actor, action, details, session_id, created_at) VALUES ('cassa', 'apertura_tavolo', ?, ?, ?)",
          [`tavolo ${tavolo} (dati di prova)`, s.insertId, apertura]);

        // Un ordine con 2-5 piatti, divisi in un ticket per reparto
        const [o] = await conn.query('INSERT INTO orders (session_id, customer_id, created_at) VALUES (?, ?, ?)', [s.insertId, cliente, apertura]);
        const ticket = new Map();
        let totale = 0;
        for (let r = 0, righe = intero(2, 5); r < righe; r++) {
          const p = scegli(prodotti);
          if (!ticket.has(p.department_id)) {
            const [t] = await conn.query('INSERT INTO preparation_tickets (order_id, department_id, created_at) VALUES (?, ?, ?)', [o.insertId, p.department_id, apertura]);
            ticket.set(p.department_id, t.insertId);
          }
          const quantita = intero(1, 2);
          const [riga] = await conn.query(
            `INSERT INTO order_items (order_id, ticket_id, product_id, department_id, product_name, unit_price, quantity, status, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'consegnato', ?)`,
            [o.insertId, ticket.get(p.department_id), p.id, p.department_id, p.name, p.price, quantita, chiusura]);
          totale += Math.round(p.price * 100) * quantita;
          // Circa un piatto su tre riceve una valutazione (di solito buona).
          // Due piatti piacciono meno, così lo storico delle valutazioni ha qualcosa da segnalare.
          if (casuale() < 0.35) {
            const stelle = PIATTI_MENO_AMATI.includes(p.id) ? [1, 2, 3, 3, 4, 4] : [3, 4, 4, 5, 5, 5];
            await conn.query('INSERT INTO ratings (order_item_id, customer_id, product_id, stars, created_at) VALUES (?, ?, ?, ?, ?)',
              [riga.insertId, cliente, p.id, scegli(stelle), chiusura]);
          }
        }
        const euro = totale / 100;

        // Conto unico, un pagamento approvato, conto chiuso
        const [b] = await conn.query("INSERT INTO table_bills (session_id, mode, total, status, created_at) VALUES (?, 'unico', ?, 'chiuso', ?)",
          [s.insertId, euro, chiusura]);
        const [q] = await conn.query("INSERT INTO bill_allocations (bill_id, label, amount) VALUES (?, 'Conto unico', ?)", [b.insertId, euro]);
        const metodo = scegli(metodi);
        const [pag] = await conn.query(
          "INSERT INTO payments (bill_id, method_code, amount, status, created_at, confirmed_at) VALUES (?, ?, ?, 'approvato', ?, ?)",
          [b.insertId, metodo, euro, chiusura, chiusura]);
        await conn.query('INSERT INTO payment_allocations (payment_id, allocation_id, amount) VALUES (?, ?, ?)', [pag.insertId, q.insertId, euro]);
        await conn.query("INSERT INTO audit_log (actor, action, details, session_id, created_at) VALUES ('cassa', 'chiusura_conto', ?, ?, ?)",
          [`conto #${b.insertId} € ${euro.toFixed(2)} (dati di prova)`, s.insertId, chiusura]);
        conti++;
      }
    }
  });
  console.log(`Fatto! Aggiunte ${serate} serate di prova con ${conti} conti chiusi (oggi escluso).`);
  console.log('Avvia il sito con npm start e guarda Cassa -> Oggi e Storico.');
}

main().catch((err) => { console.error('Errore:', err.message); process.exit(1); });
