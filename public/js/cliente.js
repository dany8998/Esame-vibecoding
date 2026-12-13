// =============================================================
// LANDING PAGE CLIENTE
// Flusso: registrazione/login -> codice tavolo -> menù e ordini
// =============================================================

// ---- Stato della pagina ----
let lingua = localStorage.getItem('linfa-lingua') || (navigator.language.startsWith('en') ? 'en' : 'it');
let cliente = null;    // dati del cliente loggato
let tavolo = null;     // tavolo a cui è seduto
let menu = [];         // reparti con prodotti
let carrello = [];     // [{ product_id, name, price, quantity, note }]
let schedaAttiva = 'menu';
let filtroMenu = 'tutti'; // tutti | senza_glutine | piccante
let cercaMenu = '';         // testo scritto nella ricerca del menù
let allergeniEsclusi = [];  // allergeni scelti: i piatti che li contengono vengono nascosti
let linguaControlli = null; // lingua con cui sono stati disegnati ricerca e filtri

// Elenco degli allergeni (uguale a quello del server, in src/utils.js)
const ALLERGENI = ['glutine', 'frutta_guscio', 'arachidi', 'soia', 'sedano', 'senape', 'sesamo', 'solfiti', 'lupini'];

// Codice del tavolo arrivato dal QR code (es. http://.../?t=ABC123)
const parametri = new URLSearchParams(location.search);
const codiceDaQR = parametri.get('t');
// Codice per reimpostare la password arrivato dal link dell'email simulata (?reset=...)
let tokenReset = parametri.get('reset');

// Restituisce il testo tradotto nella lingua attuale
function t(chiave) {
  return TESTI[lingua][chiave] || TESTI.it[chiave] || chiave;
}
// Messaggio di errore tradotto se il server ha mandato un codice conosciuto
function testoErrore(err) {
  return TESTI[lingua]['err_' + err.codice] || err.message;
}

// Applica le traduzioni a tutti gli elementi con data-i18n
function traduciPagina() {
  document.documentElement.lang = lingua;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.getElementById('lingua').value = lingua;
}

// Mostra una sola delle tre sezioni principali
function mostraSezione(id) {
  ['sezione-accesso', 'sezione-codice', 'sezione-tavolo', 'sezione-profilo'].forEach((s) => {
    document.getElementById(s).classList.toggle('nascosto', s !== id);
  });
  document.getElementById('btn-esci').classList.toggle('nascosto', id === 'sezione-accesso');
  document.getElementById('btn-profilo').classList.toggle('nascosto', id === 'sezione-accesso' || id === 'sezione-profilo');
  aggiornaCarrello();
}

function mostraErrore(id, messaggio) {
  const box = document.getElementById(id);
  box.textContent = messaggio;
  box.classList.toggle('nascosto', !messaggio);
}

// ------------------------------------------------------------
// AVVIO: chi sono? sono già seduto a un tavolo?
// ------------------------------------------------------------
async function avvia() {
  // Arrivato dal link per reimpostare la password: mostriamo subito il modulo
  if (tokenReset) {
    mostraSezione('sezione-accesso');
    return mostraFormAccesso('reset');
  }
  try {
    const dati = await api('/api/cliente/me');
    cliente = dati.cliente;
    tavolo = dati.tavolo;
    if (dati.tema) impostaTema('linfa-tema-cliente', dati.tema); // tema salvato nel database
  } catch {
    cliente = null;
  }

  if (!cliente) return mostraSezione('sezione-accesso');
  document.querySelectorAll('.nome-cliente').forEach((el) => { el.textContent = cliente.first_name; });

  // Se è arrivato dal QR di un altro tavolo (o non è ancora seduto) prova a sedersi
  if (codiceDaQR && (!tavolo || tavolo.code !== codiceDaQR.toUpperCase())) {
    try {
      const r = await api('/api/cliente/tavolo', 'POST', { code: codiceDaQR });
      tavolo = r.tavolo;
    } catch (err) {
      mostraErrore('errore-codice', testoErrore(err));
    }
    history.replaceState(null, '', '/'); // togliamo il codice dalla barra indirizzi
  }

  if (!tavolo) return mostraSezione('sezione-codice');
  mostraSezione('sezione-tavolo');
  await caricaTavolo();
}

