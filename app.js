import { md, inline, esc } from './md.js';

const $app = document.getElementById('app');
const KEY = 'certclaude.v1';
const LETTERE = 'ABCDE';

// ---------- stato ----------
const vuoto = () => ({ lezioni: {}, moduli: {}, risposte: {}, flash: {}, sim: [], esami: {} });
let S;
try { S = Object.assign(vuoto(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = vuoto(); }
const salva = () => { S.aggiornato = new Date().toISOString(); localStorage.setItem(KEY, JSON.stringify(S)); };
const oggi = () => new Date().toISOString().slice(0, 10);

// ---------- contenuti ----------
let CORSI = null;
const cache = {};
async function json(path) {
  if (!cache[path]) cache[path] = fetch(path).then(r => { if (!r.ok) throw new Error(path); return r.json(); });
  return cache[path];
}
async function corsi() { return CORSI || (CORSI = (await json('content/corsi.json')).corsi); }
async function corso(cid) { return (await corsi()).find(c => c.id === cid); }
async function moduli(cid) {
  const c = await corso(cid);
  const res = await Promise.all(c.moduli.map(m => json(`content/${cid}/${m}.json`).catch(() => null)));
  return res.filter(Boolean);
}
async function modulo(cid, mid) { return json(`content/${cid}/${mid}.json`); }

// ---------- utilità ----------
const h = (strs, ...vals) => strs.reduce((a, s, i) => a + s + (i < vals.length ? vals[i] : ''), '');
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const giorniA = d => Math.ceil((new Date(d + 'T09:00:00') - new Date()) / 864e5);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const barra = (p, cls = '') => `<div class="bar ${cls}"><span style="width:${p}%"></span></div>`;
function lezioniFatte(mods) {
  let tot = 0, fatte = 0;
  for (const m of mods) for (const l of m.lezioni) { tot++; if (S.lezioni[l.id]) fatte++; }
  return { tot, fatte };
}
function prossima(mods) {
  for (const m of mods) for (const l of m.lezioni) if (!S.lezioni[l.id]) return { m, l };
  return null;
}
function statDomini(mods, cid) {
  const st = {};
  const tutte = [];
  for (const m of mods) { if (m.numero === 0) continue; for (const l of m.lezioni) tutte.push(...(l.quiz || [])); tutte.push(...(m.quiz_modulo || [])); }
  for (const q of tutte) {
    const r = S.risposte[q.id]; if (!r) continue;
    const d = st[q.dominio] || (st[q.dominio] = { ok: 0, tot: 0 });
    d.tot++; if (r.ok) d.ok++;
  }
  return st;
}

function header(titolo, indietro) {
  return h`<header class="top">${indietro ? `<a class="back" href="${indietro}" aria-label="Indietro">‹</a>` : '<span class="logo">◆</span>'}<h1>${esc(titolo)}</h1><a class="gear" href="#/impostazioni" aria-label="Impostazioni">⚙︎</a></header>`;
}
function render(html) { $app.innerHTML = html; window.scrollTo(0, 0); }

// ---------- viste ----------
async function vHome() {
  const cs = await corsi();
  let html = header('Certificazioni Claude');
  html += '<main>';
  for (const c of cs) {
    if (!c.attivo) { html += `<section class="card muted"><div class="tag">${c.codice}</div><h2>${esc(c.nome)}</h2><p>In arrivo.</p></section>`; continue; }
    const mods = await moduli(c.id);
    const { tot, fatte } = lezioniFatte(mods);
    const nx = prossima(mods);
    const dEsame = S.esami[c.id] || c.data_esame;
    const gg = giorniA(dEsame);
    html += h`<section class="card hero">
      <div class="tag">${c.codice}</div><h2>${esc(c.nome)}</h2>
      <div class="row"><span>${fatte}/${tot} lezioni</span><span>${gg > 0 ? `esame tra ${gg} giorni` : 'data esame passata'}</span></div>
      ${barra(pct(fatte, tot))}
      ${nx ? `<a class="btn primary" href="#/l/${c.id}/${nx.m.id}/${nx.l.id}">▶︎ Continua: ${esc(nx.l.titolo)}</a><p class="sub">${esc(nx.m.titolo)} · ~${nx.l.minuti || 20} min + quiz</p>`
            : `<a class="btn primary" href="#/sim/${c.id}">🏁 Tutte le lezioni fatte: simulazione d'esame</a>`}
      <div class="quick">
        <a href="#/c/${c.id}">📚 Moduli</a>
        <a href="#/ripasso/${c.id}">🔁 Ripasso errori</a>
        <a href="#/sim/${c.id}">⏱ Simulazione</a>
        <a href="#/stat/${c.id}">📊 Domini</a>
      </div>
    </section>`;
  }
  html += '</main>';
  render(html);
}

async function vCorso(cid) {
  const c = await corso(cid);
  const mods = await moduli(cid);
  let html = header(c.codice, '#/') + '<main>';
  for (const m of mods) {
    const n = m.lezioni.length, f = m.lezioni.filter(l => S.lezioni[l.id]).length;
    const qm = S.moduli[m.id];
    const dom = (m.domini || []).filter(d => c.domini[d]).map(d => `${c.domini[d][1]}%`).join(' + ');
    html += h`<a class="card mod ${f === n ? 'done' : ''}" href="#/m/${cid}/${m.id}">
      <div class="num">${m.numero}</div>
      <div class="grow"><h3>${esc(m.titolo)}</h3>
      <div class="row small"><span>${f}/${n} lezioni${dom && m.domini.length < 8 ? ` · peso ${dom}` : ''}</span><span>${qm ? `quiz ${qm.best}/${qm.tot}` : ''}</span></div>
      ${barra(pct(f, n))}</div></a>`;
  }
  html += `<a class="card mod" href="#/sim/${cid}"><div class="num">⏱</div><div class="grow"><h3>Simulazione d'esame</h3><div class="row small"><span>${S.sim.length ? `ultima: ${S.sim[S.sim.length - 1].pct}%` : 'non ancora fatta'}</span></div></div></a>`;
  render(html + '</main>');
}

async function vModulo(cid, mid) {
  const m = await modulo(cid, mid);
  let html = header(`Modulo ${m.numero}`, `#/c/${cid}`) + '<main>';
  html += h`<section class="card"><h2>${esc(m.titolo)}</h2><div class="prose">${md(m.intro || '')}</div></section><ol class="lessons">`;
  for (const l of m.lezioni) {
    const st = S.lezioni[l.id];
    html += h`<li><a class="card lesson ${st ? 'done' : ''}" href="#/l/${cid}/${mid}/${l.id}">
      <span class="check">${st ? '✓' : ''}</span><span class="grow"><b>${esc(l.titolo)}</b><small>~${l.minuti || 20} min${st ? ` · quiz ${st.best}/${st.tot}` : ''}</small></span></a></li>`;
  }
  html += '</ol><div class="actions">';
  if (m.flashcard?.length) html += `<a class="btn" href="#/fc/${cid}/${mid}">🃏 Flashcard (${m.flashcard.length})</a>`;
  if (m.quiz_modulo?.length) html += `<a class="btn primary" href="#/qm/${cid}/${mid}">📝 Quiz di modulo (${m.quiz_modulo.length})</a>`;
  render(html + '</div></main>');
}

async function vLezione(cid, mid, lid) {
  const m = await modulo(cid, mid);
  const idx = m.lezioni.findIndex(l => l.id === lid);
  const l = m.lezioni[idx];
  if (!l) return vModulo(cid, mid);
  let html = header(`${m.numero}.${idx + 1} · ${m.titolo}`, `#/m/${cid}/${mid}`) + '<main>';
  html += h`<article class="card prose"><h2 class="ltitle">${esc(l.titolo)}</h2>${md(l.corpo)}</article>`;
  if (l.punti_chiave?.length) html += `<section class="card key"><h3>📌 Da ricordare</h3><ul>${l.punti_chiave.map(p => `<li>${inline(p)}</li>`).join('')}</ul></section>`;
  if (l.fonte) html += `<p class="fonte">Fonte originale (EN): <a href="${esc(l.fonte)}" target="_blank" rel="noopener">guida sezione</a></p>`;
  html += '<div class="actions">';
  if (l.quiz?.length) html += `<a class="btn primary" href="#/ql/${cid}/${mid}/${lid}">📝 Quiz della lezione (${l.quiz.length})</a>`;
  else html += `<button class="btn primary" id="fatto">✓ Segna come fatta</button>`;
  html += '</div></main>';
  render(html);
  document.getElementById('fatto')?.addEventListener('click', () => { S.lezioni[lid] = { data: oggi(), best: 0, tot: 0 }; salva(); location.hash = `#/m/${cid}/${mid}`; });
}

// ---------- motore quiz ----------
function quiz({ titolo, indietro, domande, onFine, esame = false, minuti = 0 }) {
  let i = 0, punti = 0;
  const risposte = [];
  const t0 = Date.now();
  let timer = null;

  function stem(q) {
    const multi = q.tipo === 'multipla' || q.corrette.length > 1;
    return { multi, n: q.corrette.length };
  }

  function mostra() {
    const q = domande[i];
    const { multi, n } = stem(q);
    let html = header(titolo, indietro) + '<main>';
    html += `<div class="qprog"><span>Domanda ${i + 1} di ${domande.length}</span>${esame ? '<span id="clock"></span>' : `<span>${punti} corrette</span>`}</div>${barra(pct(i, domande.length), 'thin')}`;
    html += h`<section class="card q"><div class="prose">${md(q.domanda)}</div>
      ${multi ? `<p class="hint">Seleziona ${n} risposte</p>` : ''}
      <div class="opts">${q.opzioni.map((o, k) => `<button class="opt" data-k="${k}"><span class="let">${LETTERE[k]}</span><span>${inline(o)}</span></button>`).join('')}</div>
      <div id="fb"></div></section>
      <div class="actions"><button class="btn primary" id="go" disabled>${esame ? (i + 1 < domande.length ? 'Avanti' : 'Consegna') : 'Verifica'}</button></div></main>`;
    render(html);
    const scelte = new Set();
    const btns = [...document.querySelectorAll('.opt')];
    const go = document.getElementById('go');
    btns.forEach(b => b.addEventListener('click', () => {
      if (b.disabled) return;
      const k = +b.dataset.k;
      if (multi) { scelte.has(k) ? scelte.delete(k) : scelte.size < n && scelte.add(k); }
      else { scelte.clear(); scelte.add(k); }
      btns.forEach(x => x.classList.toggle('sel', scelte.has(+x.dataset.k)));
      go.disabled = scelte.size !== n;
    }));
    go.addEventListener('click', () => {
      const ok = scelte.size === q.corrette.length && q.corrette.every(c => scelte.has(c));
      if (go.dataset.next) return avanti();
      risposte.push({ q, scelte: [...scelte], ok });
      if (ok) punti++;
      S.risposte[q.id] = { ok, data: oggi() }; salva();
      if (esame) return avanti();
      btns.forEach(b => {
        b.disabled = true; const k = +b.dataset.k;
        if (q.corrette.includes(k)) b.classList.add('right'); else if (scelte.has(k)) b.classList.add('wrong');
      });
      document.getElementById('fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'ko'}"><b>${ok ? '✓ Corretto' : '✗ Sbagliato'}</b>${md(q.spiegazione || '')}</div>`;
      go.textContent = i + 1 < domande.length ? 'Prossima →' : 'Vedi risultato';
      go.dataset.next = '1';
      document.getElementById('fb').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    if (esame) tick();
  }
  function tick() {
    const el = document.getElementById('clock'); if (!el) return;
    const rest = minuti * 60 - Math.floor((Date.now() - t0) / 1000);
    if (rest <= 0) { clearInterval(timer); while (risposte.length < domande.length) risposte.push({ q: domande[risposte.length], scelte: [], ok: false }); return fine(); }
    el.textContent = `⏱ ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
    el.classList.toggle('late', rest < 300);
  }
  function avanti() { i++; if (i < domande.length) mostra(); else fine(); }
  function fine() {
    clearInterval(timer);
    window.removeEventListener('hashchange', stop);
    const extra = onFine({ punti, tot: domande.length, risposte }) || '';
    let html = header(titolo, indietro) + '<main>';
    const p = pct(punti, domande.length);
    html += `<section class="card score ${p >= 72 ? 'ok' : 'ko'}"><div class="big">${punti}/${domande.length}</div><div>${p}%</div>${extra}</section>`;
    const sbagliate = risposte.filter(r => !r.ok);
    if (sbagliate.length) {
      html += '<h3 class="sect">Da rivedere</h3>';
      for (const r of sbagliate) html += h`<details class="card rev"><summary>${inline(r.q.domanda.split('\n')[0].slice(0, 160))}</summary>
        <div class="prose">${md(r.q.domanda)}</div>
        <ul class="revopts">${r.q.opzioni.map((o, k) => `<li class="${r.q.corrette.includes(k) ? 'right' : r.scelte.includes(k) ? 'wrong' : ''}"><b>${LETTERE[k]}</b> ${inline(o)}</li>`).join('')}</ul>
        <div class="feedback ko">${md(r.q.spiegazione || '')}</div></details>`;
    }
    html += `<div class="actions"><a class="btn primary" href="${indietro}">Fatto</a></div></main>`;
    render(html);
  }
  const stop = () => clearInterval(timer);
  if (esame) { timer = setInterval(tick, 1000); window.addEventListener('hashchange', stop, { once: true }); }
  mostra();
}

async function vQuizLezione(cid, mid, lid) {
  const m = await modulo(cid, mid);
  const l = m.lezioni.find(x => x.id === lid);
  const next = m.lezioni[m.lezioni.indexOf(l) + 1];
  quiz({
    titolo: 'Quiz · ' + l.titolo, indietro: `#/m/${cid}/${mid}`, domande: l.quiz,
    onFine: ({ punti, tot }) => {
      const prev = S.lezioni[lid];
      S.lezioni[lid] = { data: prev?.data || oggi(), best: Math.max(punti, prev?.best || 0), tot }; salva();
      return next ? `<a class="btn" href="#/l/${cid}/${mid}/${next.id}">Prossima lezione: ${esc(next.titolo)} →</a>`
        : m.quiz_modulo?.length ? `<a class="btn" href="#/qm/${cid}/${mid}">Ultima lezione del modulo: fai il quiz di modulo →</a>` : '';
    }
  });
}

async function vQuizModulo(cid, mid) {
  const m = await modulo(cid, mid);
  quiz({
    titolo: 'Quiz modulo ' + m.numero, indietro: `#/m/${cid}/${mid}`, domande: shuffle(m.quiz_modulo),
    onFine: ({ punti, tot }) => {
      const prev = S.moduli[mid];
      S.moduli[mid] = { best: Math.max(punti, prev?.best || 0), tot, data: oggi() }; salva();
      return pct(punti, tot) >= 80 ? '<p>Ottimo, modulo consolidato.</p>' : '<p>Sotto l\'80%: rileggi i “Da ricordare” delle lezioni e ripassa le flashcard.</p>';
    }
  });
}

async function vRipasso(cid) {
  const mods = await moduli(cid);
  const tutte = [];
  for (const m of mods) { for (const l of m.lezioni) tutte.push(...(l.quiz || [])); tutte.push(...(m.quiz_modulo || [])); }
  const sim = await json(`content/${cid}/simulazione.json`).catch(() => null);
  if (sim) tutte.push(...sim.domande);
  const errate = tutte.filter(q => S.risposte[q.id] && !S.risposte[q.id].ok);
  if (!errate.length) return render(header('Ripasso errori', '#/') + '<main><section class="card"><p>Nessun errore da ripassare. 🎉</p><p class="sub">Qui finiscono le domande che hai sbagliato l\'ultima volta: rispondi giusto e spariscono.</p></section></main>');
  quiz({ titolo: `Ripasso errori (${errate.length})`, indietro: '#/', domande: shuffle(errate).slice(0, 15), onFine: () => '' });
}

async function vSim(cid) {
  const sim = await json(`content/${cid}/simulazione.json`).catch(() => null);
  if (!sim) return render(header('Simulazione', '#/') + '<main><section class="card"><p>Simulazione non ancora disponibile.</p></section></main>');
  const c = await corso(cid);
  const storico = S.sim.filter(s => s.corso === cid).slice(-5).reverse();
  render(header('Simulazione d\'esame', '#/') + h`<main><section class="card"><h2>${esc(sim.titolo)}</h2>
    <p>${sim.domande.length} domande in ${sim.minuti} minuti, ordine casuale, nessun feedback fino alla consegna. Soglia indicativa: ${sim.soglia}% (l'esame vero chiede 720/1000).</p>
    <p class="sub">Le multiple non danno credito parziale, come all'esame.</p>
    ${storico.length ? `<h3>Ultimi tentativi</h3><ul>${storico.map(s => `<li>${s.data}: <b>${s.pct}%</b></li>`).join('')}</ul>` : ''}
    </section><div class="actions"><button class="btn primary" id="start">Inizia</button></div></main>`);
  document.getElementById('start').onclick = () => quiz({
    titolo: 'Simulazione', indietro: '#/', domande: shuffle(sim.domande), esame: true, minuti: sim.minuti,
    onFine: ({ punti, tot, risposte }) => {
      const per = {};
      for (const r of risposte) { const d = per[r.q.dominio] || (per[r.q.dominio] = { ok: 0, tot: 0 }); d.tot++; if (r.ok) d.ok++; }
      S.sim.push({ corso: cid, data: oggi(), pct: pct(punti, tot), per }); salva();
      return '<div class="doms">' + Object.keys(c.domini).filter(d => per[d]).map(d => `<div class="dom"><span>${esc(c.domini[d][0])}</span><span>${per[d].ok}/${per[d].tot}</span>${barra(pct(per[d].ok, per[d].tot), pct(per[d].ok, per[d].tot) < 70 ? 'weak' : '')}</div>`).join('') + '</div>';
    }
  });
}

async function vStat(cid) {
  const c = await corso(cid);
  const mods = await moduli(cid);
  const st = statDomini(mods, cid);
  let html = header('Domini d\'esame', '#/') + '<main><section class="card"><p class="sub">Percentuale di risposte giuste (ultima risposta per domanda) in quiz di lezione e di modulo.</p><div class="doms">';
  for (const [d, [nome, peso]] of Object.entries(c.domini)) {
    const x = st[d];
    const p = x ? pct(x.ok, x.tot) : 0;
    html += `<div class="dom"><span>${esc(nome)} <small>${peso}%</small></span><span>${x ? `${p}% (${x.tot})` : '—'}</span>${barra(p, x && p < 70 ? 'weak' : '')}</div>`;
  }
  render(html + '</div></section></main>');
}

async function vFlash(cid, mid) {
  const m = await modulo(cid, mid);
  let carte = m.flashcard.map((f, k) => ({ ...f, key: `${mid}-${k}` }));
  const daRip = carte.filter(f => S.flash[f.key] !== 'ok');
  let mazzo = shuffle(daRip.length ? daRip : carte);
  let i = 0;
  function mostra() {
    if (i >= mazzo.length) {
      const ok = carte.filter(f => S.flash[f.key] === 'ok').length;
      render(header('Flashcard', `#/m/${cid}/${mid}`) + `<main><section class="card score ok"><div class="big">${ok}/${carte.length}</div><div>carte sapute</div></section><div class="actions"><button class="btn" id="again">Ripassa di nuovo</button><a class="btn primary" href="#/m/${cid}/${mid}">Fatto</a></div></main>`);
      document.getElementById('again').onclick = () => { mazzo = shuffle(carte.filter(f => S.flash[f.key] !== 'ok')); if (!mazzo.length) mazzo = shuffle(carte); i = 0; mostra(); };
      return;
    }
    const f = mazzo[i];
    render(header(`Flashcard ${i + 1}/${mazzo.length}`, `#/m/${cid}/${mid}`) + h`<main>
      <button class="flash" id="card"><div class="face front">${inline(f.fronte)}</div><div class="face back">${md(f.retro)}</div><small>tocca per girare</small></button>
      <div class="actions two"><button class="btn" id="no">🔁 Da ripassare</button><button class="btn primary" id="si">✓ La sapevo</button></div></main>`);
    const card = document.getElementById('card');
    card.onclick = () => card.classList.toggle('flip');
    document.getElementById('no').onclick = () => { S.flash[f.key] = 'ripasso'; salva(); i++; mostra(); };
    document.getElementById('si').onclick = () => { S.flash[f.key] = 'ok'; salva(); i++; mostra(); };
  }
  mostra();
}

async function vImpostazioni() {
  const cs = (await corsi()).filter(c => c.attivo);
  const codice = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  render(header('Impostazioni', '#/') + h`<main>
    <section class="card"><h3>Data d'esame</h3>${cs.map(c => `<label class="field">${c.codice}<input type="date" data-c="${c.id}" value="${S.esami[c.id] || c.data_esame}"></label>`).join('')}</section>
    <section class="card"><h3>Sincronizza tra dispositivi</h3>
      <p class="sub">I progressi restano su questo dispositivo. Per spostarli, copia il codice qui sotto e incollalo nell'altro dispositivo con “Importa”.</p>
      <textarea id="code" rows="4" readonly>${codice}</textarea>
      <div class="actions two"><button class="btn" id="copy">📋 Copia codice</button><button class="btn" id="imp">📥 Importa</button></div>
      <p class="sub">Ultimo aggiornamento: ${S.aggiornato ? new Date(S.aggiornato).toLocaleString('it-IT') : '—'}</p></section>
    <section class="card"><h3>Azzera</h3><button class="btn danger" id="reset">Cancella tutti i progressi</button></section>
    <p class="fonte">Contenuti originali in italiano basati su <a href="https://github.com/preporato/claude-certification-guide" target="_blank" rel="noopener">claude-certification-guide</a> (licenza MIT). Non affiliato ad Anthropic.</p></main>`);
  document.querySelectorAll('input[type=date]').forEach(inp => inp.onchange = () => { S.esami[inp.dataset.c] = inp.value; salva(); });
  document.getElementById('copy').onclick = async () => { try { await navigator.clipboard.writeText(codice); document.getElementById('copy').textContent = '✓ Copiato'; } catch { document.getElementById('code').select(); } };
  document.getElementById('imp').onclick = () => {
    const ta = document.getElementById('code');
    if (ta.readOnly) { ta.readOnly = false; ta.value = ''; ta.placeholder = 'Incolla qui il codice e premi di nuovo Importa'; ta.focus(); return; }
    try {
      const nuovo = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim()))));
      S = Object.assign(vuoto(), nuovo); salva(); location.hash = '#/';
    } catch { ta.value = ''; ta.placeholder = 'Codice non valido, riprova'; }
  };
  let armato = false;
  document.getElementById('reset').onclick = e => {
    if (!armato) { armato = true; e.target.textContent = 'Tocca di nuovo per confermare'; return; }
    S = vuoto(); salva(); location.hash = '#/';
  };
}

// ---------- router ----------
async function route() {
  const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  try {
    switch (p[0]) {
      case 'c': return await vCorso(p[1]);
      case 'm': return await vModulo(p[1], p[2]);
      case 'l': return await vLezione(p[1], p[2], p[3]);
      case 'ql': return await vQuizLezione(p[1], p[2], p[3]);
      case 'qm': return await vQuizModulo(p[1], p[2]);
      case 'fc': return await vFlash(p[1], p[2]);
      case 'sim': return await vSim(p[1]);
      case 'ripasso': return await vRipasso(p[1]);
      case 'stat': return await vStat(p[1]);
      case 'impostazioni': return await vImpostazioni();
      default: return await vHome();
    }
  } catch (e) {
    console.error(e);
    render(header('Errore', '#/') + `<main><section class="card"><p>Non riesco a caricare questa pagina (${esc(String(e.message || e))}). Se sei offline, riprova quando torni in rete.</p></section></main>`);
  }
}
window.addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
