/* Zettelini 2: Oberfläche. Alle Regeln stehen in logik.js. Daten bleiben auf dem Gerät (localStorage). */
(function () {
'use strict';
const L = window.Logik, REZEPTE = window.REZEPTE;
/* Wählbare Märkte: Aldi Süd ist der Grundbestand, Aldi Nord legt eigene Preise darüber */
const MAERKTE = ['Aldi Nord', 'Aldi Süd'];
let ZUTATEN = window.ZUTATEN;
const el = document.getElementById('schirm');
const SPEICHER = 'zettelini2';

/* ---------- Bausteine aus den Entwürfen ---------- */
const Z = (d, n = 22) => `<svg class="pfeil" width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const R = 'M9 5c2 2.500 4 4.500 6.500 7-2.500 2-4.500 4.500-6.500 7.200', LINKS = 'M15 5c-2 2.500-4 4.500-6.500 7 2.500 2 4.500 4.500 6.500 7.200',
  U = 'M5 9c2.500 2 4.500 4 7 6.500 2-2.500 4.500-4.500 7.200-6.500', T = 'M4 8.500c5-.4 10-.2 15 0M15 4.500l4 4-4 4M20 16.300c-5-.3-10 0-15-.2M9 12l-4 4 4 4',
  PLUS = 'M12 5c.2 5 0 9 0 14M5 12.200c5-.3 9 0 14-.2', MINUS = 'M5 12.200c5-.3 9 0 14-.2';
const kasten = x => `<svg class="pfeil" style="margin:0" width="25" height="25" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 4.500L19.500 4l.5 16-16 .5z" stroke-width="2"/>${x ? '<path d="M7 11.500l4.500 5L22 2.500" stroke-width="3"/>' : ''}</svg>`;
const kreis = (x, n = 34) => `<svg class="pfeil" style="margin:0" width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.500 3C6.500 2.600 3 7 3.300 12.300 3.500 17.500 7.500 21 12.200 20.800 17.500 20.600 21 17 20.800 11.800 20.600 6.500 17 3.200 11.500 3.400" stroke-width="1.800"/>${x ? '<path d="M7 11.500l4.500 5L22.500 1.500" stroke-width="2.600"/>' : ''}</svg>`;
const F = { gelb: '#f7cf2b', rosa: '#f49ab6', blau: '#83c5ea', gruen: '#aed268', orange: '#f8a261', lila: '#b99fe6', mint: '#6bccad', weiss: '#fffaf0' };
const FA = ['gelb', 'rosa', 'blau', 'gruen', 'orange', 'lila', 'mint'];
const WINKEL = [-.9, .8, -.6, 1, -.7, .9, -.8];
/* o: {w, halt:'tape'|'magnet', l, s, sp, klasse, stil} */
function zettel(farbe, inhalt, o = {}) {
  const halt = o.halt === 'magnet' ? `<i class="magnet" style="--l:${o.l ?? 168}px"></i>` : o.halt === 'tape' ? `<i class="streifen" style="--l:${o.l ?? 50}px;--s:${o.s ?? -3}deg"></i>` : '';
  return `<div class="zettel ${o.klasse || ''}" style="--f:${F[farbe]};--w:${o.w ?? -.4}deg;${o.stil || ''}"><div class="papier ${farbe} ${o.sp ? 'gespiegelt' : ''}"></div>${halt}${inhalt}</div>`;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = c => (c / 100).toFixed(2).replace('.', ',');
const euro = c => c % 100 ? eur(c) : String(c / 100);
const zahl = x => String(Math.round(x * 10) / 10).replace('.', ',');
const MAHL = ['Frühstück', 'Brotbox', 'Mittag', 'Abend'];
const TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const RESTE = 'Schulessen oder Reste';

/* ---------- Zustand ---------- */
const leerStand = () => ({ fertig: false, markt: 'Aldi Süd', budget: 16000, kochtage: [1, 1, 1, 1, 1, 1, 1], personen: [], woche: null, obstOk: false, plan: null, angebot: [], brotbox: {}, anw: null, wochen: {}, obst: null, haken: {}, zu: {}, sync: null, marken: {} });
let S = leerStand();
try { S = Object.assign(S, JSON.parse(localStorage.getItem(SPEICHER)) || {}); } catch (e) { /* unlesbarer Stand: neu anfangen */ }
S.personen.forEach(L.uebernimm);
/* Früher gab es nur einen Gast je Woche */
function mitGaesten(a) {
  if (a && !a.gaeste) {
    a.gaeste = a.gast && (a.kommt || []).length ? [Object.assign(a.gast, { id: 'gast', kommt: a.kommt, tage: [...new Set(a.kommt.map(x => +x[0]))], mahl: ['0', '2', '3'].filter(m => a.kommt.some(x => x[2] === m)) })] : [];
    delete a.gast; delete a.kommt;
  }
  if (a) a.gaeste.forEach(L.uebernimm);
}
mitGaesten(S.anw);
Object.values(S.wochen).forEach(w => mitGaesten(w.anw));
/* Jede Woche behält ihren Plan samt Abwesenheiten */
function merke() {
  if (!S.plan || !S.woche) return;
  S.wochen[S.woche] = { plan: S.plan, angebot: S.angebot, obst: S.obst, obstOk: S.obstOk, haken: S.haken, anw: anwWoche(S.woche) };
  Object.keys(S.wochen).sort().slice(0, -8).forEach(w => delete S.wochen[w]);
}
function ladeWoche(w) {
  const x = S.wochen[w];
  merke();
  Object.assign(S, { woche: w, plan: x.plan, angebot: x.angebot, obst: x.obst, obstOk: x.obstOk, haken: x.haken, anw: x.anw });
}
const speichere = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(S)); } catch (e) { melde('Speichern geht auf diesem Gerät nicht.'); } };
const sichere = () => { merke(); Sync.stempel(S, Date.now()); speichere(); baldAbgleichen(); };

let sicht = { name: 'laden' };
let meldungUhr;

function setzeMarkt() {
  if (!MAERKTE.includes(S.markt)) S.markt = 'Aldi Süd';
  ZUTATEN = window.ZUTATEN && L.preise(window.ZUTATEN, (window.PREISE || {})[S.markt]);
}
setzeMarkt();
const stand = () => L.preisStand(ZUTATEN);
/* Abwesenheiten und Gast gelten nur für die Woche, für die sie angegeben wurden */
const anwWoche = woche => S.anw && S.anw.woche === woche ? S.anw : (S.wochen[woche] && S.wochen[woche].anw) || { woche, weg: {}, gaeste: [] };
/* Alle, die in der geplanten Woche mitessen können: Familie und gegebenenfalls Gast */
function leute() {
  return S.personen.concat(anwWoche(S.woche).gaeste.filter(g => g.kommt.length));
}
const da = (d, m) => leute().filter(p => L.istDa(anwWoche(S.woche), p.id, d, m));
const umfeld = () => ({ rezepte: REZEPTE, zutaten: ZUTATEN, personen: leute() });
const rezept = id => REZEPTE.find(r => r.id === id);
const gesamt = (plan = S.plan) => L.kosten(umfeld(), plan, S.obst).summe;

/* In Tests lässt sich das Datum über window.ZETTELINI_HEUTE ("JJJJ-MM-TT") setzen */
const heute = () => window.ZETTELINI_HEUTE ? new Date(window.ZETTELINI_HEUTE + 'T12:00') : new Date();
const heuteIso = () => L.alsIso(heute());
/* Vorbelegt ist der zuletzt gewählte Wochentag, anfangs Samstag */
const anstehend = () => L.naechsterStart(heuteIso(), S.startTag ?? 5);
function tagIn(woche, i) { const d = new Date(woche + 'T12:00'); d.setDate(d.getDate() + i); return d; }
const tagKurz = (woche, i) => `${tagIn(woche, i).getDate()}.${tagIn(woche, i).getMonth() + 1}.`;
const datum = i => tagIn(S.woche || anstehend(), i);
const tagName = (i, woche = S.woche || anstehend()) => TAGE[L.tagImPlan({ woche }, i)];
const kurzdatum = i => `${datum(i).getDate()}.${datum(i).getMonth() + 1}.`;
const langdatum = i => `${datum(i).getDate()}. ${MONATE[datum(i).getMonth()]}`;
const monat = () => datum(0).getMonth() + 1;
function wochentext(w) {
  const a = tagIn(w, 0), b = tagIn(w, 6);
  return `Woche vom ${a.getDate()}.${a.getMonth() === b.getMonth() ? '' : ' ' + MONATE[a.getMonth()]} bis ${b.getDate()}. ${MONATE[b.getMonth()]}`;
}

/* ---------- Planen ---------- */
function obstWahl() {
  const m = monat();
  if (!S.obst) return L.obstVorschlag(leute(), m);
  return Object.fromEntries(Object.entries(S.obst).filter(([id, n]) => { const o = L.OBST.find(x => x.id === id); return n > 0 && o && o.monate.includes(m) && L.obstErlaubt(o, leute()); }));
}
/* woche: ohne Angabe wird die gezeigte Woche neu gerechnet, sonst die anstehende */
function planeWoche(danach, woche = (S.plan && S.woche) || anstehend(), neu = false) {
  merke();
  const vorher = S.woche;
  S.woche = woche;
  const obst = obstWahl(), e = L.plane(umfeld(), leute(), S.kochtage, S.budget, { obst: L.obstKosten(obst, ZUTATEN), anw: Object.assign({ box: S.brotbox }, anwWoche(S.woche)) });
  if (!e.ok) { sicht = { name: 'zuwenig', minimum: Math.ceil(e.minimum / 100) * 100, woche };
    /* Reicht es für eine neue Woche nicht, bleibt die alte erhalten */
    if (vorher !== woche && S.plan) S.woche = vorher; else { S.plan = null; delete S.wochen[woche]; }
    sichere(); return zeige(); }
  /* Jeder neue Wochenvorschlag fragt das Obst neu ab */
  if (neu || woche !== vorher) S.obstOk = false;
  Sync.leereHaken(S, woche, Date.now());
  S.plan = e.plan; S.obst = obst; S.haken = {}; S.fertig = true;
  const gewaehlt = S.plan.tage.map(t => t[3]).filter(s => s.art === 'rezept').map(s => s.r);
  const weitere = REZEPTE.filter(r => !gewaehlt.includes(r.id) && L.passtMahlzeit(r, 'abend') && L.pruefe(r, S.personen, ZUTATEN).ok && !L.abgeneigt(r, S.personen, ZUTATEN).length)
    .map(r => ({ r, x: Math.random() + leute().filter(p => L.gefaellt(p, r)).length })).sort((a, b) => b.x - a.x).slice(0, 4).map(x => x.r.id);
  S.angebot = [...new Set(gewaehlt)].concat(weitere);
  sichere();
  sicht = { name: danach || 'vorschlag' };
  zeige();
}
/* Felder, für die es kein erlaubtes Gericht gibt, klar benennen */
function nichtsHinweis() {
  const n = MAHL.map((name, m) => [name, S.plan.tage.filter(t => t[m].nichts).length]).filter(x => x[1]);
  return n.length ? `<p class="frei">${n.map(([name, z]) => `${name}: an ${z === 1 ? 'einem Tag' : z + ' Tagen'} passt nichts zu euren Regeln.`).join('<br>')}<br>Diese Felder bleiben leer.</p>` : '';
}

/* ---------- Anzeige ---------- */
/* Größen: Handy (schmale Spalte), Handy quer (Entwurf 9), Tablet (Entwurf 10), PC (Entwurf 11) */
function geraet() {
  const b = window.innerWidth, h = window.innerHeight;
  if (b > h && h <= 500) return 'quer';
  if (b > h && b >= 1200) return 'pc';
  if (b > h && b >= 900) return 'tablet';
  return 'handy';
}
const BUEHNE = { quer: [844, 390], tablet: [1024, 768], pc: [1440, 900] };
let gebaut = '';
/* Nur die Wochenübersicht hat eigene Bühnen, alles andere bleibt eine zentrierte Handyspalte. */
function buehne() { const g = geraet(); return BUEHNE[g] && S.plan && (sicht.name === 'woche' || sicht.name === 'ganz') ? g : ''; }
function passeAn() {
  const wurzel = document.documentElement;
  wurzel.classList.remove('rollt');
  const b = wurzel.clientWidth, h = window.innerHeight, g = buehne();
  let zoom, hoehe, breite = '';
  if (g) {
    const [W, H] = BUEHNE[g];
    zoom = Math.min(b / W, h / H); breite = b / zoom + 'px'; hoehe = h / zoom;
  } else {
    /* Niedrige Fenster: etwas kleiner, damit mehr in die Höhe passt */
    if (b > h && h <= 500) zoom = .8;
    else zoom = b <= 500 ? Math.min(Math.min(b, 430) / 390, Math.max(.8, h / 760)) : Math.max(.8, Math.min(1.3, b / 390, h / 760));
    hoehe = h / zoom;
  }
  document.body.style.zoom = zoom;
  el.style.width = breite;
  el.style.height = hoehe + 'px';
  if (!g) einpassen(hoehe);
  return geraet() + g;
}
/* Nichts verschwindet hinter der Leiste unten: In der Einrichtung (und in sehr niedrigen Fenstern) wächst die Tür
   mit dem Inhalt und die ganze Seite rollt. Die Knöpfe stehen dann hinter dem letzten Text. */
