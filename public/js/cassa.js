// =============================================================
// GESTIONALE / CASSA (super-user)
// Ogni "scheda" ha una funzione che disegna il suo contenuto.
// =============================================================

const contenuto = document.getElementById('contenuto');
let schedaAttiva = 'tavoli';
let sessioneAperta = null;  // id della sessione mostrata nel dettaglio tavolo
let repartoComande = '';    // filtro reparto nella scheda comande
let tavoloComande = '';     // filtro tavolo nella scheda comande ('' = vista globale)
let tavoloCorrente = null;  // numero del tavolo aperto nel dettaglio (per la barra in alto)

const NOMI_STATO = { ricevuto: 'Ricevuto', in_preparazione: 'In preparazione', pronto: 'Pronto', consegnato: 'Consegnato', annullato: 'Annullato' };
const PROSSIMO = { ricevuto: 'in_preparazione', in_preparazione: 'pronto', pronto: 'consegnato' };
const AZIONE = { ricevuto: `${icona('flame')} Avvia`, in_preparazione: `${icona('circle-check')} Pronto`, pronto: `${icona('utensils')} Consegnato` };

function etichettaStato(stato) {
  return `<span class="stato stato-${stato}">${ICONE_STATO[stato]} ${NOMI_STATO[stato]}</span>`;
}

// Esito della stampa della comanda di una riga (etichetta + icona)
const ESITO_STAMPA = { in_coda: `${icona('hourglass')} In coda`, stampato: `${icona('circle-check')} Stampata`, errore: `${icona('circle-x')} Errore stampa` };
function etichettaStampa(esito) {
  return `<span class="esito-stampa">${ESITO_STAMPA[esito] || '—'}</span>`;
}

// ------------------------------------------------------------
// BARRA DI STATO IN ALTO (specifiche v3, par. 8)
// Rete, stampanti e registratore telematico sempre visibili, più il tavolo
// selezionato e il ritorno rapido alla mappa. Se una stampa va in errore
// compare un avviso con "Ristampa" e "Verifica coda".
// ------------------------------------------------------------
function impostaIndicatore(id, ok, testo, attenzione = false) {
  const el = document.getElementById(id);
  el.className = 'indicatore' + (ok ? (attenzione ? ' attenzione' : '') : ' ko');
  el.innerHTML = testo; // il testo contiene un'icona SVG (vedi icona() in comune.js)
}