// ------------------------------------------------------------
// LOGIN E REGISTRAZIONE
// ------------------------------------------------------------
// Mostra uno dei moduli della sezione accesso: login | registrazione | recupero | reset
function mostraFormAccesso(nome) {
  document.querySelectorAll('[data-scheda-accesso]').forEach((b) => b.classList.toggle('attiva', b.dataset.schedaAccesso === nome));
  ['login', 'registrazione', 'recupero', 'reset'].forEach((f) => {
    document.getElementById('form-' + f).classList.toggle('nascosto', f !== nome);
  });
  mostraErrore('errore-accesso', '');
}
document.querySelectorAll('[data-scheda-accesso]').forEach((btn) => {
  btn.addEventListener('click', () => mostraFormAccesso(btn.dataset.schedaAccesso));
});
document.getElementById('link-recupero').addEventListener('click', () => {
  document.getElementById('recupero-email').value = document.getElementById('login-email').value;
  document.getElementById('email-simulata').classList.add('nascosto');
  mostraFormAccesso('recupero');
});
document.querySelectorAll('[data-torna-accesso]').forEach((btn) => btn.addEventListener('click', () => {
  tokenReset = null;
  history.replaceState(null, '', '/');
  mostraFormAccesso('login');
}));

// ---- RECUPERO PASSWORD (email simulata) ----
document.getElementById('form-recupero').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await api('/api/cliente/password-dimenticata', 'POST', { email: document.getElementById('recupero-email').value });
    const box = document.getElementById('email-simulata');
    // Nessuna email parte davvero: mostriamo qui il link che arriverebbe nella casella di posta
    box.innerHTML = `<strong>${icona('mail')} ${t('email_simulata')}</strong><br>` + (r.link
      ? `<span class="piccolo">${t('email_simulata_testo')}</span><br><a href="${esc(r.link)}" class="link-reset">${t('apri_link')} →</a>`
      : `<span class="piccolo">${t('email_simulata_nessuna')}</span>`);
    box.classList.remove('nascosto');
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    mostraErrore('errore-accesso', testoErrore(err));
  }
});

document.getElementById('form-reset').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/cliente/password-reset', 'POST', { token: tokenReset, password: document.getElementById('reset-password').value });
    tokenReset = null;
    history.replaceState(null, '', '/');
    document.getElementById('reset-password').value = '';
    await api('/api/cliente/logout', 'POST').catch(() => {});
    mostraFormAccesso('login');
    toast(t('password_cambiata'));
  } catch (err) {
    mostraErrore('errore-accesso', testoErrore(err));
  }
});

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault(); // non ricaricare la pagina
  try {
    await api('/api/cliente/login', 'POST', {
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value
    });
    mostraErrore('errore-accesso', '');
    avvia();
  } catch (err) {
    mostraErrore('errore-accesso', testoErrore(err));
  }
});

document.getElementById('form-registrazione').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/cliente/registrazione', 'POST', {
      first_name: document.getElementById('reg-nome').value,
      last_name: document.getElementById('reg-cognome').value,
      email: document.getElementById('reg-email').value,
      password: document.getElementById('reg-password').value,
      privacy: document.getElementById('reg-privacy').checked,
      lang: lingua
    });
    mostraErrore('errore-accesso', '');
    avvia();
  } catch (err) {
    mostraErrore('errore-accesso', testoErrore(err));
  }
});

// ---- PROFILO ----
document.getElementById('btn-profilo').addEventListener('click', () => {
  mostraSezione('sezione-profilo');
  caricaProfilo();
});
document.getElementById('btn-indietro').addEventListener('click', () => avvia());