function einpassen(hoehe) {
  const inhalt = el.querySelector('.inhalt');
  if (!inhalt || !(el.querySelector('.fuss') || hoehe < 600)) return;
  const fehlt = () => inhalt.scrollHeight - inhalt.clientHeight;
  if (fehlt() <= 0) return;
  document.documentElement.classList.add('rollt');
  for (let i = 0; i < 4 && fehlt() > 0; i++) el.style.height = parseFloat(el.style.height) + fehlt() + 1 + 'px';
}
/* Wo eine Liste über der festen Leiste weiterrollt, läuft sie weich aus, statt mitten in der Zeile zu enden */
function blende() {
  el.querySelectorAll('.inhalt, .kauf').forEach(x => {
    x.classList.toggle('mehr-oben', x.scrollTop > 2);
    x.classList.toggle('mehr-unten', x.scrollTop + x.clientHeight < x.scrollHeight - 2);
  });
}
el.addEventListener('scroll', blende, true);
window.addEventListener('resize', () => {
  /* Die Tastatur am Handy verkleinert das Fenster: beim Tippen nichts verschieben */
  if (document.activeElement?.tagName === 'INPUT' && document.activeElement.type !== 'range' && !buehne()) return;
  const alt = gebaut, jetzt = passeAn();
  if (jetzt !== alt) zeige(); else blende();
});

function seite({ titel, unter, neben = '', knopf = '', inhalt = '', nav = null, fuss = '', hochKopf = false, unterKlein = false }) {
  el.className = 'schirm' + (hochKopf ? ' hoch-kopf' : '') + (nav === null ? ' ohne-nav' : '');
  el.innerHTML = `<div class="ebene"><h1>${titel}</h1>${unter ? `<p class="unter ${unterKlein ? 'klein' : ''}">${unter}</p>` : ''}
    ${neben ? `<p class="neben">${neben}</p>` : ''}${knopf}<div class="inhalt">${inhalt}</div>
    ${nav === null ? '' : `<nav>${['Woche', 'Einkauf', 'Familie'].map((n, i) => `<button class="${i === nav ? 'schild' : ''}" data-a="nav" data-v="${['woche', 'einkauf', 'familie'][i]}">${n}</button>`).join('')}</nav>`}
    ${fuss ? `<div class="fuss">${fuss}</div>` : ''}</div>`;
  const h = el.querySelector('h1');
  if (!hochKopf && h.offsetWidth > 358) h.className = 'lang-titel';
}
const fussKnoepfe = (weiter, a, zurueck, aus) => `${zurueck ? `<button data-a="${zurueck}">Zurück</button>` : ''}<button class="schild" data-a="${a}" ${aus ? 'disabled' : ''}>${weiter}</button>`;

function melde(text) {
  clearTimeout(meldungUhr);
  el.querySelector('.meldung')?.remove();
  const m = document.createElement('div');
  m.className = 'meldung'; m.setAttribute('role', 'status');
  m.innerHTML = zettel('weiss', `<p>${esc(text)}</p>`, { halt: 'magnet' });
  el.querySelector('.ebene')?.appendChild(m);
  meldungUhr = setTimeout(() => m.remove(), 4000);
}