async function aggiornaBarraStato() {
  document.getElementById('tavolo-corrente').innerHTML =
    schedaAttiva === 'tavoli' && sessioneAperta && tavoloCorrente ? `${icona('armchair')} Tavolo ${tavoloCorrente}` : '';
  document.getElementById('btn-mappa').classList.toggle('nascosto', !(schedaAttiva === 'tavoli' && sessioneAperta)); // solo nel dettaglio di un tavolo
  let st;
  try {
    st = await api('/api/cassa/stato');
  } catch (err) {
    if (err.status === 401) return;
    impostaIndicatore('ind-rete', false, `${icona('globe')} Rete: server non raggiungibile`);
    return;
  }
  impostaIndicatore('ind-rete', navigator.onLine, navigator.onLine ? `${icona('globe')} Rete OK` : `${icona('globe')} Rete assente`);
  const offline = st.stampanti.filter((p) => !p.online).map((p) => p.reparto);
  const errori = st.errori.length;
  impostaIndicatore('ind-stampanti', !offline.length && !errori,
    offline.length ? `${icona('printer')} Offline: ${offline.join(', ')}` : errori ? `${icona('printer')} ${errori} errori di stampa` : `${icona('printer')} Stampanti OK${st.in_coda ? ` · ${st.in_coda} in coda` : ''}`,
    st.in_coda > 0);
  impostaIndicatore('ind-rt', st.rt_online, st.rt_online ? `${icona('calculator')} RT online` : `${icona('calculator')} RT offline`);

  const box = document.getElementById('avviso-stampa');
  box.classList.toggle('nascosto', errori === 0);
  if (errori) {
    box.innerHTML = `<strong>${icona('circle-x')} Errore di stampa:</strong> ${st.errori.map((e) =>
      `${esc(e.reparto)} (${e.kind} #${e.ticket_id})`).join(', ')} non ${errori === 1 ? 'è stato stampato' : 'sono stati stampati'}.
      Controlla che la stampante sia accesa, poi:
      <span class="riga" style="margin-top:0.4rem">
        <button class="piccolo" id="btn-ristampa-errori">${icona('refresh-cw')} Ristampa</button>
        <button class="piccolo secondario" id="btn-verifica-coda">${icona('search')} Verifica coda</button></span>`;
    document.getElementById('btn-ristampa-errori').onclick = () => prova(async () => {
      for (const e of st.errori) await api(`/api/cassa/stampa/${e.id}/ristampa`, 'POST');
      toast('Ticket rimessi in coda di stampa');
    });
    document.getElementById('btn-verifica-coda').onclick = () => vaiAScheda('stampanti');
  }
}

document.getElementById('btn-mappa').addEventListener('click', () => vaiAScheda('tavoli'));

// ---- Finestra modale ----
function apriModale(html) {
  document.getElementById('modale-contenuto').innerHTML = html;
  document.getElementById('modale').classList.remove('nascosto');
}
function chiudiModale() {
  document.getElementById('modale').classList.add('nascosto');
}
document.getElementById('modale').addEventListener('click', (e) => {
  if (e.target.id === 'modale' || e.target.dataset.chiudi !== undefined) chiudiModale();
});

// Esegue un'azione e mostra l'errore se qualcosa va storto, poi ridisegna
async function prova(azione) {
  try {
    await azione();
  } catch (err) {
    toast(err.message, 'errore');
    if (err.status === 401) return avvia();
  }
  disegna();
}

// ------------------------------------------------------------
// LOGIN
// ------------------------------------------------------------
async function avvia() {
  const { autenticato, tema } = await api('/api/cassa/me');
  if (tema) impostaTema('linfa-tema-cassa', tema); // tema salvato nel database
  document.getElementById('sezione-login').classList.toggle('nascosto', autenticato);
  document.getElementById('sezione-app').classList.toggle('nascosto', !autenticato);
  document.getElementById('btn-esci').classList.toggle('nascosto', !autenticato);
  document.getElementById('barra-stato').classList.toggle('nascosto', !autenticato);
  if (autenticato) { disegna(); controllaNovita(); }
}

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = document.getElementById('errore-login');
  try {
    await api('/api/cassa/login', 'POST', {
      username: document.getElementById('utente').value,
      password: document.getElementById('password').value
    });
    box.classList.add('nascosto');
    avvia();
  } catch (err) {
    box.textContent = err.message;
    box.classList.remove('nascosto');
  }
});

document.getElementById('btn-esci').addEventListener('click', async () => {
  await api('/api/cassa/logout', 'POST');
  avvia();
});

// ------------------------------------------------------------
// NAVIGAZIONE TRA LE SCHEDE
// ------------------------------------------------------------
// sessione (facoltativa): apre direttamente il dettaglio di quel tavolo
function vaiAScheda(nome, sessione = null) {
  schedaAttiva = nome;
  sessioneAperta = sessione;
  document.querySelectorAll('[data-scheda]').forEach((b) => b.classList.toggle('attiva', b.dataset.scheda === nome));
  // Se la scheda ci mette più di un attimo a caricare mostriamo la rotellina
  const attesa = setTimeout(() => { contenuto.innerHTML = htmlCaricamento(); }, 150);
  disegna().finally(() => clearTimeout(attesa));
}
document.querySelectorAll('[data-scheda]').forEach((btn) => {
  btn.addEventListener('click', () => vaiAScheda(btn.dataset.scheda));
});

function disegna() {
  aggiornaBarraStato();
  const funzioni = { riepilogo: disegnaRiepilogo, tavoli: sessioneAperta ? disegnaDettaglioTavolo : disegnaTavoli, comande: disegnaComande, stampanti: disegnaStampanti, prodotti: disegnaProdotti, fiscale: disegnaFiscale, storico: disegnaStorico };
  return funzioni[schedaAttiva]().catch((err) => {
    if (err.status === 401) return avvia();
    contenuto.innerHTML = `<div class="avviso errore">${esc(err.message)}</div>`;
  });
}

// ------------------------------------------------------------
// SCHEDA TAVOLI (dashboard)
// ------------------------------------------------------------
// Etichette lampeggianti delle richieste dei clienti: "cameriere,conto"
function htmlRichieste(elenco) {
  if (!elenco) return '';
  return elenco.split(',').map((k) =>
    `<div class="richiesta-tavolo">${k === 'conto' ? `${icona('credit-card')} Chiede il conto` : `${icona('hand')} Chiama il cameriere`}</div>`).join('');
}
async function disegnaTavoli() {
  const tavoli = await api('/api/cassa/tavoli');
  const conta = { libero: 0, aperta: 0, in_pagamento: 0 };
  tavoli.forEach((t) => conta[t.status || 'libero']++);
  // Legenda: colore + icona + testo (lo stato non si capisce solo dal colore)
  let html = `<div class="riga"><h2 style="margin:0">Mappa dei tavoli</h2><span class="spazio"></span>
    <span class="legenda libero">${icona('circle')} Libero (${conta.libero})</span>
    <span class="legenda aperta">${icona('circle-dot')} Occupato (${conta.aperta})</span>
    <span class="legenda in_pagamento">${icona('credit-card')} In pagamento (${conta.in_pagamento})</span></div>
    <div class="griglia mappa-tavoli" style="margin-top:1rem">`;
  for (const t of tavoli) {
    const stato = t.status || 'libero';
    // Tavolo libero: scheda compatta. Tavolo occupato: totale grande e dettagli sotto.
    let info = `<span class="pill-stato">${icona('circle')} Libero</span><span class="apri-tavolo">+ Apri tavolo</span>`;
    if (t.status) {
      info = `
        <span class="pill-stato">${t.status === 'aperta' ? `${icona('circle-dot')} Occupato` : `${icona('credit-card')} In pagamento`}</span>
        <div class="tavolo-totale">${euro(t.totale)}</div>
        <div class="tavolo-dettagli">
          <span title="Codice del tavolo">${icona('smartphone')} ${t.code}</span>
          <span>${icona('users')} ${t.clienti}</span>
          <span title="Righe in corso">${icona('receipt')} ${t.righe_aperte}</span>
        </div>
        ${t.orders_enabled ? '' : `<div class="tavolo-bloccato">${icona('octagon-x')} Ordini bloccati</div>`}
        ${htmlRichieste(t.richieste)}`;
    }
    html += `<button class="tavolo ${stato}" data-tavolo="${t.id}" data-numero="${t.number}" data-sessione="${t.session_id || ''}">
        <div class="tavolo-testa"><h3>Tavolo ${t.number}</h3><span class="tenue piccolo">${t.seats} posti</span></div>${info}</button>`;
  }
  html += '</div>';
  contenuto.innerHTML = html;

  contenuto.querySelectorAll('[data-tavolo]').forEach((btn) => btn.addEventListener('click', () => prova(async () => {
    if (btn.dataset.sessione) {
      sessioneAperta = Number(btn.dataset.sessione);
    } else {
      if (!(await conferma({ titolo: `Aprire il tavolo ${btn.dataset.numero}?`,
        testo: 'Verrà creato un codice/QR e le ordinazioni saranno abilitate.', ok: 'Apri tavolo' }))) return;
      const r = await api(`/api/cassa/tavoli/${btn.dataset.tavolo}/apri`, 'POST');
      sessioneAperta = r.session_id;
    }
  })));
}

// ------------------------------------------------------------
// DETTAGLIO DI UN TAVOLO: clienti, righe, conto e pagamenti
// ------------------------------------------------------------
async function disegnaDettaglioTavolo() {
  const d = await api('/api/cassa/sessioni/' + sessioneAperta);
  const s = d.sessione;
  if (s.status === 'chiusa') { sessioneAperta = null; return disegnaTavoli(); }
  const nomi = new Map(d.clienti.map((c) => [c.id, `${c.first_name} ${c.last_name}`]));
  if (tavoloCorrente !== s.table_number) { tavoloCorrente = s.table_number; aggiornaBarraStato(); }
  const modificabile = (r) => r.status === 'ricevuto' && s.status === 'aperta';
  // Pagamento su righe specifiche: possibile se il conto è aperto e la riga non è già pagata
  const pagaRighe = d.conto && d.conto.status === 'da_pagare';

  let html = `
    ${d.richieste.map((q) => `<div class="avviso attesa riga"><strong>${q.kind === 'conto' ? `${icona('credit-card')} Il cliente chiede il conto` : `${icona('hand')} Il cliente chiama il cameriere`}</strong>
      <span class="piccolo">${esc(q.cliente)} · alle ${esc(q.created_at.slice(11, 16))}</span><span class="spazio"></span>
      <button class="piccolo" data-richiesta-fatta="${q.id}">${icona('check')} Fatto</button></div>`).join('')}
    ${!s.orders_enabled && s.status === 'aperta' ? `<div class="avviso info">${icona('octagon-x')} Ordinazioni <strong>bloccate</strong>: i clienti vedono un avviso di attesa e non possono inviare ordini.</div>` : ''}
    <h2 style="margin-top:1rem">Tavolo ${s.table_number}</h2>
    <div class="griglia" style="grid-template-columns: 1fr 2fr">
      <div class="carta" style="text-align:center">
        <img src="${d.qr}" alt="QR code del tavolo" style="max-width:100%">
        <div>Codice: <strong style="font-size:1.4rem; font-family: monospace">${s.code}</strong></div>
        <div class="piccolo"><a href="${esc(d.link)}" target="_blank">${esc(d.link)}</a></div>
        <p><button class="piccolo secondario" id="btn-copia-link">${icona('clipboard-list')} Copia link per il cliente</button></p>
        <p class="tenue piccolo">Per provare dal computer: incolla il link in una finestra in incognito.</p>
      </div>
      <div class="carta">
        <h3>Stato</h3>
        <p>${s.status === 'aperta' ? `${icona('circle-dot')} Aperto` : `${icona('credit-card')} In pagamento`} dalle ${esc(s.opened_at.slice(11, 16))}</p>
        ${s.status === 'aperta' ? `
          <p>${s.orders_enabled ? `${icona('smartphone')} Ordinazioni <strong>abilitate</strong>` : `${icona('octagon-x')} Ordinazioni <strong>bloccate</strong>`}
          <button class="piccolo secondario" id="btn-ordini">${s.orders_enabled ? 'Blocca ordini' : 'Abilita ordini'}</button></p>` : ''}
        <h3>Clienti al tavolo (${d.clienti.length})</h3>
        <p>${d.clienti.map((c) => esc(`${c.first_name} ${c.last_name}`)).join(', ') || '<span class="tenue">Nessuno ancora</span>'}</p>
      </div>
    </div>

    <div class="carta">
      <div class="riga"><h3 style="margin:0">Righe ordinate</h3><span class="spazio"></span>
        <span class="tenue piccolo">${icona('pencil')} modificabili solo in stato Ricevuto · ${icona('lock')} bloccate dalla preparazione in poi</span></div>
      ${d.righe.length === 0 ? htmlVuoto(`${icona('utensils')}`, 'Nessun ordine ancora', 'Quando i clienti ordinano dal telefono, le righe compaiono qui da sole.') : `
      <table><thead><tr>${pagaRighe ? '<th>Paga</th>' : ''}<th>Cliente</th><th>Prodotto</th><th>Reparto</th><th>Q.tà</th><th>Inviata</th><th>Stampa</th><th>Stato</th><th class="num">Importo</th><th></th></tr></thead><tbody>
      ${d.righe.map((r) => `<tr class="${modificabile(r) || r.status === 'annullato' ? '' : 'riga-bloccata'}">
          ${pagaRighe ? `<td>${r.status === 'annullato' ? '' : r.pagata ? `<span class="piccolo">${icona('circle-check')} Pagata</span>`
            : `<input type="checkbox" data-pagariga="${r.id}" data-importo="${r.unit_price * r.quantity}" aria-label="Paga ${esc(r.product_name)}">`}</td>` : ''}
          <td>${esc(nomi.get(r.customer_id) || '#' + r.customer_id)}</td>
          <td>${esc(r.product_name)}${r.note ? `<br><small class="tenue">${icona('sticky-note')} ${esc(r.note)}</small>` : ''}</td>
          <td>${esc(r.reparto)}</td><td>${r.quantity}</td>
          <td class="piccolo">${esc(r.created_at.slice(11, 16))}</td><td>${etichettaStampa(r.esito_stampa)}</td>
          <td>${etichettaStato(r.status)}</td>
          <td class="num">${r.status === 'annullato' ? '-' : euro(r.unit_price * r.quantity)}</td>
          <td><button class="piccolo secondario" data-storico="${r.id}" title="Storico degli stati">${icona('history')}</button>
            ${modificabile(r) ? `<button class="piccolo secondario" data-modifica="${r.id}">${icona('pencil')} Modifica</button>
              <button class="piccolo pericolo" data-annulla="${r.id}">Annulla</button>`
              : (r.status === 'annullato' ? '' : `<span title="Riga bloccata: già in preparazione">${icona('lock')}</span>`)}</td>
        </tr>`).join('')}
      </tbody><tfoot><tr>${pagaRighe ? '<th></th>' : ''}<th colspan="7">Pre-conto (riepilogo non fiscale)</th><th class="num">${euro(d.totale)}</th><th></th></tr></tfoot></table>`}
    </div>

    <div class="carta" id="area-conto">${d.conto ? htmlConto(d.conto) : htmlCreaConto(d)}</div>`;
  contenuto.innerHTML = html;

  // --- eventi ---
  contenuto.querySelectorAll('[data-richiesta-fatta]').forEach((b) => b.onclick = () => prova(async () => {
    await api('/api/cassa/richieste/' + b.dataset.richiestaFatta, 'PATCH');
    toast('Richiesta segnata come gestita');
    controllaNovita();
  }));
  document.getElementById('btn-copia-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(d.link);
      toast('Link copiato: incollalo nel browser del cliente');
    } catch {
      // se il browser non permette la copia automatica mostriamo il link da copiare a mano
      apriModale(`<h2>Copia il link</h2><p>Seleziona il link e copialo con Ctrl+C:</p>
        <input id="link-da-copiare" readonly value="${esc(d.link)}"><p><button class="secondario" data-chiudi>Chiudi</button></p>`);
      document.getElementById('link-da-copiare').select();
    }
  };
  const btnOrdini = document.getElementById('btn-ordini');
  if (btnOrdini) btnOrdini.onclick = () => prova(() => api(`/api/cassa/sessioni/${s.id}/ordini`, 'PATCH', { enabled: !s.orders_enabled }));
  // Modifica / annullo controllato: conferma + motivo breve (finisce nel registro attività)
  contenuto.querySelectorAll('[data-modifica]').forEach((b) => b.onclick = () => {
    const r = d.righe.find((x) => x.id === Number(b.dataset.modifica));
    apriModale(`<h2>${icona('pencil')} Modifica riga</h2><p><strong>${esc(r.product_name)}</strong> · ${esc(nomi.get(r.customer_id) || '')}</p>
      <form id="form-modifica-riga">
        <label for="mr-qta">Quantità</label><input id="mr-qta" type="number" min="1" max="20" value="${r.quantity}" required>
        <label for="mr-nota">Nota per il reparto</label><input id="mr-nota" maxlength="200" value="${esc(r.note || '')}">
        <label for="mr-motivo">Motivo della modifica (obbligatorio)</label>
        <input id="mr-motivo" required minlength="3" maxlength="120" placeholder="es. il cliente ha cambiato idea">
        <p class="tenue piccolo">Il reparto riceverà un foglio di VARIAZIONE. La modifica viene salvata nel registro attività.</p>
        <p class="riga"><button type="submit">Conferma modifica</button><button type="button" class="secondario" data-chiudi>Annulla</button></p>
      </form>`);
    document.getElementById('form-modifica-riga').onsubmit = (e) => {
      e.preventDefault();
      chiudiModale();
      prova(async () => {
        await api('/api/cassa/righe/' + r.id, 'PATCH', {
          quantity: document.getElementById('mr-qta').value,
          note: document.getElementById('mr-nota').value,
          motivo: document.getElementById('mr-motivo').value
        });
        toast('Riga modificata: variazione inviata al reparto');
      });
    };
  });
  contenuto.querySelectorAll('[data-annulla]').forEach((b) => b.onclick = () => {
    const r = d.righe.find((x) => x.id === Number(b.dataset.annulla));
    apriModale(`<h2>Annullare la riga?</h2><p><strong>${r.quantity} × ${esc(r.product_name)}</strong></p>
      <form id="form-annulla-riga">
        <label for="ar-motivo">Motivo dell'annullo (obbligatorio)</label>
        <input id="ar-motivo" required minlength="3" maxlength="120" placeholder="es. prodotto ordinato due volte">
        <p class="tenue piccolo">Il reparto riceverà una variazione "ANNULLATO". L'annullo viene salvato nel registro attività.</p>
        <p class="riga"><button type="submit" class="pericolo">Sì, annulla la riga</button><button type="button" class="secondario" data-chiudi>No</button></p>
      </form>`);
    document.getElementById('form-annulla-riga').onsubmit = (e) => {
      e.preventDefault();
      const motivo = document.getElementById('ar-motivo').value;
      chiudiModale();
      prova(async () => {
        await api('/api/cassa/righe/' + r.id, 'DELETE', { motivo });
        toast('Riga annullata');
      });
    };
  });
  contenuto.querySelectorAll('[data-storico]').forEach((b) => b.onclick = () => prova(async () => {
    const storico = await api(`/api/cassa/righe/${b.dataset.storico}/storico`);
    apriModale(`<h2>Storico della riga</h2><table><thead><tr><th>Ora</th><th>Da</th><th>A</th><th>Chi</th></tr></thead><tbody>
      ${storico.map((x) => `<tr><td>${esc(x.created_at.slice(11, 19))}</td><td>${x.from_status ? etichettaStato(x.from_status) : '—'}</td>
        <td>${etichettaStato(x.to_status)}</td><td>${esc(x.actor)}</td></tr>`).join('')}
      </tbody></table><p><button class="secondario" data-chiudi>Chiudi</button></p>`);
  }));
  if (d.conto) collegaEventiConto(d); else collegaEventiCreaConto(d);
}

// ---- Scelta della modalità di conto ----
function htmlCreaConto(d) {
  const inCorso = d.righe.filter((r) => ['ricevuto', 'in_preparazione', 'pronto'].includes(r.status)).length;
  return `
    <h3>Conto</h3>
    ${inCorso ? `<div class="avviso info">${icona('info')} Ci sono ancora ${inCorso} righe non consegnate.</div>` : ''}
    <p class="tenue">Creando il conto il tavolo passa "in pagamento": i clienti non potranno più ordinare né modificare.</p>
    <div class="riga">
      <label style="margin:0"><input type="radio" name="modo" value="unico" checked> Unico</label>
      <label style="margin:0"><input type="radio" name="modo" value="romana"> Alla romana</label>
      <label style="margin:0"><input type="radio" name="modo" value="genovese"> Alla genovese</label>
    </div>
    <div id="box-persone" class="nascosto" style="max-width:220px">
      <label for="persone">Numero di persone</label>
      <input id="persone" type="number" min="1" max="30" value="${Math.max(d.clienti.length, 2)}">
    </div>
    <p class="riga"><button id="btn-crea-conto" ${d.totale > 0 ? '' : 'disabled'}>Crea conto (${euro(d.totale)})</button>
      ${d.totale > 0 ? '' : '<button class="secondario" id="btn-chiudi-vuoto">Chiudi tavolo (nessuna consumazione)</button>'}</p>`;
}

function collegaEventiCreaConto(d) {
  const vuoto = document.getElementById('btn-chiudi-vuoto');
  if (vuoto) vuoto.onclick = () => prova(async () => {
    if (!(await conferma({ titolo: 'Chiudere il tavolo senza consumazioni?', testo: 'Il codice del tavolo non funzionerà più.', ok: 'Chiudi tavolo' }))) return;
    await api(`/api/cassa/sessioni/${d.sessione.id}/chiudi-vuoto`, 'POST');
    sessioneAperta = null;
  });
  const radio = contenuto.querySelectorAll('[name="modo"]');
  radio.forEach((r) => r.onchange = () => {
    document.getElementById('box-persone').classList.toggle('nascosto', r.value !== 'romana' || !r.checked);
  });
  document.getElementById('btn-crea-conto').onclick = () => prova(() => api(`/api/cassa/sessioni/${d.sessione.id}/conto`, 'POST', {
    mode: contenuto.querySelector('[name="modo"]:checked').value,
    people: document.getElementById('persone').value
  }));
}

// ---- Conto creato: quote e pagamenti ----
const NOMI_MODO = { unico: 'Unico', romana: 'Alla romana', genovese: 'Alla genovese' };

function htmlConto(c) {
  const inAttesa = c.pagamenti.filter((p) => p.status === 'in_attesa');
  const chiudibile = c.residuo === 0 && inAttesa.length === 0;
  const giaPagato = c.quote.reduce((t, q) => t + Math.round(q.pagato * 100), 0) / 100;
  return `
    <div class="riga"><h3 style="margin:0">Conto · ${NOMI_MODO[c.mode]}</h3><span class="spazio"></span>
      <button class="piccolo secondario" id="btn-annulla-conto">Annulla conto</button></div>
    <div class="totali-conto">
      <div><div class="tenue piccolo">Totale conto</div><div class="valore">${euro(c.total)}</div></div>
      <div><div class="tenue piccolo">Già pagato</div><div class="valore">${euro(giaPagato)}</div></div>
      <div class="${c.residuo > 0 ? 'residuo-aperto' : ''}"><div class="tenue piccolo">Saldo residuo</div>
        <div class="valore">${c.residuo > 0 ? `${icona('triangle-alert')} ` + euro(c.residuo) : `${icona('circle-check')} ` + euro(0)}</div></div>
    </div>

    <table style="margin-top:0.8rem"><thead><tr><th></th><th>${c.mode === 'genovese' ? 'Partecipante' : 'Quota'}</th><th class="num">${c.mode === 'genovese' ? 'Subtotale' : 'Importo'}</th><th class="num">Pagato</th><th class="num">In attesa</th><th class="num">Residuo</th></tr></thead><tbody>
    ${c.quote.map((q) => `<tr>
        <td><input type="checkbox" data-quota="${q.id}" data-residuo="${q.residuo - q.in_attesa}" ${q.residuo - q.in_attesa > 0 ? '' : 'disabled'} aria-label="Seleziona ${esc(q.label)}"></td>
        <td>${esc(q.label)}</td><td class="num">${euro(q.amount)}</td><td class="num">${euro(q.pagato)}</td>
        <td class="num">${q.in_attesa ? euro(q.in_attesa) : '-'}</td>
        <td class="num"><strong>${q.residuo === 0 ? `${icona('circle-check')} 0,00` : euro(q.residuo)}</strong></td></tr>`).join('')}
    </tbody><tfoot><tr><th></th><th colspan="4">Residuo totale</th><th class="num">${euro(c.residuo)}</th></tr></tfoot></table>

    <h3 style="margin-top:1rem">Nuovo pagamento</h3>
    <div class="riga">
      <div><label for="metodo">Metodo</label>
        <select id="metodo"><option value="contanti">Contanti</option><option value="debito">Carta di debito</option>
        <option value="credito">Carta di credito</option><option value="satispay">Satispay</option></select></div>
      <div><label for="importo">Importo €</label><input id="importo" type="number" step="0.01" min="0.01" style="width:9rem"></div>
      <div id="box-contanti"><label for="ricevuti">Contanti ricevuti €</label><input id="ricevuti" type="number" step="0.01" min="0" style="width:9rem"></div>
      <div><label>&nbsp;</label><button id="btn-paga">Registra pagamento</button></div>
    </div>
    <p id="resto" class="tenue"></p>
    <p id="info-righe" class="avviso info nascosto"></p>
    <p class="tenue piccolo">Puoi pagare <strong>tutto il conto</strong>, <strong>una o più quote</strong> (selezionale qui sopra) oppure
      <strong>righe specifiche</strong> (spunta la colonna "Paga" nelle righe ordinate): l'importo viene proposto in automatico.
      Una quota si può pagare anche con più metodi (es. parte in contanti e parte con carta).</p>

    ${inAttesa.map((p) => `
      <div class="avviso info">
        <strong>${icona('monitor-smartphone')} Terminale simulato</strong> · ${esc(p.metodo)} ${euro(p.amount)} in attesa di esito…
        <div class="riga" style="margin-top:0.4rem">
          <button class="piccolo" data-esito="approvato" data-pagamento="${p.id}">${icona('circle-check')} Simula esito: approvato</button>
          <button class="piccolo pericolo" data-esito="rifiutato" data-pagamento="${p.id}">${icona('circle-x')} Simula esito: rifiutato</button>
        </div>
      </div>`).join('')}

    ${c.pagamenti.length ? `
      <h3>Transazioni</h3>
      <table><thead><tr><th>#</th><th>Ora</th><th>Metodo</th><th>Quote</th><th>Esito</th><th class="num">Importo</th></tr></thead><tbody>
      ${c.pagamenti.map((p) => `<tr><td>${p.id}</td><td>${esc(p.created_at.slice(11, 16))}</td><td>${esc(p.metodo)}</td>
        <td class="piccolo">${esc(p.quote || '')}</td>
        <td>${{ approvato: `${icona('circle-check')} Approvato`, rifiutato: `${icona('circle-x')} Rifiutato`, in_attesa: `${icona('hourglass')} In attesa` }[p.status]}</td>
        <td class="num">${euro(p.amount)}</td></tr>`).join('')}
      </tbody></table>` : ''}

    <p style="margin-top:1rem">
      <button id="btn-chiudi" ${chiudibile ? '' : 'disabled'}>${icona('receipt')} Chiudi conto e invia al registratore telematico</button>
      ${chiudibile ? '' : '<span class="tenue piccolo">Si può chiudere solo con residuo € 0,00 e nessun pagamento in attesa.</span>'}
    </p>`;
}

function collegaEventiConto(d) {
  const c = d.conto;
  const importo = document.getElementById('importo');
  const metodo = document.getElementById('metodo');
  const ricevuti = document.getElementById('ricevuti');

  // Somma dei residui delle quote selezionate -> importo proposto
  function quoteSelezionate() {
    return [...contenuto.querySelectorAll('[data-quota]:checked')];
  }
  function aggiornaImporto() {
    const somma = quoteSelezionate().reduce((t, q) => t + Math.round(Number(q.dataset.residuo) * 100), 0);
    importo.value = somma ? (somma / 100).toFixed(2) : '';
    aggiornaResto();
  }
  function aggiornaResto() {
    const resto = Number(ricevuti.value) - Number(importo.value);
    document.getElementById('resto').textContent =
      metodo.value === 'contanti' && ricevuti.value && resto >= 0 ? `Resto da dare: ${euro(resto)}` : '';
  }
  contenuto.querySelectorAll('[data-quota]').forEach((q) => q.onchange = aggiornaImporto);

  // Pagamento su righe specifiche: l'importo è la somma delle righe spuntate
  function righeSelezionate() {
    return [...contenuto.querySelectorAll('[data-pagariga]:checked')];
  }
  contenuto.querySelectorAll('[data-pagariga]').forEach((cb) => cb.onchange = () => {
    const righe = righeSelezionate();
    const info = document.getElementById('info-righe');
    info.classList.toggle('nascosto', !righe.length);
    if (righe.length) {
      const somma = righe.reduce((t, r) => t + Math.round(Number(r.dataset.importo) * 100), 0);
      importo.value = (somma / 100).toFixed(2);
      importo.readOnly = true;
      info.innerHTML = `${icona('receipt')} Pagamento su ${righe.length} ${righe.length === 1 ? 'riga selezionata' : 'righe selezionate'}: ${euro(somma / 100)}`;
    } else {
      importo.readOnly = false;
      aggiornaImporto();
    }
    aggiornaResto();
  });
  // Se c'è una sola quota la selezioniamo subito
  const libere = contenuto.querySelectorAll('[data-quota]:not(:disabled)');
  if (libere.length === 1) { libere[0].checked = true; aggiornaImporto(); }

  metodo.onchange = () => {
    document.getElementById('box-contanti').classList.toggle('nascosto', metodo.value !== 'contanti');
    aggiornaResto();
  };
  ricevuti.oninput = aggiornaResto;
  importo.oninput = aggiornaResto;

  document.getElementById('btn-paga').onclick = () => prova(async () => {
    const ids = quoteSelezionate().map((q) => Number(q.dataset.quota));
    if (metodo.value === 'contanti' && ricevuti.value && Number(ricevuti.value) < Number(importo.value)) {
      throw new Error('I contanti ricevuti sono meno dell\'importo');
    }
    const righe = righeSelezionate().map((r) => Number(r.dataset.pagariga));
    const r = await api(`/api/cassa/conti/${c.id}/pagamenti`, 'POST',
      righe.length ? { item_ids: righe, allocation_ids: ids, method: metodo.value }
        : { allocation_ids: ids, method: metodo.value, amount: importo.value });
    toast(r.elettronico ? 'Pagamento inviato al terminale: attendi l\'esito' : 'Pagamento in contanti registrato');
  });

  contenuto.querySelectorAll('[data-esito]').forEach((b) => b.onclick = () => prova(() =>
    api(`/api/cassa/pagamenti/${b.dataset.pagamento}/esito`, 'POST', { esito: b.dataset.esito })));

  document.getElementById('btn-annulla-conto').onclick = () => prova(async () => {
    if (!(await conferma({ titolo: 'Annullare il conto?', testo: 'Il tavolo torna aperto e si potrà scegliere un\'altra modalità. Possibile solo se non ci sono pagamenti.', ok: 'Sì, annulla il conto', annulla: 'No', pericolo: true }))) return;
    await api(`/api/cassa/sessioni/${d.sessione.id}/conto`, 'DELETE');
    toast('Conto annullato: il tavolo è di nuovo aperto');
  });

  document.getElementById('btn-chiudi').onclick = () => prova(async () => {
    if (!(await conferma({ titolo: `Chiudere il tavolo ${d.sessione.table_number}?`,
      testo: `Verrà emesso il documento commerciale (${euro(c.total)}) e il tavolo tornerà libero. L'operazione non si può annullare.`,
      ok: 'Chiudi e invia all\'RT', annulla: 'Non ancora' }))) return;
    const doc = await api(`/api/cassa/conti/${c.id}/chiudi`, 'POST');
    sessioneAperta = null;
    apriModale(`<h2>Documento commerciale emesso</h2><pre class="scontrino">${esc(doc.testo)}</pre>
      <p class="riga"><button onclick="window.print()">Stampa</button><button class="secondario" data-chiudi>Chiudi</button></p>`);
  });
}

