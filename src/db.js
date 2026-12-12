// ---------------------------------------------------------------
// Collegamento al database MySQL.
// Usiamo un "pool": un gruppo di connessioni riutilizzabili.
// ---------------------------------------------------------------
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'linfa',
  decimalNumbers: true, // i prezzi DECIMAL arrivano come numeri e non come testo
  dateStrings: true,    // le date arrivano come testo "2026-12-12 20:30:00"
  connectionLimit: 10
});

// Scorciatoia: db.query('SELECT ... WHERE id = ?', [id]) restituisce solo le righe
async function query(sql, params) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

// Esegue più comandi insieme: o vanno tutti a buon fine, o nessuno (transazione).
// Esempio: await transaction(async (conn) => { await conn.query(...); });
async function transaction(lavoro) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const risultato = await lavoro(conn);
    await conn.commit();
    return risultato;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, transaction };