/* Essensfotos nur bei passenden Gerichten */
const FOTOS = [
  [/^spaghetti (mit tomatensoße|napoli)/i, 'spaghetti'], [/^kartoffelgratin$/i, 'kartoffelgratin'], [/^linsensuppe/i, 'linsensuppe'],
  [/^(pfannkuchen|eierkuchen|eierpfannkuchen)$/i, 'pfannkuchen'], [/^pizza/i, 'pizza'], [/fischstäbchen/i, 'fischstaebchen'],
  [/^(gemüsereis|reispfanne mit gemüse)/i, 'gemuesereis'], [/^hähnchen(keulen?|schenkel)/i, 'haehnchen']
];
function foto(r, klasse, groesse) {
  const f = FOTOS.find(([muster]) => muster.test(r.name.replace(/\u00ad/g, '')));
  const datei = (window.BILDER || {})[r.id] || (f && `teller-${f[1]}.webp`);
  return datei ? `<img class="foto ${klasse}" src="bilder/${datei}" alt="" loading="lazy" width="${groesse}" height="${groesse}">` : '';
}
/* Trennstellen für lange Wörter in schmalen Feldern */
const trennen = t => String(t).replace(/(Fränki)(?=sche)|(Mine)(?=strone)|(Über)(?=backen)|(Griechi)(?=scher)|(bällchen)(?=suppe)|(Fleisch)(?=bällchen)/g, '$&\u00ad').replace(/([a-zäöüß]{3})(butter|flocken|hähnchen|riegel|makkaroni|pfannkuchen|kuchen|gratin|auflauf|eintopf|suppe|braten|salat|pfanne|brot|brötchen|stäbchen|kartoffeln?|gemüse|fleisch|curry|pudding|brezel|gulasch|puffer|rouladen|schnitzel|spätzle|frikassee|frühstück)/gi, '$1\u00ad$2');
/* Kurzname für die Wochenübersicht */
const kurzname = r => trennen(r.name.replace(/\u00ad/g, '').split(/\s+(?:mit|an|nach|in|und|auf)\s+|\s*[&,(]\s*/i)[0].replace(/^(Eier|Vollkorn)p(?=fannkuchen)/, 'P').replace(/-Frühstück$/, ''));
const zeit = r => [r.dauer && `${r.dauer} Minuten`, r.ruhe && `plus ${r.ruhe}`].filter(Boolean).join(', ');

/* Restbetrag; von Hand gewählte Gerichte dürfen über dem Budget liegen */
const restText = summe => summe > S.budget ? `${eur(summe - S.budget)} Euro drüber` : `Noch ${eur(S.budget - summe)} Euro`;
const restKurz = summe => summe > S.budget ? `${eur(summe - S.budget)} über dem Budget` : `noch ${eur(S.budget - summe)}`;

/* ---------- Gericht suchen ---------- */
const suchfeld = () => zettel('weiss', `<div class="eingabe"><input id="suche" type="search" enterkeyhint="search" autocomplete="off" placeholder="Gericht suchen" aria-label="Gericht suchen" value="${esc(sicht.q || '')}"><button class="schild" data-a="sucheZu">Fertig</button></div>`, { klasse: 'suchzettel', w: .2 });
/* Warum dieses Gericht für diese Esser nicht geht, je Person; null, wenn es geht */
function ausschluss(r, esser) {
  const e = L.pruefe(r, esser, ZUTATEN);
  if (e.ok) return null;
  const je = esser.map(p => [p, L.pruefe(r, [p], ZUTATEN)]).filter(x => !x[1].ok).map(([p, x]) => `${p.name}: ${x.grund.replace('Allergie: ', '')}`);
  return je.join(', ') || e.grund;
}
/* Vorschläge zuerst, der Rest nach dem Alphabet */
function sortiert(mahlzeiten) {
  const passend = REZEPTE.filter(r => mahlzeiten.some(m => L.passtMahlzeit(r, m)));
  const rang = r => { const i = S.angebot.indexOf(r.id); return i < 0 ? S.angebot.length : i; };
  return passend.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de'));
}
const gerichtZeile = (r, attr, vorn, preis, nein, mag) => `<button class="gericht" data-such="${esc(L.suchtext(r, ZUTATEN))}" ${attr} ${nein ? 'disabled' : ''}>${vorn}${foto(r, '', 54)}<span>${esc(r.name)}<br>${nein ? `<i>${esc(nein)}</i>` : `<b>${preis}</b> ${zeit(r)}${mag ? `<br><i>${esc(mag)}</i>` : ''}`}</span></button>`;
const gerichtListe = zeilen => zettel('weiss', `<div style="padding:9px 0">${zeilen}</div>`, { halt: 'magnet', l: 320, w: 0 }) + '<p class="frei" id="nichts" hidden>Kein Gericht gefunden.</p>';
function filtere() {
  let treffer = 0;
  el.querySelectorAll('.gericht[data-such]').forEach(b => { b.hidden = !L.passtSuche(b.dataset.such, sicht.q || ''); if (!b.hidden) treffer++; });
  const n = el.querySelector('#nichts'); if (n) n.hidden = !!treffer;
}

const SICHTEN = {
  laden() {
    const laeden = ['Aldi Nord', 'Aldi Süd', 'Lidl', 'Penny', 'Netto', 'Norma', 'Rewe', 'Edeka', 'Kaufland'], farben = ['blau', 'gelb', 'rosa', 'gruen', 'orange', 'lila', 'mint', 'blau', 'rosa'];
    seite({ titel: 'Wo kauft ihr ein?', unter: S.fertig ? 'Euer Laden' : 'Schritt 1 von 3', neben: 'Einen Laden antippen',
      inhalt: `<div class="raster drei">${laeden.map((n, i) => { const kann = MAERKTE.includes(n), an = n === S.markt; return zettel(farben[i], `<button class="auf laden" role="radio" aria-checked="${an}" data-a="markt" data-v="${n}" ${kann ? '' : 'disabled'}><span>${n}</span>${kann ? kreis(an) : '<span>bald</span>'}</button>`, { halt: an ? 'magnet' : 'tape', l: an ? 45 : 30, s: [-4, 0, 4, 3, -5, 4, -3, 5, -4][i], w: WINKEL[i % 7], sp: i % 2 }); }).join('')}</div>
        <p class="frei" style="margin-top:12px">Zurzeit nur Aldi Nord und Süd. Richtpreise ${S.markt}, teils geschätzt, Stand ${stand()}</p>${S.fertig ? '' : '<button class="reihe" data-a="geraete">Ihr habt schon einen Code?</button>'}`,
      fuss: fussKnoepfe('Weiter', S.fertig ? 'zuFamilie' : 'zuBudget') });
  },
  einr2() {
    seite({ titel: 'Wie viel pro Woche?', unter: S.fertig ? 'Budget und Kochtage' : 'Schritt 2 von 3',
      inhalt: zettel('weiss', `<div class="betrag"><strong id="betrag">${euro(S.budget)} Euro</strong>
          <button class="schild knopf" data-a="budget" data-v="-500" aria-label="weniger">${Z(MINUS)}</button><button class="schild knopf" data-a="budget" data-v="500" aria-label="mehr">${Z(PLUS)}</button></div>
          <input class="regler" id="regler" type="range" min="40" max="300" step="5" value="${S.budget / 100}" aria-label="Wochenbudget">
          <p class="rezept" style="padding-top:6px">Für alle vier Mahlzeiten und das Obst. Mehr plant Zettelini nicht ein.</p>`, { halt: 'magnet' })
        + `<p class="frei">An welchen Tagen kocht ihr?</p><div class="tage">${TAGE.map((t, i) => zettel(FA[i], `<button class="tag" role="checkbox" aria-checked="${!!S.kochtage[i]}" aria-label="${t}" data-a="kochtag" data-v="${i}">${t.slice(0, 2)}${kasten(S.kochtage[i])}</button>`, { w: WINKEL[i], sp: i % 2 })).join('')}</div>
        <p class="frei">Tage ohne Kochen einfach abwählen.</p>`,
      fuss: fussKnoepfe('Weiter', S.fertig ? 'neuPlanenFamilie' : 'zuLeute', S.fertig ? 'zuFamilie' : 'zuLaden') });
  },
  leute() {
    seite({ titel: 'Wer isst mit?', unter: 'Schritt 3 von 3', knopf: `<button class="kopfknopf" data-a="neuePerson">${Z(PLUS)}Person dazu</button>`,
      inhalt: personenRaster() + (S.personen.length ? '' : '<p class="frei">Jede Person beantwortet vier kurze Fragen. Zuerst die Allergien.</p>')
        + '<p class="frei" style="margin-top:12px">Die Angaben bleiben auf diesem Gerät.</p>',
      fuss: fussKnoepfe('Woche vorschlagen', 'planen', 'zuBudget', !S.personen.length) });
  },
  name() {
    seite({ titel: 'Wie heißt<br>die Person?', unter: `Person ${S.personen.length + 1}`, hochKopf: true,
      inhalt: zettel('weiss', `<form class="eingabe" data-f="name"><input id="name" maxlength="14" autocomplete="off" aria-label="Name" placeholder="Name"><button class="schild" type="submit">Weiter</button></form>`, { halt: 'magnet' }),
      fuss: `<button data-a="abbrechen">Zurück</button>` });
    el.querySelector('#name').focus();
  },
  frage() {
    const wahlkarten = (feldname, liste, n) => `<div class="raster" style="margin-bottom:13px">${liste.map(([x, t], k) => zettel(FA[(k * 3 + n) % 7], `<button class="karte" role="checkbox" aria-checked="${sicht.p[feldname].includes(x)}" data-a="mag" data-v="${feldname}|${x}">${kasten(sicht.p[feldname].includes(x))}<span>${trennen(t)}</span></button>`, { w: WINKEL[k % 4], sp: k % 2 })).join('')}</div>`;
    const p = sicht.p, n = sicht.n, i = S.personen.findIndex(x => x.id === p.id), von = i < 0 ? S.personen.length + 1 : S.personen.length;
    const name = esc(p.name);
    const titel = [`${name}, was<br>verträgst du nicht?`, `${name}, wie<br>ernährst du dich?`, `${name}, was magst<br>du gar nicht?`, `${name}, was<br>magst du?`][n];
    const unter = `Person ${i < 0 ? von : i + 1} von ${von}, Frage ${n + 1} von 4`;
    const feld = (text, breite, x, rund, a, v) => `<button class="wahlfeld" style="width:${breite}px" role="${rund ? 'radio' : 'checkbox'}" aria-checked="${!!x}" data-a="${a}" data-v="${v}">${rund ? kreis(x, 27) : kasten(x)}${text}</button>`;
    const zeile = x => `<div class="zeile">${x}</div>`;
    let inhalt = '', knopf = '';
    const eintragen = (liste, hinweis, fest) => eigenes(p, liste, hinweis, fest);
    if (n === 0) {
      let zeilen = '';
      zeilen += zeile(feld('Vertrage alles', 320, p.keine, false, 'keine', ''));
      for (let k = 0; k < L.ALLERGENE.length; k += 2) zeilen += zeile(L.ALLERGENE.slice(k, k + 2).map(([id, t], j) => feld(t, j ? 160 : 184, p.allergien.includes(id), false, 'allergie', id)).join(''));
      inhalt = zettel('rosa', `<div style="padding:8px 0">${zeilen}</div>`, { halt: 'magnet' }) + eintragen('eigeneAllergien', 'zum Beispiel Kiwi', [])
        + '<p class="frei">Zettelini filtert nach Zutaten und kann nichts garantieren. Bitte immer die Packung prüfen.</p>';
    } else if (n === 1) {
      inhalt = zettel('gelb', `<div style="padding:5px 0">${zeile(feld('Kind', 172, p.kind === true, true, 'kind', '1') + feld('Erwachsen', 150, p.kind === false, true, 'kind', '0'))}</div>`, { halt: 'tape', l: 60 })
        + zettel('gruen', `<div style="padding:5px 0">${['alles', 'vegetarisch', 'vegan'].map(x => zeile(feld(x, 320, p.ernaehrung === x, true, 'kost', x))).join('')}</div>`, { halt: 'tape', l: 230, s: 3, w: .4, sp: 1 })
        + zettel('blau', `<div style="padding:5px 0">${[['halal', 'halal'], ['koscher', 'koscher']].map(([k, t]) => zeile(feld(t, 320, p[k], false, 'regel', k))).join('')}</div>`, { halt: 'tape', l: 130, s: -4 })
        + '<p class="frei">Kinder bekommen kleinere Portionen und nichts mit Alkohol. Bei halal und koscher bitte die Packung prüfen.</p>';
    } else if (n === 2) {
      const liste = [L.SCHWEIN, 'Oliven', 'Pilze', 'Rosenkohl', 'Spinat', 'Zwiebeln', 'Paprika', 'Brokkoli', 'Tomaten', 'Auberginen', 'Zucchini', 'Rote Bete', 'Blumenkohl'];
      knopf = `<button class="kopfknopf" data-a="weiter">Überspringen${Z(R)}</button>`;
      inhalt = wahlkarten('abneigungen', liste.map(x => [x, x]), 2) + eintragen('abneigungen', 'zum Beispiel Fenchel', liste)
        + `<p class="frei">Das schlagen wir ${name} nicht vor.</p>`;
    } else {
      knopf = `<button class="kopfknopf" data-a="weiter">Überspringen${Z(R)}</button>`;
      /* Früher eingetragene Gerichte bleiben sichtbar und lassen sich abwählen */
      const alt = p.vorlieben.filter(x => !L.STILE.some(s => s[0] === x));
      inhalt = wahlkarten('vorlieben', L.STILE, 3)
        + (alt.length ? zettel('weiss', alt.map(x => zeile(feld(esc(x), 320, true, false, 'weg', 'vorlieben|' + esc(x)))).join(''), { w: .3 }) : '')
        + '<p class="frei">Das kommt öfter in den Wochenplan.</p>';
    }
    const fertig = n === 0 ? p.keine || p.allergien.length || p.eigeneAllergien.length : n === 1 ? p.kind !== null : true;
    seite({ titel, unter, hochKopf: true, knopf, inhalt, fuss: fussKnoepfe(n === 3 ? 'Fertig' : 'Weiter', 'weiter', 'frageZurueck', !fertig) });
    el.querySelector('#eigen')?.focus();
  },
  start() {
    seite({ titel: 'Ab welchem<br>Tag?', unter: 'Geplant werden 7 Tage.', hochKopf: true,
      inhalt: startTage().map((w, i) => { const an = w === sicht.tag, tag = L.wochentag(w);
        return zettel(FA[tag], `<button class="reihe" role="radio" aria-checked="${an}" data-a="startTag" data-v="${w}">${kreis(an, 27)}<span class="n">${TAGE[tag]}</span><span class="wert">${tagKurz(w, 0)}</span></button>`, { w: i % 2 ? .4 : -.4, sp: i % 2, halt: an ? 'magnet' : '', l: 280 }); }).join(''),
      fuss: fussKnoepfe('Weiter', 'startWeiter', 'startZurueck') });
  },
  brotbox() {
    const box = sicht.box;
    const woche = sicht.anw.woche;
    seite({ titel: 'Wer braucht<br>eine Brotbox?', unter: wochentext(woche), hochKopf: true,
      inhalt: `<p class="frei">${Object.keys(S.brotbox).length ? 'Eure letzte Wahl steht schon da.' : 'Für Kinder ist Montag bis Freitag vorgemerkt.'}</p>` + S.personen.map((p, i) => {
        const b = box[p.id], name = esc(p.name);
        return zettel(FARBEN[i % 7], `<div class="wahl" role="radiogroup" aria-label="Brotbox für ${name}"><span class="n">${name}, ${p.kind ? 'Kind' : 'Erwachsen'}</span>${[1, 0].map(j => `<button class="wahlfeld" role="radio" aria-checked="${b.ja === !!j}" data-a="box" data-v="${p.id}|${j}">${kreis(b.ja === !!j, 27)}${j ? 'ja' : 'nein'}</button>`).join('')}</div>`
          + (b.ja ? `<div class="wochentage">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = L.tagImPlan(sicht.anw, i), x = b.tage[d]; return d > 4 ? '' : `<button role="checkbox" aria-checked="${!!x}" aria-label="${TAGE[d]}" data-a="boxTag" data-v="${p.id}|${d}">${TAGE[d].slice(0, 2)}<br>${tagKurz(woche, i)}${kasten(x)}</button>`; }).join('')}</div>` : ''),
          { w: i % 2 ? .4 : -.4, sp: i % 2, halt: i % 2 ? 'magnet' : 'tape', l: [150, 164, 140, 164][i % 4] });
      }).join(''),
      fuss: fussKnoepfe('Weiter', 'boxWeiter', 'boxZurueck') });
  },
  wann() {
    const a = sicht.anw, alle = tabs(), p = alle[sicht.wer], gast = sicht.wer >= S.personen.length, viele = alle.length > 4;
    const ist = (x, d, m) => L.istDa(a, x.id, d, m);
    const zahl = (x, g) => TAGE.reduce((n, t, d) => n + [0, 2, 3].filter(m => ist(x, d, m) === g).length, 0);
    const woche = a.woche;
    seite({ titel: 'Wer ist<br>wann da?', unter: wochentext(woche), hochKopf: true,
      knopf: `<button class="kopfknopf" data-a="gaesteAuf">${a.gaeste.length ? (a.gaeste.length > 1 ? a.gaeste.length + ' Gäste' : '1 Gast') + Z(R) : Z(PLUS) + 'Gast dazu'}</button>`,
      inhalt: `<div class="personen ${viele ? 'viele' : ''}" role="tablist">${alle.map((x, i) => { const g = i >= S.personen.length, z = zahl(x, g); return zettel(FARBEN[i % 7], `<button role="tab" aria-selected="${i === sicht.wer}" data-a="wannWer" data-v="${i}"><span>${esc(x.name)}</span>${viele ? '' : `<span>${g ? z + '× da' : z ? z + '× weg' : 'da'}</span>`}</button>`, { w: i % 2 ? .5 : -.5, sp: i % 2, halt: i === sicht.wer ? 'magnet' : '', l: 56 }); }).join('')}</div>
        <div class="anwesend"><span></span><span>Frühstück</span><span>Mittag</span><span>Abend</span></div>`
        + [0, 1, 2, 3, 4, 5, 6].map(d => {
          const t = tagName(d, woche), x = [0, 2, 3].map(m => ist(p, d, m)), kein = !x.some(Boolean);
          return zettel(kein ? 'weiss' : FA[d], `<button class="ganz ${kein && !gast ? 'strich' : ''}" aria-label="${t}, ${tagKurz(woche, d)}, ganzer Tag" data-a="wannTag" data-v="${d}">${t.slice(0, 2)} ${tagKurz(woche, d)}</button>${x.map((j, i) => `<button role="checkbox" aria-checked="${j}" aria-label="${t}, ${['Frühstück', 'Mittag', 'Abend'][i]}" data-a="wannMahl" data-v="${d}|${[0, 2, 3][i]}">${kasten(j)}</button>`).join('')}`, { klasse: 'anwesend', w: d % 2 ? .2 : -.2, sp: d % 2 });
        }).join('') + (viele ? '' : `<p class="frei">${gast ? 'Tippt auf den Tag für alle drei.' : 'Ganzer Tag weg? Tippt auf den Tag.'}</p>`),
      fuss: fussKnoepfe('Woche vorschlagen', 'los', 'wannZurueck') });
  },
  gaeste() {
    const a = sicht.w.anw, W = { '0': 'Frühstück', '2': 'Mittag', '3': 'Abend' };
    seite({ titel: 'Wer kommt<br>zu Besuch?', unter: wochentext(a.woche), hochKopf: true,
      knopf: `<button class="kopfknopf" data-a="gastNeu">${Z(PLUS)}Noch ein Gast</button>`,
      inhalt: a.gaeste.map((g, i) => {
        const essen = [g.kind ? 'Kind' : 'Erwachsen', g.ernaehrung === 'alles' ? 'isst alles' : g.ernaehrung, g.halal && 'halal', g.koscher && 'koscher'].filter(Boolean).join(', ');
        const nicht = [...g.allergien.map(x => L.ALLERGEN_NAME[x]), ...g.eigeneAllergien];
        const tage = [...new Set(g.kommt.map(x => +x[0]))].sort().map(d => tagName(d, a.woche).slice(0, 2) + ' ' + tagKurz(a.woche, d));
        const mahl = ['0', '2', '3'].filter(m => g.kommt.some(x => x.endsWith('|' + m))).map(m => W[m]);
        return zettel(FARBEN[(i + 4) % 7], `<div class="gastzettel"><p>${esc(g.name)}</p><p>${essen}</p><p>${nicht.length ? 'Ohne ' + esc(und(nicht)) : 'Verträgt alles'}</p>${g.abneigungen.includes(L.SCHWEIN) ? `<p>mag kein ${L.SCHWEIN}</p>` : ''}<p>${und(tage) || 'isst diese Woche nicht mit'}</p><p>${und(mahl)}</p><div><button data-a="gastAendern" data-v="${i}">Ändern</button><button data-a="gastWeg" data-v="${i}">Entfernen</button></div></div>`,
          { halt: i % 2 ? 'magnet' : 'tape', l: i % 2 ? 300 : 270, w: i % 2 ? .4 : -.4, sp: i % 2 });
      }).join(''),
      fuss: fussKnoepfe('Fertig', 'gaesteFertig', 'gaesteFertig') });
  },
  gast() {
    const p = sicht.p, woche = sicht.w.anw.woche;
    const feld = (text, x, rund, a, v, b) => `<button class="wahlfeld" ${b ? `style="width:${b}px"` : ''} role="${rund ? 'radio' : 'checkbox'}" aria-checked="${!!x}" data-a="${a}" data-v="${v}">${rund ? kreis(x, 27) : kasten(x)}${text}</button>`;
    seite({ titel: 'Wer kommt<br>zu Besuch?', unter: wochentext(woche), hochKopf: true,
      inhalt: zettel('weiss', `<div class="eingabe"><input id="gastname" maxlength="20" autocomplete="off" placeholder="Name, zum Beispiel Mia" aria-label="Name" value="${esc(p.name)}"></div>`, { halt: 'magnet', l: 300, w: .3 })
        + zettel('gelb', `<div class="felder">${feld('Kind', p.kind === true, 1, 'kind', 1, 150)}${feld('Erwachsen', p.kind === false, 1, 'kind', 0, 150)}</div>`, { w: -.3 })
        + zettel('gruen', `<div class="felder">${['alles', 'vegetarisch', 'vegan'].map(x => feld(x, p.ernaehrung === x, 1, 'kost', x)).join('')}${feld('halal', p.halal, 0, 'regel', 'halal', 150)}${feld('koscher', p.koscher, 0, 'regel', 'koscher', 150)}${feld('mag kein ' + L.SCHWEIN, p.abneigungen.includes(L.SCHWEIN), 0, 'mag', 'abneigungen|' + L.SCHWEIN, 320)}</div>`, { halt: 'tape', l: 230, w: .3, sp: 1 })
        + `<div class="tage datum">${[0, 1, 2, 3, 4, 5, 6].map(d => { const t = tagName(d, woche), x = p.tage.includes(d); return zettel(x ? FA[d] : 'weiss', `<button class="tag" role="checkbox" aria-checked="${x}" aria-label="${t}, ${tagKurz(woche, d)}" data-a="gastTag" data-v="${d}"><span>${t.slice(0, 2)}</span><span>${tagKurz(woche, d)}</span>${kasten(x)}</button>`, { w: d % 2 ? .6 : -.6, sp: d % 2 }); }).join('')}</div>`
        + zettel('blau', `<div class="felder">${[['0', 'Frühstück'], ['2', 'Mittag'], ['3', 'Abend']].map(([m, t]) => feld(t, p.mahl.includes(m), 0, 'gastZeit', m)).join('')}</div>`, { w: -.3 }),
      fuss: fussKnoepfe('Weiter', 'gastWeiter', 'gastZurueck', !(p.tage.length && p.mahl.length)) });
  },
  gastAllergie() {
    const p = sicht.p;
    const feld = (text, breite, x, a, v) => `<button class="wahlfeld" style="width:${breite}px" role="checkbox" aria-checked="${!!x}" data-a="${a}" data-v="${v}">${kasten(x)}${text}</button>`;
    let allergien = `<div class="zeile">${feld('Vertrage alles', 320, p.keine, 'keine', '')}</div>`;
    for (let k = 0; k < L.ALLERGENE.length; k += 2) allergien += `<div class="zeile">${L.ALLERGENE.slice(k, k + 2).map(([id, t], j) => feld(t, j ? 160 : 184, p.allergien.includes(id), 'allergie', id)).join('')}</div>`;
    seite({ titel: `Was verträgt<br>${esc(p.name.trim() || 'der Gast')} nicht?`, unter: 'Bitte immer die Packung prüfen.', hochKopf: true,
      inhalt: zettel('rosa', `<div style="padding:8px 0">${allergien}</div>`, { halt: 'magnet' }) + eigenes(p, 'eigeneAllergien', 'zum Beispiel Kiwi', []),
      fuss: fussKnoepfe('Gast speichern', 'gastSpeichern', 'gastAllergieZurueck', !(p.keine || p.allergien.length || p.eigeneAllergien.length)) });
    el.querySelector('#eigen')?.focus();
  },
  zuwenig() {
    seite({ titel: 'Das reicht nicht', unter: `${euro(S.budget)} Euro sind zu wenig`,
      inhalt: zettel('weiss', `<div class="rezept"><p>Mit euren Regeln kostet die sparsamste Woche samt Obst etwa ${euro(sicht.minimum)} Euro.</p><p class="absatz">Zettelini plant nicht still darüber.</p></div>`, { halt: 'magnet' })
        + `<button class="schild breit" data-a="budgetAuf" data-v="${sicht.minimum}">Budget auf ${euro(sicht.minimum)} Euro setzen</button>`,
      fuss: `<button data-a="zuBudget">Budget und Tage ändern</button>` });
  },
  vorschlag() {
    const k = L.kosten(umfeld(), S.plan, S.obst), summe = k.summe;
    const abende = S.plan.tage.map((t, d) => t[3].art === 'rezept' ? { r: t[3].r, c: k.anteile[d * 4 + 3] } : null);
    const n = abende.filter(Boolean).length;
    const frei = freierAbend();
    const esser = frei < 0 ? S.personen : da(frei, 3);
    const zeilen = sortiert(['abend']).map(r => {
      const a = abende.find(x => x && x.r === r.id);
      let preis = a ? eur(a.c) : '', nein = null;
      if (!a) {
        nein = ausschluss(r, esser);
        if (!nein) {
          preis = 'einzeln gekauft ' + eur(L.kosten(umfeld(), { tage: [[{ art: 'rezept', r: r.id, leute: S.personen.map(p => p.id) }]] }).summe);
          if (frei >= 0) { const neu = L.kopie(S.plan); neu.tage[frei][3] = { art: 'rezept', r: r.id, leute: esser.map(p => p.id) }; const mehr = gesamt(neu) - S.budget; if (mehr > 0) preis += `</b> <b class="drueber">${eur(mehr)} über dem Budget`; }
        }
      }
      return gerichtZeile(r, `role="checkbox" aria-checked="${!!a}" data-a="waehle" data-v="${r.id}"`, `<span class="kasten">${kasten(!!a)}</span>`, preis, nein, L.magNicht(r, a ? L.mitesser(S.plan.tage[abende.indexOf(a)][3], leute()) : esser, ZUTATEN));
    }).join('');
    seite({ titel: `${eur(summe)} von ${euro(S.budget)} Euro`, unter: `${n} Abendessen gewählt, ${summe > S.budget ? restKurz(summe) : restKurz(summe) + ' übrig'}`, neben: `${S.markt}, Stand ${stand()}`, nav: 0,
      inhalt: suchfeld() + '<p class="frei">Was soll es abends geben?</p>' + nichtsHinweis() + gerichtListe(zeilen)
        + '<p class="frei">Die Summe zählt alle Mahlzeiten und das Obst. Einzeln gekauft heißt: alle Packungen nur für dieses eine Gericht.</p><button class="schild breit" data-a="uebernehmen">Übernehmen</button>' });
  },
  woche() {
    const k = L.kosten(umfeld(), S.plan, S.obst), summe = k.summe;
    const spalten = S.plan.tage.map((t, d) => `<div class="spalte"><p class="tagname klein">${tagName(d)} ${kurzdatum(d)}</p>${t.map((s, m) => {
      const r = s.art === 'rezept' ? rezept(s.r) : null;
      const was = r ? esc(trennen(r.name)) : s.art === 'rest' ? RESTE : s.nichts ? 'Nichts passt zu euren Regeln' : 'Nichts geplant';
      const c = k.anteile[d * 4 + m];
      return zettel(FA[d], `<div class="klein karteninhalt"><p class="mahl">${MAHL[m]}${c ? `<b>${eur(c)}</b>` : ''}</p><button class="was" data-a="slot" data-v="${d}|${m}"><span>${was}</span></button>
        <button class="tauschen" aria-label="${tagName(d)}, ${MAHL[m]} tauschen" data-a="tausch" data-v="${d}|${m}">${Z(T, 19)}</button>
        <div class="leute">${leute().map(p => { const da = s.leute.includes(p.id); return `<button aria-pressed="${da}" aria-label="${esc(p.name)} ${da ? 'isst mit' : 'isst nicht mit'}" data-a="mit" data-v="${d}|${m}|${p.id}"><span class="${da ? 'da' : ''}">${esc(p.name.slice(0, 2))}${da ? '' : '<svg viewBox="0 0 33 28"><path d="M4 20C12 15 20 13 29 8" fill="none" stroke="#2b2118" stroke-width="2" stroke-linecap="round"/></svg>'}</span></button>`; }).join('')}</div></div>`,
        { halt: 'tape', l: [58, 30, 70, 44][(d + m) % 4], s: [-4, 3, -3, 5][(d * 2 + m) % 4], w: WINKEL[(d * 3 + m) % 4], sp: (d + m) % 2 });
    }).join('')}</div>`).join('');
    seite({ titel: restText(summe), unter: `${eur(summe)} von ${euro(S.budget)} Euro, Richtpreise`, unterKlein: true, nav: 0,
      knopf: `<button class="kopfknopf klein" data-a="nav" data-v="ganz">Ganze Woche${Z(R, 20)}</button>`,
      inhalt: `${aktionen('<button class="schild" data-a="nav" data-v="einkauf">Zum Einkaufszettel</button><button class="schild" data-a="drucken" data-v="plan">Plan drucken</button>')}<div class="streifenplan">${spalten}</div>${nichtsHinweis()}<button class="schild breit" data-a="obstAuf">Obst ändern</button><button class="schild breit" data-a="planen">Woche neu planen</button>` });
  },
  wer() {
    const { d, m } = sicht, s = S.plan.tage[d][m], r = s.art === 'rezept' ? rezept(s.r) : null;
    seite({ titel: 'Wer isst mit?', unter: `${tagName(d)}, ${MAHL[m]}`, nav: 0, knopf: `<button class="kopfknopf" data-a="zurueck">${Z(LINKS)}Zurück</button>`,
      inhalt: `<p class="frei">${r ? esc(r.name) : s.art === 'rest' ? RESTE : s.nichts ? 'Nichts passt zu euren Regeln' : 'Nichts geplant'}</p>`
        + zettel('weiss', `<div style="padding:8px 0">${leute().map(p => { const da = s.leute.includes(p.id); return `<div class="zeile"><button class="wahlfeld" style="width:320px" role="checkbox" aria-checked="${da}" data-a="mit" data-v="${d}|${m}|${p.id}">${kasten(da)}${esc(p.name)}</button></div>`; }).join('')}</div>`, { halt: 'magnet', w: .2 }) });
  },
  ganz() {
    const summe = gesamt();
    const zeilen = S.plan.tage.map((t, d) => zettel(FA[d], `<span class="zelle">${tagName(d).slice(0, 2)}</span>${t.map((s, m) => {
      const r = s.art === 'rezept' ? rezept(s.r) : null;
      const was = r ? esc(kurzname(r)) : s.art === 'rest' ? 'Schul\u00adessen' : s.nichts ? 'nichts passt' : Z(PLUS, 18);
      return `<button class="zelle" aria-label="${tagName(d)}, ${MAHL[m]}: ${r ? esc(r.name) : s.art === 'rest' ? RESTE : s.nichts ? 'nichts passt' : 'frei'}" data-a="slot" data-v="${d}|${m}"><span>${was}</span></button>`;
    }).join('')}`, { w: [.35, -.3, .25, -.35][d % 4], klasse: 'wochenraster eng' })).join('');
    seite({ titel: restText(summe), unter: 'Alle Mahlzeiten und Obst, Richtpreise', unterKlein: true, nav: 0,
      knopf: `<button class="kopfknopf eng" data-a="nav" data-v="woche">Tag für Tag${Z(R, 20)}</button>`,
      inhalt: `${aktionen('<button class="schild" data-a="nav" data-v="einkauf">Zum Einkaufszettel</button><button class="schild" data-a="drucken" data-v="plan">Plan drucken</button>')}<div class="wochenraster kopfzeile eng"><span></span>${MAHL.map(n => `<span>${n}</span>`).join('')}</div>${zeilen}${nichtsHinweis()}<button class="schild breit eng" style="margin-top:14px" data-a="planen">Woche neu planen</button>` });
  },
  tausch() {
    const { d, m } = sicht, slot = S.plan.tage[d][m];
    let plan = S.plan;
    if (!slot.leute.length) {
      /* Von Hand ergänzen: nur wer an dem Tag da ist */
      const hier = m === 1 ? S.personen.filter(p => [0, 2, 3].some(x => da(d, x).includes(p))) : da(d, m), kinder = hier.filter(p => p.kind);
      plan = L.kopie(S.plan); plan.tage[d][m] = { art: slot.art, r: slot.r, leute: (m === 1 && kinder.length ? kinder : hier).map(p => p.id) };
    }
    sicht.leute = plan.tage[d][m].leute;
    const esser = L.mitesser(plan.tage[d][m], leute());
    const zeilen = !esser.length ? '' : sortiert([L.MAHLZEITEN[m]]).filter(r => !(slot.art === 'rezept' && r.id === slot.r)).map(r => {
      const nein = ausschluss(r, esser);
      let preis = '';
      if (!nein) {
        const neu = L.kopie(plan); neu.tage[d][m] = { art: 'rezept', r: r.id, leute: plan.tage[d][m].leute };
        const k = L.kosten(umfeld(), neu, S.obst), mehr = k.summe - S.budget;
        preis = eur(k.anteile[d * 4 + m]) + (mehr > 0 ? `</b> <b class="drueber">${eur(mehr)} über dem Budget` : '');
      }
      return gerichtZeile(r, `data-a="nimm" data-v="${r.id}"`, '', preis, nein, L.magNicht(r, esser, ZUTATEN));
    }).join('');
    seite({ titel: 'Tauschen', unter: `${tagName(d)}, ${MAHL[m]}`, nav: 0, knopf: `<button class="kopfknopf" data-a="zurueck">${Z(LINKS)}Zurück</button>`,
      inhalt: (zeilen ? suchfeld() : '') + (m > 0 ? zettel('weiss', `<button class="reihe" data-a="nimm" data-v="rest">${m === 1 ? 'Keine Brotbox' : RESTE}</button>`, { w: .3 }) : '')
        + (zeilen ? gerichtListe(zeilen) : '<p class="frei">Zu dieser Mahlzeit ist niemand da.</p>') });
  },
  rezept() {
    const r = rezept(sicht.id), slot = sicht.d === undefined ? null : S.plan.tage[sicht.d][sicht.m];
    const esser = slot && slot.leute.length ? L.mitesser(slot, leute()) : S.personen;
    const e = L.pruefe(r, esser, ZUTATEN), mag = L.magNicht(r, esser, ZUTATEN);
    const zutaten = (e.ok ? e.zutaten : r.zutaten).filter(z => z.text !== '').map(z => `<p class="zutat">${esc(z.text || ZUTATEN[z.id]?.name || z.id)}</p>`).join('');
    const q = r.quelle, ver = q && /by-sa (\d\.\d)/i.exec(q.lizenz || ''), lizenzUrl = ver ? `https://creativecommons.org/licenses/by-sa/${ver[1]}/deed.de` : null;
    const link = (url, t) => /^https?:\/\//.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${t}</a>` : t;
    seite({ titel: esc(r.name), unter: [zeit(r), esser.length ? `ihr braucht ${zahl(L.portionen(esser))} Portionen` : ''].filter(Boolean).join(', '), nav: 0,
      knopf: `<button class="kopfknopf" data-a="zurueck">${Z(LINKS)}Zurück</button>`,
      inhalt: zettel('weiss', `<div class="rezept">${foto(r, 'gross', 150)}
          ${e.ok ? '' : `<p class="ersatz">Nicht für alle am Tisch: ${esc(e.grund)}</p>`}${mag ? `<p class="ersatz">${esc(mag)}</p>` : ''}
          <p class="zutat">Mengen für ${esc(r.portionen)} Portionen</p>${zutaten}
          ${e.ersetzt.length ? `<p class="ersatz">Ohne Alkohol: ${e.ersetzt.map(x => `statt ${esc(x.statt)} nehmt ${esc(x.text)}`).join('; ')}. Das gilt auch in den Schritten.</p>` : ''}
          ${(r.schritte || []).map((s, i) => `<p class="schritt"><i>${i + 1}</i><span>${esc(s)}</span></p>`).join('')}
          ${q ? `<p class="absatz">${link(q.url, 'Quelle mit Autoren')}<br>Lizenz: ${link(lizenzUrl, esc(q.lizenz))}<br>Für Zettelini bearbeitet.</p>` : '<p class="absatz">Eigener Eintrag von Zettelini.</p>'}
          <p class="absatz">Bei Allergien, halal und koscher bitte die Packung prüfen.</p></div>`, { halt: 'tape', l: 60, w: -.3 })
        + (slot ? `<button class="schild breit" data-a="tausch" data-v="${sicht.d}|${sicht.m}">Tauschen</button>` : '') });
  },
  obst() {
    const m = monat(), erlaubt = L.OBST.filter(o => L.obstErlaubt(o, leute())), da = erlaubt.filter(o => o.monate.includes(m)), nicht = erlaubt.filter(o => !o.monate.includes(m));
    const stueck = Object.values(S.obst).reduce((a, b) => a + b, 0), k = L.kosten(umfeld(), S.plan, S.obst), essen = k.essen, obst = k.summe - k.essen;
    const karten = da.map((o, i) => {
      const n = S.obst[o.id] || 0, herkunft = o.immer ? 'immer da' : (o.lager || []).includes(m) ? 'vom Lager' : 'jetzt reif';
      return zettel(FA[(i * 3 + 1) % 7], `<button class="sorte" role="checkbox" aria-checked="${n > 0}" data-a="obst" data-v="${o.id}">${o.name}${kasten(n > 0)}<span>${herkunft}</span></button>
        ${n ? `<div class="menge"><button aria-label="weniger ${o.name}" data-a="obstMenge" data-v="${o.id}|-2">${Z(MINUS)}</button>${n} Stück<button aria-label="mehr ${o.name}" data-a="obstMenge" data-v="${o.id}|2">${Z(PLUS)}</button></div>` : `<div class="menge aus">${L.obstInfo(o, ZUTATEN).pack} für ${eur(L.obstInfo(o, ZUTATEN).preis)}</div>`}`,
        { halt: n ? 'magnet' : 'tape', l: n ? 76 : 40, w: WINKEL[i % 4], sp: i % 2, klasse: 'sortenzettel' });
    }).join('');
    seite({ titel: 'Welches Obst<br>diese Woche?', unter: `${stueck} Stück für ${leute().length} am Tisch`, hochKopf: true, nav: sicht.schritt === 'woche' ? 0 : 1,
      inhalt: `<div class="raster" style="margin-bottom:13px">${karten}</div>`
        + (nicht.length ? `<p class="frei">Nicht in Saison: ${nicht.map(o => o.name).join(', ')}</p>` : '')
        + `<p class="frei">Richtpreise ${S.markt}, teils geschätzt, Stand ${stand()}</p><p class="frei">Essen ${eur(essen)} und Obst ${eur(obst)} Euro<br>${eur(essen + obst)} von ${euro(S.budget)} Euro, ${restKurz(essen + obst)}</p>
        <button class="schild breit" data-a="obstFertig">${sicht.schritt === 'woche' ? 'Weiter zur Woche' : 'Zum Einkaufszettel'}</button>` });
  },
  einkauf() {
    const summe = gesamt();
    const inhalt = einkaufsliste().map((g, i) => gangZettel(g, !!S.zu[g.id], { l: S.zu[g.id] ? 150 + i * 14 : 168, s: i % 2 ? 3 : -3, w: [-.5, .4, -.4, .5][i % 4], sp: i % 2 })).join('');
    seite({ titel: `Etwa ${eur(summe)} Euro`, unter: `${S.markt}, ${restKurz(summe)}, Budget ${euro(S.budget)} Euro`, neben: `Ab ${langdatum(0)}`, nav: 1,
      inhalt: aktionen('<button class="schild" data-a="drucken" data-v="liste">Liste drucken</button><button class="schild" data-a="drucken" data-v="plan">Plan drucken</button>') + inhalt + `<p class="frei">Richtpreise ${S.markt}, teils geschätzt, Stand ${stand()} Gerechnet in ganzen Packungen.</p><button class="schild breit" data-a="obstAuf">Obst ändern</button>` });
  },
  familie() {
    const zeilen = [['Discounter', S.markt, 'zuLaden'], ['Wochenbudget', `${euro(S.budget)} Euro`, 'zuBudget'], ['Kochtage', `${S.kochtage.filter(Boolean).length} Tage`, 'zuBudget'], ['Rezepte', `${REZEPTE.length} Gerichte`, 'rezepte'], ['Geräte verbinden', S.sync ? 'an' : 'aus', 'geraete'], ['Drucken', 'PDF', 'drucken']];
    const n = S.personen.length, W = ['Keiner', 'Einer', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht'];
    seite({ titel: `${W[n] || n} am Tisch`, unter: 'Was ihr mögt, kommt in den Plan', nav: 2,
      inhalt: personenRaster() + zettel('weiss', `<div style="padding:8px 0">${zeilen.map(([a, b, x]) => `<button class="reihe" data-a="${x}"><span class="n">${a}</span><span class="wert">${b}</span>${Z(R)}</button>`).join('')}<button class="reihe" data-a="neuePerson"><span class="n">Kind oder Gast dazu</span>${Z(PLUS)}</button></div>`, { halt: 'magnet', l: 292, sp: 1, stil: 'margin-top:14px' })
        + `<p class="frei">${S.sync ? 'Eure Angaben, auch zu Allergien, werden online mit euren Geräten abgeglichen.' : 'Alle Angaben, auch zu Allergien, liegen nur auf diesem Gerät.'} Zum Ändern eine Person antippen.</p>`
        + (n > 1 ? '' : '') + '<button class="reihe" data-a="loeschen">' + (sicht.sicher ? 'Wirklich alles löschen?' : 'Alle Angaben löschen') + '</button>' });
  },
  geraete() {
    const hinweis = '<p class="frei">Dann werden Namen, Allergien und eure Pläne online gespeichert. Wer den Code kennt, kann sie lesen und ändern.</p>';
    let inhalt;
    if (S.sync) {
      const code = S.sync.code;
      inhalt = zettel('weiss', `<div class="rezept"><p>Euer Code</p><p class="code">${code.slice(0, 3)}<wbr>${code.slice(3).match(/.{4}/g).join('<wbr> ')}</p><p class="absatz">Link für das andere Gerät</p><p class="code">${esc(einladung())}</p></div>`, { halt: 'magnet' })
        + '<button class="schild breit" data-a="teilen">Link teilen</button><button class="schild breit" data-a="abgleichen">Jetzt abgleichen</button>'
        + `<p class="frei" id="abgleichstand">${abgleichText()}</p>`
        + '<p class="frei">Namen, Allergien und Pläne liegen online. Gebt den Code nur in der Familie weiter.</p>'
        + '<button class="reihe" data-a="trennen">Verbindung trennen</button>';
    } else {
      inhalt = hinweis
        + zettel('gelb', `<form class="eingabe" data-f="code"><input id="code" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Code oder Link" placeholder="Code oder Link" value="${esc(sicht.code || '')}"><button class="schild" type="submit">Verbinden</button></form>`, { halt: 'tape', l: 60 })
        + '<p class="frei">Beim Verbinden mit einem Code ersetzt der Stand der Familie die Angaben auf diesem Gerät.</p>'
        + (S.fertig && S.personen.length ? '<button class="schild breit" data-a="codeNeu">Neuen Code erzeugen</button><p class="frei">Für das erste Gerät der Familie.</p>' : '');
    }
    seite({ titel: 'Geräte<br>verbinden', unter: S.sync ? 'Verbunden' : 'Noch nicht verbunden', hochKopf: true, inhalt,
      fuss: `<button data-a="geraeteZurueck">Zurück</button>` });
  },
  rezepte() {
    const liste = REZEPTE.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
    seite({ titel: 'Rezepte', unter: `${liste.length} Gerichte`, nav: 2, knopf: `<button class="kopfknopf" data-a="zuFamilie">${Z(LINKS)}Zurück</button>`,
      inhalt: zettel('weiss', `<div style="padding:8px 0">${liste.map(r => `<button class="reihe" data-a="lese" data-v="${r.id}"><span class="n">${esc(r.name)}</span>${Z(R)}</button>`).join('')}</div>`, { halt: 'magnet', w: 0 }) });
  },
  fehler() { seite({ titel: 'Daten fehlen', inhalt: '<p class="frei">Zutaten oder Rezepte konnten nicht geladen werden.</p>' }); }
};

const aktionen = knoepfe => `<div class="aktionen">${knoepfe}</div>`;
const FARBEN = ['rosa', 'blau', 'gelb', 'gruen', 'orange', 'lila', 'mint'];
/* Zettelreihe im Anwesenheitsschritt: Familie, dann Gäste */
const tabs = () => S.personen.concat(sicht.anw.gaeste);
const und = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1];
/* Eigene Einträge samt Eingabezeile, im Interview und beim Gast */
function eigenes(p, liste, hinweis, fest) {
  const eigene = p[liste].filter(x => !fest.includes(x));
  return (eigene.length ? zettel('weiss', eigene.map(x => `<div class="zeile"><button class="wahlfeld" style="width:320px" role="radio" aria-checked="true" data-a="weg" data-v="${liste}|${esc(x)}">${kreis(true, 27)}${esc(x)}</button></div>`).join(''), { w: .3 }) : '')
    + zettel('weiss', sicht.eingabe ? `<form class="eingabe" data-f="eigen" data-liste="${liste}"><input id="eigen" maxlength="30" autocomplete="off" placeholder="${hinweis}" aria-label="${hinweis}"><button class="schild" type="submit">Dazu</button></form>`
      : `<button class="reihe" style="min-height:50px" data-a="eingabe">Etwas anderes eintragen${Z(PLUS)}</button>`, { halt: 'magnet', l: 240, w: -.3 });
}
const zuGaesten = w => w.anw.gaeste.length ? gehe('gaeste', { w }) : gehe('wann', w);
const neuerGast = w => gehe('gast', { w, p: Object.assign(neuePerson(''), { id: 'g' + Date.now().toString(36), kind: false, tage: [0, 1, 2, 3, 4, 5, 6], mahl: ['2', '3'], kommt: null }) });
/* Vor jedem neuen Wochenvorschlag: erst Brotbox, dann Anwesenheit */
function fragen() {
  if (!S.personen.length) return gehe('leute');
  const laeuft = S.plan && S.woche <= heuteIso() && L.plusTage(S.woche, 6) >= heuteIso();
  const geplant = S.plan && S.woche > heuteIso() && S.woche <= L.plusTage(heuteIso(), 6);
  /* Wer eine laufende oder geplante Woche neu plant, behält zunächst ihren Starttag */
  const tag = geplant || (laeuft && !L.brauchtPlan(Object.keys(S.wochen), heuteIso())) ? S.woche : anstehend();
  gehe('start', { tag, von: ['woche', 'ganz', 'familie', 'leute'].includes(sicht.name) ? sicht.name : 'leute' });
}
/* Die nächsten 7 Tage, davor der Beginn der laufenden Woche */
function startTage() {
  const tage = [0, 1, 2, 3, 4, 5, 6].map(n => L.plusTage(heuteIso(), n));
  if (S.plan && S.woche < heuteIso() && L.plusTage(S.woche, 6) >= heuteIso()) tage.unshift(S.woche);
  return tage;
}
/* Jede Woche neu fragen: beim Start und beim Zurückkehren, wenn der Plan ausläuft. */
const EINGABEN = ['geraete', 'start', 'brotbox', 'wann', 'gast', 'gaeste', 'gastAllergie', 'frage', 'name', 'laden', 'einr2', 'leute', 'zuwenig'];
function wochenfrage() {
  if (!S.fertig || !S.personen.length) return false;
  const starts = Object.keys(S.wochen);
  if (S.plan) {
    const w = L.zeigeWoche(starts, S.woche, heuteIso());
    if (w !== S.woche) { ladeWoche(w); sichere(); gehe('woche'); }
  }
  if (!L.brauchtPlan(starts, heuteIso())) return false;
  if (S.plan) sicht = { name: 'woche' };
  fragen();
  return true;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sicht.name !== 'einkauf' && !EINGABEN.includes(sicht.name)) wochenfrage(); });