async function caricaProfilo() {
  const dati = await api('/api/cliente/profilo');
  document.getElementById('prof-nome').value = dati.cliente.first_name;
  document.getElementById('prof-cognome').value = dati.cliente.last_name;
  document.getElementById('prof-email').value = dati.cliente.email;
  document.getElementById('prof-dal').textContent = `${t('cliente_dal')} ${dataBreve(dati.cliente.created_at)}`;
  const box = document.getElementById('prof-visite');
  if (!dati.visite.length) { box.innerHTML = `<h3>${t('mie_visite')}</h3>` + htmlVuoto(`${icona('utensils')}`, t('nessuna_visita')); return; }
  box.innerHTML = `<h3>${t('mie_visite')}</h3><table><thead><tr><th>${t('data')}</th><th>${t('tavolo')}</th>
      <th class="num">${t('piatti')}</th><th class="num">${t('speso')}</th></tr></thead><tbody>
    ${dati.visite.map((v) => `<tr><td>${dataBreve(v.opened_at)}${v.status !== 'chiusa' ? ` <span class="caratteristica">${t('in_corso')}</span>` : ''}</td>
      <td>${v.tavolo}</td><td class="num">${v.piatti}</td><td class="num">${euro(v.speso)}</td></tr>`).join('')}
    </tbody></table>`;
}
// "2026-12-13 20:31:00" -> "13/12/2026"
function dataBreve(d) {
  return d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
}

document.getElementById('form-profilo').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/cliente/profilo', 'PATCH', {
      first_name: document.getElementById('prof-nome').value,
      last_name: document.getElementById('prof-cognome').value
    });
    cliente.first_name = document.getElementById('prof-nome').value.trim();
    document.querySelectorAll('.nome-cliente').forEach((el) => { el.textContent = cliente.first_name; });
    toast(t('profilo_salvato'));
  } catch (err) { toast(testoErrore(err), 'errore'); }
});

document.getElementById('form-password').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/cliente/password', 'PATCH', {
      current: document.getElementById('prof-attuale').value,
      password: document.getElementById('prof-nuova').value
    });
    e.target.reset();
    toast(t('password_aggiornata'));
  } catch (err) { toast(testoErrore(err), 'errore'); }
});

document.getElementById('btn-esci').addEventListener('click', async () => {
  await api('/api/cliente/logout', 'POST');
  cliente = null; tavolo = null; carrello = [];
  mostraSezione('sezione-accesso');
});

// ------------------------------------------------------------
// CODICE TAVOLO
// ------------------------------------------------------------
document.getElementById('form-codice').addEventListener('submit', async (e) => {
  e.preventDefault();
  // Togliamo spazi e trattini che si possono scrivere per sbaglio
  const codice = document.getElementById('codice').value.replace(/[\s-]/g, '').toUpperCase();
  if (codice.length !== 6) {
    return mostraErrore('errore-codice', t('codice_6').replace('{n}', codice.length));
  }
  try {
    const r = await api('/api/cliente/tavolo', 'POST', { code: codice });
    tavolo = r.tavolo;
    mostraErrore('errore-codice', '');
    mostraSezione('sezione-tavolo');
    caricaTavolo();
  } catch (err) {
    mostraErrore('errore-codice', testoErrore(err));
  }
});

// ------------------------------------------------------------
// TAVOLO: stato, menù, mio ordine, pre-conto
// ------------------------------------------------------------
async function caricaTavolo() {
  // Ricarichiamo lo stato del tavolo (la cassa può abilitare/disabilitare gli ordini)
  const dati = await api('/api/cliente/me');
  tavolo = dati.tavolo;
  if (!tavolo) { carrello = []; return mostraSezione('sezione-codice'); }

  document.getElementById('numero-tavolo').textContent = tavolo.table_number;
  const box = document.getElementById('stato-tavolo');
  // Avviso chiaro sullo stato del tavolo (specifiche v3, par. 9): se il tavolo non è
  // abilitato il cliente vede un messaggio di attesa e il pulsante "Aggiungi" è disattivato
  if (tavolo.status !== 'aperta') {
    box.className = 'avviso info';
    box.innerHTML = `${icona('credit-card')} ` + t('in_pagamento');
  } else if (tavolo.orders_enabled) {
    box.className = 'avviso ok';
    box.innerHTML = `${icona('circle-dot')} ` + t('ordini_aperti');
  } else {
    box.className = 'avviso attesa';
    box.innerHTML = `<strong>${icona('hourglass')} ${t('ordini_chiusi')}</strong><br><span class="piccolo">${t('attesa_testo')}</span>`;
  }

  await aggiornaRichieste();
  if (schedaAttiva === 'menu') await mostraMenu();
  if (schedaAttiva === 'mio-ordine') await mostraMioOrdine();
  if (schedaAttiva === 'preconto') await mostraPreconto();
  aggiornaCarrello();
}

