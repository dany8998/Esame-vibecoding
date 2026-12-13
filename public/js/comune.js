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

// --- ICONE ----------------------------------------------------
// Le icone sono disegni SVG (set "Lucide", licenza ISC). Ogni icona è un <symbol id="nome">
// scritto (nascosto) all'inizio di index.html e cassa/index.html, e qui la "richiamiamo" con <use>.
// L'elenco completo è anche nel file public/img/icone.svg.
// Prendono il colore del testo intorno (currentColor), quindi funzionano con tema chiaro e scuro.
// Esempio: icona('printer') -> <svg class="icona i-printer">...</svg>
function icona(nome, classe = '') {
  return `<svg class="icona i-${nome} ${classe}" aria-hidden="true" focusable="false"><use href="#${nome}"></use></svg>`;
}

// --- NOTIFICHE A COMPARSA (toast) ------------------------------
// Al posto degli avvisi del browser. tipo: 'ok' | 'errore' | 'avviso' | 'info'
// Se il tipo non è indicato lo indoviniamo dall'icona iniziale del messaggio.
const ICONE_TOAST = { ok: 'circle-check', errore: 'triangle-alert', avviso: 'bell', info: 'info' };
function toast(messaggio, tipo) {
  if (!tipo) tipo = /^(⚠️|❌)/.test(messaggio) ? 'errore' : 'ok';
  let contenitore = document.getElementById('toasts');
  if (!contenitore) {
    contenitore = document.createElement('div');
    contenitore.id = 'toasts';
    document.body.appendChild(contenitore);
  }
  const div = document.createElement('div');
  div.className = 'toast toast-' + tipo;
  div.setAttribute('role', tipo === 'errore' ? 'alert' : 'status');
  // Togliamo un'eventuale emoji iniziale: l'icona giusta la mette già la notifica
  const testo = String(messaggio).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');
  div.innerHTML = `<span class="toast-icona">${icona(ICONE_TOAST[tipo])}</span><span>${esc(testo)}</span>
    <button class="toast-chiudi" aria-label="Chiudi">×</button>`;
  div.querySelector('button').onclick = () => div.remove();
  contenitore.appendChild(div);
  setTimeout(() => div.remove(), tipo === 'errore' ? 6000 : 3500);
}

// --- CONFERMA PRIMA DELLE AZIONI IMPORTANTI --------------------
// Finestra di conferma al posto di confirm(). Si usa così:
//   if (!(await conferma({ titolo: 'Annullare?', testo: '...', pericolo: true }))) return;
// Restituisce true (conferma) o false (annulla, Esc o clic fuori).
function conferma({ titolo, testo = '', ok = 'Conferma', annulla = 'Annulla', pericolo = false }) {
  return new Promise((risolvi) => {
    const sfondo = document.createElement('div');
    sfondo.className = 'modale-sfondo conferma-sfondo';
    sfondo.innerHTML = `<div class="modale" role="alertdialog" aria-modal="true" aria-labelledby="conferma-titolo">
        <h2 id="conferma-titolo">${pericolo ? icona('triangle-alert') + ' ' : ''}${esc(titolo)}</h2>
        ${testo ? `<p>${esc(testo)}</p>` : ''}
        <p class="riga"><button class="${pericolo ? 'pericolo' : ''}" data-si>${esc(ok)}</button>
          <button class="secondario" data-no>${esc(annulla)}</button></p></div>`;
    const prima = document.activeElement;
    const chiudi = (valore) => {
      sfondo.remove();
      document.removeEventListener('keydown', tasti, true);
      if (prima && prima.focus) prima.focus();
      risolvi(valore);
    };
    const tasti = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); chiudi(false); }
    };
    sfondo.addEventListener('click', (e) => {
      if (e.target === sfondo || e.target.dataset.no !== undefined) chiudi(false);
      if (e.target.dataset.si !== undefined) chiudi(true);
    });
    document.addEventListener('keydown', tasti, true);
    document.body.appendChild(sfondo);
    sfondo.querySelector('[data-si]').focus();
  });
}

// --- CARICAMENTO E STATI VUOTI ---------------------------------
function htmlCaricamento(testo = 'Caricamento…') {
  return `<div class="caricamento" role="status"><span class="rotella" aria-hidden="true"></span> ${esc(testo)}</div>`;
}
// Riquadro "vuoto" con icona grande, titolo e una frase di aiuto
function htmlVuoto(icona, titolo, testo = '') {
  return `<div class="vuoto"><div class="vuoto-icona" aria-hidden="true">${icona}</div>
    <div class="vuoto-titolo">${esc(titolo)}</div>${testo ? `<div class="tenue piccolo">${esc(testo)}</div>` : ''}</div>`;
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
const ICONE_STATO = { ricevuto: icona('inbox'), in_preparazione: icona('flame'), pronto: icona('circle-check'), consegnato: icona('utensils'), annullato: icona('x') };