// ------------------------------------------------------------
// SCHEDA COMANDE: monitor dei reparti
const MINUTI_RITARDO = 15;

// Minuti passati da una data "AAAA-MM-GG hh:mm:ss" (ora locale del server)
function minutiDa(testoData) {
  const inizio = new Date(testoData.replace(' ', 'T'));
  return Math.max(0, Math.floor((Date.now() - inizio.getTime()) / 60000));
}
// ------------------------------------------------------------
async function disegnaComande() {
  const parametri = new URLSearchParams();
  if (repartoComande) parametri.set('reparto', repartoComande);
  if (tavoloComande) parametri.set('tavolo', tavoloComande);
  const [righe, tavoli, menu] = await Promise.all([api('/api/cassa/comande?' + parametri), api('/api/cassa/tavoli'), api('/api/cassa/prodotti')]);
  const tavoliAperti = tavoli.filter((t) => t.status);
  const esauriti = menu.prodotti.filter((p) => !p.available);
  // Raggruppiamo le righe per ticket
  const tickets = new Map();
  for (const r of righe) {
    if (!tickets.has(r.ticket_id)) tickets.set(r.ticket_id, { id: r.ticket_id, tavolo: r.tavolo, reparto: r.reparto, ora: r.created_at, righe: [] });
    tickets.get(r.ticket_id).righe.push(r);
  }

  const filtri = [['', 'Tutti'], ['1', `${icona('pizza')} Pizzeria`], ['2', `${icona('soup')} Ristorante`], ['3', `${icona('wine')} Bar`]];
  let html = `<h2>Comande in corso</h2><div class="riga"><div class="schede" style="margin:0">
    ${filtri.map(([v, n]) => `<button class="${repartoComande === v ? 'attiva' : ''}" data-reparto="${v}">${n}</button>`).join('')}</div>
    <span class="spazio"></span>
    <label for="filtro-tavolo" style="margin:0">Tavolo</label>
    <select id="filtro-tavolo" style="width:auto">
      <option value="">Tutti i tavoli (vista globale)</option>
      ${tavoliAperti.map((t) => `<option value="${t.number}" ${String(t.number) === tavoloComande ? 'selected' : ''}>Tavolo ${t.number}</option>`).join('')}
    </select></div>
    <div class="carta esauriti" style="margin-top:0.8rem"><strong>${icona('ban')} Esauriti:</strong>
      ${esauriti.length ? esauriti.map((p) => `<span class="caratteristica">${esc(p.name_it)}
        <button class="link piccolo" data-disponibile="${p.id}" title="Rimetti disponibile">${icona('undo-2')} Rimetti disponibile</button></span>`).join('')
        : `<span class="tenue piccolo">nessuno. Se un piatto finisce, premi "${icona('ban')} Esaurito" accanto alla riga: i clienti lo vedranno in grigio.</span>`}
    </div>`;
  if (!tickets.size) html += htmlVuoto(`${icona('leaf')}`, 'Nessuna comanda in corso', tavoloComande ? 'Prova a scegliere "Tutti i tavoli".' : 'Le nuove comande compaiono qui da sole, con un avviso sonoro.');
  html += '<div class="griglia">';
  for (const t of tickets.values()) {
    const daAvviare = t.righe.some((r) => r.status === 'ricevuto');
    // Timer: minuti passati dall'arrivo della comanda. Dopo 15 minuti diventa rosso
    // (finché ci sono righe non ancora pronte).
    const minuti = minutiDa(t.ora);
    const inAttesa = t.righe.some((r) => r.status === 'ricevuto' || r.status === 'in_preparazione');
    const ritardo = inAttesa && minuti >= MINUTI_RITARDO;
    html += `<div class="ticket ${ritardo ? 'in-ritardo' : ''}">
      <div class="riga"><strong>Tavolo ${t.tavolo}</strong> <span class="tenue">· ${esc(t.reparto)} · #${t.id}</span>
        <span class="spazio"></span>
        <span class="timer" title="Arrivata alle ${esc(t.ora.slice(11, 16))}">${ritardo ? `${icona('triangle-alert')}` : `${icona('timer')}`} ${minuti} min${ritardo ? ' · IN RITARDO' : ''}</span></div>
      ${t.righe.map((r) => `<div class="voce">
          <div><strong>${r.quantity}×</strong> ${esc(r.product_name)}${r.note ? ` <em class="tenue">(${esc(r.note)})</em>` : ''}
            <div class="tenue piccolo">${icona('user')} ${esc(r.cliente)} · ${etichettaStampa(r.esito_stampa)}
              ${r.product_id && !esauriti.some((p) => p.id === r.product_id)
                ? `· <button class="link piccolo" data-esaurito="${r.product_id}" data-nome="${esc(r.product_name)}" title="Il piatto è finito: i clienti non possono più ordinarlo">${icona('ban')} Esaurito</button>` : ''}</div></div>
          <div class="riga">${etichettaStato(r.status)}
            <button class="piccolo secondario" data-riga="${r.id}" data-nuovo="${PROSSIMO[r.status]}">${AZIONE[r.status]}</button></div>
        </div>`).join('')}
      ${daAvviare ? `<button class="piccolo" data-avvia-ticket="${t.id}">${icona('flame')} Avvia tutto il ticket</button>` : ''}
    </div>`;
  }
  html += `</div><p class="tenue piccolo">Quando una riga passa "In preparazione" il cliente non può più modificarla o annullarla.
    Il timer diventa rosso se una comanda aspetta da più di ${MINUTI_RITARDO} minuti.</p>`;
  contenuto.innerHTML = html;

  contenuto.querySelectorAll('[data-reparto]').forEach((b) => b.onclick = () => { repartoComande = b.dataset.reparto; disegna(); });
  document.getElementById('filtro-tavolo').onchange = (e) => { tavoloComande = e.target.value; disegna(); };
  contenuto.querySelectorAll('[data-riga]').forEach((b) => b.onclick = () => prova(() =>
    api(`/api/cassa/righe/${b.dataset.riga}/stato`, 'PATCH', { status: b.dataset.nuovo })));
  contenuto.querySelectorAll('[data-avvia-ticket]').forEach((b) => b.onclick = () => prova(() =>
    api(`/api/cassa/ticket/${b.dataset.avviaTicket}/avvia`, 'POST')));
  // Prodotto esaurito con un clic (e di nuovo disponibile)
  contenuto.querySelectorAll('[data-esaurito]').forEach((b) => b.onclick = () => prova(async () => {
    await api(`/api/cassa/prodotti/${b.dataset.esaurito}/disponibile`, 'PATCH', { available: false });
    toast(`${b.dataset.nome}: segnato come esaurito`, 'avviso');
  }));
  contenuto.querySelectorAll('[data-disponibile]').forEach((b) => b.onclick = () => prova(async () => {
    await api(`/api/cassa/prodotti/${b.dataset.disponibile}/disponibile`, 'PATCH', { available: true });
    toast('Di nuovo disponibile');
  }));
}

