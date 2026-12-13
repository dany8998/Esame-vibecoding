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

// Codice del tavolo arrivato dal QR code (es. http://.../?t=ABC123)
const codiceDaQR = new URLSearchParams(location.search).get('t');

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
  document.getElementById('lingua').value = lingua;
}

// Mostra una sola delle tre sezioni principali
function mostraSezione(id) {
  ['sezione-accesso', 'sezione-codice', 'sezione-tavolo'].forEach((s) => {
    document.getElementById(s).classList.toggle('nascosto', s !== id);
  });
  document.getElementById('btn-esci').classList.toggle('nascosto', id === 'sezione-accesso');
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
document.querySelectorAll('[data-scheda-accesso]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-scheda-accesso]').forEach((b) => b.classList.toggle('attiva', b === btn));
    document.getElementById('form-login').classList.toggle('nascosto', btn.dataset.schedaAccesso !== 'login');
    document.getElementById('form-registrazione').classList.toggle('nascosto', btn.dataset.schedaAccesso !== 'registrazione');
    mostraErrore('errore-accesso', '');
  });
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
    box.textContent = '💳 ' + t('in_pagamento');
  } else if (tavolo.orders_enabled) {
    box.className = 'avviso ok';
    box.textContent = '🟢 ' + t('ordini_aperti');
  } else {
    box.className = 'avviso attesa';
    box.innerHTML = `<strong>⏳ ${t('ordini_chiusi')}</strong><br><span class="piccolo">${t('attesa_testo')}</span>`;
  }

  if (schedaAttiva === 'menu') await mostraMenu();
  if (schedaAttiva === 'mio-ordine') await mostraMioOrdine();
  if (schedaAttiva === 'preconto') await mostraPreconto();
  aggiornaCarrello();
}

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
async function mostraMenu() {
  menu = await api('/api/cliente/menu?lang=' + lingua);
  const icone = { pizzeria: '🍕', ristorante: '🍝', bar: '🍹' };
  // Pulsanti filtro: tutti / senza glutine / piccanti
  const filtri = [['tutti', t('filtro_tutti')], ['senza_glutine', '🌾 ' + t('senza_glutine')], ['piccante', '🌶️ ' + t('piccante')]];
  // Informativa sugli allergeni (Reg. UE 1169/2011), apribile sopra il menù
  let html = `<details class="info-allergeni carta">
      <summary>⚠️ ${t('allergeni_titolo')}</summary>
      <p>${t('allergeni_intro')}</p>
      <ul><li>🌱 ${t('allergeni_vegano')}</li><li>📋 ${t('allergeni_elenco')}</li>
        <li>🏭 ${t('allergeni_tracce')}</li><li>🌾 ${t('allergeni_glutine')}</li></ul>
      <p><strong>🙋 ${t('allergeni_chiedi')}</strong></p>
    </details>
    <div class="schede" aria-label="${t('filtra')}">
    ${filtri.map(([v, n]) => `<button class="piccolo ${filtroMenu === v ? 'attiva' : ''}" data-filtro="${v}" aria-pressed="${filtroMenu === v}">${n}</button>`).join('')}</div>`;
  let mostrati = 0;
  for (const reparto of menu) {
    const prodotti = reparto.prodotti.filter((p) =>
      filtroMenu === 'tutti' || (filtroMenu === 'senza_glutine' && p.gluten_free) || (filtroMenu === 'piccante' && p.spicy));
    if (!prodotti.length) continue;
    mostrati += prodotti.length;
    html += `<h2>${icone[reparto.code] || ''} ${esc(reparto.name)}</h2><div class="griglia">`;
    for (const p of prodotti) {
      const caratteristiche =
        (p.gluten_free ? `<span class="caratteristica">🌾 ${t('senza_glutine')}</span> ` : '') +
        (p.spicy ? `<span class="caratteristica">🌶️ ${t('piccante')}</span>` : '');
      html += `
        <article class="carta prodotto">
          ${p.image ? `<img class="foto-piatto" src="/${esc(p.image)}" alt="" loading="lazy">`
            : `<div class="foto-piatto segnaposto" aria-hidden="true">${icone[reparto.code] || '🍽️'}</div>`}
          <h3 style="margin:0">${esc(p.name)}</h3>
          ${caratteristiche ? `<div>${caratteristiche}</div>` : ''}
          <div class="descrizione">${esc(p.description)}</div>
          <div class="allergeni">${p.allergens
            ? `<span class="tenue">⚠️ ${t('contiene')}:</span> ${p.allergens.split(',').map((a) => `<span class="allergene">${t('all_' + a)}</span>`).join(' ')}`
            : `✓ ${t('nessun_allergene')}`}</div>
          <div class="riga">
            <span class="prezzo">${euro(p.price)}</span>
            <span class="spazio"></span>
            <button class="piccolo" data-aggiungi="${p.id}" ${puoOrdinare() ? '' : 'disabled'}>+ ${t('aggiungi')}</button>
          </div>
        </article>`;
    }
    html += '</div>';
  }
  if (!mostrati) html += htmlVuoto('🔍', t('nessun_piatto_filtro'));
  const contenitore = document.getElementById('scheda-menu');
  contenitore.innerHTML = html;
  contenitore.querySelectorAll('[data-filtro]').forEach((btn) => {
    btn.addEventListener('click', () => { filtroMenu = btn.dataset.filtro; mostraMenu(); });
  });
  contenitore.querySelectorAll('[data-aggiungi]').forEach((btn) => {
    btn.addEventListener('click', () => aggiungiAlCarrello(Number(btn.dataset.aggiungi)));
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
  if (carrello.length) html += `<p class="tenue piccolo" style="margin:0.4rem 0 0">⚠️ ${t('nota_allergie')}</p>`;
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
  if (!dati.righe.length) { box.innerHTML = htmlVuoto('🍽️', t('nessun_ordine'), t('nessun_ordine_aiuto')); return; }

  let html = `<div class="riga"><h2 style="margin:0">${t('mio_ordine')}</h2><span class="etichetta-non-fiscale">🧾 ${t('non_fiscale')}</span></div><table><thead><tr>
      <th>${t('prodotto')}</th><th>${t('qta')}</th><th>${t('stato')}</th><th class="num">${t('importo')}</th>
    </tr></thead><tbody>`;
  for (const r of dati.righe) {
    const modificabile = dati.modificabile && r.status === 'ricevuto';
    const quantita = modificabile
      ? `<input type="number" class="qta" min="1" max="20" value="${r.quantity}" id="q-${r.id}" aria-label="${t('qta')}">`
      : r.quantity;
    const azioni = modificabile
      ? `<button class="piccolo secondario" data-salva="${r.id}">${t('modifica')}</button>
         <button class="piccolo pericolo" data-annulla="${r.id}">${t('annulla')}</button>`
      : (r.status === 'ricevuto' || r.status === 'annullato' ? '' : `<span class="tenue piccolo">🔒 ${t('bloccata')}</span>`);
    // Riga "Ricevuto": si possono cambiare quantità e nota (scenario A delle specifiche v3)
    const nota = modificabile
      ? `<br><input class="nota-riga" id="n-${r.id}" maxlength="200" value="${esc(r.note || '')}" placeholder="${t('nota_riga')}" aria-label="${t('nota_riga')}">`
      : (r.note ? `<br><small class="tenue">${esc(r.note)}</small>` : '');
    html += `<tr>
        <td>${esc(r.name_tradotto || r.product_name)}${nota}${azioni ? `<div class="riga azioni-riga">${azioni}</div>` : ''}</td>
        <td>${quantita}</td>
        <td>${etichettaStato(r.status)}</td>
        <td class="num">${r.status === 'annullato' ? '-' : euro(r.unit_price * r.quantity)}</td>
      </tr>`;
  }
  html += `</tbody><tfoot><tr><th colspan="3">${t('mio_totale')}</th><th class="num">${euro(dati.totale)}</th></tr></tfoot></table>`;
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
    document.getElementById('scheda-preconto').innerHTML = htmlVuoto('🧾', t('preconto_vuoto'), t('nessun_ordine_aiuto'));
    return;
  }
  let html = `<div class="riga"><h2 style="margin:0">${t('preconto')} · ${t('tavolo')} ${dati.table_number || ''}</h2>
    <span class="etichetta-non-fiscale">🧾 ${t('non_fiscale')}</span></div>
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
  if (tavolo && !staScrivendo && schedaAttiva !== 'menu') caricaTavolo();
}, 15000);