/* ---------- Geräte-Abgleich ---------- */
let abgleichLaeuft = false, abgleichUhr, zuletzt = 0, ohneNetz = false;
const einladung = () => location.origin + location.pathname + '#code=' + S.sync.code;
const abgleichText = () => ohneNetz ? 'Gerade keine Verbindung. Änderungen werden nachgereicht.'
  : zuletzt ? `Zuletzt abgeglichen um ${new Date(zuletzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.` : 'Noch nicht abgeglichen.';
function baldAbgleichen() { clearTimeout(abgleichUhr); if (S.sync) abgleichUhr = setTimeout(gleicheAb, 700); }
/* Nach fremden Änderungen: Laden neu setzen, speichern, anzeigen; Eingaben werden nicht unterbrochen */
function uebernehmeStand() {
  S.personen.forEach(L.uebernimm);
  mitGaesten(S.anw);
  setzeMarkt();
  speichere();
  if (sicht.name === 'start' && S.plan && !L.brauchtPlan(Object.keys(S.wochen), heuteIso())) return gehe('woche');
  if (!EINGABEN.includes(sicht.name) && document.activeElement?.id !== 'suche') zeige();
}
async function gleicheAb() {
  if (!S.sync) return;
  if (abgleichLaeuft) return baldAbgleichen();
  abgleichLaeuft = true;
  try {
    const geaendert = await Sync.abgleich(S, Sync.server(S.sync.code), Date.now(), heuteIso());
    zuletzt = Date.now(); ohneNetz = false;
    if (geaendert) uebernehmeStand(); else speichere();
  } catch (e) { ohneNetz = true; }
  abgleichLaeuft = false;
  const feld = el.querySelector('#abgleichstand'); if (feld) feld.textContent = abgleichText();
}
setInterval(() => { if (document.visibilityState === 'visible') gleicheAb(); }, 8000);
window.addEventListener('online', gleicheAb);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') gleicheAb(); });
async function verbinde(text) {
  const code = Sync.lesbar(text);
  if (!code) return melde('Das ist kein Code von Zettelini.');
  melde('Verbinde ...');
  try {
    const kopie = JSON.parse(JSON.stringify(S));
    if (!await Sync.beitreten(kopie, code, Sync.server(code), Date.now(), heuteIso())) return melde('Unter diesem Code liegt nichts. Bitte prüfen.');
    S = kopie; zuletzt = Date.now(); ohneNetz = false;
    uebernehmeStand();
    gehe(S.plan ? 'woche' : 'leute');
  } catch (e) { melde('Keine Verbindung. Bitte später noch einmal.'); }
}
/* Ein geöffneter Link trägt den Code hinter dem # ; er verschwindet gleich aus der Adresse */
function ausLink() {
  const code = location.hash.startsWith('#code=') && Sync.lesbar(location.hash);
  if (!code) return false;
  history.replaceState(null, '', location.pathname + location.search);
  if (S.sync && S.sync.code === code) return false;
  if (S.sync) { gehe('geraete'); melde('Dieses Gerät ist schon verbunden. Erst trennen.'); }
  else gehe('geraete', { code });
  return true;
}
window.addEventListener('hashchange', ausLink);

