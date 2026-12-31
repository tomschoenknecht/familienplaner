/* Zettelini: alle Regeln (Allergien, Ernährung, Kinder, festes Budget). Kein DOM.
   Grundsatz: lieber ein Gericht ausschließen als eine Regel verletzen. Geld immer in Cent. */
(function (wurzel) {
'use strict';

const ALLERGENE = [
  ['milch', 'Milch'], ['laktose', 'Laktose'], ['ei', 'Eier'], ['gluten', 'Gluten'],
  ['schalenfruechte', 'Schalenfrüchte'], ['erdnuss', 'Erdnüsse'], ['fisch', 'Fisch'], ['krebstiere', 'Krebstiere'],
  ['weichtiere', 'Weichtiere'], ['soja', 'Soja'], ['sellerie', 'Sellerie'], ['senf', 'Senf'],
  ['sesam', 'Sesam'], ['lupinen', 'Lupinen'], ['sulfite', 'Sulfite']
];
/* "Magst du?": Geschmacksrichtungen statt einzelner Gerichte */
const STILE = [['italienisch', 'italienisch'], ['mediterran', 'mediterran'], ['asiatisch', 'asiatisch'], ['deftig', 'deftig'], ['süß', 'süß'], ['frisch', 'frisch mit viel Gemüse']];
/* Mag diese Person das Gericht? Ältere Einträge (Gerichtnamen) zählen weiter über den Namen. */
const gefaellt = (p, r) => (p.vorlieben || []).some(v => STILE.some(s => s[0] === v) ? (r.stile || []).includes(v) : trifft(v, r.name));
const SCHWEIN = 'Schweinefleisch';
/* Früher eine eigene Essregel: in die Abneigungen übernehmen */
function uebernimm(p) {
  if (p && p.ohneSchwein && !(p.abneigungen || []).includes(SCHWEIN)) p.abneigungen = [SCHWEIN].concat(p.abneigungen || []);
  if (p) delete p.ohneSchwein;
  return p;
}
/* Eine Planwoche sind 7 Tage ab einem beliebigen Starttag. Ihr Name ist der Starttag "JJJJ-MM-TT";
   im Plan zählt der Index 0 bis 6 ab diesem Tag. Wochentage: 0 = Montag. */
const alsIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function plusTage(iso, n) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return alsIso(d); }
const wochentag = iso => (new Date(iso + 'T12:00').getDay() + 6) % 7;
/* Wochentag des d-ten Plantags; ohne Angabe beginnt die Woche am Montag */
const tagImPlan = (anw, d) => ((anw && anw.woche ? wochentag(anw.woche) : 0) + d) % 7;
/* Der nächste Tag ab heute mit diesem Wochentag */
const naechsterStart = (heute, tag) => plusTage(heute, (tag - wochentag(heute) + 7) % 7);
/* Gefragt wird, sobald kein Plan mehr über die nächsten zwei Tage hinausreicht */
const brauchtPlan = (starts, heute) => !starts.some(w => plusTage(w, 6) >= plusTage(heute, 3));
/* Ist die gezeigte Woche vorbei, kommt die laufende, sonst die nächste geplante */
function zeigeWoche(starts, gezeigt, heute) {
  const offen = starts.filter(w => plusTage(w, 6) >= heute).sort();
  if (offen.includes(gezeigt) || !offen.length) return gezeigt;
  return offen.filter(w => w <= heute).pop() || offen[0];
}
const ALLERGEN_NAME = Object.fromEntries(ALLERGENE);
const MAHLZEITEN = ['fruehstueck', 'brotbox', 'mittag', 'abend'];

const OBST = [
  { id: 'aepfel', zutat: 'aepfel', name: 'Äpfel', pack: 6, preis: 199, monate: [1,2,3,4,5,6,7,8,9,10,11,12], lager: [1,2,3,4,5,6] },
  { id: 'birnen', name: 'Birnen', pack: 4, preis: 169, monate: [9,10,11,12,1,2,3], lager: [1,2,3] },
  { id: 'mandarinen', name: 'Mandarinen', pack: 10, preis: 249, monate: [11,12,1,2] },
  { id: 'orangen', zutat: 'orange', name: 'Orangen', pack: 8, preis: 289, monate: [12,1,2,3,4] },
  { id: 'kiwis', name: 'Kiwis', pack: 6, preis: 179, monate: [12,1,2,3] },
  { id: 'bananen', zutat: 'bananen', name: 'Bananen', pack: 6, preis: 149, monate: [1,2,3,4,5,6,7,8,9,10,11,12], immer: true },
  { id: 'erdbeeren', zutat: 'erdbeeren', je: 125, name: 'Erdbeeren', pack: 4, preis: 299, monate: [5,6,7] },
  { id: 'kirschen', name: 'Kirschen', pack: 4, preis: 349, monate: [6,7,8] },
  { id: 'pflaumen', name: 'Pflaumen', pack: 8, preis: 199, monate: [7,8,9,10] },
  { id: 'trauben', zutat: 'trauben', je: 125, name: 'Trauben', pack: 4, preis: 229, monate: [8,9,10] }
];

const SYNONYME = {
  pilze: ['pilz', 'champignon', 'pfifferling', 'shiitake', 'steinpilz'],
  zwiebeln: ['zwiebel', 'schalotte'], tomaten: ['tomat', 'ketchup', 'passata'],
  oliven: ['oliv'], paprika: ['paprika'], auberginen: ['aubergine'], zucchini: ['zucchin'],
  'rote bete': ['rote bete', 'rote-bete', 'rote_bete', 'rotebete', 'rote beete'], rosenkohl: ['rosenkohl'],
  spinat: ['spinat'], brokkoli: ['brokkoli', 'broccoli'], blumenkohl: ['blumenkohl']
};

const norm = s => String(s || '').replace(/\u00ad/g, '').toLowerCase()
  .replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
/* Wortstamm, damit "Äpfel" auch "Apfelmus" trifft. Zu viel ausschließen ist erlaubt, zu wenig nicht. */
function staemme(wort) {
  const w = String(wort || '').trim().toLowerCase();
  if (!w) return [];
  const liste = SYNONYME[w] ? SYNONYME[w].slice() : [w];
  return liste.map(norm).map(x => x.length > 4 ? x.replace(/(en|n|e|s)$/, '') : x);
}
const trifft = (begriff, text) => { const t = norm(text); return staemme(begriff).some(s => t.includes(s)); };

/* Regeln aller Mitessenden zusammen */
function regeln(leute) {
  const r = { allergene: new Set(), eigene: [], abneigungen: [], arten: new Set(), vegan: false,
    ohneAlkohol: false, koscher: false, unbekanntesGesperrt: false };
  for (const p of leute) {
    (p.allergien || []).forEach(a => r.allergene.add(a));
    (p.eigeneAllergien || []).forEach(a => r.eigene.push(a));
    (p.abneigungen || []).forEach(a => r.abneigungen.push(a));
    const verboten = l => l.forEach(a => r.arten.add(a));
    if (p.ernaehrung === 'vegetarisch') verboten(['fleisch', 'schwein', 'fisch', 'meeresfrucht', 'gelatine']);
    if (p.ernaehrung === 'vegan') r.vegan = true;
    if (p.halal) { verboten(['schwein', 'gelatine']); r.ohneAlkohol = true; }
    if (p.koscher) { verboten(['schwein', 'meeresfrucht', 'gelatine']); r.koscher = true; }
    if (p.kind) r.ohneAlkohol = true;
  }
  r.unbekanntesGesperrt = !!(r.allergene.size || r.eigene.length || r.arten.size || r.vegan || r.koscher || r.ohneAlkohol);
  return r;
}

/* Allergene einer Zutat, zur Sicherheit auch aus der Art abgeleitet */
function allergeneVon(z) {
  const a = new Set(z.allergene || []), art = z.art || [];
  if (art.includes('ei')) a.add('ei');
  if (art.includes('fisch')) a.add('fisch');
  return a;
}

function zutatGrund(z, text, r) {
  if (!z || !Array.isArray(z.allergene) || !Array.isArray(z.art)) return 'Zutat ohne Angaben';
  const art = z.art;
  for (const a of allergeneVon(z)) if (r.allergene.has(a)) return 'Allergie: ' + (ALLERGEN_NAME[a] || a);
  for (const e of r.eigene) if (trifft(e, z.name) || trifft(e, text)) return 'Allergie: ' + e;
  if (r.vegan && art.length) return 'nicht vegan';
  for (const x of art) if (r.arten.has(x)) return 'Ernährung: ' + z.name;
  return null;
}

/* Prüft ein Rezept für genau die Leute, die mitessen. zutaten enthält den nötigen Alkohol-Ersatz. */
function pruefe(rezept, leute, Z) {
  const r = regeln(leute);
  const nein = grund => ({ ok: false, grund, zutaten: [], ersetzt: [] });
  if (!rezept || !Array.isArray(rezept.zutaten) || !rezept.zutaten.length) return nein('keine Zutaten');
  for (const e of r.eigene) if (trifft(e, rezept.name)) return nein('Allergie: ' + e);
  const zutaten = [], ersetzt = [];
  for (const posten of rezept.zutaten) {
    const z = Z[posten.id];
    if (!z) { if (r.unbekanntesGesperrt) return nein('unbekannte Zutat'); zutaten.push(posten); continue; }
    if (z.alkohol && r.ohneAlkohol) {
      const neu = (rezept.ersatz || []).filter(e => e.statt === posten.id);
      if (!neu.length || neu.some(e => !Z[e.id] || Z[e.id].alkohol)) return nein('Alkohol ohne Ersatz');
      for (const e of neu) { zutaten.push({ id: e.id, menge: e.menge, text: e.text }); ersetzt.push({ statt: posten.text || z.name, text: e.text }); }
      continue;
    }
    zutaten.push(posten);
  }
  let fleisch = false, milch = false;
  for (const posten of zutaten) {
    const z = Z[posten.id];
    if (!z) continue;
    const grund = zutatGrund(z, posten.text, r);
    if (grund) return nein(grund);
    const art = z.art || [];
    if (art.includes('fleisch') || art.includes('schwein')) fleisch = true;
    if (art.includes('milch') || allergeneVon(z).has('milch')) milch = true;
  }
  if (r.koscher && fleisch && milch) return nein('Fleisch und Milch zusammen');
  return { ok: true, grund: null, zutaten, ersetzt };
}

/* "Magst du nicht" sperrt nie: wer von den Essern etwas an diesem Gericht nicht mag, als [{name, was}] */
const ARTIKEL = { [SCHWEIN]: 'kein', Rosenkohl: 'keinen', Spinat: 'keinen', Brokkoli: 'keinen', Blumenkohl: 'keinen',
  Oliven: 'keine', Pilze: 'keine', Zwiebeln: 'keine', Paprika: 'keine', Tomaten: 'keine', Auberginen: 'keine', Zucchini: 'keine', 'Rote Bete': 'keine' };
function abgeneigt(rezept, leute, Z) {
  if (!leute.some(p => (p.abneigungen || []).length)) return [];
  const e = pruefe(rezept, leute, Z), zutaten = e.ok ? e.zutaten : rezept.zutaten || [];
  const drin = was => trifft(was, rezept.name) || zutaten.some(posten => {
    const z = Z[posten.id];
    if (was === SCHWEIN && z && (z.art || []).some(a => a === 'schwein' || a === 'gelatine')) return true;
    return trifft(was, (z && z.name) || '') || trifft(was, posten.text || '');
  });
  const aus = [];
  for (const p of leute) for (const was of p.abneigungen || []) if (drin(was)) aus.push({ name: p.name, was });
  return aus;
}
function magNicht(rezept, leute, Z) {
  const je = new Map();
  for (const x of abgeneigt(rezept, leute, Z)) je.set(x.name, (je.get(x.name) || []).concat(ARTIKEL[x.was] ? ARTIKEL[x.was] + ' ' + x.was : x.was));
  return [...je].map(([name, l]) => name + (/^kein/.test(l[0]) ? ' mag ' : ' mag nicht: ') + l.join(', ')).join('; ');
}

function obstErlaubt(o, leute) {
  return !regeln(leute).eigene.some(e => trifft(e, o.name));
}

const portionen = leute => leute.reduce((a, p) => a + (p.kind ? 0.7 : 1), 0);

/* Umfeld einer Rechnung: {rezepte, zutaten, personen} */
function mitesser(slot, personen) { return personen.filter(p => (slot.leute || []).includes(p.id)); }
function rezeptVon(umfeld, id) {
  if (!umfeld.index) umfeld.index = new Map(umfeld.rezepte.map(r => [r.id, r]));
  return umfeld.index.get(id);
}
function passtMahlzeit(rezept, m) { return (rezept.mahlzeiten || []).some(x => norm(x).replace('fruhstuck', 'fruehstueck') === m); }

/* Mengen, die die Rezeptdaten zu grob angeben: "0,5 Gurken" steht als 1, "etwas Schnittlauch" als 1 Bund */
function mengeVon(posten, z, f) {
  const m = Number(posten.menge) || 0;
  if (z && z.einheit === 'st' && !z.vorrat) {
    const t = String(posten.text || '');
    if (/^\s*(etwas|wenig|einige|1 Prise|eine Prise)/i.test(t)) return Math.min(m * f, 0.2);
    const bruch = /^\s*(0[,.]5|0[,.]25|1\/2|½|1\/4)(?![\d–-])/.exec(t);
    if (bruch && m === 1) return (/25|1\/4/.test(bruch[1]) ? 0.25 : 0.5) * f;
  }
  return m * f;
}
function summiere(zutaten, f, Z) {
  const b = {};
  for (const p of zutaten) b[p.id] = (b[p.id] || 0) + mengeVon(p, Z[p.id], f);
  return b;
}

/* Bedarf eines Slots: {zutatId: Menge} für die, die mitessen */
function bedarfSlot(umfeld, slot) {
  if (!slot || slot.art !== 'rezept') return {};
  const rezept = rezeptVon(umfeld, slot.r), leute = mitesser(slot, umfeld.personen);
  if (!rezept || !leute.length) return {};
  const erg = pruefe(rezept, leute, umfeld.zutaten), f = portionen(leute) / (parseFloat(rezept.portionen) || 4);
  return summiere(erg.zutaten, f, umfeld.zutaten);
}
function postenPreis(z, menge) {
  if (!z || z.vorrat || menge <= 0) return 0;
  return Math.ceil(menge / z.packung - 1e-9) * Math.round(z.preis * 100);
}
/* Preise eines anderen Markts über die Grundpreise legen (Aldi Süd). Was dort fehlt, behält den Grundwert und gilt als geschätzt. */
function preise(zutaten, markt) {
  if (!markt) return zutaten;
  return Object.fromEntries(Object.entries(zutaten).map(([id, z]) => {
    const p = markt[id];
    if (p && p.preis > 0 && p.packung > 0) return [id, Object.assign({}, z, { preis: p.preis, packung: p.packung, stand: p.stand, quelle: p.quelle, geschaetzt: false })];
    return [id, Object.assign({}, z, { stand: undefined, quelle: undefined, geschaetzt: true })];
  }));
}
/* Jüngster Preisstand als "31.12." */
function preisStand(zutaten) {
  const s = Object.values(zutaten).map(z => z.stand).filter(Boolean).sort().pop();
  return s ? `${Number(s.slice(8, 10))}.${Number(s.slice(5, 7))}.` : '';
}
const alleSlots = plan => plan.tage.reduce((a, t) => a.concat(t), []);

/* Obstsorte mit der Ware verbinden, die es auch für Rezepte gibt */
function obstInfo(o, Z) {
  const z = o.zutat && Z && Z[o.zutat];
  if (!z || z.vorrat) return { id: null, pack: o.pack, preis: o.preis, je: 1 };
  const je = z.einheit === 'st' ? 1 : o.je;
  return { id: o.zutat, pack: z.packung / je, preis: Math.round(z.preis * 100), je };
}
/* Summe aus ganzen Packungen, Obst eingerechnet. essen: ohne Obst.
   anteile: je Slot der Teil nach Verbrauch, zusammen genau essen. */
function kosten(umfeld, plan, obst) {
  const slots = alleSlots(plan), bedarf = slots.map(s => bedarfSlot(umfeld, s)), menge = {}, posten = {};
  for (const b of bedarf) for (const id in b) menge[id] = (menge[id] || 0) + b[id];
  let summe = 0;
  for (const id in menge) {
    const z = umfeld.zutaten[id], preis = postenPreis(z, menge[id]);
    posten[id] = { menge: menge[id], preis, packungen: z && !z.vorrat ? Math.ceil(menge[id] / z.packung - 1e-9) : 0 };
    summe += preis;
  }
  const roh = bedarf.map(b => Object.keys(b).reduce((a, id) => a + (menge[id] ? posten[id].preis * b[id] / menge[id] : 0), 0));
  let lauf = 0, bisher = 0;
  const anteile = roh.map(x => { lauf += x; const c = Math.round(lauf) - bisher; bisher += c; return c; });
  const essen = summe, extra = [];
  for (const o of OBST) {
    const n = obst && obst[o.id] > 0 ? obst[o.id] : 0;
    if (!n) continue;
    const info = obstInfo(o, umfeld.zutaten);
    if (!info.id) { const packungen = Math.ceil(n / o.pack); extra.push({ id: 'obst-' + o.id, name: o.name, stueck: packungen * o.pack, preis: packungen * o.preis }); summe += packungen * o.preis; continue; }
    const z = umfeld.zutaten[info.id], alt = posten[info.id] || { menge: 0, preis: 0 }, neu = alt.menge + n * info.je, preis = postenPreis(z, neu);
    posten[info.id] = { menge: neu, preis, packungen: Math.ceil(neu / z.packung - 1e-9) };
    summe += preis - alt.preis;
  }
  return { summe, essen, posten, anteile, extra };
}

/* Einzahl und Mehrzahl für Ware, die es einzeln gibt */
const EINZELN = { gurke: ['Salatgurke', 'Salatgurken'], aubergine: ['Aubergine', 'Auberginen'], blumenkohl: ['Blumenkohl', 'Blumenkohl'],
  petersilie: ['Bund Petersilie', 'Bund Petersilie'], schnittlauch: ['Bund Schnittlauch', 'Bund Schnittlauch'], suppengruen: ['Bund Suppengrün', 'Bund Suppengrün'],
  radieschen: ['Bund Radieschen', 'Bund Radieschen'], kraeuter_frisch: ['Bund frische Kräuter', 'Bund frische Kräuter'],
  basilikum: ['Topf Basilikum', 'Töpfe Basilikum'], kresse: ['Schale Kresse', 'Schalen Kresse'] };
const komma = x => String(Math.round(x * 100) / 100).replace('.', ',');
function warentext(id, z, n) {
  const menge = n * z.packung;
  if (z.einheit === 'st') {
    if (z.packung === 1) return `${menge} ${EINZELN[id] ? EINZELN[id][menge === 1 ? 0 : 1] : z.name}`;
    if (OBST.some(o => o.zutat === id)) return `${menge} ${z.name}`;
    return `${z.name}, ${menge} Stück`;
  }
  return `${z.name}, ${menge >= 1000 ? komma(menge / 1000) + (z.einheit === 'g' ? ' kg' : ' l') : menge + ' ' + z.einheit}`;
}
/* Zeilen des Einkaufszettels. Ihre Preise ergeben genau kosten().summe. */
function einkauf(umfeld, plan, obst) {
  const k = kosten(umfeld, plan, obst);
  const zeilen = k.extra.map(x => ({ id: x.id, gang: 'obstgemuese', text: `${x.stueck} ${x.name}`, preis: x.preis }));
  for (const id in k.posten) {
    const z = umfeld.zutaten[id], p = k.posten[id];
    if (!z) continue;
    if (z.vorrat) { if (id !== 'wasser') zeilen.push({ id, gang: 'vorrat', text: z.name, preis: null }); }
    else if (p.packungen) zeilen.push({ id, gang: z.gang, text: warentext(id, z, p.packungen), preis: p.preis });
  }
  return { zeilen, summe: k.summe };
}

function obstKosten(wahl, Z) {
  return OBST.reduce((a, o) => { if (!(wahl && wahl[o.id] > 0)) return a; const i = obstInfo(o, Z); return a + Math.ceil(wahl[o.id] / i.pack - 1e-9) * i.preis; }, 0);
}
function obstVorschlag(personen, monat) {
  const erlaubt = OBST.filter(o => o.monate.includes(monat) && obstErlaubt(o, personen)).filter(o => ['aepfel', 'mandarinen', 'bananen', 'erdbeeren', 'pflaumen'].includes(o.id));
  const gern = erlaubt.filter(o => !personen.some(p => (p.abneigungen || []).some(e => trifft(e, o.name))));
  const sorten = (gern.length ? gern : erlaubt).slice(0, 3);
  const je = sorten.length ? Math.ceil(personen.length * 7 / sorten.length) : 0;
  return Object.fromEntries(sorten.map(o => [o.id, je]));
}

/* Anwesenheit der geplanten Woche: anw = {weg: {id: ["tag|mahlzeit", "tag|ganztags"]}, gaeste: [{id, ..., kommt: ["tag|mahlzeit"]}], box: {id: {ja, tage}}} */
const AM_TISCH = [0, 2, 3];
const gastIn = (anw, pid) => ((anw && anw.gaeste) || []).find(g => g.id === pid);
function istDa(anw, pid, d, m) {
  const g = gastIn(anw, pid);
  if (g) return (g.kommt || []).includes(d + '|' + m);
  const weg = (anw && anw.weg && anw.weg[pid]) || [];
  return !weg.includes(d + '|ganztags') && !weg.includes(d + '|' + m);
}
const brotboxStandard = p => ({ ja: !!p.kind, tage: [1, 1, 1, 1, 1] });
/* Brotbox nur an Schultagen, nur wenn gewählt und nicht den ganzen Tag abgemeldet */
function hatBox(anw, p, d) {
  const tag = tagImPlan(anw, d);
  if (gastIn(anw, p.id) || tag > 4) return false;
  const b = (anw && anw.box && anw.box[p.id]) || brotboxStandard(p);
  return !!(b.ja && b.tage[tag]) && AM_TISCH.some(m => istDa(anw, p.id, d, m));
}

/* Leere Woche: wer isst wann. tag 0 = Montag. Ohne anw sind alle da und die Kinder (sonst alle) haben eine Brotbox. */
function geruest(personen, kochtage, anw) {
  const alle = personen.map(p => p.id), kinder = personen.filter(p => p.kind).map(p => p.id);
  const box = kinder.length ? kinder : alle;
  const tage = [];
  for (let d = 0; d < 7; d++) {
    const we = tagImPlan(anw, d) > 4, koch = !!kochtage[tagImPlan(anw, d)];
    const gericht = () => ({ art: 'rezept', r: null, leute: alle.slice() });
    const rest = () => ({ art: 'rest', leute: alle.slice() });
    const tag = [gericht(), we ? { art: 'leer', leute: [] } : { art: 'rezept', r: null, leute: box.slice() },
      we && koch ? gericht() : rest(), koch ? gericht() : rest()];
    if (anw) tag.forEach((slot, m) => {
      const leute = personen.filter(p => m === 1 ? hatBox(anw, p, d) : istDa(anw, p.id, d, m)).map(p => p.id);
      if (!leute.length) tag[m] = { art: 'leer', leute: [] };
      else if (m === 1 && !we) tag[m] = { art: 'rezept', r: null, leute };
      else slot.leute = leute;
    });
    tage.push(tag);
  }
  return { tage };
}

/* Namensähnliche Gerichte zählen als eines: Pfannkuchen, Eierpfannkuchen, Pancakes */
const FAMILIEN = [['pfannkuchen', /pfannkuchen|pancake|eierkuchen|palatschinke|crêpe/], ['haferbrei', /haferbrei|porridge|oats|haferflocken/], ['muesli', /müsli/], ['chia', /chia/], ['ruehrei', /rührei/], ['toast', /toast/], ['spaghetti', /spaghetti/], ['pizza', /pizza/], ['sandwich', /sandwich/], ['wrap', /wrap/], ['waffel', /waffel/]];
function familie(name) {
  const n = String(name).replace(/\u00ad/g, '').toLowerCase(), f = FAMILIEN.find(([, muster]) => muster.test(n));
  return f ? f[0] : n.split(/\s+(?:mit|an|nach|in|und|auf)\s+|\s*[&,(]\s*/)[0];
}
const HOECHSTENS = 2; /* so oft je Woche, solange Regeln und Budget Alternativen lassen */
/* Frühstück, das vor der Schule schnell geht */
const einfach = name => /müsli|brot|brötchen|brei|porridge|oats|haferflocken|chia|toast|joghurt|quark/i.test(name) && !/pfannkuchen|pancake|waffel|french|rührei|omelett/i.test(name);

const GRUPPE = m => m === 2 || m === 3 ? 'warm' : MAHLZEITEN[m];
const GRENZE = { warm: 1, fruehstueck: 3, brotbox: 2 };

/* Plant alle Rezept-Slots. Ergebnis: {plan, ok, summe (ohne Obst), minimum (mit Obst, wenn nicht ok)} */
function plane(umfeld, personen, kochtage, budget, opt) {
  opt = opt || {};
  const zufall = opt.zufall || Math.random, reserve = opt.obst || 0, frei = budget - reserve;
  const plan = geruest(personen, kochtage, opt.anw);
  const u = { rezepte: umfeld.rezepte, zutaten: umfeld.zutaten, personen };
  const offen = [];
  const vorrat = new Map(); // gleiche Mitesser nur einmal prüfen
  plan.tage.forEach((t, d) => t.forEach((slot, m) => {
    if (slot.art !== 'rezept') return;
    const leute = mitesser(slot, personen), key = m + '|' + slot.leute.join(',');
    if (!vorrat.has(key)) vorrat.set(key, !leute.length ? [] : u.rezepte.filter(r => passtMahlzeit(r, MAHLZEITEN[m])).map(r => {
      const e = pruefe(r, leute, u.zutaten);
      if (!e.ok) return null;
      const b = summiere(e.zutaten, portionen(leute) / (parseFloat(r.portionen) || 4), u.zutaten);
      const lieb = leute.filter(p => gefaellt(p, r)).length;
      return { id: r.id, b, lieb, fam: familie(r.name), einfach: einfach(r.name), mag: !abgeneigt(r, leute, u.zutaten).length };
    }).filter(Boolean));
    const alle = vorrat.get(key), gern = alle.filter(c => c.mag), cands = gern.length ? gern : alle;
    if (!cands.length) { slot.art = 'leer'; slot.nichts = true; delete slot.r; return; }
    offen.push({ slot, m, cands, gruppe: GRUPPE(m), schultag: m === 0 && tagImPlan(opt.anw, d) < 5 });
  }));
  const grenze = {};
  for (const g of Object.keys(GRENZE)) {
    const s = offen.filter(o => o.gruppe === g);
    const n = new Set(s.reduce((a, o) => a.concat(o.cands.map(c => c.id)), [])).size;
    grenze[g] = Math.max(GRENZE[g], n ? Math.ceil(s.length / n) : 1);
  }

  let menge, zahl, summe, wahl;
  const preis = (id, x) => postenPreis(u.zutaten[id], x);
  const leeren = () => { menge = {}; zahl = {}; summe = 0; wahl = offen.map(() => null); };
  function setze(i, c, vz) {
    const o = offen[i], k = o.gruppe + ':' + c.id;
    for (const id in c.b) { const alt = menge[id] || 0, neu = alt + vz * c.b[id]; summe += preis(id, neu) - preis(id, alt); menge[id] = neu; }
    zahl[k] = (zahl[k] || 0) + vz;
    zahl['f:' + c.fam] = (zahl['f:' + c.fam] || 0) + vz;
    wahl[i] = vz > 0 ? c : null;
  }
  function delta(alt, neu) {
    let d = 0;
    const ids = new Set(Object.keys(neu.b).concat(alt ? Object.keys(alt.b) : []));
    for (const id of ids) { const a = menge[id] || 0; d += preis(id, a - (alt && alt.b[id] || 0) + (neu.b[id] || 0)) - preis(id, a); }
    return d;
  }
  /* Grenze der Wiederholung; wenn sie niemanden übrig lässt, gilt die seltenste Wahl.
     stufe 2: Abwechslung und einfaches Schultagsfrühstück, 1: nur Abwechslung, 0: nur Budget */
  let stufe = 2;
  function erlaubte(i) {
    const o = offen[i], n = c => (zahl[o.gruppe + ':' + c.id] || 0) - (wahl[i] === c ? 1 : 0);
    const nf = c => (zahl['f:' + c.fam] || 0) - (wahl[i] && wahl[i].fam === c.fam ? 1 : 0);
    let basis = o.cands;
    if (stufe) {
      const selten = Math.max(HOECHSTENS - 1, Math.min(...basis.map(nf)));
      basis = basis.filter(c => nf(c) <= selten);
      if (stufe === 2 && o.schultag && basis.some(c => c.einfach)) basis = basis.filter(c => c.einfach);
    }
    let l = basis.filter(c => n(c) < grenze[o.gruppe]);
    if (!l.length) { const min = Math.min(...basis.map(n)); l = basis.filter(c => n(c) === min); }
    return l;
  }
  function senke(ziel) {
    for (let runde = 0; runde < 400 && summe > ziel; runde++) {
      let best = null, bd = 0, bi = -1;
      offen.forEach((o, i) => { for (const c of erlaubte(i)) { if (c === wahl[i]) continue; const d = delta(wahl[i], c) - c.lieb * 0.01 + zufall() * 0.001; if (d < bd - 0.5) { bd = d; best = c; bi = i; } } });
      if (!best) return;
      setze(bi, wahl[bi], -1); setze(bi, best, 1);
    }
  }
  const ergebnis = (ok, extra) => {
    offen.forEach((o, i) => { o.slot.r = wahl[i].id; });
    return Object.assign({ plan, ok, summe }, extra);
  };

  for (stufe = 2; ; stufe--) {
    for (let versuch = 0; versuch < 3; versuch++) {
      leeren();
      /* warme Gerichte zuerst, Schultage vor dem Wochenende */
      const reihenfolge = offen.map((_, i) => i).sort((a, b) => offen[b].m - offen[a].m);
      for (const i of reihenfolge) {
        const l = erlaubte(i), gew = l.map(c => (1 + 4 * c.lieb) * zufall()), c = l[gew.indexOf(Math.max(...gew))];
        setze(i, c, 1);
      }
      senke(frei);
      if (summe <= frei) return ergebnis(true);
    }
    /* Sparsamste Woche, ohne Zufall: damit der genannte kleinste Betrag auch wirklich reicht */
    leeren();
    offen.forEach((o, i) => {
      let best = null, bd = Infinity;
      for (const c of erlaubte(i)) { const d = delta(null, c); if (d < bd) { bd = d; best = c; } }
      setze(i, best, 1);
    });
    for (let runde = 0; runde < 400; runde++) {
      let best = null, bd = -0.5, bi = -1;
      offen.forEach((o, i) => { for (const c of erlaubte(i)) { if (c === wahl[i]) continue; const d = delta(wahl[i], c); if (d < bd) { bd = d; best = c; bi = i; } } });
      if (!best) break;
      setze(bi, wahl[bi], -1); setze(bi, best, 1);
    }
    if (summe <= frei) return ergebnis(true);
    if (!stufe) return ergebnis(false, { minimum: summe + reserve });
  }
}

const kopie = plan => ({ tage: plan.tage.map(t => t.map(s => Object.assign({}, s, { leute: (s.leute || []).slice() }))) });
function mitSlot(plan, d, m, slot) { const p = kopie(plan); p.tage[d][m] = slot; return p; }

/* Alle Gerichte, die in diesem Slot erlaubt sind und ins Budget passen */
function tauschAngebote(umfeld, plan, d, m, budget, obst) {
  const slot = plan.tage[d][m], leute = mitesser(slot, umfeld.personen);
  if (!leute.length) return [];
  const i = d * 4 + m, aus = [];
  for (const r of umfeld.rezepte) {
    if (!passtMahlzeit(r, MAHLZEITEN[m]) || !pruefe(r, leute, umfeld.zutaten).ok) continue;
    const neu = mitSlot(plan, d, m, { art: 'rezept', r: r.id, leute: slot.leute.slice() }), k = kosten(umfeld, neu, obst);
    if (k.summe <= budget) aus.push({ rezept: r, summe: k.summe, anteil: k.anteile[i] });
  }
  return aus;
}

/* Jemand isst (nicht) mit. Passt das Gericht dann nicht mehr, kommt ein erlaubtes; geht das nicht, bleibt alles. */
function setzeMitesser(umfeld, plan, d, m, pid, budget, obst) {
  const alt = plan.tage[d][m];
  const da = alt.leute.includes(pid);
  const leute = da ? alt.leute.filter(x => x !== pid) : alt.leute.concat(pid);
  const slot = Object.assign({}, alt, { leute });
  delete slot.nichts;
  const neu = mitSlot(plan, d, m, slot);
  const passt = p => kosten(umfeld, p, obst).summe <= budget;
  if (slot.art !== 'rezept' || !leute.length) return !da && !passt(neu) ? { ok: false, plan } : { ok: true, plan: neu };
  const r = rezeptVon(umfeld, slot.r);
  if (r && pruefe(r, mitesser(slot, umfeld.personen), umfeld.zutaten).ok && (da || passt(neu))) return { ok: true, plan: neu };
  const esser = mitesser(slot, umfeld.personen), meidet = a => abgeneigt(a.rezept, esser, umfeld.zutaten).length ? 1 : 0;
  const angebote = tauschAngebote(umfeld, neu, d, m, budget, obst).sort((a, b) => meidet(a) - meidet(b) || a.summe - b.summe);
  if (!angebote.length) return { ok: false, plan };
  neu.tage[d][m].r = angebote[0].rezept.id;
  return { ok: true, plan: neu, getauscht: angebote[0].rezept };
}

/* Sicherheitsnetz: nie ein gespeichertes Gericht zeigen, das eine Regel verletzt */
function bereinige(umfeld, plan) {
  let geaendert = 0;
  const p = kopie(plan);
  p.tage.forEach(t => t.forEach((s, m) => {
    s.leute = s.leute.filter(id => umfeld.personen.some(x => x.id === id));
    if (s.art !== 'rezept' || !s.leute.length) return;
    const r = rezeptVon(umfeld, s.r);
    if (r && pruefe(r, mitesser(s, umfeld.personen), umfeld.zutaten).ok) return;
    s.art = 'leer'; s.nichts = true; delete s.r; geaendert++;
  }));
  return { plan: p, geaendert };
}

/* Suche über Name und Zutaten: Groß/Klein egal, "ä", "ae" und "a" gelten gleich */
const faltung = t => String(t).toLowerCase().replace(/\u00ad/g, '').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
const suchtext = (r, Z) => faltung([r.name].concat((r.zutaten || []).map(z => `${(Z[z.id] || {}).name || ''} ${z.text || ''}`)).join(' '));
const passtSuche = (text, frage) => faltung(frage).split(/\s+/).every(w => text.includes(w));

const Logik = { faltung, suchtext, passtSuche, ALLERGENE, ALLERGEN_NAME, MAHLZEITEN, OBST, regeln, pruefe, abgeneigt, magNicht, trifft, obstErlaubt, portionen, mitesser, rezeptVon,
  passtMahlzeit, bedarfSlot, kosten, einkauf, obstInfo, mengeVon, obstKosten, obstVorschlag, geruest, plane, tauschAngebote, setzeMitesser, bereinige, alleSlots, kopie, preise, preisStand, istDa, hatBox, brotboxStandard, STILE, gefaellt, SCHWEIN, uebernimm,
  alsIso, plusTage, wochentag, tagImPlan, naechsterStart, brauchtPlan, zeigeWoche };
if (typeof module !== 'undefined' && module.exports) module.exports = Logik;
else wurzel.Logik = Logik;
})(this);