// ---- CHIAMA IL CAMERIERE / CHIEDI IL CONTO ----
// Se c'è già una richiesta aperta il pulsante diventa "✓ Richiesta inviata"
async function aggiornaRichieste() {
  const aperte = await api('/api/cliente/richieste').catch(() => []);
  document.querySelectorAll('[data-richiesta]').forEach((btn) => {
    const tipo = btn.dataset.richiesta;
    const inviata = aperte.some((r) => r.kind === tipo);
    btn.disabled = inviata;
    btn.innerHTML = inviata
      ? `${icona('check')} ${t('richiesta_inviata')}`
      : (tipo === 'conto' ? `${icona('credit-card')} ${t('chiedi_conto')}` : `${icona('hand')} ${t('chiama_cameriere')}`);
  });
}
document.querySelectorAll('[data-richiesta]').forEach((btn) => btn.addEventListener('click', async () => {
  try {
    const r = await api('/api/cliente/richieste', 'POST', { kind: btn.dataset.richiesta });
    toast(r.gia_inviata ? t('gia_inviata') : t(btn.dataset.richiesta === 'conto' ? 'conto_arriva' : 'cameriere_arriva'));
  } catch (err) { toast(testoErrore(err), 'errore'); }
  aggiornaRichieste();
}));

function puoOrdinare() {
  return tavolo && tavolo.status === 'aperta' && tavolo.orders_enabled;
}

document.querySelectorAll('[data-scheda]').forEach((btn) => {
  btn.addEventListener('click', () => {
    schedaAttiva = btn.dataset.scheda;
    document.querySelectorAll('[data-scheda]').forEach((b) => b.classList.toggle('attiva', b === btn));
    ['menu', 'mio-ordine', 'preconto'].forEach((s) => {
      const scheda = document.getElementById('scheda-' + s);
      scheda.classList.toggle('nascosto', s !== schedaAttiva);
      if (s === schedaAttiva && !scheda.innerHTML.trim()) scheda.innerHTML = htmlCaricamento(t('caricamento'));
    });
    caricaTavolo();
  });
});

// ---- MENÙ ----
const ICONE_REPARTO = { pizzeria: `${icona('pizza')}`, ristorante: `${icona('soup')}`, bar: `${icona('wine')}` };

async function mostraMenu() {
  menu = await api('/api/cliente/menu?lang=' + lingua);
  // Se un piatto nel carrello è appena finito (la cassa l'ha segnato "esaurito") lo togliamo
  carrello = carrello.filter((c) => {
    const p = trovaProdotto(c.product_id);
    if (p && !p.available) { toast(`${p.name} ${t('tolto_esaurito')}`, 'avviso'); return false; }
    return true;
  });
  const contenitore = document.getElementById('scheda-menu');
  // Ricerca e filtri si disegnano una volta sola (così chi scrive non perde il cursore);
  // ad ogni ricerca si ridisegna solo l'elenco dei piatti
  if (!document.getElementById('menu-lista') || linguaControlli !== lingua) {
    contenitore.innerHTML = htmlControlliMenu() + '<div id="menu-lista"></div>';
    linguaControlli = lingua;
    collegaControlliMenu(contenitore);
  }
  disegnaProdotti();
}

function htmlControlliMenu() {
  // Pulsanti filtro: tutti / senza glutine / piccanti
  const filtri = [['tutti', t('filtro_tutti')], ['senza_glutine', `${icona('wheat')} ` + t('senza_glutine')], ['piccante', `${icona('flame-kindling')} ` + t('piccante')]];
  // Informativa sugli allergeni (Reg. UE 1169/2011), apribile sopra il menù
  return `<details class="info-allergeni carta">
      <summary>${icona('triangle-alert')} ${t('allergeni_titolo')}</summary>
      <p>${t('allergeni_intro')}</p>
      <ul><li>${icona('sprout')} ${t('allergeni_vegano')}</li><li>${icona('clipboard-list')} ${t('allergeni_elenco')}</li>
        <li>${icona('factory')} ${t('allergeni_tracce')}</li><li>${icona('wheat')} ${t('allergeni_glutine')}</li></ul>
      <p><strong>${icona('hand')} ${t('allergeni_chiedi')}</strong></p>
    </details>
    <div class="carta ricerca-menu">
      <input type="search" id="cerca-menu" placeholder="${t('cerca_piatto')}" aria-label="${t('cerca_piatto')}" value="${esc(cercaMenu)}">
      <div class="schede" aria-label="${t('filtra')}">
        ${filtri.map(([v, n]) => `<button class="piccolo ${filtroMenu === v ? 'attiva' : ''}" data-filtro="${v}" aria-pressed="${filtroMenu === v}">${n}</button>`).join('')}
      </div>
      <div class="piccolo tenue">${t('escludi_allergeni')}</div>
      <div class="chips-allergeni">
        ${ALLERGENI.map((a) => `<button class="chip ${allergeniEsclusi.includes(a) ? 'attiva' : ''}" data-escludi="${a}" aria-pressed="${allergeniEsclusi.includes(a)}">${t('all_' + a)}</button>`).join('')}
      </div>
    </div>`;
}