/* Erster Kochabend ohne Gericht, an dem jemand da ist */
const freierAbend = () => S.plan.tage.findIndex((t, i) => S.kochtage[L.tagImPlan({ woche: S.woche }, i)] && t[3].art !== 'rezept' && da(i, 3).length);
const meldeDrueber = () => { const mehr = gesamt() - S.budget; if (mehr > 0) melde(`Jetzt ${eur(mehr)} Euro über dem Budget.`); };

function personenRaster() {
  return `<div class="raster">${S.personen.map((p, i) => {
    const nicht = [...p.allergien.map(a => L.ALLERGEN_NAME[a]), ...p.eigeneAllergien];
    const a = nicht.length ? 'ohne ' + nicht.join(', ') : p.ernaehrung !== 'alles' ? p.ernaehrung : p.halal ? 'halal' : p.koscher ? 'koscher' : p.kind ? 'Kind' : 'Erwachsen';
    const b = p.vorlieben.length ? 'mag ' + p.vorlieben[0] : p.abneigungen.length ? 'kein: ' + p.abneigungen[0] : 'isst gern mit';
    return zettel(FARBEN[i % 7], `<button class="auf" data-a="person" data-v="${p.id}" style="min-height:124px"><span>${esc(p.name)}</span><span style="margin-top:8px;max-height:54px;overflow:hidden">${esc(a)}</span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(b)}</span></button>`,
      { halt: 'tape', l: [36, 46, 40, 30][i % 4], s: [4, -5, -3, 5][i % 4], w: [1.2, -1, -1.3, 1.1][i % 4], sp: i % 2 });
  }).join('')}</div>`;
}