// ------------------------------------------------------------
// SCHEDA STAMPANTI: stato e coda di stampa (simulate)
// ------------------------------------------------------------
async function disegnaStampanti() {
  const { stampanti, coda } = await api('/api/cassa/stampanti');
  let html = '<h2>Stampanti di reparto (simulate)</h2><div class="griglia">';
  for (const p of stampanti) {
    html += `<div class="carta">
      <h3>${icona('printer')} ${esc(p.reparto)}</h3>
      <div>${esc(p.name)} · <code>${esc(p.ip_address)}:${p.port}</code></div>
      <p>${p.online ? `${icona('circle-dot')} Online` : `${icona('circle-alert')} Offline`} · ${p.in_coda} in coda</p>
      <button class="piccolo ${p.online ? 'secondario' : ''}" data-stampante="${p.id}" data-online="${p.online ? 0 : 1}">
        ${p.online ? 'Simula guasto (offline)' : 'Riaccendi (online)'}</button>
    </div>`;
  }
  html += `</div><div class="carta"><h3>Coda di stampa (ultimi 40)</h3>
    <p class="tenue piccolo">I ticket stampati vengono salvati come file di testo nella cartella <code>stampe/</code> del progetto.</p>
    <table><thead><tr><th>#</th><th>Reparto</th><th>Tipo</th><th>Stato</th><th>Tentativi</th><th>Creato</th><th></th></tr></thead><tbody>
    ${coda.map((q) => `<tr><td>${q.id}</td><td>${esc(q.reparto)}</td><td>${q.kind}</td>
      <td>${{ in_coda: `${icona('hourglass')} In coda`, stampato: `${icona('circle-check')} Stampato`, errore: `${icona('circle-x')} Errore` }[q.status]}</td><td>${q.attempts}</td>
      <td>${esc(q.created_at.slice(11, 19))}</td>
      <td><button class="piccolo secondario" data-vedi="${q.id}">Vedi</button>
          <button class="piccolo secondario" data-ristampa="${q.id}">Ristampa</button></td></tr>`).join('')}
    </tbody></table></div>`;
  contenuto.innerHTML = html;

  contenuto.querySelectorAll('[data-stampante]').forEach((b) => b.onclick = () => prova(() =>
    api('/api/cassa/stampanti/' + b.dataset.stampante, 'PATCH', { online: b.dataset.online === '1' })));
  contenuto.querySelectorAll('[data-ristampa]').forEach((b) => b.onclick = () => prova(() =>
    api(`/api/cassa/stampa/${b.dataset.ristampa}/ristampa`, 'POST')));
  contenuto.querySelectorAll('[data-vedi]').forEach((b) => b.onclick = () => {
    const q = coda.find((x) => x.id === Number(b.dataset.vedi));
    apriModale(`<pre class="scontrino">${esc(q.content)}</pre><p><button class="secondario" data-chiudi>Chiudi</button></p>`);
  });
}