function collegaControlliMenu(contenitore) {
  contenitore.querySelector('#cerca-menu').addEventListener('input', (e) => { cercaMenu = e.target.value; disegnaProdotti(); });
  contenitore.querySelectorAll('[data-filtro]').forEach((btn) => btn.addEventListener('click', () => {
    filtroMenu = btn.dataset.filtro;
    contenitore.querySelectorAll('[data-filtro]').forEach((b) => {
      b.classList.toggle('attiva', b === btn); b.setAttribute('aria-pressed', b === btn);
    });
    disegnaProdotti();
  }));
  contenitore.querySelectorAll('[data-escludi]').forEach((btn) => btn.addEventListener('click', () => {
    const a = btn.dataset.escludi;
    allergeniEsclusi = allergeniEsclusi.includes(a) ? allergeniEsclusi.filter((x) => x !== a) : [...allergeniEsclusi, a];
    btn.classList.toggle('attiva', allergeniEsclusi.includes(a));
    btn.setAttribute('aria-pressed', allergeniEsclusi.includes(a));
    disegnaProdotti();
  }));
}

// Toglie maiuscole e accenti, così "liquirizia" trova anche "Liquirìzia"
function normalizza(testo) {
  return String(testo || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Il piatto passa tutti i filtri scelti?
function piattoVisibile(p) {
  if (filtroMenu === 'senza_glutine' && !p.gluten_free) return false;
  if (filtroMenu === 'piccante' && !p.spicy) return false;
  const allergeni = p.allergens ? p.allergens.split(',') : [];
  if (allergeni.some((a) => allergeniEsclusi.includes(a))) return false;
  const cerca = normalizza(cercaMenu.trim());
  return !cerca || normalizza(p.name + ' ' + p.description).includes(cerca);
}

function disegnaProdotti() {
  let html = '';
  let mostrati = 0;
  for (const reparto of menu) {
    const prodotti = reparto.prodotti.filter(piattoVisibile);
    if (!prodotti.length) continue;
    mostrati += prodotti.length;
    html += `<h2>${ICONE_REPARTO[reparto.code] || ''} ${esc(reparto.name)}</h2><div class="griglia">`;
    for (const p of prodotti) {
      const caratteristiche =
        (p.gluten_free ? `<span class="caratteristica">${icona('wheat')} ${t('senza_glutine')}</span> ` : '') +
        (p.spicy ? `<span class="caratteristica">${icona('flame-kindling')} ${t('piccante')}</span>` : '');
      // Prodotto esaurito: resta visibile ma in grigio e non si può aggiungere
      const esaurito = !p.available;
      html += `
        <article class="carta prodotto ${esaurito ? 'esaurito' : ''}">
          ${esaurito ? `<span class="badge-esaurito">${t('esaurito')}</span>` : ''}
          ${p.image ? `<img class="foto-piatto" src="/${esc(p.image)}" alt="" loading="lazy">`
            : `<div class="foto-piatto segnaposto" aria-hidden="true">${ICONE_REPARTO[reparto.code] || `${icona('utensils')}`}</div>`}
          <h3 style="margin:0">${esc(p.name)}</h3>
          ${caratteristiche ? `<div>${caratteristiche}</div>` : ''}
          <div class="descrizione">${esc(p.description)}</div>
          <div class="allergeni">${p.allergens
            ? `<span class="tenue">${icona('triangle-alert')} ${t('contiene')}:</span> ${p.allergens.split(',').map((a) => `<span class="allergene">${t('all_' + a)}</span>`).join(' ')}`
            : `${icona('check')} ${t('nessun_allergene')}`}</div>
          <div class="riga">
            <span class="prezzo">${euro(p.price)}</span>
            <span class="spazio"></span>
            ${esaurito
              ? `<button class="piccolo" disabled>${t('esaurito')}</button>`
              : `<button class="piccolo" data-aggiungi="${p.id}" ${puoOrdinare() ? '' : 'disabled'}>+ ${t('aggiungi')}</button>`}
          </div>
        </article>`;
    }
    html += '</div>';
  }
  const filtriAttivi = cercaMenu.trim() || filtroMenu !== 'tutti' || allergeniEsclusi.length;
  if (filtriAttivi) {
    html = `<p class="riga piccolo tenue" style="margin-top:0.8rem">${mostrati} ${t('piatti_trovati')}
      <button class="link" data-togli-filtri>${t('togli_filtri')}</button></p>` + html;
  }
  if (!mostrati) html += htmlVuoto(`${icona('search')}`, t('nessun_piatto_filtro'));
  const lista = document.getElementById('menu-lista');
  lista.innerHTML = html;
  lista.querySelectorAll('[data-aggiungi]').forEach((btn) => {
    btn.addEventListener('click', () => aggiungiAlCarrello(Number(btn.dataset.aggiungi)));
  });
  const togli = lista.querySelector('[data-togli-filtri]');
  if (togli) togli.addEventListener('click', () => {
    cercaMenu = ''; filtroMenu = 'tutti'; allergeniEsclusi = [];
    linguaControlli = null; // ridisegna anche ricerca e filtri, svuotati
    mostraMenu();
  });
}

// ---- CARRELLO ----
function trovaProdotto(id) {
  for (const r of menu) for (const p of r.prodotti) if (p.id === id) return p;
  return null;
}

function aggiungiAlCarrello(id) {
  const p = trovaProdotto(id);
  const esistente = carrello.find((c) => c.product_id === id);
  if (esistente) esistente.quantity++;
  else carrello.push({ product_id: id, quantity: 1, note: '' });
  toast('+1 ' + p.name, 'info');
  aggiornaCarrello();
}

function aggiornaCarrello() {
  const box = document.getElementById('carrello');
  const visibile = !document.getElementById('sezione-tavolo').classList.contains('nascosto') && schedaAttiva === 'menu' && puoOrdinare();
  box.classList.toggle('nascosto', !visibile);
  if (!visibile) return;

  let totale = 0;
  let html = '';
  carrello.forEach((c, i) => {
    const p = trovaProdotto(c.product_id);
    if (!p) return;
    totale += p.price * c.quantity;
    html += `<div class="riga" style="margin-top:0.4rem">
        <input type="number" class="qta" min="0" max="20" value="${c.quantity}" data-qta="${i}" aria-label="${t('qta')}">
        <span>${esc(p.name)}</span>
        <input placeholder="${t('nota')}" value="${esc(c.note)}" data-nota="${i}" maxlength="150" style="max-width:220px">
        <span class="spazio"></span><span>${euro(p.price * c.quantity)}</span>
      </div>`;
  });
  if (carrello.length) html += `<p class="tenue piccolo" style="margin:0.4rem 0 0">${icona('triangle-alert')} ${t('nota_allergie')}</p>`;
  document.getElementById('carrello-righe').innerHTML = html;
  document.getElementById('carrello-riepilogo').textContent = carrello.length ? `${t('totale')}: ${euro(totale)}` : t('carrello_vuoto');
  document.getElementById('btn-invia').disabled = carrello.length === 0;

  document.querySelectorAll('[data-qta]').forEach((input) => input.addEventListener('change', () => {
    const i = Number(input.dataset.qta);
    const q = parseInt(input.value, 10) || 0;
    if (q <= 0) carrello.splice(i, 1); else carrello[i].quantity = Math.min(q, 20);
    aggiornaCarrello();
  }));
  document.querySelectorAll('[data-nota]').forEach((input) => input.addEventListener('input', () => {
    carrello[Number(input.dataset.nota)].note = input.value;
  }));
}

document.getElementById('btn-svuota').addEventListener('click', async () => {
  if (!(await conferma({ titolo: t('conferma_svuota'), ok: t('svuota'), annulla: t('no') }))) return;
  carrello = [];
  aggiornaCarrello();
});

document.getElementById('btn-invia').addEventListener('click', async () => {
  try {
    await api('/api/cliente/ordini', 'POST', { items: carrello });
    carrello = [];
    toast(t('ordine_inviato'));
    aggiornaCarrello();
  } catch (err) {
    toast(testoErrore(err), 'errore');
    caricaTavolo();
  }
});

// ---- IL MIO ORDINE ----
function etichettaStato(stato) {
  return `<span class="stato stato-${stato}">${ICONE_STATO[stato]} ${t('st_' + stato)}</span>`;
}

async function mostraMioOrdine() {
  const dati = await api('/api/cliente/riepilogo?lang=' + lingua);
  const box = document.getElementById('scheda-mio-ordine');
  if (!dati.righe.length) { box.innerHTML = htmlVuoto(`${icona('utensils')}`, t('nessun_ordine'), t('nessun_ordine_aiuto')); return; }

  let html = `<div class="riga"><h2 style="margin:0">${t('mio_ordine')}</h2><span class="etichetta-non-fiscale">${icona('receipt')} ${t('non_fiscale')}</span></div><table><thead><tr>
      <th>${t('prodotto')}</th><th>${t('qta')}</th><th class="col-stato">${t('stato')}</th><th class="num">${t('importo')}</th>
    </tr></thead><tbody>`;
  for (const r of dati.righe) {
    const modificabile = dati.modificabile && r.status === 'ricevuto';
    const quantita = modificabile
      ? `<input type="number" class="qta" min="1" max="20" value="${r.quantity}" id="q-${r.id}" aria-label="${t('qta')}">`
      : r.quantity;
    const azioni = modificabile
      ? `<button class="piccolo secondario" data-salva="${r.id}">${t('modifica')}</button>
         <button class="piccolo pericolo" data-annulla="${r.id}">${t('annulla')}</button>`
      : (r.status === 'in_preparazione' || r.status === 'pronto' ? `<span class="tenue piccolo">${icona('lock')} ${t('bloccata')}</span>` : '');
    // "Riordina": rimette lo stesso piatto nel carrello (se è ancora disponibile)
    const riordina = r.status !== 'annullato' && r.product_id && r.disponibile && puoOrdinare()
      ? `<button class="piccolo secondario" data-riordina="${r.product_id}">${icona('rotate-ccw')} ${t('riordina')}</button>` : '';
    // Valutazione da 1 a 5 stelle, solo per i piatti già consegnati
    const stelle = r.status === 'consegnato'
      ? `<div class="stelle" role="group" aria-label="${t('valuta')}"><span class="tenue piccolo">${t('valuta')}</span>
          <span class="gruppo-stelle">${[1, 2, 3, 4, 5].map((n) => `<button class="stella ${r.stelle >= n ? 'piena' : ''}" data-voto="${n}" data-riga="${r.id}"
             aria-label="${n} ${t('stelle')}" aria-pressed="${r.stelle === n}">${r.stelle >= n ? '★' : '☆'}</button>`).join('')}</span></div>` : '';
    // Riga "Ricevuto": si possono cambiare quantità e nota (scenario A delle specifiche v3)
    const nota = modificabile
      ? `<br><input class="nota-riga" id="n-${r.id}" maxlength="200" value="${esc(r.note || '')}" placeholder="${t('nota_riga')}" aria-label="${t('nota_riga')}">`
      : (r.note ? `<br><small class="tenue">${esc(r.note)}</small>` : '');
    html += `<tr>
        <td>${esc(r.name_tradotto || r.product_name)}<div class="stato-mobile">${etichettaStato(r.status)}</div>${nota}${azioni || riordina ? `<div class="riga azioni-riga">${azioni}${riordina}</div>` : ''}${stelle}</td>
        <td>${quantita}</td>
        <td class="col-stato">${etichettaStato(r.status)}</td>
        <td class="num">${r.status === 'annullato' ? '-' : euro(r.unit_price * r.quantity)}</td>
      </tr>`;
  }
  html += `</tbody><tfoot><tr><th colspan="2">${t('mio_totale')}</th><th class="col-stato"></th><th class="num">${euro(dati.totale)}</th></tr></tfoot></table>`;
  box.innerHTML = html;

  box.querySelectorAll('[data-salva]').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      await api('/api/cliente/righe/' + btn.dataset.salva, 'PATCH', {
        quantity: document.getElementById('q-' + btn.dataset.salva).value,
        note: document.getElementById('n-' + btn.dataset.salva).value
      });
      toast(t('aggiornato'));
    } catch (err) { toast(testoErrore(err), 'errore'); }
    mostraMioOrdine();
  }));
  box.querySelectorAll('[data-riordina]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!menu.length) menu = await api('/api/cliente/menu?lang=' + lingua);
    const p = trovaProdotto(Number(btn.dataset.riordina));
    if (!p || !p.available) return toast(testoErrore({ codice: 'PRODOTTO_NON_DISPONIBILE' }), 'errore');
    aggiungiAlCarrello(p.id);
    document.querySelector('[data-scheda="menu"]').click(); // passa al menù, dove c'è il carrello
  }));
  box.querySelectorAll('[data-voto]').forEach((btn) => btn.addEventListener('click', async () => {
    try {
      await api('/api/cliente/valutazioni', 'POST', { order_item_id: btn.dataset.riga, stars: btn.dataset.voto });
      toast(t('grazie_voto'));
    } catch (err) { toast(testoErrore(err), 'errore'); }
    mostraMioOrdine();
  }));
  box.querySelectorAll('[data-annulla]').forEach((btn) => btn.addEventListener('click', async () => {
    if (!(await conferma({ titolo: t('conferma_annullo'), ok: t('si_annulla'), annulla: t('no'), pericolo: true }))) return;
    try {
      await api('/api/cliente/righe/' + btn.dataset.annulla, 'DELETE');
      toast(t('aggiornato'));
    } catch (err) { toast(testoErrore(err), 'errore'); }
    mostraMioOrdine();
  }));
}