const GAENGE = [['obstgemuese', 'Obst und Gemüse', 'gruen'], ['brot', 'Brot und Gebäck', 'gelb'], ['kuehl', 'Kühlregal', 'blau'], ['tiefkuehl', 'Tiefkühl', 'lila'], ['trocken', 'Trockenes und Dosen', 'orange']];
function einkaufsliste() {
  const zeilen = L.einkauf(umfeld(), S.plan, S.obst).zeilen;
  const liste = GAENGE.map(([id, name, farbe]) => {
    const waren = zeilen.filter(z => z.gang === id);
    return { id, name, farbe, waren, summe: waren.reduce((a, w) => a + w.preis, 0) };
  });
  const vorrat = zeilen.filter(z => z.gang === 'vorrat');
  liste.push({ id: 'vorrat', name: 'Aus dem Vorrat prüfen', farbe: 'weiss', waren: vorrat, summe: null });
  return liste.filter(g => g.waren.length);
}

function gangZettel(g, zu, o) {
  const fertig = g.waren.every(w => S.haken[w.id]);
  return zettel(g.farbe, `<button class="reihe" aria-expanded="${!zu}" data-a="gang" data-v="${g.id}"><span class="n ${fertig ? 'strich' : ''}">${g.name}</span><span class="wert">${g.summe === null ? '' : eur(g.summe)}</span>${Z(zu ? R : U)}</button>
    ${zu ? '' : g.waren.map(w => `<button class="reihe ware" role="checkbox" aria-checked="${!!S.haken[w.id]}" data-a="haken" data-v="${w.id}"><span class="kasten">${kasten(S.haken[w.id])}</span><span class="n ${S.haken[w.id] ? 'strich' : ''}">${esc(w.text)}</span><span class="wert">${w.preis === null ? '' : eur(w.preis)}</span></button>`).join('')}`,
    Object.assign({ halt: zu ? 'tape' : 'magnet' }, o));
}

/* ---------- Wochenübersicht quer, Tablet, PC (Entwürfe 9, 10, 11) ---------- */
let pcAuf = null; /* aufgeklappte Gänge auf dem PC; anfangs nur der erste */
/* x0, y0 erster Zettel; b, h Größe; gx, gy Abstand; mahlX, mahlY Zeilenname; tagY Tagesname; platz Höhe für den Gerichtnamen */
const MASSE = {
  quer: { x0: 112, y0: 91, b: 99, h: 71, gx: 3, gy: 3, mahlX: 35, mahlY: 25, tagY: 69, tagX: 8, platz: 69, w: [-.5, .4, -.4, .3] },
  tablet: { x0: 108, y0: 213, b: 124, h: 134, gx: 5, gy: 3, mahlX: 20, mahlY: 12, tagY: 179, tagX: 10, platz: 72, w: [-.8, .7, -.5, .9] },
  pc: { x0: 116, y0: 218, b: 131, h: 160, gx: 5, gy: 7, mahlX: 20, mahlY: 12, tagY: 184, tagX: 10, platz: 81, w: [-.8, .7, -.5, .9] }
};
const DURCH = '<svg viewBox="0 0 33 28"><path d="M4 20C12 15 20 13 29 8" fill="none" stroke="#2b2118" stroke-width="2" stroke-linecap="round"/></svg>';
function zeigeBuehne(g) {
  const M = MASSE[g], k = L.kosten(umfeld(), S.plan, S.obst), summe = k.summe;
  const t = (x, y, text, mehr = '') => `<p class="t" style="left:${x}px;top:${y}px" ${mehr}>${text}</p>`;
  let inhalt = MAHL.map((n, m) => t(M.mahlX, M.y0 + m * (M.h + M.gy) + M.mahlY, n)).join('');
  S.plan.tage.forEach((tag, d) => {
    const x = M.x0 + d * (M.b + M.gx);
    inhalt += t(x + M.tagX, M.tagY, `${tagName(d).slice(0, 2)} ${kurzdatum(d)}`);
    tag.forEach((s, m) => {
      const y = M.y0 + m * (M.h + M.gy), r = s.art === 'rezept' ? rezept(s.r) : null, v = `${d}|${m}`;
      if (!r && s.art !== 'rest') {
        inhalt += `<button class="t ${s.nichts ? 'nichts' : 'frei-feld'}" aria-label="${tagName(d)}, ${MAHL[m]}: ${s.nichts ? 'nichts passt' : 'ergänzen'}" data-a="slot" data-v="${v}" style="left:${x + 4}px;top:${y + 13}px">${s.nichts ? 'nichts<br>passt' : Z(PLUS)}</button>`;
        return;
      }
      const name = `<span data-kurz="${r ? esc(kurzname(r)) : 'Schul\u00adessen'}">${r ? esc(trennen(r.name)) : RESTE}</span>`;
      const o = { w: M.w[(d * 3 + m) % 4], sp: (d + m) % 2, stil: `left:${x}px;top:${y}px;width:${M.b}px;height:${M.h}px` };
      if (g === 'quer') {
        inhalt += zettel(FA[d], `<button class="voll" data-platz="${M.platz}" data-a="slot" data-v="${v}">${name}</button>`, o);
        return;
      }
      const c = k.anteile[d * 4 + m], kurzel = p => esc(p.name.slice(0, leute().length > 4 && g === 'tablet' ? 1 : 2));
      const kreise = leute().map(p => { const da = s.leute.includes(p.id), innen = `<span class="${da ? 'da' : ''}">${kurzel(p)}${da ? '' : DURCH}</span>`;
        return g === 'tablet' ? `<i>${innen}</i>` : `<button aria-pressed="${da}" aria-label="${esc(p.name)} ${da ? 'isst mit' : 'isst nicht mit'}" data-a="mit" data-v="${v}|${p.id}">${innen}</button>`; }).join('');
      const ohne = leute().filter(p => !s.leute.includes(p.id)).map(p => p.name);
      inhalt += zettel(FA[d], `<p class="mahl">${c ? eur(c) : ''}</p><button class="tauschen" aria-label="${tagName(d)}, ${MAHL[m]} tauschen" data-a="tausch" data-v="${v}">${Z(T, 20)}</button>
        <button class="voll name" data-platz="${M.platz}" data-a="slot" data-v="${v}">${name}</button>
        ${g === 'tablet' ? `<button class="leute" aria-label="Wer isst mit?${ohne.length ? ' Ohne ' + esc(ohne.join(', ')) : ''}" data-a="wer" data-v="${v}">${kreise}</button>` : `<div class="leute">${kreise}</div>`}`,
        Object.assign(o, { halt: 'tape', l: [40, 24, 56, 34][(d + m) % 4], s: [-4, 3, -3, 5][(d * 2 + m) % 4] }));
    });
  });
  const nav = `<nav class="oben">${['Woche', 'Einkauf', 'Familie'].map((n, i) => `<button class="${i ? '' : 'schild'}" data-a="nav" data-v="${['woche', 'einkauf', 'familie'][i]}">${n}</button>`).join('')}</nav>`;
  const unter = g === 'quer' ? `${eur(summe)} von ${euro(S.budget)}, Richtpreise` : `${eur(summe)} von ${euro(S.budget)} Euro für alle Mahlzeiten und Obst, Richtpreise ${S.markt}, teils geschätzt, Stand ${stand()}`;
  if (g !== 'quer') {
    const von = datum(0).getMonth() === datum(6).getMonth() ? `${datum(0).getDate()}.` : langdatum(0);
    inhalt += t(190, 136, `${von} bis ${langdatum(6)}, ${S.markt}`) + `<button class="schild neu" style="left:${g === 'pc' ? 836 : 778}px" data-a="planen">Woche neu planen</button>`;
  }
  const druck = (art, x, y, text) => `<button class="t drucken" style="left:${x}px;top:${y}px" data-a="drucken" data-v="${art}">${text}</button>`;
  inhalt += g === 'quer' ? druck('plan', 14, 62, 'Drucken') : druck('plan', g === 'pc' ? 670 : 600, 127, 'Plan drucken');
  if (g === 'pc' && !S.obstOk) inhalt += `<div class="kauf"><button class="schild breit" data-a="obstAuf">Welches Obst diese Woche?</button></div>`;
  if (g === 'pc' && S.obstOk) {
    const gaenge = einkaufsliste();
    if (!pcAuf) pcAuf = { [gaenge[0]?.id]: true };
    inhalt += t(1106, 138, `Etwa ${eur(summe)} Euro`) + druck('liste', 1290, 127, 'Liste drucken')
      + `<div class="kauf">${gaenge.map((x, i) => gangZettel(x, !pcAuf[x.id], { l: pcAuf[x.id] ? 152 : 120 + i * 18, s: i % 2 ? 3 : -3, w: [-.4, .4, -.4, .4, -.3][i % 5], sp: i % 2 })).join('')}</div>`;
  }
  el.className = 'schirm buehne ' + g;
  el.innerHTML = `<div class="ebene"><h1>${restText(summe)}</h1><p class="t unterzeile">${unter}</p>${nav}${inhalt}</div>`;
  if (g === 'quer') { const h = el.querySelector('h1'), u = el.querySelector('.unterzeile'); u.style.left = Math.max(262, h.offsetLeft + h.offsetWidth + 12) + 'px'; }
  passeNamen();
}
/* Lange Gerichtnamen: erst Kurzname, dann kleinere Schrift. Nichts wird abgeschnitten. */
function passeNamen() {
  el.querySelectorAll('.voll').forEach(v => {
    const s = v.firstElementChild, zuGross = () => s.offsetHeight > Number(v.dataset.platz) || s.scrollWidth > s.clientWidth;
    if (!zuGross()) return;
    s.textContent = s.dataset.kurz;
    for (let px = 17; px >= 13 && zuGross(); px -= 1) { s.style.fontSize = px + 'px'; s.style.lineHeight = px + 1 + 'px'; }
  });
}