// ------------------------------------------------------------
// SCHEDA MENÙ: prodotti per reparto con traduzioni IT/EN
// ------------------------------------------------------------
async function disegnaProdotti() {
  const { prodotti, reparti, max, allergeni, immagini } = await api('/api/cassa/prodotti');
  const NOMI_ALLERGENI = { glutine: 'glutine', frutta_guscio: 'frutta a guscio', arachidi: 'arachidi', soia: 'soia', sedano: 'sedano', senape: 'senape', sesamo: 'sesamo', solfiti: 'solfiti', lupini: 'lupini' };
  let html = `<div class="riga"><h2 style="margin:0">Menù</h2><span class="spazio"></span><button id="btn-nuovo">+ Nuovo prodotto</button></div>
    <p class="tenue">Massimo ${max} prodotti per reparto.</p>`;
  for (const r of reparti) {
    const lista = prodotti.filter((p) => p.department_id === r.id);
    html += `<div class="carta"><h3>${esc(r.name_it)} (${lista.length}/${max})</h3>
      <table><thead><tr><th>Nome IT</th><th>Nome EN</th><th class="num">Prezzo</th><th>Disponibile</th><th></th></tr></thead><tbody>
      ${lista.map((p) => `<tr><td>${esc(p.name_it)}${p.gluten_free ? ` <span class="caratteristica">${icona('wheat')} Senza glutine</span>` : ''}${p.spicy ? ` <span class="caratteristica">${icona('flame-kindling')} Piccante</span>` : ''}<br>
        <small class="tenue">${icona('triangle-alert')} Allergeni: ${p.allergens ? esc(p.allergens.split(',').map((a) => NOMI_ALLERGENI[a] || a).join(', ')) : 'nessuno'}</small><br><small class="tenue">${esc(p.description_it)}</small></td>
        <td>${esc(p.name_en)}</td><td class="num">${euro(p.price)}</td><td>${p.available ? `${icona('circle-check')} Sì` : `${icona('ban')} Esaurito`}<br>
          <button class="link piccolo" data-disp="${p.id}" data-valore="${p.available ? '0' : '1'}">${p.available ? 'Segna esaurito' : 'Rimetti disponibile'}</button></td>
        <td><button class="piccolo secondario" data-modifica="${p.id}">Modifica</button>
            <button class="piccolo pericolo" data-elimina="${p.id}">Elimina</button></td></tr>`).join('')}
      </tbody></table></div>`;
  }
  contenuto.innerHTML = html;

  const apriForm = (p) => {
    p = p || { department_id: reparti[0].id, price: '', available: true, gluten_free: false, spicy: false, allergens: '', name_it: '', name_en: '', description_it: '', description_en: '' };
    apriModale(`<h2>${p.id ? 'Modifica' : 'Nuovo'} prodotto</h2>
      <form id="form-prodotto">
        <label for="f-rep">Reparto</label>
        <select id="f-rep">${reparti.map((r) => `<option value="${r.id}" ${r.id === p.department_id ? 'selected' : ''}>${esc(r.name_it)}</option>`).join('')}</select>
        <label for="f-nit">Nome (italiano)</label><input id="f-nit" required value="${esc(p.name_it)}">
        <label for="f-dit">Descrizione (italiano)</label><input id="f-dit" value="${esc(p.description_it)}">
        <label for="f-nen">Nome (inglese)</label><input id="f-nen" required value="${esc(p.name_en)}">
        <label for="f-den">Descrizione (inglese)</label><input id="f-den" value="${esc(p.description_en)}">
        <label for="f-prezzo">Prezzo €</label><input id="f-prezzo" type="number" step="0.01" min="0.01" required value="${p.price}">
        <label><input type="checkbox" id="f-disp" ${p.available ? 'checked' : ''}> Disponibile</label>
        <label><input type="checkbox" id="f-gf" ${p.gluten_free ? 'checked' : ''}> ${icona('wheat')} Senza glutine</label>
        <label><input type="checkbox" id="f-spicy" ${p.spicy ? 'checked' : ''}> ${icona('flame-kindling')} Piccante</label>
        <label for="f-img">Immagine del piatto</label>
        <div class="riga"><select id="f-img" style="flex:1"><option value="">Nessuna (icona del reparto)</option>
          ${immagini.map((f) => `<option value="${esc(f)}" ${f === p.image ? 'selected' : ''}>${esc(f.replace('img/piatti/', ''))}</option>`).join('')}</select>
          <img id="f-img-anteprima" class="anteprima-piatto ${p.image ? '' : 'nascosto'}" src="/${esc(p.image || '')}" alt=""></div>
        <p class="tenue piccolo">Per usare una foto vera copiala nella cartella <code>public/img/piatti</code> e ricarica la pagina.</p>
        <fieldset class="allergeni-form"><legend>${icona('triangle-alert')} Allergeni</legend>
          ${allergeni.map((a) => `<label class="casella"><input type="checkbox" data-allergene="${a}" ${(p.allergens || '').split(',').includes(a) ? 'checked' : ''}> ${NOMI_ALLERGENI[a]}</label>`).join('')}
        </fieldset>
        <p class="riga"><button type="submit">Salva</button><button type="button" class="secondario" data-chiudi>Annulla</button></p>
      </form>`);
    document.getElementById('f-img').onchange = (e) => {
      const anteprima = document.getElementById('f-img-anteprima');
      anteprima.classList.toggle('nascosto', !e.target.value);
      if (e.target.value) anteprima.src = '/' + e.target.value;
    };
    document.getElementById('form-prodotto').onsubmit = (e) => {
      e.preventDefault();
      const dati = {
        department_id: document.getElementById('f-rep').value,
        name_it: document.getElementById('f-nit').value, description_it: document.getElementById('f-dit').value,
        name_en: document.getElementById('f-nen').value, description_en: document.getElementById('f-den').value,
        price: document.getElementById('f-prezzo').value, available: document.getElementById('f-disp').checked,
        gluten_free: document.getElementById('f-gf').checked, spicy: document.getElementById('f-spicy').checked,
        allergens: [...document.querySelectorAll('[data-allergene]:checked')].map((c) => c.dataset.allergene),
        image: document.getElementById('f-img').value
      };
      prova(async () => {
        await api('/api/cassa/prodotti' + (p.id ? '/' + p.id : ''), p.id ? 'PUT' : 'POST', dati);
        chiudiModale();
        toast('Prodotto salvato');
      });
    };
  };
  document.getElementById('btn-nuovo').onclick = () => apriForm();
  contenuto.querySelectorAll('[data-disp]').forEach((b) => b.onclick = () => prova(() =>
    api(`/api/cassa/prodotti/${b.dataset.disp}/disponibile`, 'PATCH', { available: b.dataset.valore === '1' })));
  contenuto.querySelectorAll('[data-modifica]').forEach((b) => b.onclick = () => apriForm(prodotti.find((p) => p.id === Number(b.dataset.modifica))));
  contenuto.querySelectorAll('[data-elimina]').forEach((b) => b.onclick = () => prova(async () => {
    if (!(await conferma({ titolo: 'Eliminare il prodotto dal menù?', testo: 'I clienti non lo vedranno più. Gli ordini già fatti restano nello storico.', ok: 'Elimina', pericolo: true }))) return;
    await api('/api/cassa/prodotti/' + b.dataset.elimina, 'DELETE');
    toast('Prodotto eliminato');
  }));
}

// ------------------------------------------------------------
// SCHEDA DOCUMENTI FISCALI: registratore telematico simulato
// ------------------------------------------------------------
async function disegnaFiscale() {
  const { rt, documenti } = await api('/api/cassa/rt');
  contenuto.innerHTML = `
    <h2>Registratore telematico</h2>
    <div class="carta">
      <div>${esc(rt.name)} · ${esc(rt.model)} · matricola <code>${esc(rt.serial)}</code></div>
      <p>${rt.online ? `${icona('circle-dot')} Online` : `${icona('circle-alert')} Offline: la chiusura dei conti verrà bloccata`}</p>
      <button class="piccolo ${rt.online ? 'secondario' : ''}" id="btn-rt">${rt.online ? 'Simula RT non raggiungibile' : 'Riporta RT online'}</button>
      <p class="tenue piccolo">${icona('triangle-alert')} Simulazione didattica: i documenti qui non hanno valore fiscale. Con un RT reale serve conoscere marca, modello e protocollo.</p>
    </div>
    <div class="carta"><h3>Documenti emessi</h3>
      <table><thead><tr><th>N.</th><th>Data</th><th>Tavolo</th><th>Esito</th><th class="num">Totale</th><th></th></tr></thead><tbody>
      ${documenti.map((f) => `<tr><td>${esc(f.doc_number)}</td><td>${esc(f.created_at)}</td><td>${f.tavolo}</td>
        <td>${f.status === 'emesso' ? `${icona('circle-check')} Emesso` : `${icona('circle-x')} Errore RT`}</td><td class="num">${euro(f.total)}</td>
        <td><button class="piccolo secondario" data-doc="${f.id}">Vedi</button></td></tr>`).join('')}
      </tbody></table></div>`;
  document.getElementById('btn-rt').onclick = () => prova(() => api('/api/cassa/rt', 'PATCH', { online: !rt.online }));
  contenuto.querySelectorAll('[data-doc]').forEach((b) => b.onclick = () => {
    const f = documenti.find((x) => x.id === Number(b.dataset.doc));
    apriModale(`<pre class="scontrino">${esc(f.content)}</pre><p class="riga"><button onclick="window.print()">Stampa</button><button class="secondario" data-chiudi>Chiudi</button></p>`);
  });
}

// ------------------------------------------------------------
// SCHEDA OGGI: riepilogo della giornata
// ------------------------------------------------------------
let dataRiepilogo = '';

// Classifica scelta nella scheda Oggi: '' = tutti i reparti, altrimenti il codice del reparto
let repartoTop = '';
const ICONE_REPARTO = { pizzeria: `${icona('pizza')}`, ristorante: `${icona('soup')}`, bar: `${icona('wine')}` };

// Elenco con barre: piatti più venduti (mostraReparto = scrive il reparto accanto al nome)
function htmlClassifica(piatti, mostraReparto) {
  if (!piatti.length) return htmlVuoto(`${icona('inbox')}`, 'Nessun ordine in questo giorno');
  const massimo = Math.max(1, ...piatti.map((p) => p.quantita));
  // Posizione "a pari merito": chi ha venduto gli stessi pezzi ha lo stesso numero
  // (es. 5, 5, 3 pezzi -> posti 1, 1, 3), quindi anche lo stesso colore.
  const posto = (p) => 1 + piatti.filter((altro) => altro.quantita > p.quantita).length;
  return piatti.map((p) => `
    <div class="barra-top">
      <div class="riga"><strong><span class="posto posto-${posto(p)}" ${piatti.some((altro) => altro !== p && altro.quantita === p.quantita) ? 'title="A pari merito"' : ''}>${posto(p)}</span> ${esc(p.nome)}</strong>
        ${mostraReparto ? `<span class="tenue piccolo">${esc(p.reparto)}</span>` : ''}
        <span class="spazio"></span><span>${p.quantita} pz · ${euro(p.importo)}</span></div>
      <div class="barra-sfondo"><div class="barra-piena" style="width:${Math.round((p.quantita / massimo) * 100)}%"></div></div>
    </div>`).join('');
}

// ---- Grafico dell'andamento degli incassi (SVG disegnato a mano, senza librerie) ----
let giorniGrafico = 7; // 7 o 30

// Variazione percentuale rispetto al periodo precedente, con freccia e colore
function htmlVariazione(ora, prima, formato) {
  if (!prima && !ora) return '<span class="variazione pari">= come il periodo prima</span>';
  if (!prima) return '<span class="variazione su">▲ nuovo (prima: 0)</span>';
  const perc = Math.round(((ora - prima) / prima) * 100);
  const classe = perc > 0 ? 'su' : perc < 0 ? 'giu' : 'pari';
  const freccia = perc > 0 ? '▲' : perc < 0 ? '▼' : '=';
  return `<span class="variazione ${classe}">${freccia} ${perc > 0 ? '+' : ''}${perc}% <span class="tenue">(prima: ${formato(prima)})</span></span>`;
}

