/* Geräte-Abgleich. Gespeichert wird in der Tabelle der Zettelini-App (familienplaner_data), eine Zeile je
   household + key. Die Datenbankregel gibt nur die Zeilen frei, deren Code in der Kopfzeile x-haushalt steht.
   Zettelini 2 fasst ausschließlich Codes mit dem Präfix "z2-" an.

   Zeilen: "stamm" (Familie, Laden, Budget), "aktuell" (gezeigte Woche), "woche:<Start>" (Plan, Obst, Gäste),
   "haken:<Start>|<Posten>" (ein Häkchen je Zeile, damit gleichzeitiges Abhaken nichts verliert).
   Der neuere Zeitstempel gewinnt. */
(function (wurzel) {
'use strict';
const ADRESSE = 'https://qaunugzebrdopraopxff.supabase.co/rest/v1/familienplaner_data';
/* Öffentlicher Anon-Schlüssel, derselbe wie in der heutigen App */
const SCHLUESSEL = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFhdW51Z3plYnJkb3ByYW9weGZmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODEzNzU3MDcsImV4cCI6MjA5Njk1MTcwN30.wHWVsn6SanXPV11FeaDMS_SAs6dLEBXT6ol3iQ16yf0';
const ZEICHEN = 'abcdefghjkmnpqrstuvwxyz23456789';
const MUSTER = /^z2-[a-z2-9]{24}$/;
const STAMM = ['personen', 'markt', 'budget', 'kochtage', 'brotbox', 'startTag'];
const WOCHE = ['plan', 'angebot', 'obst', 'obstOk', 'anw'];

function neuerCode() {
  const zufall = new Uint8Array(96);
  let code = '';
  while (code.length < 24) {
    wurzel.crypto.getRandomValues(zufall);
    for (const x of zufall) if (x < 248 && code.length < 24) code += ZEICHEN[x % 31];
  }
  return 'z2-' + code;
}
/* Nimmt auch den ganzen Link oder eine Eingabe mit Leerzeichen */
function lesbar(text) {
  const t = String(text || '').toLowerCase().replace(/\s/g, ''), c = (t.match(/z2-[a-z0-9-]+/) || [''])[0];
  const kurz = 'z2-' + c.slice(3).replace(/-/g, '');
  return MUSTER.test(kurz) ? kurz : '';
}

function server(code, holen) {
  if (!MUSTER.test(code)) throw new Error('kein Code von Zettelini 2');
  const nur = 'household=eq.' + code;
  async function ruf(anhang, mehr = {}) {
    const a = await (holen || wurzel.fetch.bind(wurzel))(ADRESSE + anhang, Object.assign({}, mehr, { cache: 'no-store',
      headers: Object.assign({ apikey: SCHLUESSEL, Authorization: 'Bearer ' + SCHLUESSEL, 'x-haushalt': code, 'Content-Type': 'application/json' }, mehr.headers) }));
    if (!a.ok) throw new Error('Server ' + a.status);
    return a;
  }
  return {
    lesen: async () => (await ruf('?' + nur + '&select=key,value&limit=1000')).json(),
    schreiben: zeilen => ruf('?on_conflict=household,key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(zeilen.map(z => ({ household: code, key: z.key, value: z.value, updated_at: new Date().toISOString() }))) }),
    loeschen: keys => ruf('?' + nur + (keys ? '&key=in.(' + keys.map(k => '"' + encodeURIComponent(k) + '"').join(',') + ')' : ''), { method: 'DELETE' })
  };
}

const nimmFelder = (von, felder) => Object.fromEntries(felder.map(f => [f, von[f] === undefined ? null : von[f]]));
/* Die gezeigte Woche liegt in S selbst, die übrigen in S.wochen */
function merkeAktuell(S) {
  if (!S.plan || !S.woche) return;
  const alt = S.wochen[S.woche] || {};
  S.wochen[S.woche] = { plan: S.plan, angebot: S.angebot, obst: S.obst, obstOk: S.obstOk, haken: S.haken,
    anw: S.anw && S.anw.woche === S.woche ? S.anw : alt.anw || { woche: S.woche, weg: {}, gaeste: [] } };
}
function zeigeAus(S, w) {
  const x = S.wochen[w];
  if (x) Object.assign(S, { woche: w, plan: x.plan, angebot: x.angebot, obst: x.obst, obstOk: x.obstOk, haken: x.haken || {}, anw: x.anw });
}
function inhalte(S) {
  merkeAktuell(S);
  const aus = {};
  if (S.fertig && S.personen.length) {
    aus.stamm = nimmFelder(S, STAMM);
    if (S.plan && S.woche) aus.aktuell = { woche: S.woche };
  }
  for (const w of Object.keys(S.wochen)) if (S.wochen[w].plan) aus['woche:' + w] = nimmFelder(S.wochen[w], WOCHE);
  return aus;
}
function pruefsumme(x) {
  const t = JSON.stringify(x);
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0;
  return h + ':' + t.length;
}
/* Merkt, wann sich hier zuletzt etwas geändert hat */
function stempel(S, jetzt) {
  if (!S.sync) return;
  const z = S.sync.z;
  for (const [k, v] of Object.entries(inhalte(S))) {
    const h = pruefsumme(v);
    if (!z[k] || z[k].h !== h) z[k] = { h, t: Math.max(jetzt, z[k] ? z[k].t + 1 : 0) };
  }
}

/* ---------- Häkchen ---------- */
function setzeHaken(S, woche, id, an, jetzt) {
  const k = woche + '|' + id, alt = S.marken[k];
  S.marken[k] = [an ? 1 : 0, Math.max(jetzt, alt ? alt[1] + 1 : 0)];
}
/* Neuer Plan: alle Häkchen dieser Woche zurücknehmen, auf allen Geräten */
function leereHaken(S, woche, jetzt) {
  for (const [k, m] of Object.entries(S.marken)) if (m[0] && k.startsWith(woche + '|')) setzeHaken(S, woche, k.slice(woche.length + 1), 0, jetzt);
}
function hakenAus(S, woche) {
  return Object.fromEntries(Object.entries(S.marken).filter(([k, m]) => m[0] && k.startsWith(woche + '|')).map(([k]) => [k.slice(woche.length + 1), 1]));
}
/* Häkchen von vor der Verbindung */
function markiereVorhandene(S, jetzt) {
  merkeAktuell(S);
  for (const [w, x] of Object.entries(S.wochen)) for (const id of Object.keys(x.haken || {})) if (!S.marken[w + '|' + id]) setzeHaken(S, w, id, 1, jetzt);
}

/* ---------- Abgleich ---------- */
const wocheIn = key => (key.match(/^(?:woche|haken):(\d{4}-\d\d-\d\d)/) || [])[1];
/* Liefert true, wenn sich hier etwas geändert hat. heute: "JJJJ-MM-TT" */
async function abgleich(S, srv, jetzt, heute) {
  const sync = S.sync, zeilen = await srv.lesen();
  if (!S.sync || S.sync !== sync) return false;
  stempel(S, jetzt);
  const z = S.sync.z, grenze = new Date(Date.parse(heute + 'T12:00Z') - 28 * 864e5).toISOString().slice(0, 10);
  const alt = zeilen.filter(r => wocheIn(r.key) && wocheIn(r.key) < grenze).map(r => r.key);
  const fern = new Map(zeilen.filter(r => !alt.includes(r.key)).map(r => [r.key, r.value]));
  const vorher = JSON.stringify([inhalte(S), S.marken]);
  const neuer = [...fern].filter(([k, v]) => !k.startsWith('haken:') && (!z[k] || v.t > z[k].t));
  const rang = k => k === 'stamm' ? 0 : k === 'aktuell' ? 2 : 1;
  neuer.sort((a, b) => rang(a[0]) - rang(b[0]));
  for (const [k, v] of neuer) {
    if (k === 'stamm') { Object.assign(S, v.d); S.fertig = true; }
    else if (k === 'aktuell') zeigeAus(S, v.d.woche);
    else {
      const w = wocheIn(k);
      S.wochen[w] = Object.assign({ haken: (S.wochen[w] || {}).haken || {} }, v.d);
      if (w === S.woche) zeigeAus(S, w);
    }
  }
  for (const [k, v] of fern) if (k.startsWith('haken:')) {
    const id = k.slice(6), hier = S.marken[id];
    if (!hier || v.t > hier[1]) S.marken[id] = [v.an, v.t];
  }
  for (const w of Object.keys(S.wochen)) S.wochen[w].haken = hakenAus(S, w);
  if (S.woche) S.haken = hakenAus(S, S.woche);
  const da = inhalte(S);
  for (const [k] of neuer) if (da[k]) z[k] = { h: pruefsumme(da[k]), t: fern.get(k).t };

  const schreiben = [];
  for (const [k, v] of Object.entries(da)) if (z[k] && (!fern.has(k) || z[k].t > fern.get(k).t)) schreiben.push({ key: k, value: { t: z[k].t, d: v } });
  for (const [id, [an, t]] of Object.entries(S.marken)) {
    if (id.slice(0, 10) < grenze) { delete S.marken[id]; continue; }
    const dort = fern.get('haken:' + id);
    if (!dort || t > dort.t) schreiben.push({ key: 'haken:' + id, value: { an, t } });
  }
  if (schreiben.length) await srv.schreiben(schreiben);
  if (alt.length) await srv.loeschen(alt);
  return vorher !== JSON.stringify([inhalte(S), S.marken]);
}
/* Ein Gerät kommt dazu: erst lesen, dann den Familienstand übernehmen. Liegt nichts da, bleibt alles wie es ist. */
async function beitreten(S, code, srv, jetzt, heute) {
  const zeilen = await srv.lesen();
  if (!zeilen.some(r => r.key === 'stamm')) return false;
  Object.assign(S, { sync: { code, z: {} }, personen: [], plan: null, woche: null, anw: null, wochen: {}, marken: {}, haken: {}, fertig: false });
  await abgleich(S, srv, jetzt, heute);
  return true;
}

const Sync = { neuerCode, lesbar, server, stempel, abgleich, beitreten, setzeHaken, leereHaken, markiereVorhandene };
if (typeof module !== 'undefined' && module.exports) module.exports = Sync;
else wurzel.Sync = Sync;
})(typeof window !== 'undefined' ? window : globalThis);