/* Druck des Wochenplans: sieht aus wie die Wochenansicht am PC, ohne Knöpfe und Preise. Maße in px, das Blatt ist 1122 x 793 px.
   Tür, Zettel und Klebestreifen sind <img> (aus werkzeug/druckbilder.py), damit sie auch ohne „Hintergrundgrafiken“ drucken. */
const DRUCKBILDER = ['tuer.jpg', 'klebestreifen.webp', ...FA.map(f => `zettel-${f}.webp`)].map(n => 'bilder/druck-' + n);
function wochenblatt() {
  const x0 = 121, y0 = 146, b = 134, h = 149, gx = 5, gy = 6, alle = leute(), lang = alle.length > 5 ? 1 : 2;
  const t = (x, y, text) => `<p style="left:${x}px;top:${y}px">${text}</p>`;
  const punkt = (p, da) => `<svg viewBox="0 0 30 30">${da ? '<circle cx="15.6" cy="16" r="14" fill="#4a3a1c" fill-opacity=".28"/><circle cx="15" cy="15" r="14" fill="#fffaf0"/>' : ''}<text x="15" y="21.500" text-anchor="middle">${esc(p.name.slice(0, lang))}</text>${da ? '' : '<path d="M3 21C11 16 19 14 27 9"/>'}</svg>`;
  let inhalt = MAHL.map((n, m) => t(28, y0 + m * (h + gy) + 14, n)).join('');
  S.plan.tage.forEach((tag, d) => {
    const x = x0 + d * (b + gx);
    inhalt += t(x + 11, 107, `${tagName(d).slice(0, 2)} ${kurzdatum(d)}`);
    tag.forEach((s, m) => {
      const r = s.art === 'rezept' ? rezept(s.r) : null;
      if (!r && s.art !== 'rest' || !s.leute.length) return;
      inhalt += `<div class="druckzettel" style="left:${x}px;top:${y0 + m * (h + gy)}px;transform:rotate(${[-.8, .7, -.5, .9][(d * 3 + m) % 4]}deg)"><img class="${(d + m) % 2 ? 'gespiegelt' : ''}" src="bilder/druck-zettel-${FA[d]}.webp" alt=""><img class="klebestreifen" style="left:${[40, 24, 56, 34][(d + m) % 4]}px;transform:rotate(${[-4, 3, -3, 5][(d * 2 + m) % 4]}deg)" src="bilder/druck-klebestreifen.webp" alt="">
        <div class="druckname"><span data-kurz="${r ? esc(kurzname(r)) : ''}">${r ? esc(trennen(r.name)) : RESTE}</span></div><div class="druckleute${lang === 1 ? ' einzeln' : ''}">${alle.map(p => punkt(p, s.leute.includes(p.id))).join('')}</div></div>`;
    });
  });
  const von = datum(0).getMonth() === datum(6).getMonth() ? `${datum(0).getDate()}.` : langdatum(0);
  return `<article class="blatt quer wochenblatt"><img class="drucktuer" src="bilder/druck-tuer.jpg" alt=""><h1>${von} bis ${langdatum(6)}</h1>${inhalt}</article>`;
}
/* Lange Gerichtnamen auf dem Ausdruck: erst kleinere Schrift, dann Kurzname. Dafür liegt das Blatt kurz unsichtbar im Dokument. */
function passeDruckNamen(ziel) {
  ziel.classList.add('misst');
  ziel.querySelectorAll('.druckname').forEach(v => {
    const s = v.firstElementChild, zuGross = () => s.offsetHeight > v.clientHeight || s.scrollWidth > v.clientWidth;
    const kleiner = () => { for (let px = 24; px >= 19 && zuGross(); px--) { s.style.fontSize = px + 'px'; s.style.lineHeight = px + 1 + 'px'; } };
    kleiner();
    if (zuGross() && s.dataset.kurz) { s.textContent = s.dataset.kurz; s.style.cssText = ''; kleiner(); }
  });
  ziel.classList.remove('misst');
}

/* art: 'plan', 'liste' oder leer für beides */
function fuelleDruck(art) {
  const k = L.kosten(umfeld(), S.plan, S.obst), summe = k.summe, gaenge = einkaufsliste();
  const ziel = document.getElementById('druck');
  ziel.innerHTML = `
    ${wochenblatt()}
    <article class="blatt hoch"><h1>Einkaufszettel</h1><p>${langdatum(0)} bis ${langdatum(6)}, ${S.markt}, etwa ${eur(summe)} von ${euro(S.budget)} Euro, Richtpreise ${S.markt}, teils geschätzt, Stand ${stand()}</p>
    <div class="spalten ${gaenge.reduce((a, g) => a + g.waren.length, 0) > 55 ? 'dicht' : ''}">${gaenge.map(g => `<section class="gang" style="--f:${g.id === 'vorrat' ? '#8a8178' : F[g.farbe]}"><p class="kopf"><span>${g.name}</span><span>${g.summe === null ? '' : eur(g.summe)}</span></p>${g.waren.map(w => `<p class="ware"><b></b><span>${esc(w.text)}</span><span>${w.preis === null ? '' : eur(w.preis)}</span></p>`).join('')}</section>`).join('')}
    <section class="gang" style="--f:#8a8178"><p class="kopf"><span>Außerdem</span></p>${'<p class="ware"><b></b><span class="leer"></span></p>'.repeat(4)}</section></div></article>`;
  if (art) ziel.querySelector(art === 'plan' ? '.blatt.hoch' : '.blatt.quer').remove();
  if (art !== 'liste') passeDruckNamen(ziel);
}
let druckArt;
function drucke(art) {
  if (!S.plan) return melde('Plant erst eine Woche.');
  if (!S.obstOk) return gehe('obst');
  druckArt = art;
  fuelleDruck(art);
  const bilder = [...document.querySelectorAll('#druck img')].map(i => i.decode().catch(() => {}));
  Promise.all([document.fonts.ready, ...bilder]).then(() => window.print());
}
window.addEventListener('beforeprint', () => { if (S.plan) fuelleDruck(druckArt); });
window.addEventListener('afterprint', () => { druckArt = undefined; });

/* ---------- Bedienung ---------- */
let letzte = '';
function zeige() {
  const alt = el.querySelector('.inhalt'), oben = alt ? alt.scrollTop : 0, quer = el.querySelector('.streifenplan')?.scrollLeft || 0;
  const kauf = el.querySelector('.kauf')?.scrollTop || 0, getippt = el.querySelector('input:not([type=range])')?.value || '';
  const key = [sicht.name, sicht.n, sicht.id, sicht.d, sicht.m, sicht.wer].join('|');
  const seiteOben = window.scrollY;
  const g = buehne();
  if (g) zeigeBuehne(g); else SICHTEN[sicht.name]();
  gebaut = passeAn();
  if (g) passeNamen();
  else { if (sicht.sucht) el.classList.add('sucht'); if (el.querySelector('#suche')) filtere(); }
  if (key === letzte) {
    const i = el.querySelector('.inhalt'); if (i) i.scrollTop = oben;
    const s = el.querySelector('.streifenplan'); if (s) s.scrollLeft = quer;
    const k = el.querySelector('.kauf'); if (k) k.scrollTop = kauf;
    const e = el.querySelector('input:not([type=range])'); if (e && getippt) e.value = getippt;
  }
  window.scrollTo(0, key === letzte ? seiteOben : 0);
  blende();
  letzte = key;
}
const gehe = (name, mehr) => {
  sicht = Object.assign({ name }, mehr);
  if (S.plan && !!S.amZettel !== (name === 'einkauf')) { S.amZettel = name === 'einkauf'; sichere(); }
  zeige();
};
const neuePerson = name => ({ id: 'p' + Date.now().toString(36) + S.personen.length, name, kind: null, ernaehrung: 'alles', halal: false, koscher: false, keine: false, allergien: [], eigeneAllergien: [], abneigungen: [], vorlieben: [] });
const umschalten = (liste, x) => liste.includes(x) ? liste.splice(liste.indexOf(x), 1) : liste.push(x);

/* Änderungen an Familie, Budget oder Tagen: die Woche neu rechnen */
function nachAenderung(ziel) {
  if (!S.fertig) return gehe(ziel);
  planeWoche(ziel);
  if (sicht.name === ziel) melde('Die Woche ist neu geplant.');
}
function interviewFertig() {
  const p = sicht.p, i = S.personen.findIndex(x => x.id === p.id);
  if (i < 0) S.personen.push(p); else S.personen[i] = p;
  sichere();
  nachAenderung(S.fertig ? 'familie' : 'leute');
}
function setzeObst(neu) {
  const summe = L.kosten(umfeld(), S.plan, neu).summe;
  if (summe > S.budget && summe > gesamt()) return melde('Das passt nicht mehr ins Budget.');
  S.obst = neu; sichere(); zeige();
}
function neuerPlan(plan) { Sync.leereHaken(S, S.woche, Date.now()); S.plan = plan; S.haken = {}; sichere(); }

