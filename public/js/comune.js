// =============================================================
// Funzioni comuni a landing page e cassa
// =============================================================

// Chiama le API del server e restituisce i dati JSON.
// Se il server risponde con un errore, lancia un'eccezione con il messaggio.
async function api(url, metodo = 'GET', dati) {
  const opzioni = { method: metodo, headers: {} };
  if (dati !== undefined) {
    opzioni.headers['Content-Type'] = 'application/json';
    opzioni.body = JSON.stringify(dati);
  }
  const risposta = await fetch(url, opzioni);
  const json = await risposta.json().catch(() => ({}));
  if (!risposta.ok) {
    const errore = new Error(json.errore || 'Errore di comunicazione con il server');
    errore.codice = json.codice;
    errore.status = risposta.status;
    throw errore;
  }
  return json;
}

// Formatta un numero come prezzo: 8.5 -> "€ 8,50"
function euro(valore) {
  return '€ ' + Number(valore || 0).toFixed(2).replace('.', ',');
}

// Evita che testo scritto dagli utenti venga interpretato come HTML
function esc(testo) {
  return String(testo ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Messaggio temporaneo in basso
function toast(messaggio) {
  const div = document.createElement('div');
  div.className = 'toast';
  div.setAttribute('role', 'status');
  div.textContent = messaggio;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 3500);
}

// --- TEMA CHIARO / SCURO --------------------------------------
// "chiave" è diversa per cassa e landing, così le preferenze sono indipendenti
function impostaTema(chiave, tema) {
  document.documentElement.dataset.tema = tema;
  localStorage.setItem(chiave, tema);
}
// Il tema viene salvato nel browser e, dopo il login, anche nel database
// (tabella interface_preferences) tramite la funzione "salvaSulServer".
function inizializzaTema(chiave, pulsante, salvaSulServer) {
  const salvato = localStorage.getItem(chiave);
  const preferitoDalSistema = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'scuro' : 'chiaro';
  impostaTema(chiave, salvato || preferitoDalSistema);
  pulsante.addEventListener('click', () => {
    const nuovo = document.documentElement.dataset.tema === 'scuro' ? 'chiaro' : 'scuro';
    impostaTema(chiave, nuovo);
    if (salvaSulServer) salvaSulServer(nuovo);
  });
}

// Icone per gli stati delle righe (lo stato non si capisce solo dal colore)
const ICONE_STATO = { ricevuto: '📥', in_preparazione: '🔥', pronto: '✅', consegnato: '🍽️', annullato: '✖️' };