// Barra con gli angoli in alto arrotondati (4px), appoggiata sull'asse
function pathBarra(x, y, w, h) {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

function htmlGrafico(a) {
  const L = 720, H = 230, sx = 52, dx = 10, su = 14, giu = 28; // dimensioni e margini
  const larghezza = L - sx - dx, altezza = H - su - giu;
  const massimo = Math.max(...a.serie.map((g) => g.incasso));
  // Scala "tonda" per l'asse: 0, 1/3, 2/3, massimo arrotondato
  const passo = massimo > 0 ? Math.ceil(massimo / 3 / 10) * 10 : 10;
  const top = passo * 3;
  const y = (v) => su + altezza - (v / top) * altezza;
  const banda = larghezza / a.serie.length;
  const w = Math.min(28, banda * 0.6);
  let svg = `<svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Incasso giornaliero degli ultimi ${a.giorni} giorni">`;
  for (let i = 0; i <= 3; i++) {
    const v = passo * i;
    svg += `<line class="asse" x1="${sx}" x2="${L - dx}" y1="${y(v)}" y2="${y(v)}" ${i ? 'stroke-dasharray="2 4"' : ''}/>
      <text x="${sx - 6}" y="${y(v) + 4}" text-anchor="end">€ ${v}</text>`;
  }
  a.serie.forEach((g, i) => {
    const cx = sx + banda * i + banda / 2;
    const h = Math.max(g.incasso > 0 ? 2 : 1, (g.incasso / top) * altezza);
    const giorno = new Date(g.giorno + 'T12:00');
    // Etichette dei giorni: tutte con 7 giorni, una ogni 5 con 30 (più l'ultima)
    if (a.giorni === 7 || i % 5 === 0 || i === a.serie.length - 1) {
      const testo = a.giorni === 7 ? giorno.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }) : giorno.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
      svg += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${testo}</text>`;
    }
    // Zona invisibile più grande della barra: rende facile il passaggio del mouse
    svg += `<rect class="zona" x="${sx + banda * i}" y="${su}" width="${banda}" height="${altezza}" fill="transparent"
        data-i="${i}" tabindex="0" aria-label="${dataItaliana(g.giorno)}: ${euro(g.incasso)}"></rect>
      <path class="barra-dato ${g.incasso ? '' : 'vuota'}" data-barra="${i}" d="${pathBarra(cx - w / 2, y(0) - h, w, h)}"></path>`;
  });
  return svg + '</svg>';
}

async function disegnaAndamento(fine) {
  const box = document.getElementById('box-andamento');
  if (!box) return;
  const a = await api(`/api/cassa/andamento?giorni=${giorniGrafico}&fine=${fine}`);
  const p = a.precedente;
  box.innerHTML = `
    <div class="riga"><h3 style="margin:0">${icona('trending-up')} Andamento degli incassi</h3><span class="spazio"></span>
      <div class="schede" role="group" aria-label="Periodo" style="margin:0">
        ${[7, 30].map((n) => `<button class="piccolo ${giorniGrafico === n ? 'attiva' : ''}" data-giorni="${n}" aria-pressed="${giorniGrafico === n}">Ultimi ${n} giorni</button>`).join('')}
      </div></div>
    <p class="tenue piccolo">Dal ${dataItaliana(a.dal)} al ${dataItaliana(a.al)}, confrontati con i ${a.giorni} giorni precedenti (${dataItaliana(p.dal)} – ${dataItaliana(p.al)}).</p>
    <div class="tessere-confronto">
      <div class="tessera"><div class="tenue piccolo">${icona('banknote')} Incasso del periodo</div><div class="valore">${euro(a.totale)}</div>${htmlVariazione(a.totale, p.totale, euro)}</div>
      <div class="tessera"><div class="tenue piccolo">${icona('calendar')} Media al giorno</div><div class="valore">${euro(a.media)}</div>${htmlVariazione(a.media, p.media, euro)}</div>
      <div class="tessera"><div class="tenue piccolo">${icona('receipt')} Conti chiusi</div><div class="valore">${a.conti}</div>${htmlVariazione(a.conti, p.conti, String)}</div>
    </div>
    <div class="grafico-incassi" style="position:relative">${htmlGrafico(a)}<div class="suggerimento-grafico nascosto" role="status"></div></div>
    <details><summary class="piccolo">Mostra come tabella</summary>
      <table><thead><tr><th>Giorno</th><th class="num">Conti chiusi</th><th class="num">Incasso</th></tr></thead><tbody>
      ${a.serie.map((g) => `<tr><td>${dataItaliana(g.giorno)}</td><td class="num">${g.conti}</td><td class="num">${euro(g.incasso)}</td></tr>`).join('')}
      </tbody><tfoot><tr><th>Totale</th><th class="num">${a.conti}</th><th class="num">${euro(a.totale)}</th></tr></tfoot></table>
    </details>`;
  box.querySelectorAll('[data-giorni]').forEach((b) => b.onclick = () => { giorniGrafico = Number(b.dataset.giorni); disegnaAndamento(fine); });
  // Suggerimento al passaggio del mouse (o con il tasto Tab) su ogni barra
  const grafico = box.querySelector('.grafico-incassi');
  const suggerimento = grafico.querySelector('.suggerimento-grafico');
  const mostra = (zona) => {
    const g = a.serie[Number(zona.dataset.i)];
    const giorno = new Date(g.giorno + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    suggerimento.innerHTML = `<strong>${euro(g.incasso)}</strong> · ${g.conti} ${g.conti === 1 ? 'conto' : 'conti'}<br>${giorno}`;
    const barra = grafico.querySelector(`[data-barra="${zona.dataset.i}"]`);
    grafico.querySelectorAll('.evidenziata').forEach((el) => el.classList.remove('evidenziata'));
    barra.classList.add('evidenziata');
    const r = barra.getBoundingClientRect(), base = grafico.getBoundingClientRect();
    suggerimento.style.left = (r.left - base.left + r.width / 2) + 'px';
    suggerimento.style.top = (r.top - base.top - 4) + 'px';
    suggerimento.classList.remove('nascosto');
  };
  const nascondi = () => { suggerimento.classList.add('nascosto'); grafico.querySelectorAll('.evidenziata').forEach((el) => el.classList.remove('evidenziata')); };
  grafico.querySelectorAll('.zona').forEach((z) => {
    z.addEventListener('mouseenter', () => mostra(z));
    z.addEventListener('focus', () => mostra(z));
    z.addEventListener('mouseleave', nascondi);
    z.addEventListener('blur', nascondi);
  });
}

// Stelline per la media delle valutazioni (es. 4,3 -> ★★★★☆)
function htmlStelle(media) {
  const piene = Math.round(media);
  return `<span class="stelle-media" aria-label="${media} su 5">${'★'.repeat(piene)}${'☆'.repeat(5 - piene)}</span>`;
}

async function disegnaRiepilogo() {
  const r = await api('/api/cassa/riepilogo' + (dataRiepilogo ? '?data=' + dataRiepilogo : ''));
  dataRiepilogo = r.data;
  const scelto = r.per_reparto.find((d) => d.code === repartoTop);
  const dataLeggibile = new Date(r.data + 'T12:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  contenuto.innerHTML = `
    <div class="riga"><h2 style="margin:0">Riepilogo della giornata</h2><span class="spazio"></span>
      <label for="data-riepilogo" style="margin:0">Giorno</label>
      <input type="date" id="data-riepilogo" value="${r.data}" style="width:auto"></div>
    <p class="tenue">${esc(dataLeggibile)}</p>

    <div class="griglia" style="grid-template-columns: repeat(auto-fill, minmax(180px, 1fr))">
      <div class="carta numero-grande"><div class="tenue">${icona('banknote')} Incasso</div><strong>${euro(r.incasso)}</strong></div>
      <div class="carta numero-grande"><div class="tenue">${icona('receipt')} Conti chiusi</div><strong>${r.conti}</strong></div>
      <div class="carta numero-grande"><div class="tenue">${icona('trending-up')} Media per conto</div><strong>${euro(r.scontrino_medio)}</strong></div>
      <div class="carta numero-grande"><div class="tenue">${icona('armchair')} Tavoli aperti</div><strong>${r.tavoli}</strong></div>
      <div class="carta numero-grande"><div class="tenue">${icona('users')} Clienti</div><strong>${r.clienti}</strong></div>
    </div>

    <div class="griglia" style="grid-template-columns: repeat(auto-fit, minmax(380px, 1fr))">
      <div class="carta"><h3>${icona('trophy')} I 5 piatti più venduti ${scelto ? `· ${ICONE_REPARTO[scelto.code]} ${esc(scelto.reparto)}` : ''}</h3>
        <div class="schede" role="group" aria-label="Classifica per reparto">
          <button class="piccolo ${repartoTop === '' ? 'attiva' : ''}" data-top="" aria-pressed="${repartoTop === ''}">Tutti</button>
          ${r.per_reparto.map((d) => `<button class="piccolo ${repartoTop === d.code ? 'attiva' : ''}" data-top="${d.code}" aria-pressed="${repartoTop === d.code}">
            ${ICONE_REPARTO[d.code] || ''} ${esc(d.reparto)}</button>`).join('')}
        </div>
        ${scelto ? `<p class="tenue piccolo">${scelto.quantita} pezzi venduti nel reparto · ${euro(scelto.importo)}</p>
          ${htmlClassifica(scelto.top, false)}` : htmlClassifica(r.top, true)}
      </div>
      <div class="carta"><h3>${icona('credit-card')} Incasso per metodo</h3>
        ${r.per_metodo.length ? `<table><thead><tr><th>Metodo</th><th class="num">Pagamenti</th><th class="num">Totale</th></tr></thead><tbody>
          ${r.per_metodo.map((m) => `<tr><td>${esc(m.metodo)}</td><td class="num">${m.numero}</td><td class="num">${euro(m.totale)}</td></tr>`).join('')}
          </tbody><tfoot><tr><th>Totale</th><th></th><th class="num">${euro(r.incasso)}</th></tr></tfoot></table>`
          : htmlVuoto(`${icona('moon')}`, 'Nessun pagamento in questo giorno')}
      </div>
    </div>
      <div class="carta"><h3>${icona('chart-column')} Vendite per reparto</h3>
        <table><thead><tr><th>Reparto</th><th class="num">Pezzi</th><th class="num">Importo</th><th>Il più venduto</th></tr></thead><tbody>
        ${r.per_reparto.map((d) => `<tr><td style="white-space:nowrap">${ICONE_REPARTO[d.code] || ''} ${esc(d.reparto)}</td><td class="num">${d.quantita}</td>
          <td class="num">${euro(d.importo)}</td><td>${d.top[0] ? esc(d.top[0].nome) : '<span class="tenue">—</span>'}</td></tr>`).join('')}
        </tbody></table>
      </div>
    <div class="carta" id="box-andamento">${htmlCaricamento('Carico il grafico...')}</div>
    <div class="carta"><h3>${icona('star')} Valutazioni dei clienti</h3>
      ${r.valutazioni.length ? `<table><thead><tr><th>Piatto</th><th>Media</th><th class="num">Voti</th></tr></thead><tbody>
        ${r.valutazioni.map((v) => `<tr><td>${esc(v.nome)}</td><td>${htmlStelle(v.media)} <strong>${String(v.media).replace('.', ',')}</strong></td>
          <td class="num">${v.numero}</td></tr>`).join('')}</tbody></table>
        <p class="tenue piccolo">I clienti votano da 1 a 5 stelle i piatti già consegnati, dalla scheda "Mio riepilogo".</p>`
        : htmlVuoto(`${icona('star')}`, 'Nessuna valutazione in questo giorno', 'I clienti possono votare i piatti consegnati dalla scheda "Mio riepilogo".')}
      <button class="piccolo secondario" id="vai-storico-voti">${icona('history')} Storico delle valutazioni</button>
    </div>`;
  // Porta allo storico delle valutazioni (scheda Storico, in fondo)
  document.getElementById('vai-storico-voti').onclick = async () => {
    schedaAttiva = 'storico';
    document.querySelectorAll('[data-scheda]').forEach((b) => b.classList.toggle('attiva', b.dataset.scheda === 'storico'));
    await disegna();
    document.getElementById('carta-valutazioni')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  disegnaAndamento(r.data);
  document.getElementById('data-riepilogo').onchange = (e) => { dataRiepilogo = e.target.value; disegna(); };
  contenuto.querySelectorAll('[data-top]').forEach((b) => b.onclick = () => { repartoTop = b.dataset.top; disegna(); });
}

// ------------------------------------------------------------
// SCHEDA STORICO: transazioni e registro operazioni
// ------------------------------------------------------------
// Filtri scelti nello storico (restano finché non si ricarica la pagina)
const filtriTransazioni = {};
const filtriRegistro = {};
// Valutazioni: di partenza gli ultimi 30 giorni (le date si calcolano quando si apre la scheda)
let filtriValutazioni = null;
const NOMI_METODO = { contanti: 'Contanti', debito: 'Carta di debito', credito: 'Carta di credito', satispay: 'Satispay' };

// Data di oggi meno "giorni", nel formato AAAA-MM-GG (ora locale)
function dataISO(giorni = 0) {
  const d = new Date();
  d.setDate(d.getDate() - giorni);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const PERIODI_RAPIDI = {
  oggi: [`${icona('calendar')} Oggi`, () => [dataISO(0), dataISO(0)]],
  ieri: ['Ieri', () => [dataISO(1), dataISO(1)]],
  sette: ['Ultimi 7 giorni', () => [dataISO(6), dataISO(0)]]
};

// Campi comuni ai due moduli di filtro: periodo, orario, tavolo, modalità di conto
function campiFiltroComuni(prefisso, f) {
  return `
    <div class="periodi-rapidi">${Object.entries(PERIODI_RAPIDI).map(([k, [nome, calcola]]) => {
      const [dal, al] = calcola();
      const attivo = f.data_da === dal && f.data_a === al;
      return `<button type="button" class="piccolo ${attivo ? '' : 'secondario'}" data-periodo="${k}" aria-pressed="${attivo}">${nome}</button>`;
    }).join('')}</div>
    <div><label for="${prefisso}-dal">Dal giorno</label><input id="${prefisso}-dal" name="data_da" type="date" value="${esc(f.data_da || '')}"></div>
    <div><label for="${prefisso}-al">Al giorno</label><input id="${prefisso}-al" name="data_a" type="date" value="${esc(f.data_a || '')}"></div>
    <div><label for="${prefisso}-ora-da">Dalle ore</label><input id="${prefisso}-ora-da" name="ora_da" type="time" value="${esc(f.ora_da || '')}"></div>
    <div><label for="${prefisso}-ora-a">Alle ore</label><input id="${prefisso}-ora-a" name="ora_a" type="time" value="${esc(f.ora_a || '')}"></div>
    <div><label for="${prefisso}-tavolo">Tavolo</label><select id="${prefisso}-tavolo" name="tavolo"><option value="">Tutti</option>
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}" ${String(n) === f.tavolo ? 'selected' : ''}>Tavolo ${n}</option>`).join('')}</select></div>
    <div><label for="${prefisso}-modo">Modalità di conto</label><select id="${prefisso}-modo" name="modo"><option value="">Tutte</option>
      ${Object.entries(NOMI_MODO).map(([v, n]) => `<option value="${v}" ${v === f.modo ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
}

// Legge i campi compilati di un modulo e li mette nell'oggetto dei filtri
// (cambiando un filtro si torna sempre alla pagina 1)
function leggiFiltri(form, filtri) {
  Object.keys(filtri).forEach((k) => delete filtri[k]);
  for (const [k, v] of new FormData(form)) if (v !== '') filtri[k] = v;
}

// Barra sotto la tabella: pagina precedente / successiva + esporta CSV
function htmlPagine(ris, tipo, filtri) {
  const csv = `/api/cassa/${tipo}?` + new URLSearchParams({ ...filtri, formato: 'csv' });
  return `<div class="riga paginazione">
    <button class="piccolo secondario" data-pagina-${tipo}="${ris.pagina - 1}" ${ris.pagina > 1 ? '' : 'disabled'}>← Precedenti</button>
    <span class="piccolo">Pagina ${ris.pagina} di ${ris.pagine}</span>
    <button class="piccolo secondario" data-pagina-${tipo}="${ris.pagina + 1}" ${ris.pagina < ris.pagine ? '' : 'disabled'}>Successive →</button>
    <span class="spazio"></span>
    <a class="pulsante-link piccolo" href="${csv}" download>⬇️ Esporta CSV (Excel)</a></div>`;
}

async function disegnaStorico() {
  if (!filtriValutazioni) filtriValutazioni = { data_da: dataISO(29), data_a: dataISO(0) };
  const [trans, reg, val] = await Promise.all([
    api('/api/cassa/transazioni?' + new URLSearchParams(filtriTransazioni)),
    api('/api/cassa/registro?' + new URLSearchParams(filtriRegistro)),
    api('/api/cassa/valutazioni?' + new URLSearchParams(filtriValutazioni))
  ]);
  const nT = Object.keys(filtriTransazioni).filter((k) => k !== 'pagina').length;
  const nR = Object.keys(filtriRegistro).filter((k) => k !== 'pagina').length;
  contenuto.innerHTML = `
    <h2>Storico</h2>
    <div class="carta"><h3>Transazioni</h3>
      <form id="form-filtri-transazioni" class="filtri">
        ${campiFiltroComuni('ft', filtriTransazioni)}
        <div><label for="ft-metodo">Metodo</label><select id="ft-metodo" name="metodo"><option value="">Tutti</option>
          ${Object.entries(NOMI_METODO).map(([v, n]) => `<option value="${v}" ${v === filtriTransazioni.metodo ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div><label for="ft-min">Importo da €</label><input id="ft-min" name="importo_min" type="number" step="0.01" min="0" value="${esc(filtriTransazioni.importo_min || '')}"></div>
        <div><label for="ft-max">Importo fino a €</label><input id="ft-max" name="importo_max" type="number" step="0.01" min="0" value="${esc(filtriTransazioni.importo_max || '')}"></div>
        <div class="pulsanti-filtro"><button type="button" class="secondario" id="azzera-transazioni" ${nT ? '' : 'disabled'}>${icona('x')} Azzera filtri</button></div>
      </form>
      <p class="totale-risultati" id="totale-transazioni"><strong>${trans.trovate}</strong> ${trans.trovate === 1 ? 'transazione' : 'transazioni'}
        · incasso approvato <strong>${euro(trans.incasso)}</strong></p>
      ${trans.righe.length === 0 ? htmlVuoto(`${icona('search')}`, 'Nessuna transazione trovata', 'Prova a togliere qualche filtro con "Azzera filtri".') : `
      <table><thead><tr><th>#</th><th>Data</th><th>Ora</th><th>Tavolo</th><th>Modalità</th><th>Metodo</th><th>Esito</th><th class="num">Importo</th></tr></thead><tbody>
      ${trans.righe.map((p) => `<tr><td>${p.id}</td><td>${esc(dataItaliana(p.created_at))}</td><td>${esc(p.created_at.slice(11, 16))}</td>
        <td>${p.tavolo}</td><td>${esc(NOMI_MODO[p.mode])}</td>
        <td>${esc(p.metodo)}</td><td>${{ approvato: `${icona('circle-check')} Approvato`, rifiutato: `${icona('circle-x')} Rifiutato`, in_attesa: `${icona('hourglass')} In attesa` }[p.status]}</td><td class="num">${euro(p.amount)}</td></tr>`).join('')}
      </tbody></table>`}
      ${htmlPagine(trans, 'transazioni', filtriTransazioni)}</div>
    <div class="carta"><h3>Registro operazioni</h3>
      <form id="form-filtri-registro" class="filtri">
        ${campiFiltroComuni('fr', filtriRegistro)}
        <div class="pulsanti-filtro"><button type="button" class="secondario" id="azzera-registro" ${nR ? '' : 'disabled'}>${icona('x')} Azzera filtri</button></div>
      </form>
      <p class="tenue piccolo">I risultati si aggiornano da soli quando cambi un filtro. "Modalità di conto" mostra le operazioni dei tavoli il cui conto è stato fatto in quel modo.</p>
      <p class="totale-risultati" id="totale-registro"><strong>${reg.trovate}</strong> ${reg.trovate === 1 ? 'operazione' : 'operazioni'}</p>
      ${reg.righe.length === 0 ? htmlVuoto(`${icona('search')}`, 'Nessuna operazione trovata', 'Prova a togliere qualche filtro con "Azzera filtri".') : `
      <table><thead><tr><th>Data</th><th>Ora</th><th>Tavolo</th><th>Modalità</th><th>Chi</th><th>Operazione</th><th>Dettagli</th></tr></thead><tbody>
      ${reg.righe.map((r) => `<tr><td>${esc(dataItaliana(r.created_at))}</td><td>${esc(r.created_at.slice(11, 16))}</td>
        <td>${r.tavolo || '—'}</td><td>${r.mode ? esc(NOMI_MODO[r.mode]) : '—'}</td>
        <td>${esc(r.actor)}</td><td>${esc(r.action.replace(/_/g, ' '))}</td><td>${esc(r.details)}</td></tr>`).join('')}
      </tbody></table>`}
      ${htmlPagine(reg, 'registro', filtriRegistro)}</div>
    ${htmlValutazioni(val)}`;

  // Filtro automatico: appena un campo cambia, si rifà la ricerca (dalla pagina 1)
  const collega = (idForm, filtri, tipo) => {
    const form = document.getElementById(idForm);
    form.onsubmit = (e) => e.preventDefault();
    form.onchange = () => { leggiFiltri(form, filtri); disegna(); };
    form.querySelectorAll('[data-periodo]').forEach((b) => b.onclick = () => {
      const [dal, al] = PERIODI_RAPIDI[b.dataset.periodo][1]();
      form.elements.data_da.value = dal;
      form.elements.data_a.value = al;
      leggiFiltri(form, filtri);
      disegna();
    });
    contenuto.querySelectorAll(`[data-pagina-${tipo}]`).forEach((b) => b.onclick = () => {
      filtri.pagina = b.getAttribute(`data-pagina-${tipo}`);
      disegna();
    });
  };
  collega('form-filtri-transazioni', filtriTransazioni, 'transazioni');
  collega('form-filtri-registro', filtriRegistro, 'registro');
  document.getElementById('azzera-transazioni').onclick = () => { leggiFiltri(document.createElement('form'), filtriTransazioni); disegna(); };
  document.getElementById('azzera-registro').onclick = () => { leggiFiltri(document.createElement('form'), filtriRegistro); disegna(); };

  // Valutazioni: stessi comportamenti (filtro automatico e periodi rapidi)
  const formV = document.getElementById('form-filtri-valutazioni');
  formV.onsubmit = (e) => e.preventDefault();
  formV.onchange = () => { leggiFiltri(formV, filtriValutazioni); disegna(); };
  formV.querySelectorAll('[data-periodo-voti]').forEach((b) => b.onclick = () => {
    const [dal, al] = PERIODI_VALUTAZIONI[b.dataset.periodoVoti][1]();
    formV.elements.data_da.value = dal;
    formV.elements.data_a.value = al;
    leggiFiltri(formV, filtriValutazioni);
    disegna();
  });
}

// ---------------- STORICO DELLE VALUTAZIONI ----------------
// Solo la cassa vede le valutazioni di tutti: il cliente vede solo le sue stelle.
const PERIODI_VALUTAZIONI = {
  sette: ['Ultimi 7 giorni', () => [dataISO(6), dataISO(0)]],
  trenta: ['Ultimi 30 giorni', () => [dataISO(29), dataISO(0)]],
  tutto: ['Da sempre', () => ['', '']]
};
const REPARTI = { 1: 'Pizzeria', 2: 'Ristorante', 3: 'Bar' };
const SOGLIA_DA_MIGLIORARE = 3.5;
const virgola = (n) => String(n).replace('.', ',');

// Freccia che confronta la media con quella del periodo precedente
function htmlConfronto(p) {
  if (p.media_prima === undefined) return '';
  if (p.media_prima === null) return '<span class="tenue" title="Nessun voto nel periodo prima">—</span>';
  const diff = Math.round((p.media - p.media_prima) * 10) / 10;
  if (diff === 0) return '<span class="tenue">= uguale</span>';
  return `<span class="confronto ${diff > 0 ? 'su' : 'giu'}" title="Prima: ${virgola(p.media_prima)} (${p.voti_prima} voti)">${diff > 0 ? '▲ +' : '▼ −'}${virgola(Math.abs(diff))}</span>`;
}

function htmlValutazioni(v) {
  const f = filtriValutazioni;
  const daMigliorare = v.piatti.filter((p) => !p.pochi_voti && p.media < SOGLIA_DA_MIGLIORARE);
  const conPrima = v.precedente !== null;
  return `<div class="carta" id="carta-valutazioni"><h3>${icona('star')} Valutazioni dei clienti</h3>
    <p class="tenue piccolo">La media delle stelle che i clienti hanno dato a ogni piatto. I piatti che piacciono meno sono in alto; quelli con pochi voti sono in fondo. Questi dati li vede solo la cassa.</p>
    <form id="form-filtri-valutazioni" class="filtri">
      <div class="periodi-rapidi">${Object.entries(PERIODI_VALUTAZIONI).map(([k, [nome, calcola]]) => {
        const [dal, al] = calcola();
        const attivo = (f.data_da || '') === dal && (f.data_a || '') === al;
        return `<button type="button" class="piccolo ${attivo ? '' : 'secondario'}" data-periodo-voti="${k}" aria-pressed="${attivo}">${nome}</button>`;
      }).join('')}</div>
      <div><label for="fv-dal">Dal giorno</label><input id="fv-dal" name="data_da" type="date" value="${esc(f.data_da || '')}"></div>
      <div><label for="fv-al">Al giorno</label><input id="fv-al" name="data_a" type="date" value="${esc(f.data_a || '')}"></div>
      <div><label for="fv-reparto">Reparto</label><select id="fv-reparto" name="reparto"><option value="">Tutti</option>
        ${Object.entries(REPARTI).map(([id, nome]) => `<option value="${id}" ${id === f.reparto ? 'selected' : ''}>${nome}</option>`).join('')}</select></div>
    </form>
    <p class="totale-risultati"><strong>${v.voti}</strong> ${v.voti === 1 ? 'voto' : 'voti'}${v.voti ? ` · media generale <strong>${virgola(v.media)}</strong> su 5` : ''}
      ${daMigliorare.length ? ` · <span class="pill-migliorare">${daMigliorare.length} ${daMigliorare.length === 1 ? 'piatto' : 'piatti'} da migliorare</span>` : ''}</p>
    ${v.piatti.length === 0 ? htmlVuoto(icona('star'), 'Nessuna valutazione in questo periodo', 'Prova un periodo più lungo, per esempio "Da sempre".') : `
    <table class="tabella-valutazioni"><thead><tr><th>Piatto</th><th>Reparto</th><th>Media</th><th class="num">Voti</th><th class="num">Voti da 1-2 ★</th>
      ${conPrima ? `<th title="Dal ${dataItaliana(v.precedente.dal)} al ${dataItaliana(v.precedente.al)}">Rispetto al periodo prima</th>` : ''}<th>Ultimo voto</th></tr></thead><tbody>
    ${v.piatti.map((p) => `<tr class="${!p.pochi_voti && p.media < SOGLIA_DA_MIGLIORARE ? 'riga-migliorare' : ''}">
      <td>${esc(p.nome)}${!p.pochi_voti && p.media < SOGLIA_DA_MIGLIORARE ? ' <span class="pill-migliorare">da migliorare</span>' : ''}</td>
      <td>${esc(p.reparto)}</td>
      <td>${htmlStelle(p.media)} <strong>${virgola(p.media)}</strong>${p.pochi_voti ? ' <span class="tenue piccolo pochi-voti" title="Con meno di ' + v.voti_minimi + ' voti la media dice poco">pochi voti</span>' : ''}</td>
      <td class="num">${p.voti}</td><td class="num">${p.voti_bassi}</td>
      ${conPrima ? `<td>${htmlConfronto(p)}</td>` : ''}
      <td>${esc(dataItaliana(p.ultimo_voto))}</td></tr>`).join('')}
    </tbody></table>
    <p class="tenue piccolo">"Da migliorare" = media sotto ${virgola(SOGLIA_DA_MIGLIORARE)} con almeno ${v.voti_minimi} voti.${conPrima ? ` Il confronto è con i giorni subito prima (dal ${dataItaliana(v.precedente.dal)} al ${dataItaliana(v.precedente.al)}); "—" vuol dire che allora il piatto non aveva voti.` : ''}</p>`}
  </div>`;
}

// "2026-12-12 21:30:00" -> "12/12/2026"
function dataItaliana(testo) {
  const [a, m, g] = testo.slice(0, 10).split('-');
  return `${g}/${m}/${a}`;
}

// ------------------------------------------------------------
// SUONI E AVVISI: nuova comanda e piatto pronto
// Ogni 8 secondi la cassa controlla le comande: se c'è un ticket nuovo
// o una riga appena diventata "Pronto" mostra una notifica e fa un suono.
// ------------------------------------------------------------
let ticketVisti = null;   // id dei ticket già visti (null = primo controllo)
let prontiVisti = null;   // id delle righe già viste in stato "pronto"
let suoniAttivi = localStorage.getItem('linfa-suoni') !== 'no';
let audio = null;

// Suono sintetizzato con la Web Audio API (nessun file da scaricare)
function suona(note) {
  if (!suoniAttivi) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    note.forEach(([frequenza, inizio, durata]) => {
      const osc = audio.createOscillator();
      const volume = audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequenza;
      const t0 = audio.currentTime + inizio;
      volume.gain.setValueAtTime(0.0001, t0);
      volume.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, t0 + durata);
      osc.connect(volume).connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + durata + 0.05);
    });
  } catch { /* browser senza audio: pazienza */ }
}
const SUONO_COMANDA = [[660, 0, 0.18], [880, 0.2, 0.25]];
const SUONO_PRONTO = [[784, 0, 0.12], [988, 0.14, 0.12], [1175, 0.28, 0.3]];

function aggiornaPulsanteSuono() {
  const b = document.getElementById('btn-suono');
  b.innerHTML = icona(suoniAttivi ? 'bell' : 'bell-off');
  b.setAttribute('aria-pressed', String(suoniAttivi));
  b.title = suoniAttivi ? 'Suoni attivi: clicca per silenziare (S)' : 'Suoni spenti: clicca per attivarli (S)';
}
function cambiaSuoni() {
  suoniAttivi = !suoniAttivi;
  localStorage.setItem('linfa-suoni', suoniAttivi ? 'si' : 'no');
  aggiornaPulsanteSuono();
  toast(suoniAttivi ? 'Suoni degli avvisi attivati' : 'Suoni degli avvisi disattivati', 'info');
  suona(SUONO_COMANDA);
}
document.getElementById('btn-suono').addEventListener('click', cambiaSuoni);
aggiornaPulsanteSuono();

async function controllaNovita() {
  if (document.getElementById('sezione-app').classList.contains('nascosto')) return;
  let righe;
  try { righe = await api('/api/cassa/comande'); } catch { return; }
  const ticket = new Map();
  for (const r of righe) if (!ticket.has(r.ticket_id)) ticket.set(r.ticket_id, r);
  const pronti = righe.filter((r) => r.status === 'pronto');

  // Badge sulla scheda Comande: ticket con righe ancora da avviare
  const daAvviare = new Set(righe.filter((r) => r.status === 'ricevuto').map((r) => r.ticket_id)).size;
  const badge = document.getElementById('badge-comande');
  badge.textContent = daAvviare;
  badge.classList.toggle('nascosto', daAvviare === 0);

  if (ticketVisti) {
    const nuovi = [...ticket.values()].filter((r) => !ticketVisti.has(r.ticket_id));
    nuovi.forEach((r) => toast(`Nuova comanda: Tavolo ${r.tavolo} · ${r.reparto}`, 'avviso'));
    const appenaPronti = pronti.filter((r) => !prontiVisti.has(r.id));
    appenaPronti.forEach((r) => toast(`Pronto: ${r.quantity}× ${r.product_name} (Tavolo ${r.tavolo})`, 'ok'));
    if (nuovi.length) suona(SUONO_COMANDA);
    else if (appenaPronti.length) suona(SUONO_PRONTO);
    if ((nuovi.length || appenaPronti.length) && schedaAttiva === 'comande') disegna();
  }
  ticketVisti = new Set(ticket.keys());
  prontiVisti = new Set(pronti.map((r) => r.id));
  await controllaRichieste();
}

// Tasto R: apre il dettaglio del tavolo con la richiesta aperta più vecchia
async function apriProssimaRichiesta() {
  const richieste = await api('/api/cassa/richieste').catch(() => []);
  if (!richieste.length) return toast('Nessuna richiesta aperta dai tavoli', 'info');
  const r = richieste[0]; // il server le restituisce dalla più vecchia
  vaiAScheda('tavoli', r.session_id);
  toast(`Tavolo ${r.tavolo}: ${r.kind === 'conto' ? 'chiede il conto' : 'chiama il cameriere'}`, 'avviso');
}

// Richieste dei clienti (cameriere / conto): avviso, suono e badge sulla scheda Tavoli
let richiesteViste = null;
async function controllaRichieste() {
  let richieste;
  try { richieste = await api('/api/cassa/richieste'); } catch { return; }
  const badge = document.getElementById('badge-tavoli');
  badge.textContent = richieste.length;
  badge.classList.toggle('nascosto', richieste.length === 0);
  if (richiesteViste) {
    const nuove = richieste.filter((r) => !richiesteViste.has(r.id));
    nuove.forEach((r) => toast(`Tavolo ${r.tavolo}: ${r.kind === 'conto' ? 'chiede il conto' : 'chiama il cameriere'}`, 'avviso'));
    if (nuove.length) {
      suona(SUONO_PRONTO);
      if (schedaAttiva === 'tavoli') disegna();
    }
  }
  richiesteViste = new Set(richieste.map((r) => r.id));
}
setInterval(controllaNovita, 8000);

// ------------------------------------------------------------
// SCORCIATOIE DA TASTIERA
//   1-7 = schede · R = prossima richiesta dai tavoli · S = suoni · T = tema · ? = aiuto · Esc = chiudi finestra
// (non funzionano mentre si scrive in un campo)
// ------------------------------------------------------------
const SCHEDE_TASTI = ['tavoli', 'comande', 'stampanti', 'prodotti', 'fiscale', 'riepilogo', 'storico'];
function mostraAiutoTastiera() {
  const nomi = [...document.querySelectorAll('[data-scheda]')].map((b) => b.textContent.replace(/\d+$/, '').trim());
  apriModale(`<h2>${icona('keyboard')} Scorciatoie da tastiera</h2>
    <table><tbody>
      ${nomi.map((n, i) => `<tr><td><kbd>${i + 1}</kbd></td><td>${esc(n)}</td></tr>`).join('')}
      <tr><td><kbd>R</kbd></td><td>${icona('hand')} Apre il tavolo che chiama il cameriere o chiede il conto (dal più vecchio)</td></tr>
      <tr><td><kbd>S</kbd></td><td>${icona('bell')} Suoni degli avvisi sì/no</td></tr>
      <tr><td><kbd>T</kbd></td><td>${icona('sun-moon')} Tema chiaro/scuro</td></tr>
      <tr><td><kbd>?</kbd></td><td>Questo aiuto</td></tr>
      <tr><td><kbd>Esc</kbd></td><td>Chiude la finestra aperta</td></tr>
    </tbody></table>
    <p class="tenue piccolo">Le scorciatoie non funzionano mentre stai scrivendo in un campo.</p>
    <p><button class="secondario" data-chiudi>Chiudi</button></p>`);
}
document.getElementById('btn-aiuto').addEventListener('click', mostraAiutoTastiera);

document.addEventListener('keydown', (e) => {
  const modaleAperta = !document.getElementById('modale').classList.contains('nascosto');
  if (e.key === 'Escape' && modaleAperta) { chiudiModale(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (document.getElementById('sezione-app').classList.contains('nascosto')) return;
  if (document.querySelector('.conferma-sfondo') || modaleAperta) return;
  const tasto = e.key.toLowerCase();
  if (/^[1-7]$/.test(tasto)) vaiAScheda(SCHEDE_TASTI[Number(tasto) - 1]);
  else if (tasto === 'r') apriProssimaRichiesta();
  else if (tasto === 's') cambiaSuoni();
  else if (tasto === 't') document.getElementById('btn-tema').click();
  else if (e.key === '?') mostraAiutoTastiera();
  else return;
  e.preventDefault();
});

// ------------------------------------------------------------
// AVVIO + aggiornamento automatico
// ------------------------------------------------------------
inizializzaTema('linfa-tema-cassa', document.getElementById('btn-tema'), (tema) => {
  api('/api/cassa/tema', 'PATCH', { tema }).catch(() => {}); // se non è loggato non salva
});
avvia();

// Ogni 10 secondi aggiorna tavoli e comande (se non si sta scrivendo o con una finestra aperta)
setInterval(() => {
  const modaleAperta = !document.getElementById('modale').classList.contains('nascosto');
  const staScrivendo = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
  const app = !document.getElementById('sezione-app').classList.contains('nascosto');
  if (app && !modaleAperta && !staScrivendo && ['tavoli', 'comande', 'stampanti'].includes(schedaAttiva)) {
    // Nel dettaglio tavolo con un conto aperto non aggiorniamo, per non perdere le quote selezionate
    if (sessioneAperta && document.querySelector('[data-quota]:checked, [data-pagariga]:checked')) return;
    disegna();
  } else if (app) {
    aggiornaBarraStato(); // gli indicatori in alto restano sempre aggiornati
  }
}, 10000);