// ---- PRE-CONTO DEL TAVOLO (senza nomi degli altri clienti) ----
async function mostraPreconto() {
  const dati = await api('/api/cliente/preconto?lang=' + lingua);
  if (!dati.righe.length) {
    document.getElementById('scheda-preconto').innerHTML = htmlVuoto(`${icona('receipt')}`, t('preconto_vuoto'), t('nessun_ordine_aiuto'));
    return;
  }
  let html = `<div class="riga"><h2 style="margin:0">${t('preconto')} · ${t('tavolo')} ${dati.table_number || ''}</h2>
    <span class="etichetta-non-fiscale">${icona('receipt')} ${t('non_fiscale')}</span></div>
    <table><thead><tr><th>${t('qta')}</th><th>${t('prodotto')}</th><th class="num">${t('importo')}</th></tr></thead><tbody>`;
  for (const r of dati.righe) {
    html += `<tr><td>${r.quantita}</td><td>${esc(r.nome)}</td><td class="num">${euro(r.importo)}</td></tr>`;
  }
  html += `</tbody><tfoot><tr><th colspan="2">${t('totale')}</th><th class="num">${euro(dati.totale)}</th></tr></tfoot></table>
    <p class="tenue piccolo">${t('preconto_nota')}</p>`;
  document.getElementById('scheda-preconto').innerHTML = html;
}

// ------------------------------------------------------------
// LINGUA E TEMA
// ------------------------------------------------------------
document.getElementById('lingua').addEventListener('change', (e) => {
  lingua = e.target.value;
  localStorage.setItem('linfa-lingua', lingua);
  traduciPagina();
  if (cliente) api('/api/cliente/lingua', 'PATCH', { lang: lingua }).catch(() => {});
  if (tavolo) caricaTavolo();
});

inizializzaTema('linfa-tema-cliente', document.getElementById('btn-tema'), (tema) => {
  if (cliente) api('/api/cliente/tema', 'PATCH', { tema }).catch(() => {});
});
traduciPagina();
avvia();

// Aggiorna da solo stati e conto ogni 15 secondi (solo se non si sta scrivendo nel carrello)
setInterval(() => {
  const staScrivendo = document.activeElement && document.activeElement.tagName === 'INPUT';
  const alTavolo = !document.getElementById('sezione-tavolo').classList.contains('nascosto');
  if (tavolo && alTavolo && !staScrivendo && schedaAttiva !== 'menu') caricaTavolo();
}, 15000);
