// Baut den RSS-Feed für Pinterest: ratgeber/feed.xml
// Pinterest liest den Feed und macht aus jedem Eintrag von selbst einen Pin.
//
// Aufruf: node _tools/bau-feed.js   (danach committen)
//
// - Jeder Ratgeber-Artikel wird ein Eintrag, der Pin führt auf den Artikel.
// - Die Kühlschrankvorlagen im Etsy-Shop VitaPlena bekommen eigene Einträge, der Pin führt direkt zu Etsy.
// - Pinbilder 1000 x 1500 liegen fertig in ratgeber/pins/. Sie entstehen in
//   C:\claude-projekt\Zettelini-Vorlagen\baue-vorlagen.mjs (Ordner pins-de) und werden als JPEG hierher kopiert.
//   Ein fertiges Pinbild nicht austauschen: Pinterest erkennt es an der Adresse.
// - Neuer Artikel: Pinbild dort ergänzen, kopieren, dieses Skript laufen lassen.
const fs = require('fs');
const path = require('path');

const BASIS = path.resolve(__dirname, '..');
const RATGEBER = path.join(BASIS, 'ratgeber');
const PINS = path.join(RATGEBER, 'pins');
const URL_BASIS = 'https://zettelini.de';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const meta = (html, re) => { const m = html.match(re); return m ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&') : ''; };

const eintraege = [];
for (const slug of fs.readdirSync(RATGEBER)) {
  const datei = path.join(RATGEBER, slug, 'index.html');
  if (!fs.existsSync(datei)) continue;
  const pin = path.join(PINS, slug + '.jpg');
  if (!fs.existsSync(pin)) { console.log('Pinbild fehlt, übersprungen:', slug); continue; }
  const html = fs.readFileSync(datei, 'utf8');
  eintraege.push({
    slug,
    titel: meta(html, /<meta property="og:title" content="([^"]*)"/),
    beschreibung: meta(html, /<meta name="description" content="([^"]*)"/),
    datum: meta(html, /"datePublished":\s*"([^"]*)"/),
  });
}

const ETSY = [
  { bild: 'etsy-set', id: 4642767048, titel: 'Familienplaner zum Ausdrucken: 5 Vorlagen für den Kühlschrank',
    beschreibung: 'Essensplan, Einkaufsliste, Brotbox-Plan, Familienwoche und Ämterplan als PDF in A4. Namen einmal eintippen, ausdrucken und an den Kühlschrank hängen.' },
  { bild: 'etsy-essensplan', id: 4642780143, titel: 'Essensplan zum Ausdrucken: die Familienwoche auf einem Blatt',
    beschreibung: 'Frühstück, Brotbox, Mittag und Abendessen für sieben Tage, mit Kästchen für alle, die mitessen. Wochenplan fürs Familienessen als PDF in A4.' },
  { bild: 'etsy-einkaufsliste', id: 4642781057, titel: 'Einkaufsliste zum Ausdrucken, nach Bereichen im Laden sortiert',
    beschreibung: 'Obst und Gemüse, Kühlregal, Vorrat und mehr: die Liste folgt dem Weg durch den Laden, zum Abhaken. PDF in A4.' },
  { bild: 'etsy-brotbox', id: 4642781993, titel: 'Brotbox-Plan zum Ausdrucken für die Schulwoche',
    beschreibung: 'Montag bis Freitag, eine Zeile pro Kind: was in die Brotbox kommt, steht am Vorabend fest. PDF in A4.' },
  { bild: 'etsy-familienwoche', id: 4642782789, titel: 'Familienwoche zum Ausdrucken: wer wann was vorhat',
    beschreibung: 'Jeder Tag mit einer Zeile pro Person, für Termine, Training und Abholzeiten. Familienplaner als PDF in A4.' },
  { bild: 'etsy-aemterplan', id: 4642771810, titel: 'Ämterplan für Kinder zum Ausdrucken',
    beschreibung: 'Zwölf Aufgaben im Haushalt, ankreuzen, wer sie in dieser Woche übernimmt. Aufgabenplan für die Familie als PDF in A4.' },
];
for (const e of ETSY) {
  if (!fs.existsSync(path.join(PINS, e.bild + '.jpg'))) { console.log('Pinbild fehlt:', e.bild); continue; }
  eintraege.push({ slug: e.bild, link: `https://www.etsy.com/de/listing/${e.id}`, titel: e.titel, beschreibung: e.beschreibung, datum: '2026-12-18' });
}
for (const e of eintraege) {
  if (!e.titel || !e.beschreibung || !e.datum) throw new Error('Angaben fehlen: ' + e.slug);
  e.bild = `${URL_BASIS}/ratgeber/pins/${e.slug}.jpg`;
  e.groesse = fs.statSync(path.join(PINS, e.slug + '.jpg')).size;
  e.link = e.link || `${URL_BASIS}/ratgeber/${e.slug}/`;
}
eintraege.sort((a, b) => b.datum.localeCompare(a.datum) || a.slug.localeCompare(b.slug));

const rfc = d => new Date(d + 'T08:00:00+01:00').toUTCString();
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>Zettelini Ratgeber</title>
<link>${URL_BASIS}/ratgeber/</link>
<atom:link href="${URL_BASIS}/ratgeber/feed.xml" rel="self" type="application/rss+xml"/>
<description>Essensplan, Einkaufsliste und Familienwoche: Ratgeber von Zettelini.</description>
<language>de-de</language>
${eintraege.map(e => `<item>
<title>${esc(e.titel)}</title>
<link>${e.link}</link>
<guid isPermaLink="true">${e.link}</guid>
<pubDate>${rfc(e.datum)}</pubDate>
<description>${esc(e.beschreibung)}</description>
<enclosure url="${e.bild}" length="${e.groesse}" type="image/jpeg"/>
<media:content url="${e.bild}" medium="image" type="image/jpeg" width="1000" height="1500"/>
</item>`).join('\n')}
</channel>
</rss>
`;
fs.writeFileSync(path.join(RATGEBER, 'feed.xml'), xml, 'utf8');
console.log(`feed.xml geschrieben: ${eintraege.length} Einträge`);