const TUN = {
  nav: v => v === 'einkauf' && !S.obstOk ? gehe('obst') : gehe(v),
  markt: v => {
    S.markt = v; setzeMarkt(); sichere();
    zeige();
  },
  zuLaden: () => gehe('laden'), zuBudget: () => gehe('einr2'), zuLeute: () => gehe('leute'), zuFamilie: () => gehe('familie'),
  budget: v => { S.budget = Math.min(30000, Math.max(4000, S.budget + Number(v))); sichere(); zeige(); },
  budgetAuf: v => { S.budget = Number(v); sichere(); planeWoche(undefined, sicht.woche, true); },
  kochtag: v => { S.kochtage[v] = S.kochtage[v] ? 0 : 1; sichere(); zeige(); },
  neuPlanenFamilie: () => nachAenderung('familie'),
  planen: () => fragen(),
  box: v => { const [id, ja] = v.split('|'); sicht.box[id].ja = ja === '1'; zeige(); },
  boxTag: v => { const [id, d] = v.split('|'); sicht.box[id].tage[d] ^= 1; zeige(); },
  boxWeiter: () => { S.brotbox = sicht.box; sichere(); gehe('wann', { box: sicht.box, anw: sicht.anw, von: sicht.von, wer: 0 }); },
  startTag: w => { sicht.tag = w; zeige(); },
  startZurueck: () => gehe(sicht.von),
  startWeiter: () => {
    const w = sicht.tag;
    S.startTag = L.wochentag(w);
    const box = Object.fromEntries(S.personen.map(p => [p.id, JSON.parse(JSON.stringify(S.brotbox[p.id] || L.brotboxStandard(p)))]));
    sichere();
    gehe('brotbox', { box, anw: JSON.parse(JSON.stringify(anwWoche(w))), von: sicht.von });
  },
  boxZurueck: () => gehe('start', { tag: sicht.anw.woche, von: sicht.von }),
  wannZurueck: () => gehe('brotbox', { box: sicht.box, anw: sicht.anw, von: sicht.von }),
  wannWer: v => { sicht.wer = Number(v); zeige(); },
  wannMahl: v => {
    const [d, m] = v.split('|'), x = tabs()[sicht.wer], id = x.id, a = sicht.anw;
    if (sicht.wer >= S.personen.length) umschalten(x.kommt, v);
    else {
      const weg = a.weg[id] = a.weg[id] || [];
      if (weg.includes(d + '|ganztags')) a.weg[id] = weg.filter(x => !x.startsWith(d + '|')).concat(['0', '2', '3'].filter(x => x !== m).map(x => d + '|' + x));
      else umschalten(weg, v);
    }
    zeige();
  },
  wannTag: d => {
    const x = tabs()[sicht.wer], id = x.id, a = sicht.anw, ohne = l => l.filter(x => !x.startsWith(d + '|'));
    if (sicht.wer >= S.personen.length) { const alle = ['0', '2', '3'].map(m => d + '|' + m); x.kommt = alle.every(y => x.kommt.includes(y)) ? ohne(x.kommt) : ohne(x.kommt).concat(alle); }
    else { const weg = a.weg[id] || []; a.weg[id] = weg.includes(d + '|ganztags') ? ohne(weg) : ohne(weg).concat(d + '|ganztags'); }
    zeige();
  },
  gaesteAuf: () => { const w = { box: sicht.box, anw: sicht.anw, von: sicht.von, wer: sicht.wer }; w.anw.gaeste.length ? gehe('gaeste', { w }) : neuerGast(w); },
  gastNeu: () => neuerGast(sicht.w),
  gastAendern: v => gehe('gast', { w: sicht.w, p: JSON.parse(JSON.stringify(sicht.w.anw.gaeste[v])) }),
  gastWeg: v => { const w = sicht.w; w.anw.gaeste.splice(Number(v), 1); w.wer = 0; zuGaesten(w); },
  gaesteFertig: () => gehe('wann', sicht.w),
  /* Einzeln abgehakte Mahlzeiten bleiben, solange Tage und Mahlzeiten hier unverändert sind */
  gastTag: d => { umschalten(sicht.p.tage, Number(d)); sicht.p.tage.sort(); sicht.p.kommt = null; zeige(); },
  gastZeit: m => { umschalten(sicht.p.mahl, m); sicht.p.mahl.sort(); sicht.p.kommt = null; zeige(); },
  gastWeiter: () => gehe('gastAllergie', { w: sicht.w, p: sicht.p }),
  gastZurueck: () => zuGaesten(sicht.w),
  gastAllergieZurueck: () => gehe('gast', { w: sicht.w, p: sicht.p }),
  gastSpeichern: () => {
    const { w, p } = sicht, liste = w.anw.gaeste, i = liste.findIndex(g => g.id === p.id);
    p.name = p.name.trim() || (liste.length && i < 0 ? 'Gast ' + (liste.length + 1) : 'Gast');
    p.kommt = p.kommt || p.tage.flatMap(d => p.mahl.map(m => d + '|' + m));
    if (i < 0) liste.push(p); else liste[i] = p;
    gehe('gaeste', { w });
  },
  los: () => { merke(); const w = sicht.anw.woche; S.anw = sicht.anw; if (S.wochen[w]) S.wochen[w].anw = S.anw; planeWoche(undefined, w, true); },
  neuePerson: () => gehe('name'),
  abbrechen: () => gehe(S.fertig ? 'familie' : 'leute'),
  person: v => { const p = JSON.parse(JSON.stringify(S.personen.find(x => x.id === v))); gehe('frage', { p, n: 0 }); },
  allergie: v => { const p = sicht.p; umschalten(p.allergien, v); p.keine = false; zeige(); },
  keine: () => { const p = sicht.p; p.keine = !p.keine; if (p.keine) { p.allergien = []; p.eigeneAllergien = []; } zeige(); },
  kind: v => { sicht.p.kind = v === '1'; zeige(); },
  kost: v => { sicht.p.ernaehrung = v; zeige(); },
  regel: v => { sicht.p[v] = !sicht.p[v]; zeige(); },
  mag: v => { const [liste, x] = v.split('|'); umschalten(sicht.p[liste], x); zeige(); },
  weg: v => { const i = v.indexOf('|'), liste = v.slice(0, i), x = v.slice(i + 1); sicht.p[liste] = sicht.p[liste].filter(y => y !== x); zeige(); },
  eingabe: () => { sicht.eingabe = true; zeige(); },
  weiter: () => { if (sicht.n === 3) return interviewFertig(); sicht.n++; sicht.eingabe = false; zeige(); },
  frageZurueck: () => { if (sicht.n === 0) return TUN.abbrechen(); sicht.n--; sicht.eingabe = false; zeige(); },
  waehle: id => {
    const plan = L.kopie(S.plan);
    const d = plan.tage.findIndex(t => t[3].art === 'rezept' && t[3].r === id);
    if (d >= 0) plan.tage[d][3] = { art: 'rest', leute: plan.tage[d][3].leute };
    else {
      const frei = plan.tage.findIndex((t, i) => S.kochtage[L.tagImPlan({ woche: S.woche }, i)] && t[3].art !== 'rezept' && da(i, 3).length && L.pruefe(rezept(id), da(i, 3), ZUTATEN).ok);
      if (frei < 0) return melde('Erst ein Gericht abwählen.');
      plan.tage[frei][3] = { art: 'rezept', r: id, leute: da(frei, 3).map(p => p.id) };
    }
    neuerPlan(plan); zeige();
    if (d < 0) meldeDrueber();
  },
  uebernehmen: () => gehe('obst', { schritt: 'woche' }),
  obstFertig: () => { const ziel = sicht.schritt === 'woche' ? 'woche' : 'einkauf'; S.obstOk = true; sichere(); gehe(ziel); },
  slot: v => {
    const [d, m] = v.split('|').map(Number), s = S.plan.tage[d][m];
    if (s.art === 'rezept' && rezept(s.r)) gehe('rezept', { id: s.r, d, m, von: sicht.name });
    else gehe('tausch', { d, m, von: sicht.name });
  },
  tausch: v => { const [d, m] = v.split('|').map(Number); gehe('tausch', { d, m, von: sicht.von || sicht.name }); },
  nimm: v => {
    const { d, m, leute, von } = sicht, plan = L.kopie(S.plan);
    plan.tage[d][m] = v === 'rest' ? (m === 1 ? { art: 'leer', leute: [] } : { art: 'rest', leute }) : { art: 'rezept', r: v, leute };
    neuerPlan(plan); gehe(von === 'ganz' ? 'ganz' : 'woche');
    meldeDrueber();
  },
  zurueck: () => gehe(sicht.von === 'rezepte' ? 'rezepte' : sicht.von === 'ganz' ? 'ganz' : 'woche'),
  mit: v => {
    const [d, m, pid] = v.split('|');
    const e = L.setzeMitesser(umfeld(), S.plan, Number(d), Number(m), pid, Math.max(S.budget, gesamt()), S.obst);
    const name = leute().find(p => p.id === pid).name;
    if (!e.ok) return melde(`Für ${name} passt hier nichts zu Regeln und Budget.`);
    neuerPlan(e.plan); zeige();
    if (e.getauscht) melde(`Getauscht gegen ${e.getauscht.name}, damit es für alle am Tisch passt.`);
  },
  wer: v => { const [d, m] = v.split('|').map(Number); gehe('wer', { d, m, von: 'woche' }); },
  lese: id => gehe('rezept', { id, von: 'rezepte' }),
  rezepte: () => gehe('rezepte'),
  sucheZu: () => { sicht.sucht = false; document.activeElement?.blur(); zeige(); },
  geraete: () => gehe('geraete'),
  geraeteZurueck: () => gehe(S.fertig ? 'familie' : 'laden'),
  codeNeu: () => {
    S.sync = { code: Sync.neuerCode(), z: {} };
    Sync.markiereVorhandene(S, Date.now());
    sichere(); zeige(); gleicheAb();
  },
  abgleichen: () => gleicheAb(),
  teilen: () => {
    const url = einladung();
    if (navigator.share) return navigator.share({ title: 'Zettelini', url }).catch(() => {});
    if (navigator.clipboard) return navigator.clipboard.writeText(url).then(() => melde('Link kopiert.'), () => melde('Bitte den Link abschreiben oder markieren.'));
    melde('Bitte den Link abschreiben oder markieren.');
  },
  trennen: () => { S.sync = null; speichere(); zeige(); },
  obstAuf: () => gehe('obst'),
  obst: id => { const neu = Object.assign({}, S.obst); if (neu[id]) delete neu[id]; else neu[id] = Math.max(2, leute().length * 2); setzeObst(neu); },
  obstMenge: v => { const [id, d] = v.split('|'), neu = Object.assign({}, S.obst); neu[id] = (neu[id] || 0) + Number(d); if (neu[id] <= 0) delete neu[id]; setzeObst(neu); },
  gang: v => { if (buehne() === 'pc') pcAuf[v] = !pcAuf[v]; else { S.zu[v] = !S.zu[v]; sichere(); } zeige(); },
  haken: v => { Sync.setzeHaken(S, S.woche, v, !S.haken[v], Date.now()); if (S.haken[v]) delete S.haken[v]; else S.haken[v] = 1; sichere(); zeige(); },
  drucken: v => drucke(v),
  loeschen: () => {
    if (!sicht.sicher) { sicht.sicher = true; return zeige(); }
    localStorage.removeItem(SPEICHER); S = leerStand(); setzeMarkt(); gehe('laden');
  }
};

el.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]');
  if (!b || b.disabled) return;
  if (b.dataset.a === 'nav' && !S.plan && b.dataset.v !== 'familie') return fragen();
  TUN[b.dataset.a](b.dataset.v);
});
el.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, wert = f.querySelector('input').value.trim().replace(/\|/g, ' ');
  if (!wert) return;
  if (f.dataset.f === 'code') return verbinde(wert);
  if (f.dataset.f === 'name') return gehe('frage', { p: neuePerson(wert), n: 0 });
  const liste = sicht.p[f.dataset.liste];
  if (!liste.includes(wert)) liste.push(wert);
  if (f.dataset.liste === 'eigeneAllergien') sicht.p.keine = false;
  sicht.eingabe = false; zeige();
});
/* Beim Suchen rückt das Feld ganz nach oben, damit die Tastatur nichts verdeckt */
el.addEventListener('focusin', ev => {
  if (ev.target.id !== 'suche' || sicht.sucht) return;
  sicht.sucht = true; el.classList.add('sucht');
  el.querySelector('.inhalt').scrollTop = 0; window.scrollTo(0, 0);
});
el.addEventListener('input', ev => {
  if (ev.target.id === 'suche') { sicht.q = ev.target.value; filtere(); el.querySelector('.inhalt').scrollTop = 0; return blende(); }
  if (ev.target.id === 'gastname') { sicht.p.name = ev.target.value.replace(/\|/g, ' '); return; }
  if (ev.target.id !== 'regler') return;
  S.budget = Number(ev.target.value) * 100; sichere();
  el.querySelector('#betrag').textContent = euro(S.budget) + ' Euro';
});

/* ---------- Start ---------- */
function start() {
  if (!ZUTATEN || !Array.isArray(REZEPTE)) return gehe('fehler');
  if (S.plan && S.personen.length) {
    const b = L.bereinige(umfeld(), S.plan);
    S.plan = b.plan;
    S.obst = obstWahl();
    sichere();
    /* Mitten im Einkauf: nach dem Neuladen wieder der Zettel */
    const offen = S.amZettel && S.obstOk && Object.keys(S.haken).length && einkaufsliste().some(g => g.waren.some(w => !S.haken[w.id]));
    if (offen) return gehe('einkauf');
    return wochenfrage() || gehe('woche');
  }
  if (wochenfrage()) return;
  gehe(S.personen.length ? 'leute' : 'laden');
}
document.fonts.ready.then(() => { if (sicht.name !== 'name') zeige(); });
/* Druckbilder vorab holen, damit auch Strg+P sofort vollständig druckt */
const druckVorrat = [];
window.addEventListener('load', () => DRUCKBILDER.forEach(u => { const i = new Image(); i.src = u; druckVorrat.push(i); }));
start();
ausLink();
gleicheAb();
/* Offline: braucht https oder localhost */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
