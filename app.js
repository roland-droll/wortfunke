"use strict";

const app = document.getElementById("app");
let daten = null; // Kurs, Herzen und Stand
const HERZEN = 5;
const SCHLUESSEL = "wortfunke";
// Weitere Sprache: Kursdatei anlegen, hier und in sw.js eintragen. Kennungen der Lektionen müssen einmalig sein.
// Bei Änderungen, die zusammengehören, hier und in den Kursdateien („fassung“) hochzählen.
const FASSUNG = 3;
const KURSE = {
  en: { name: "Englisch", datei: "kurs.json" },
  es: { name: "Spanisch", datei: "kurs-es.json" },
  fr: { name: "Französisch", datei: "kurs-fr.json" },
  it: { name: "Italienisch", datei: "kurs-it.json" },
};

// Baut ein Element. Texte werden nie als HTML eingesetzt.
function el(tag, eigenschaften = {}, ...kinder) {
  const e = Object.assign(document.createElement(tag), eigenschaften);
  e.append(...kinder.filter((k) => k !== null));
  return e;
}
const knopf = (text, onclick, klasse = "") => el("button", { type: "button", textContent: text, onclick, className: klasse });
const zeige = (...kinder) => {
  laufend?.e.abort(); // Aufnahme gehört zur alten Seite
  app.replaceChildren(...kinder.filter((k) => k !== null));
};
const mische = (liste) => {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Der Fortschritt bleibt nur auf diesem Gerät (localStorage).
function lies() {
  // falsch: Schlüssel noch zu übender Aufgaben, geuebt: davon erledigte, perfekt: Lektionen ohne Fehler,
  // blitz: Rekord der Blitzrunde, gesprochen: richtig Nachgesprochenes, mikro: Hinweis bestätigt,
  // plan: Wiederholungsplan je Lektion, siehe planEintrag,
  // ziel: Punkte je Tag, ziele: wie oft erreicht, heute: Punkte des Tages, schutz: Vorrat an Serien-Schutz, gerettet: damit gerettete Tage,
  // woche: Stand der Wochenaufgabe, wochen: wie viele geschafft,
  // geschichten: gelesene Kurzgeschichten, eigene: je Sprache eigene Wörter als [deutsch, fremd, Planeintrag],
  // verben, diktate: geschaffte Runden, einstieg: je Sprache Stufe laut Einstufungstest,
  // verlauf: Punkte je Tag, antworten: [richtig, falsch] beim ersten Versuch, patzer: wie oft eine Aufgabe falsch war,
  // gems: Guthaben, doppeltBis: Ende der doppelten Punkte, koenig: Kapitel mit bestandener Challenge, meine: persönliche Lektionen,
  // sprache: gewählter Kurs; Punkte und Serie gelten für alle Sprachen gemeinsam
  const leer = { punkte: 0, fertig: [], dialoge: [], frei: [], geschichten: [], eigene: {}, verben: 0, diktate: 0, einstieg: {},
    verlauf: {}, antworten: [0, 0], patzer: {}, gems: 0, doppeltBis: 0, koenig: [], meine: { tag: "", zahl: 0 }, herzenAus: false, tage: [], falsch: [], geuebt: 0, perfekt: 0, blitz: 0, gesprochen: 0, mikro: false, sprache: "", ton: true, plan: {},
    ziel: 20, ziele: 0, heute: { tag: "", punkte: 0, da: false }, schutz: 0, gerettet: [],
    woche: { nr: 0, stand: 0, da: false }, wochen: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SCHLUESSEL));
    if (s && Array.isArray(s.fertig) && Array.isArray(s.tage)) return { ...leer, ...s };
  } catch { /* kaputt oder gesperrt: neu anfangen */ }
  return leer;
}

// Datum in der Ortszeit, z. B. 2026-03-10.
const tagText = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

// Lerntage in Folge; zählt auch, wenn heute noch nicht gelernt wurde. Gerettete Tage halten die Serie, zählen aber nicht mit.
function serie({ tage, gerettet }) {
  const d = new Date();
  if (!tage.includes(tagText(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  for (; ; d.setDate(d.getDate() - 1)) {
    if (tage.includes(tagText(d))) n++;
    else if (!gerettet.includes(tagText(d))) return n;
  }
}

const SCHUTZ_MAX = 2; // je 7 Lerntage in Folge gibt es einen
// Verpasste Tage bis gestern mit Serien-Schutz füllen, aber nur, wenn der Vorrat für alle reicht.
function rette(s) {
  const luecke = [];
  const d = new Date();
  if (s.tage.includes(tagText(d))) return false;
  while (luecke.length <= s.schutz) {
    d.setDate(d.getDate() - 1);
    const tag = tagText(d);
    if (s.tage.includes(tag) || s.gerettet.includes(tag)) {
      s.gerettet.push(...luecke);
      s.schutz -= luecke.length;
      return luecke.length > 0;
    }
    luecke.push(tag);
  }
  return false;
}

const ZIELE = [10, 20, 40];
const punkteHeute = (s) => (s.heute.tag === tagText(new Date()) ? s.heute.punkte : 0);
const tageWort = (n) => `${n} ${n === 1 ? "Tag" : "Tage"}`;

// --- Ränge nach Punkten ---
const RAENGE = [[0, "✨ Funke"], [100, "🕯️ Kerze"], [300, "🔦 Fackel"], [700, "🔥 Flamme"], [1500, "🏕️ Lagerfeuer"], [3000, "🌋 Vulkan"], [6000, "🎆 Feuerwerk"]];
const rang = (punkte) => RAENGE.filter(([ab]) => punkte >= ab).length - 1;

// --- Wochenaufgabe: jede Woche ab Montag die nächste, für alle dieselbe ---
const WOCHEN_BONUS = 25;
const AUFGABEN = [
  { art: "dialog", ziel: 3, text: "3 Dialoge führen" },
  { art: "punkte", ziel: 120, text: "120 Punkte sammeln" },
  { art: "plan", ziel: 3, text: "3 Runden „Wiederholen“ spielen" },
  { art: "lektion", ziel: 5, text: "5 Lektionen schaffen" },
  { art: "tage", ziel: 4, text: "An 4 Tagen lernen" },
  { art: "blitz", ziel: 3, text: "3 Blitzrunden mit mindestens 10 Richtigen" },
];
const wochenNr = (tag = tagNr()) => Math.floor((tag + 3) / 7); // Tag 0 war ein Donnerstag
const wochenAufgabe = () => AUFGABEN[wochenNr() % AUFGABEN.length];
const nrVonTag = (text) => Date.parse(text) / 86400000;
function wochenStand(s) {
  if (wochenAufgabe().art === "tage") return s.tage.filter((t) => wochenNr(nrVonTag(t)) === wochenNr()).length;
  return s.woche.nr === wochenNr() ? s.woche.stand : 0;
}
const wocheDa = (s) => s.woche.nr === wochenNr() && s.woche.da;

// Zählt ein Ergebnis für die Wochenaufgabe; true, wenn sie damit geschafft ist.
function zaehleWoche(s, art, punkte) {
  const a = wochenAufgabe();
  if (s.woche.nr !== wochenNr()) s.woche = { nr: wochenNr(), stand: 0, da: false };
  if (a.art === "punkte") s.woche.stand += punkte;
  else if (a.art === art) s.woche.stand++;
  if (s.woche.da || wochenStand(s) < a.ziel) return false;
  s.woche.da = true;
  s.wochen++;
  s.punkte += WOCHEN_BONUS;
  return true;
}

// Ändert den Stand und speichert ihn. Wirft, wenn der Browser nicht speichern darf.
function aendere(wie) {
  const s = lies();
  wie(s);
  localStorage.setItem(SCHLUESSEL, JSON.stringify(s));
  return s;
}

// Längste Serie, damit Abzeichen auch nach einer Pause bleiben.
function laengsteSerie({ tage, gerettet }) {
  const alle = new Set([...tage, ...gerettet]);
  let beste = 0;
  let laenge = 0;
  let vorher = "";
  for (const tag of [...alle].sort()) {
    const [j, m, t] = tag.split("-").map(Number);
    if (!vorher || tagText(new Date(j, m - 1, t - 1)) !== vorher) laenge = 0;
    if (tage.includes(tag)) laenge++;
    beste = Math.max(beste, laenge);
    vorher = tag;
  }
  return beste;
}

// Alle Abzeichen; ob sie erreicht sind, ergibt sich immer aus dem Stand.
function abzeichen(s) {
  const alle = daten.kurs.lektionen;
  const fertig = (liste) => liste.every((l) => s.fertig.includes(l.id));
  const tage = laengsteSerie(s);
  const kapitel = [...new Set(alle.map((l) => l.kapitel).filter(Boolean))];
  return [
    ["🌱", "Erster Schritt", "Eine Lektion geschafft", s.fertig.length > 0],
    ["💎", "Fehlerfrei", "Eine Lektion ohne Fehler", s.perfekt >= 1],
    ["💫", "Meisterhaft", "10 Lektionen ohne Fehler", s.perfekt >= 10],
    ["🔥", "Dranbleiber", "3 Tage in Folge gelernt", tage >= 3],
    ["🚀", "Wochenheld", "7 Tage in Folge gelernt", tage >= 7],
    ["🌟", "Monatsheld", "30 Tage in Folge gelernt", tage >= 30],
    ["🎯", "Zielstrebig", "7-mal das Tagesziel erreicht", s.ziele >= 7],
    ["🎁", "Wochenprofi", "4 Wochenaufgaben geschafft", s.wochen >= 4],
    ["🔁", "Aus Fehlern gelernt", "10 Fehler erfolgreich wiederholt", s.geuebt >= 10],
    ["⚡", "Blitzmerker", "20 Richtige in einer Blitzrunde", s.blitz >= 20],
    ["💬", "Gesprächig", "3 Dialoge geschafft", s.dialoge.length >= 3],
    ["🗣️", "Plaudertasche", "20 Dialoge geschafft", s.dialoge.length >= 20],
    ["🎓", "Für Erfahrene", "Einen Dialog der höchsten Stufe geschafft", s.dialoge.some((id) => /(^|-)s3-/.test(id))],
    ["🎙️", "Frei heraus", "Ein freies Gespräch geführt", s.frei.length >= 1],
    ["📚", "Leseratte", "3 Kurzgeschichten gelesen", s.geschichten.length >= 3],
    ["✍️", "Wortsammler", "10 eigene Wörter gesammelt", Object.values(s.eigene).flat().length >= 10],
    ["🔤", "Verbprofi", "5 Runden im Verben-Trainer", s.verben >= 5],
    ["🎧", "Feines Ohr", "5 Diktate geschrieben", s.diktate >= 5],
    ["🧩", "Maßgeschneidert", "5 persönliche Lektionen geschafft", s.meine.zahl >= 5],
    ["👑", "Königlich", "Eine Königs-Challenge bestanden", s.koenig.length >= 1],
    ["🏰", "Kronensammler", "5 Königs-Challenges bestanden", s.koenig.length >= 5],
    ["🎤", "Gut gesprochen", "10-mal richtig nachgesprochen", s.gesprochen >= 10],
    ["🧠", "Langzeitgedächtnis", "50 Wörter über Wochen behalten", Object.values(s.plan).flat().filter((x) => planStufe(x) >= 4).length >= 50],
    ...kapitel.map((k) => ["📘", k, "Kapitel komplett geschafft", fertig(alle.filter((l) => l.kapitel === k))]),
    ["🏆", "Kurs geschafft", "Alle Lektionen geschafft", fertig(alle)],
  ].map(([bild, titel, text, da]) => ({ bild, titel, text, da }));
}

// --- Wiederholen nach Plan: Wer ein Wort weiß, sieht es nach immer längeren Abständen wieder ---
const ABSTAENDE = [1, 3, 7, 14, 30, 60, 120]; // Tage bis zur nächsten Abfrage, je Stufe
const PLAN_RUNDE = 15; // Wörter je Runde
// Fortlaufende Nummer des heutigen Tages in Ortszeit.
function tagNr() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
// Ein Eintrag je Wort, in der Reihenfolge der Kursdatei: Tag der Fälligkeit * 10 + Stufe. So bleibt die Sicherung kurz.
const planEintrag = (stufe, tag) => tag * 10 + stufe;
const planStufe = (x) => x % 10;
const planTag = (x) => Math.floor(x / 10);

// Wörter geschaffter Lektionen, die noch keinen Eintrag haben (alter Spielstand), auf die nächsten Tage verteilen.
function planeFehlende() {
  const s = lies();
  let n = 0;
  for (const l of daten.kurs.lektionen) {
    if (!s.fertig.includes(l.id)) continue;
    const alt = s.plan[l.id] ?? [];
    s.plan[l.id] = l.woerter.map((_, i) => alt[i] ?? planEintrag(0, tagNr() + Math.floor(n++ / PLAN_RUNDE)));
  }
  if (n) try { aendere((x) => (x.plan = s.plan)); } catch { /* plant beim nächsten Mal */ }
}

// Alle geplanten Wörter dieser Sprache, das am längsten fällige zuerst.
const geplant = (s) => [...daten.kurs.lektionen.map((l) => [l, (s.plan[l.id] ?? []).slice(0, l.woerter.length)]),
  [eigeneLektion(s), eigeneVon(s).map((w) => w[2])]]
  .flatMap(([l, plan]) => plan.map((x, i) => ({ l, i, stufe: planStufe(x), tag: planTag(x) }))).sort((a, b) => a.tag - b.tag);

// Anfangs zum Auswählen, ab der dritten Stufe zum Eintippen.
function wiederholen() {
  const heute = tagNr();
  const faellig = geplant(lies()).filter((w) => w.tag <= heute).slice(0, PLAN_RUNDE);
  runde(mische(faellig).map(({ l, i, stufe }) => {
    const wahl = l.id === EIGENE ? eigeneWahl : wahlAufgabe;
    return { ...(stufe < 2 ? wahl : tippAufgabe)(l)(l.woerter[i]), merke: null, wort: l.id === EIGENE ? null : schluessel(l, l.woerter[i][0]), plan: { id: l.id, i, stufe } };
  }), null, { bild: "🗓️", punkte: faellig.length, art: "plan" });
}

// Nur die erste Antwort zählt: gewusst eine Stufe höher, sonst morgen wieder von vorn.
function merkePlan({ id, i, stufe }, richtig) {
  const neu = richtig ? Math.min(stufe + 1, ABSTAENDE.length - 1) : 0;
  try {
    const eintrag = planEintrag(neu, tagNr() + ABSTAENDE[neu]);
    aendere((s) => {
      if (id === EIGENE) eigeneVon(s)[i][2] = eintrag;
      else s.plan[id][i] = eintrag;
    });
  } catch { /* bleibt dann fällig */ }
}

// --- Aussprache über die Stimme des Geräts ---
const stimmen = () => window.speechSynthesis?.getVoices() ?? [];
const sprachCode = () => daten.kurs.stimme ?? "en-GB";
const passt = (v, code) => v.lang.replace("_", "-").toLowerCase().startsWith(code.toLowerCase());
stimmen(); // stößt in manchen Browsern erst das Laden der Stimmen an

function kannSprechen() {
  if (!window.speechSynthesis) return false;
  const liste = stimmen();
  // Leere Liste heißt oft nur „noch nicht geladen“.
  return !liste.length || liste.some((v) => passt(v, sprachCode().slice(0, 2)));
}

const sprich = (...texte) => liesVor(texte, 0.9);
// Liest Texte nacheinander vor.
function liesVor(texte, tempo) {
  if (!kannSprechen()) return;
  laufend?.e.abort();
  speechSynthesis.cancel();
  const code = sprachCode();
  const liste = stimmen();
  const v = liste.find((x) => passt(x, code)) ?? liste.find((x) => passt(x, code.slice(0, 2)));
  for (const text of texte) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = code;
    if (v) u.voice = v;
    u.rate = tempo;
    speechSynthesis.speak(u);
  }
}

// --- Nachsprechen: Spracherkennung des Browsers, immer freiwillig ---
const Erkennung = window.SpeechRecognition ?? window.webkitSpeechRecognition;
let laufend = null; // aktive Aufnahme

// Die Erkennung schreibt Zahlen, Kurzformen und gleich klingende Wörter oft anders.
const ENGLISCH = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, thirty: 30, hundred: 100,
  know: "no", write: "right", read: "red", meet: "meat", weak: "week", son: "sun", blew: "blue", brake: "break", tire: "tyre", color: "colour", i: "eye", goodbye: "bye", mum: "mom" };
const WORTFORMEN = {
  en: ENGLISCH,
  es: { uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, veinte: 20, treinta: 30, cuarenta: 40, cien: 100, ana: "anna" },
  fr: { un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, vingt: 20, trente: 30, quarante: 40, cent: 100 },
  it: { uno: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12, venti: 20, trenta: 30, trent: 30, quaranta: 40, cento: 100 },
};
const ohneAkzente = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");
// gleichklang: auch gleich klingende Wörter zusammenlegen (know/no); sonst nur Zahlwörter.
function hoerForm(text, gleichklang = true) {
  const t = ohneAkzente(text.toLowerCase()).replace(/[’`]/g, "'")
    .replace(/€\s?(\d+)/g, "$1 euros").replace(/(\d+)\s?€/g, "$1 euros");
  const code = sprachCode().slice(0, 2);
  const woerter = WORTFORMEN[code] ?? {};
  const form = code === "en" ? englischeForm(t)
    : code === "fr" ? t.replace(/(\d+)\s?h(?:eures?)?\b(?:\s?00)?/g, "$1 heures").replace(/(\d+):00/g, "$1 heures")
    : t.replace(/(\d+):00/g, "$1");
  return form.replace(/\beuros\b/g, "euro")
    .replace(/[^a-z0-9 ]/g, " ").split(" ").filter(Boolean)
    .map((w) => (gleichklang || (typeof woerter[w] === "number" && !/^too?$/.test(w)) ? String(woerter[w] ?? w) : w));
}
const englischeForm = (t) => t.replace(/(\d+):00/g, "$1 o'clock")
    .replace(/o'clock/g, "oclock").replace(/can't/g, "can not").replace(/n't\b/g, " not").replace(/'m\b/g, " am")
    .replace(/'re\b/g, " are").replace(/'ll\b/g, " will").replace(/'ve\b/g, " have").replace(/'d\b/g, " would").replace(/'s\b/g, " is")
    .replace(/good bye/g, "goodbye").replace(/\b(?:one|a|1) hundred\b/g, "hundred");

// Anteil der Zielwörter, die in richtiger Reihenfolge gehört wurden (0 bis 1).
function trefferquote(ziel, gehoert) {
  const a = hoerForm(ziel);
  const b = hoerForm(gehoert);
  let zeile = new Array(b.length + 1).fill(0);
  for (const wort of a) {
    const neu = [0];
    b.forEach((w, j) => neu.push(w === wort ? zeile[j] + 1 : Math.max(zeile[j + 1], neu[j])));
    zeile = neu;
  }
  return zeile[b.length] / Math.max(a.length, b.length);
}

const MIKRO_FEHLER = {
  "not-allowed": "Das Mikrofon ist nicht erlaubt. Du kannst es in den Browser-Einstellungen für diese Seite freigeben.",
  "service-not-allowed": "Die Spracherkennung ist auf diesem Gerät nicht erlaubt.",
  "audio-capture": "Kein Mikrofon gefunden.",
  network: "Die Spracherkennung braucht Internet.",
  "language-not-supported": "Die Spracherkennung kann diese Sprache hier nicht.",
};

// Mikrofontaste samt Ergebniszeile, oder null, wenn der Browser es nicht kann.
// beiErgebnis bekommt die erkannten Varianten und gibt den Text für die Ergebniszeile zurück.
function aufnahme(normal, beiErgebnis) {
  if (!Erkennung) return null;
  const meldung = el("p", { className: "gehoert" });
  meldung.setAttribute("role", "status");
  const taste = knopf(normal, () => {
    if (laufend?.taste === taste) return laufend.e.stop();
    if (lies().mikro) return hoereZu();
    meldung.replaceChildren(
      "Zum Erkennen schickt dein Browser die Aufnahme meist an seinen Anbieter, z. B. Google oder Apple. Wortfunke speichert sie nicht.",
      knopf("Einverstanden, los", () => {
        try { aendere((s) => (s.mikro = true)); } catch { /* fragt dann eben wieder */ }
        hoereZu();
      }, "haupt"));
  });

  function hoereZu() {
    window.speechSynthesis?.cancel(); // sonst hört das Mikrofon die Vorlesestimme
    laufend?.e.abort();
    const e = new Erkennung();
    let antwort = "Ich habe nichts gehört. Versuch es noch einmal.";
    let varianten = null;
    e.lang = sprachCode();
    e.maxAlternatives = 5;
    e.onresult = (ev) => (varianten = [...ev.results[0]].map((x) => x.transcript));
    e.onerror = (ev) => {
      if (ev.error === "aborted") antwort = "";
      else if (ev.error !== "no-speech") antwort = MIKRO_FEHLER[ev.error] ?? "Die Spracherkennung hat nicht geklappt.";
    };
    e.onend = () => {
      if (laufend?.e === e) laufend = null;
      taste.textContent = normal;
      taste.classList.remove("aktiv");
      if (!taste.isConnected) return; // Seite inzwischen verlassen
      meldung.textContent = varianten ? beiErgebnis(varianten) : antwort;
    };
    try {
      e.start();
    } catch {
      meldung.textContent = "Die Spracherkennung hat nicht geklappt.";
      return;
    }
    laufend = { e, taste };
    taste.textContent = "🔴 Sprich jetzt …";
    taste.classList.add("aktiv");
    meldung.textContent = "";
  }
  return el("div", {}, taste, meldung);
}

function nachsprechen(text) {
  function bewerte(varianten) {
    const beste = varianten.reduce((a, b) => (trefferquote(text, b) > trefferquote(text, a) ? b : a));
    const quote = trefferquote(text, beste);
    if (quote === 1) {
      try { aendere((s) => s.gesprochen++); } catch { /* zählt dann nicht mit */ }
      return "👏 Sehr gut gesprochen!";
    }
    return `${quote >= 0.7 ? "👍 Fast perfekt." : "Noch nicht ganz."} Verstanden wurde: „${beste.trim()}“`;
  }
  return aufnahme("🎤 Nachsprechen", bewerte);
}

async function startSeite() {
  const { sprache, tage } = lies();
  if (!sprache && !tage.length) return sprachSeite(); // allererster Start
  const kurs = KURSE[sprache] ?? KURSE.en;
  if (daten?.datei !== kurs.datei) {
    try {
      const antwort = await fetch(kurs.datei);
      if (!antwort.ok) throw new Error();
      daten = { kurs: await antwort.json(), datei: kurs.datei, herzen: HERZEN, auf: {} };
    } catch {
      return zeige(el("p", { textContent: "Lektionen konnten nicht geladen werden." }), knopf("Neu versuchen", startSeite), knopf("Sprache wählen", sprachSeite));
    }
  }
  planeFehlende();
  if (rette(lies())) try { aendere(rette); } catch { /* versucht es beim nächsten Mal */ }
  const s = lies();
  const gestern = new Date();
  gestern.setDate(gestern.getDate() - 1);
  const heute = s.tage.includes(tagText(new Date()));
  const plan = geplant(s);
  const faellig = plan.filter((w) => w.tag <= tagNr()).length;
  const tageBis = plan.length ? plan[0].tag - tagNr() : 0;
  const offeneFehler = fehlerAufgaben(s);
  const orden = abzeichen(s);
  const gruppen = new Map(); // Kapitel -> Tasten
  const einstieg = s.einstieg[kursId(s)] ?? 0;
  const neuling = !einstieg && !daten.kurs.lektionen.some((l) => s.fertig.includes(l.id));
  let aktuell; // Kapitel der ersten offenen, noch nicht geschafften Lektion
  daten.kurs.lektionen.forEach((l, i) => {
    const vorher = daten.kurs.lektionen[i - 1];
    const fertig = s.fertig.includes(l.id);
    // Schon Geschafftes bleibt offen, auch wenn davor neue Lektionen dazukommen.
    // Wer schon mehr kann, darf bei der ersten Lektion einer höheren Stufe einsteigen.
    // Nach dem Einstufungstest ist alles unter der eigenen Stufe offen.
    const offen = fertig || !vorher || (l.stufe ?? 1) < einstieg || (l.stufe ?? 1) > (vorher.stufe ?? 1) || s.fertig.includes(vorher.id);
    if (offen && !fertig && (l.stufe ?? 1) >= einstieg) aktuell ??= l.kapitel;
    const b = knopf((fertig ? "✓ " : offen ? "▶ " : "🔒 ") + l.titel, () => lektion(l), "lektion" + (fertig ? " fertig" : ""));
    b.disabled = !offen;
    const dialoge = (daten.kurs.dialoge ?? []).filter((d) => d.nach === l.id).map((d) => dialogKnopf(d, s, fertig));
    if (l.kapitel && l.kapitel !== daten.kurs.lektionen[i + 1]?.kapitel) dialoge.push(...stufenDialoge(l.kapitel, s), koenigKnopf(l.kapitel, s));
    gruppen.set(l.kapitel, [...(gruppen.get(l.kapitel) ?? []), b, ...dialoge]);
  });
  // Kapitel zum Auf- und Zuklappen; von selbst offen ist das, in dem es weitergeht.
  const kapitel = [...gruppen].map(([name, tasten]) => {
    if (!name) return el("section", {}, ...tasten);
    const alle = daten.kurs.lektionen.filter((l) => l.kapitel === name);
    const geschafft = alle.filter((l) => s.fertig.includes(l.id)).length;
    const block = el("details", { open: daten.auf[name] ?? name === aktuell },
      el("summary", { textContent: `${s.koenig.includes(alle[0].id) ? "👑 " : geschafft === alle.length ? "✓ " : ""}${name} (${geschafft}/${alle.length})`, onclick: () => (daten.auf[name] = !block.open) }),
      ...tasten);
    return block;
  });
  zeige(
    el("header", {},
      el("span", { textContent: `🔥 ${serie(s)}`, title: "Tage in Folge" }),
      s.schutz ? el("span", { textContent: `🧊 ${s.schutz}`, title: "Serien-Schutz: rettet je einen verpassten Tag" }) : null,
      el("span", { textContent: `💎 ${s.gems}`, title: "Gems" }),
      el("span", { textContent: `⭐ ${s.punkte}`, title: "Punkte" })),
    el("h1", { textContent: "Wortfunke" }),
    el("h2", { textContent: daten.kurs.sprache }),
    knopf("🌍 Sprache wechseln", sprachSeite, "leise"),
    el("p", { textContent: `Rang: ${RAENGE[rang(s.punkte)][1]}` + (RAENGE[rang(s.punkte) + 1] ? ` · noch ${RAENGE[rang(s.punkte) + 1][0] - s.punkte} Punkte bis ${RAENGE[rang(s.punkte) + 1][1]}` : "") }),
    // Neue Lektionen, aber noch das alte Programm: neu laden holt den Rest nach.
    (daten.kurs.fassung ?? 0) > FASSUNG ? knopf("🔄 Neue Version da: hier tippen", () => location.reload(), "haupt") : null,
    el("p", { textContent: `${daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id)).length} von ${daten.kurs.lektionen.length} Lektionen geschafft` }),
    !heute && s.gerettet.includes(tagText(gestern)) ? el("p", { textContent: "🧊 Dein Serien-Schutz hat deine Serie gerettet. Lerne heute weiter!" }) : null,
    el("p", { textContent: punkteHeute(s) >= s.ziel ? `🎯 Tagesziel geschafft: ${punkteHeute(s)} Punkte. Stark!` : `🎯 Heute ${punkteHeute(s)} von ${s.ziel} Punkten` }),
    el("progress", { className: "ziel", max: s.ziel, value: Math.min(punkteHeute(s), s.ziel), ariaLabel: "Tagesziel" }),
    el("p", { textContent: `🎁 Wochenaufgabe: ${wochenAufgabe().text} ` + (wocheDa(s) ? "✓" : `(${Math.min(wochenStand(s), wochenAufgabe().ziel)}/${wochenAufgabe().ziel})`) }),
    doppelt(s) ? el("p", { textContent: `✨ Doppelte Punkte: noch ${Math.ceil((s.doppeltBis - Date.now()) / 60000)} Minuten` }) : null,
    neuling ? knopf("🧭 Schon Vorkenntnisse? Zum Einstufungstest", einstufung, "haupt") : null,
    faellig ? knopf(`🗓️ Wiederholen (${faellig})`, wiederholen, "haupt") : null,
    plan.length && !faellig ? el("p", { textContent: `🗓️ Nächste Wiederholung: ${tageBis === 1 ? "morgen" : `in ${tageBis} Tagen`}` }) : null,
    daten.kurs.lektionen.some((l) => s.fertig.includes(l.id)) ? knopf(s.meine.tag === tagText(new Date()) ? "🧩 Meine Lektion" : "🧩 Meine Lektion für heute", meineLektion, "haupt") : null,
    offeneFehler.length ? knopf(`🔁 Fehler üben (${offeneFehler.length})`, uebung, "haupt") : null,
    s.fertig.length ? knopf(`⚡ Blitzrunde${s.blitz ? ` · Rekord ${s.blitz}` : ""}`, blitzrunde) : null,
    el("nav", {},
      daten.kurs.geschichten ? knopf("📚 Geschichten", geschichtenSeite) : null,
      daten.kurs.verben ? knopf("🔤 Verben", verbenSeite) : null,
      kannSprechen() ? knopf("🎧 Diktat", diktat) : null,
      knopf("✍️ Eigene Wörter", eigeneSeite),
      knopf("🤖 Mit KI üben", kiSeite),
      knopf(`🏅 Abzeichen ${orden.filter((o) => o.da).length}/${orden.length}`, abzeichenSeite),
      kannSprechen() ? knopf(s.ton ? "🔊 Ton an" : "🔇 Ton aus", () => {
        try { aendere((x) => (x.ton = !x.ton)); } catch { /* bleibt, wie es ist */ }
        startSeite();
      }) : null,
      eigeneVon(s).length || s.fertig.some((id) => daten.kurs.lektionen.some((l) => l.id === id)) ? knopf("📖 Wörterbuch", woerterbuch) : null,
      knopf(s.herzenAus ? "♾️ Herzen aus" : "❤️ Herzen an", () => {
        try { aendere((x) => (x.herzenAus = !x.herzenAus)); } catch { /* bleibt, wie es ist */ }
        startSeite();
      }),
      knopf(`🎯 Tagesziel: ${s.ziel}`, zielSeite),
      knopf("📊 Statistik", statistik),
      knopf("💎 Gems", gemsSeite),
      knopf("📅 Kalender", () => kalender()),
      knopf("📤 Teilen", teilen),
      knopf("💾 Sicherung", sicherung),
      neuling ? null : knopf("🧭 Einstufungstest", einstufung)),
    kannSprechen() ? null : el("p", { textContent: `Aussprache: Auf diesem Gerät fehlt eine Stimme für ${daten.kurs.sprache}.` }),
    Erkennung ? null : el("p", { textContent: "Nachsprechen: Dieser Browser hat keine Spracherkennung. Auf Android geht es mit Chrome." }),
    ...kapitel,
  );
}

function zielSeite() {
  zeige(
    el("h2", { textContent: "Dein Tagesziel" }),
    el("p", { textContent: "Eine Lektion bringt 11 bis 15 Punkte." }),
    ...ZIELE.map((z, i) => knopf(`${["Locker", "Normal", "Fleißig"][i]}: ${z} Punkte am Tag`, () => {
      try { aendere((s) => (s.ziel = z)); } catch { /* bleibt, wie es ist */ }
      startSeite();
    }, "lektion" + (lies().ziel === z ? " fertig" : ""))),
    el("p", { textContent: `🧊 Serien-Schutz: Für je 7 Lerntage in Folge bekommst du einen, höchstens ${SCHUTZ_MAX}. Jeder rettet deine Serie über einen verpassten Tag.` }),
    knopf("Zurück", startSeite, "haupt"),
  );
}

// Monatsansicht der Lerntage; versatz: Monate vor dem aktuellen.
function kalender(versatz = 0) {
  const s = lies();
  const jetzt = new Date();
  const [j, m] = [jetzt.getFullYear(), jetzt.getMonth() - versatz];
  const erster = new Date(j, m, 1);
  const anzahl = new Date(j, m + 1, 0).getDate();
  const heute = tagText(jetzt);
  let gelernt = 0;
  const felder = Array.from({ length: anzahl }, (_, i) => {
    const tag = tagText(new Date(j, m, i + 1));
    const da = s.tage.includes(tag);
    const eis = !da && s.gerettet.includes(tag);
    if (da) gelernt++;
    return el("span", { className: "tag" + (da ? " da" : eis ? " eis" : "") + (tag === heute ? " heute" : ""), textContent: i + 1,
      title: da ? "gelernt" : eis ? "vom Serien-Schutz gerettet" : "" });
  });
  const leer = Array.from({ length: (erster.getDay() + 6) % 7 }, () => el("span"));
  const zurueck = knopf("◀", () => kalender(versatz + 1), "klein");
  const vor = knopf("▶", () => kalender(versatz - 1), "klein");
  zurueck.ariaLabel = "Monat zurück";
  vor.ariaLabel = "Monat vor";
  vor.disabled = versatz === 0;
  zurueck.disabled = !s.tage.some((t) => t < tagText(erster));
  zeige(
    el("header", {}, zurueck, el("h2", { textContent: erster.toLocaleDateString("de-DE", { month: "long", year: "numeric" }) }), vor),
    el("div", { className: "kalender" }, ...["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t) => el("strong", { textContent: t })), ...leer, ...felder),
    el("p", { textContent: `In diesem Monat an ${gelernt} ${gelernt === 1 ? "Tag" : "Tagen"} gelernt` }),
    el("p", { textContent: `Insgesamt ${tageWort(s.tage.length)} · Längste Serie: ${tageWort(laengsteSerie(s))}` }),
    s.gerettet.length ? el("p", { textContent: "Blau: vom Serien-Schutz 🧊 gerettet" }) : null,
    knopf("Zurück", startSeite, "haupt"),
  );
}

function kopierKnopf(feld, klasse = "") {
  const k = knopf("Text kopieren", async () => {
    try {
      await navigator.clipboard.writeText(feld.value);
      k.textContent = "✓ Kopiert";
    } catch {
      feld.focus(); // dann von Hand kopieren
      k.textContent = "Bitte den markierten Text kopieren";
    }
  }, klasse);
  return k;
}

// Zeigt den Text erst an; verschickt wird er nur, wenn man im Teilen-Fenster des Geräts jemanden auswählt.
function teilen() {
  const s = lies();
  const n = daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id)).length;
  const url = location.origin + location.pathname;
  const text = `Ich lerne ${daten.kurs.sprache} mit Wortfunke: ${serie(s) ? `🔥 ${tageWort(serie(s))} in Folge, ` : ""}📘 ${n} von ${daten.kurs.lektionen.length} Lektionen, ⭐ ${s.punkte} Punkte, Rang ${RAENGE[rang(s.punkte)][1]}. Machst du mit?`;
  const feld = el("textarea", { value: `${text}\n${url}`, readOnly: true, rows: 5, onfocus: () => feld.select() });
  feld.setAttribute("aria-label", "Text zum Teilen");
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Teilen" }), el("span", { textContent: "📤" })),
    feld,
    navigator.share ? knopf("📤 Senden an …", () => navigator.share({ text, url }).catch(() => {}), "haupt") : null, // Abbrechen ist kein Fehler
    kopierKnopf(feld));
}

function sprachSeite() {
  zeige(
    el("h1", { textContent: "Wortfunke" }),
    el("h2", { textContent: "Welche Sprache möchtest du lernen?" }),
    ...Object.entries(KURSE).map(([id, k]) => knopf(k.name, () => {
      try {
        aendere((s) => (s.sprache = id));
      } catch {
        return zeige(el("p", { textContent: "Speichern hat nicht geklappt (privater Modus?)." }), knopf("Neu versuchen", sprachSeite, "haupt"));
      }
      startSeite();
    }, "lektion")),
    el("p", { textContent: "Du kannst jederzeit wechseln. Dein Fortschritt bleibt in jeder Sprache erhalten." }),
  );
}

// Wörter eines Satzes zum Antippen; sie wandern zwischen Vorrat und Ablage.
function bausteine(satz) {
  const ablage = el("div", { className: "ablage" });
  const vorrat = el("div", { className: "vorrat" });
  for (const wort of mische(satz.split(" "))) {
    const b = knopf(wort, () => (b.parentNode === vorrat ? ablage : vorrat).append(b), "wort");
    vorrat.append(b);
  }
  return { ablage, vorrat, antwortText: () => [...ablage.children].map((b) => b.textContent).join(" ") };
}

const STUFEN = { 1: "", 2: "Fortgeschritten: ", 3: "Erfahren: " };

function dialogKnopf(d, s, offen) {
  const da = s.dialoge.includes(d.id);
  const k = knopf(`${offen ? (da ? "✓ " : "") + "💬" : "🔒"} ${STUFEN[d.stufe ?? 1] || "Dialog: "}${d.titel}`, () => dialog(d),
    `dialog stufe${d.stufe ?? 1}` + (da ? " fertig" : ""));
  k.disabled = !offen;
  return k;
}

// Dialoge der höheren Stufen und freies Sprechen am Kapitelende: Stufe 2 nach allen Lektionen, Stufe 3 nach Stufe 2.
function stufenDialoge(kapitel, s) {
  const alle = (daten.kurs.dialoge ?? []).filter((d) => d.kapitel === kapitel);
  const lektionen = daten.kurs.lektionen.filter((l) => l.kapitel === kapitel).every((l) => s.fertig.includes(l.id));
  const frei = (daten.kurs.gespraeche ?? []).filter((g) => g.kapitel === kapitel).map((g) => {
    const da = s.frei.includes(g.id);
    const k = knopf(`${lektionen ? (da ? "✓ " : "") + "🎙️" : "🔒"} Freies Sprechen: ${g.titel}`, () => freiesSprechen(g), "dialog frei" + (da ? " fertig" : ""));
    k.disabled = !lektionen;
    return k;
  });
  return [...alle.map((d) => dialogKnopf(d, s, lektionen && alle.every((x) => x.stufe >= d.stufe || s.dialoge.includes(x.id)))), ...frei];
}

// Hängt eine Sprechblase an und liest sie vor. verdeckt: Übersetzung erst nach Antippen.
function sprechblase(verlauf, [de, ziel], klasse, verdeckt = false) {
  const klein = el("small", { textContent: verdeckt ? "Antippen für die Übersetzung" : de });
  verlauf.append(el("button", { type: "button", className: "blase " + klasse, onclick: () => { klein.textContent = de; sprich(ziel); } },
    el("strong", { textContent: ziel }), el("br"), klein));
  if (lies().ton) sprich(ziel);
}

// Kommt eines der Stichwörter vor? „wort*“ passt auf den Wortanfang, „*“ auf jede Antwort,
// „!wort“ schließt die Antwort aus.
function hatStichwort(text, stichwoerter) {
  const form = (t) => hoerForm(t, false).join(" ");
  const t = ` ${form(text)} `;
  const drin = (w) => (w === "*" ? t.trim() !== "" : t.includes(` ${form(w)}${w.endsWith("*") ? "" : " "}`));
  return !stichwoerter.some((w) => w[0] === "!" && drin(w.slice(1))) && stichwoerter.some((w) => w[0] !== "!" && drin(w));
}

// Freies Sprechen: Die Antwort ist beliebig, geprüft werden nur Stichwörter. Ganz ohne KI.
function freiesSprechen(g) {
  const hatte = erreicht();
  const verlauf = el("div", { className: "verlauf" });
  const unten = el("section");
  let beantwortet = 0;

  function runde(i) {
    if (i >= g.runden.length) return fertig();
    const { frage, antworten, muster } = g.runden[i];
    let versuche = 0;
    sprechblase(verlauf, frage, "andere", true);
    const hinweis = el("div");
    hinweis.setAttribute("role", "status");
    const eingabe = el("input", { autocomplete: "off", placeholder: "… oder hier tippen" });
    eingabe.setAttribute("aria-label", "Deine Antwort");
    eingabe.autocapitalize = "off";

    const zeigeMuster = () => hinweis.replaceChildren(
      el("p", { textContent: `Zum Beispiel: ${muster[1]}` }), el("p", { textContent: `(${muster[0]})` }),
      kannSprechen() ? knopf("🔊 Beispiel anhören", () => sprich(muster[1])) : "",
      knopf("Weiter ohne Antwort", () => runde(i + 1), "leise"));

    function antworte(varianten) {
      for (const text of varianten) {
        const treffer = antworten.find((a) => hatStichwort(text, a.wenn));
        if (treffer) return reagiere(text.trim(), treffer.dann);
      }
      if (++versuche > 1) zeigeMuster();
      return `Verstanden wurde: „${varianten[0].trim()}“. Dazu fällt mir nichts ein. Sag es bitte anders.`;
    }

    function reagiere(text, dann) {
      beantwortet++;
      verlauf.append(el("div", { className: "blase ich", textContent: text }));
      sprechblase(verlauf, dann, "andere", true);
      const weiter = knopf("Weiter", () => runde(i + 1), "haupt");
      unten.replaceChildren(el("p", { textContent: `Zum Vergleich: ${muster[1]} (${muster[0]})` }), weiter);
      weiter.focus();
      unten.scrollIntoView({ block: "end" });
      return "";
    }

    const meldung = el("p", { className: "gehoert" });
    unten.replaceChildren(...[
      el("h3", { textContent: "Antworte, wie du möchtest" }),
      aufnahme("🎤 Antwort sprechen", antworte),
      el("form", { onsubmit: (ev) => {
        ev.preventDefault();
        if (eingabe.value.trim()) meldung.textContent = antworte([eingabe.value]);
      } }, eingabe, el("button", { textContent: "Antworten", className: "haupt" })),
      meldung, hinweis,
      knopf("💡 Beispiel zeigen", zeigeMuster, "leise"),
    ].filter(Boolean));
    unten.scrollIntoView({ block: "end" });
  }

  function fertig() {
    const genug = beantwortet >= 3;
    abschluss({
      art: "frei",
      punkte: beantwortet * 3,
      hatte,
      titel: genug ? "🎙️ Gut unterhalten!" : "🎙️ Gespräch beendet",
      text: `${beantwortet} von ${g.runden.length} Fragen beantwortet` + (genug ? "" : ". Ab 3 Antworten zählt das Gespräch."),
      gelernt: genug,
      wie: (s) => { if (genug && !s.frei.includes(g.id)) s.frei.push(g.id); },
    });
  }

  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: g.titel }), el("span", { textContent: "🎙️" })),
    el("p", { textContent: "Freies Gespräch: Die App achtet auf passende Wörter, nicht auf die Grammatik." }), verlauf, unten);
  runde(0);
}

// Gespräch in drei Stufen. Fehler kosten nichts.
// 1: Antwort wählen. 2: wie 1, aber die Übersetzung des Gegenübers erst nach Antippen. 3: Antwort selbst zusammensetzen.
function dialog(d) {
  const hatte = erreicht();
  const verlauf = el("div", { className: "verlauf" });
  const unten = el("section");
  const eigene = d.zeilen.filter((_, i) => i % 2).map((z) => z[1]);
  const stufe = d.stufe ?? 1;
  const blase = (zeile, klasse) => sprechblase(verlauf, zeile, klasse, stufe > 1 && klasse === "andere");

  const auswahl = (ziel, richtig) => mische([ziel, ...mische(eigene.filter((x) => x !== ziel)).slice(0, 2)]).map((o) => knopf(o, (ev) => {
    if (o === ziel) return richtig();
    ev.currentTarget.classList.add("daneben");
    ev.currentTarget.disabled = true;
  }));

  // Nach zwei Fehlversuchen steht die Lösung dabei.
  function selbstBauen(ziel, richtig) {
    const { ablage, vorrat, antwortText } = bausteine(ziel);
    const meldung = el("p");
    meldung.setAttribute("role", "status");
    let versuche = 0;
    return [ablage, vorrat, meldung, knopf("Prüfen", () => {
      if (!antwortText()) return;
      if (gleich(antwortText(), ziel)) return richtig();
      meldung.textContent = ++versuche < 2 ? "Noch nicht richtig. Versuch es noch einmal." : `So heißt es: ${ziel}`;
    }, "haupt")];
  }

  function schritt(i) {
    if (i >= d.zeilen.length) return fertig();
    const [de, ziel] = d.zeilen[i + 1];
    blase(d.zeilen[i], "andere");
    const richtig = () => {
      blase([de, ziel], "ich");
      const weiter = knopf("Weiter", () => schritt(i + 2), "haupt");
      unten.replaceChildren(...[nachsprechen(ziel), weiter].filter(Boolean));
      weiter.focus();
      unten.scrollIntoView({ block: "end" });
    };
    unten.replaceChildren(el("h3", { textContent: `Antworte: „${de}“` }), ...(stufe === 3 ? selbstBauen(ziel, richtig) : auswahl(ziel, richtig)));
    unten.scrollIntoView({ block: "end" });
  }

  function fertig() {
    abschluss({
      art: "dialog",
      punkte: lies().dialoge.includes(d.id) ? 5 : 5 + 5 * stufe,
      hatte,
      titel: "💬 Gespräch geschafft!",
      text: "",
      wie: (s) => { if (!s.dialoge.includes(d.id)) s.dialoge.push(d.id); },
    });
  }

  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: d.titel }), el("span", { textContent: "💬" })), verlauf, unten);
  schritt(0);
}

// Alle Wörter der geschafften Lektionen, durchsuchbar in beiden Sprachen.
function woerterbuch() {
  const s = lies();
  const lektionen = [eigeneLektion(s), ...daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id))];
  const liste = el("div");
  const einfach = (t) => ohneAkzente(t.toLowerCase());
  const suche = el("input", { type: "search", placeholder: "Suchen …", autocomplete: "off", oninput: () => fuelle() });
  suche.setAttribute("aria-label", "Im Wörterbuch suchen");
  function fuelle() {
    const q = einfach(suche.value.trim());
    const teile = lektionen.flatMap((l) => {
      const treffer = l.woerter.filter((w) => w.some((t) => einfach(t).includes(q)));
      return treffer.length ? [el("h3", { textContent: l.titel }), el("ul", {}, ...treffer.map(zeile))] : [];
    });
    liste.replaceChildren(...(teile.length ? teile : [el("p", { textContent: "Nichts gefunden." })]));
  }
  const zeile = ([de, ziel]) => {
    const ton = kannSprechen() ? knopf("🔊", () => sprich(ziel), "klein") : null;
    ton?.setAttribute("aria-label", `${ziel} anhören`);
    return el("li", {}, el("span", { className: "breit" }, el("strong", { textContent: ziel }), el("br"), de), ton);
  };
  fuelle();
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Wörterbuch" }), el("span", { textContent: "📖" })),
    el("p", { textContent: `${lektionen.reduce((n, l) => n + l.woerter.length, 0)} Wörter auf ${daten.kurs.sprache}` }), suche, liste);
}

// --- Kurzgeschichten: lesen, hören, Fragen beantworten ---
const STUFENNAMEN = { 1: "Anfänger", 2: "Fortgeschritten", 3: "Erfahren" };
// Im Text steht nach jedem Teil die Übersetzung: „Anna[] comes[kommt] home[nach Hause].“
const ohneHilfen = (text) => text.replace(/\[[^\]]*\]/g, "");
const textTeile = (text) => [...text.matchAll(/([^[\]]+)\[([^\]]*)\]([^ \p{L}\d[¿¡“«]*)/gu)].map(([, wort, hilfe, zeichen]) => ({ wort: wort.trim(), hilfe, zeichen }));

function geschichtenSeite() {
  window.speechSynthesis?.cancel();
  const s = lies();
  const stufen = Object.keys(STUFENNAMEN).map((n) => [n, daten.kurs.geschichten.filter((g) => g.stufe === Number(n))]);
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Geschichten" }), el("span", { textContent: "📚" })),
    el("p", { textContent: "Such dir aus, was zu dir passt. Alle Geschichten sind offen." }),
    ...stufen.flatMap(([n, liste]) => [el("h3", { textContent: STUFENNAMEN[n] }), ...liste.map((g) => {
      const da = s.geschichten.includes(g.id);
      return knopf((da ? "✓ " : "") + g.titel, () => geschichte(g), "lektion" + (da ? " fertig" : ""));
    })]));
  window.scrollTo(0, 0);
}

function geschichte(g) {
  const hatte = erreicht();
  const bedeutung = el("p", { className: "bedeutung", textContent: "Tippe auf ein Wort, dann steht hier die Übersetzung." });
  bedeutung.setAttribute("role", "status");
  const unten = el("section");
  const texte = g.saetze.map(([, text]) => ohneHilfen(text));
  let gewaehlt = null;
  let sofort = 0;

  const wortKnopf = ({ wort, hilfe }) => {
    const b = knopf(wort, () => {
      gewaehlt?.classList.remove("aktiv");
      (gewaehlt = b).classList.add("aktiv");
      bedeutung.textContent = `${wort.replace(/^[“«¿¡—\s]+/, "")} = ${hilfe}`;
      if (lies().ton) sprich(wort);
    }, "hilfe");
    return b;
  };
  const satz = ([de, text], i) => {
    const deutsch = el("p", { textContent: de, hidden: true });
    const ton = kannSprechen() ? knopf("🔊", () => sprich(texte[i]), "klein leise") : null;
    ton?.setAttribute("aria-label", "Satz anhören");
    return el("div", { className: "lesesatz" },
      el("p", {}, ...textTeile(text).flatMap((t, j) => [j ? " " : "", t.hilfe ? wortKnopf(t) : t.wort, t.zeichen])), deutsch,
      ton, knopf("Deutsch", () => (deutsch.hidden = !deutsch.hidden), "klein leise"));
  };

  // Der Text bleibt zum Nachlesen stehen. Falsche Antworten kosten nichts.
  function frage(i) {
    if (i >= g.fragen.length) return fertig();
    const { frage: text, optionen } = g.fragen[i];
    let versuche = 0;
    const knoepfe = mische(optionen).map((o) => knopf(o, (ev) => {
      versuche++;
      if (o !== optionen[0]) {
        ev.currentTarget.classList.add("daneben");
        ev.currentTarget.disabled = true;
        return;
      }
      if (versuche === 1) sofort++;
      ev.currentTarget.classList.add("treffer");
      knoepfe.forEach((b) => (b.disabled = true));
      const weiter = knopf("Weiter", () => frage(i + 1), "haupt");
      unten.append(weiter);
      weiter.focus();
    }));
    unten.replaceChildren(el("h3", { textContent: `Frage ${i + 1} von ${g.fragen.length}: ${text}` }), ...knoepfe);
    unten.scrollIntoView({ block: "end" });
  }

  function fertig() {
    window.speechSynthesis?.cancel();
    abschluss({
      art: "geschichte",
      punkte: lies().geschichten.includes(g.id) ? 5 : 5 + 5 * g.stufe,
      hatte,
      titel: "📚 Geschichte gelesen!",
      text: `${sofort} von ${g.fragen.length} Fragen auf Anhieb richtig`,
      wie: (s) => { if (!s.geschichten.includes(g.id)) s.geschichten.push(g.id); },
    });
  }

  unten.append(knopf("Zu den Fragen", () => frage(0), "haupt"));
  zeige(el("header", {}, knopf("✕", geschichtenSeite, "klein"), el("h2", { textContent: g.titel }), el("span", { textContent: "📚" })),
    kannSprechen() ? knopf("🔊 Ganze Geschichte vorlesen", () => sprich(...texte)) : null,
    kannSprechen() ? knopf("⏹ Vorlesen anhalten", () => speechSynthesis.cancel(), "leise") : null,
    el("section", { className: "karte" }, ...g.saetze.map(satz), bedeutung), unten);
  window.scrollTo(0, 0);
}

// --- Eigene Wörter: selbst eingetragen, je Sprache, kommen in den Wiederholungsplan ---
const EIGENE = "eigene";
const EIGENE_MAX = 300; // je Sprache
const kursId = (s) => (Object.hasOwn(KURSE, s.sprache) ? s.sprache : "en");
const eigeneVon = (s) => s.eigene[kursId(s)] ?? [];
const eigeneLektion = (s) => ({ id: EIGENE, titel: "Eigene Wörter", woerter: eigeneVon(s).map(([de, ziel]) => [de, ziel]) });
const gueltigesWort = (t) => typeof t === "string" && t.length <= 80 && /[\p{L}\d]/u.test(t);

// Wie wahlAufgabe; bei wenigen eigenen Wörtern helfen Wörter aus dem Kurs als falsche Antworten aus.
const eigeneWahl = (l) => ([de, ziel]) => {
  const optionen = [ziel];
  for (const [d, z] of [...mische(l.woerter), ...mische(daten.kurs.lektionen.slice(0, 5).flatMap((x) => x.woerter))]) {
    if (optionen.length < 3 && !gleich(d, de) && !optionen.some((o) => gleich(o, z))) optionen.push(z);
  }
  return { art: "wahl", frage: de, loesung: ziel, merke: null, optionen: mische(optionen) };
};

function eigeneUeben() {
  const l = eigeneLektion(lies());
  const woerter = mische(l.woerter).slice(0, 10);
  runde(woerter.map((w, i) => ({ ...(i % 2 ? tippAufgabe : eigeneWahl)(l)(w), merke: null })), null, { bild: "✍️", punkte: Math.min(woerter.length, 5), art: EIGENE });
}

function eigeneSeite() {
  const hatte = erreicht();
  const liste = el("ul");
  const meldung = el("p");
  meldung.setAttribute("role", "status");
  const ueben = knopf("Jetzt üben", eigeneUeben, "haupt");
  const feld = (name) => {
    const f = el("input", { placeholder: name, autocomplete: "off", maxLength: 80 });
    f.setAttribute("aria-label", name);
    f.autocapitalize = "off";
    return f;
  };
  const deutsch = feld("Deutsch");
  const fremd = feld(daten.kurs.sprache);

  function eintragen(ev) {
    ev.preventDefault();
    const [de, ziel] = [deutsch, fremd].map((f) => f.value.trim().replace(/\s+/g, " "));
    if (!gueltigesWort(de) || !gueltigesWort(ziel)) return (meldung.textContent = "Bitte beide Felder ausfüllen.");
    const da = eigeneVon(lies());
    if (da.some((w) => gleich(w[0], de) && gleich(w[1], ziel))) return (meldung.textContent = "Dieses Wort hast du schon.");
    if (da.length >= EIGENE_MAX) return (meldung.textContent = `Mehr als ${EIGENE_MAX} Wörter je Sprache gehen nicht. Lösche zuerst eines.`);
    let stand;
    try {
      stand = aendere((s) => (s.eigene[kursId(s)] = [...eigeneVon(s), [de, ziel, planEintrag(0, tagNr() + 1)]]));
    } catch {
      return (meldung.textContent = "Speichern hat nicht geklappt.");
    }
    const neu = abzeichen(stand).find((o) => o.da && !hatte.has(o.titel));
    if (neu) hatte.add(neu.titel);
    meldung.textContent = `✓ „${ziel}“ gespeichert. Morgen kommt es zum Wiederholen dran.` + (neu ? ` Neues Abzeichen: ${neu.bild} ${neu.titel}!` : "");
    deutsch.value = fremd.value = "";
    deutsch.focus();
    fuelle();
  }

  function fuelle() {
    const woerter = eigeneVon(lies());
    ueben.hidden = !woerter.length;
    liste.replaceChildren(...woerter.map(([de, ziel]) => {
      const ton = kannSprechen() ? knopf("🔊", () => sprich(ziel), "klein") : null;
      ton?.setAttribute("aria-label", `${ziel} anhören`);
      const weg = knopf("🗑️", () => {
        if (weg.textContent !== "Löschen?") return (weg.textContent = "Löschen?"); // erst der zweite Tipp löscht
        try {
          aendere((s) => (s.eigene[kursId(s)] = eigeneVon(s).filter((w) => w[0] !== de || w[1] !== ziel)));
        } catch { /* bleibt stehen */ }
        fuelle();
      }, "klein");
      weg.setAttribute("aria-label", `${ziel} löschen`);
      return el("li", {}, el("span", { className: "breit" }, el("strong", { textContent: ziel }), el("br"), de), ton, weg);
    }).reverse());
  }

  fuelle();
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Eigene Wörter" }), el("span", { textContent: "✍️" })),
    el("p", { textContent: `Trage Wörter ein, die du auf ${daten.kurs.sprache} brauchst. Sie kommen von selbst in „Wiederholen“ dran. Die App prüft nicht, ob deine Übersetzung stimmt.` }),
    el("form", { onsubmit: eintragen }, deutsch, fremd, el("button", { textContent: "Speichern", className: "haupt" })),
    meldung, ueben, liste);
}

// --- Mit KI üben: fertiger Text zum Einfügen in eine KI nach Wahl. Die App selbst schickt nichts ab. ---
const KI_NIVEAU = { 1: "Anfänger (etwa A1)", 2: "fortgeschritten (etwa A2 bis B1)", 3: "erfahren (etwa B2)" };
const KI_THEMEN = ["Alltag", "Im Restaurant", "Einkaufen", "Auf Reisen", "Bei der Arbeit", "Hobbys und Freizeit", "Überrasch mich"];

function kiText(thema, stufe) {
  const s = lies();
  const sprache = daten.kurs.sprache;
  const gelernt = daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id)).slice(-3).flatMap((l) => l.woerter);
  const woerter = [...new Set([...mische(eigeneVon(s)).slice(0, 8), ...mische(gelernt).slice(0, 12)].map((w) => w[1]))];
  return `Übe mit mir ${sprache}. Meine Muttersprache ist Deutsch, mein Niveau ist: ${KI_NIVEAU[stufe]}.\n`
    + (thema === "Überrasch mich" ? "Such dir ein alltägliches Thema aus.\n" : `Thema: ${thema}.\n`)
    + `Führe ein Gespräch mit mir. Schreibe jedes Mal nur ein bis zwei Sätze auf ${sprache}, passend zu meinem Niveau, und stelle mir dann eine Frage. Warte immer auf meine Antwort.\n`
    + "Wenn ich einen Fehler mache, verbessere ihn kurz und erkläre ihn auf Deutsch in einem Satz. Danach geht das Gespräch weiter.\n"
    + (woerter.length ? `Baue nach und nach diese Wörter ein, die ich gerade lerne: ${woerter.join(", ")}.\n` : "")
    + "Nach zehn Antworten sagst du mir auf Deutsch, was schon gut war und was ich üben sollte.\nFang jetzt an.";
}

function kiSeite() {
  const s = lies();
  const beste = Math.max(1, ...daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id)).map((l) => l.stufe ?? 1));
  const wahl = (name, werte) => {
    const f = el("select", { onchange: () => fuelle() }, ...werte.map(([wert, text]) => el("option", { value: wert, textContent: text })));
    f.setAttribute("aria-label", name);
    return f;
  };
  const thema = wahl("Thema", KI_THEMEN.map((t) => [t, t]));
  const stufe = wahl("Niveau", Object.entries(STUFENNAMEN));
  stufe.value = beste;
  const feld = el("textarea", { rows: 9, readOnly: true, onfocus: () => feld.select() });
  feld.setAttribute("aria-label", "Text für die KI");
  const kasten = el("div");
  function fuelle() {
    feld.value = kiText(thema.value, stufe.value);
    kasten.replaceChildren(kopierKnopf(feld, "haupt")); // „Kopiert“ gilt nur für den alten Text
  }
  fuelle();
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Mit KI üben" }), el("span", { textContent: "🤖" })),
    el("p", { textContent: "Eine KI wie ChatGPT oder Meta AI kann sich frei mit dir unterhalten und Fehler verbessern. Kopiere den Text und füge ihn dort ein." }),
    thema, stufe, feld, kasten,
    navigator.share ? knopf("📤 Senden an …", () => navigator.share({ text: feld.value }).catch(() => {})) : null,
    el("a", { href: "https://chatgpt.com/", target: "_blank", rel: "noopener noreferrer", textContent: "ChatGPT öffnen" }),
    el("p", { className: "gehoert", textContent: "Die KI gehört nicht zu Wortfunke und braucht Internet, oft auch ein Konto. Was du dort schreibst, geht an den Anbieter: bitte nichts Persönliches eingeben. KI kann sich auch irren." }));
}

// --- Verben-Trainer: Formen ansehen und üben ---
// Fürwort und Form, z. B. „él va“; im Französischen je -> j' vor Vokal.
function verbSatz(person, form) {
  const wort = person.split(" (")[0].split("/")[0];
  return wort === "je" && /^[aeiouh]/.test(ohneAkzente(form)) ? `j'${form}` : `${wort} ${form}`;
}

function verbAufgabe(v, z, i, tippen) {
  const { zeiten, liste } = daten.kurs.verben;
  const form = v.formen[z][i];
  const titel = `„${v.de}“ (${v.inf}) · ${zeiten[z].name}: ${zeiten[z].personen[i]} …`;
  const basis = { titel, loesung: form, merke: null, warum: verbSatz(zeiten[z].personen[i], form) };
  if (tippen) return { ...basis, art: "tippen" };
  // Falsche Antworten sind andere Formen desselben Verbs; reichen die nicht, die anderer Verben.
  const andere = [...mische(v.formen.flat()), v.inf, ...mische(liste.map((x) => x.formen[z][i]))];
  return { ...basis, art: "wahl", optionen: mische([...new Set([form, ...andere])].slice(0, 3)) };
}

// Zehn verschiedene Verben: erst auswählen, dann tippen. Ohne Zeit gemischt.
function verbenUeben(zeit) {
  const { zeiten, liste } = daten.kurs.verben;
  const zufall = (n) => Math.floor(Math.random() * n);
  runde(mische(liste).slice(0, 10).map((v, k) => {
    const z = zeit ?? zufall(zeiten.length);
    return verbAufgabe(v, z, zufall(zeiten[z].personen.length), k >= 5);
  }), null, { bild: "🔤", punkte: 10, art: "verben" });
}

function verbenSeite() {
  const { zeiten, liste } = daten.kurs.verben;
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Verben" }), el("span", { textContent: "🔤" })),
    el("p", { textContent: "Übe zehn Formen am Stück. Fehler kosten nichts." }),
    ...zeiten.map((z, i) => knopf(z.name, () => verbenUeben(i), "haupt")),
    knopf("Alles gemischt", () => verbenUeben()),
    el("h3", { textContent: "Zum Nachschlagen" }),
    ...liste.map((v) => el("details", {}, el("summary", { textContent: `${v.inf} = ${v.de}` }),
      ...zeiten.flatMap((z, i) => {
        const saetze = z.personen.map((p, j) => verbSatz(p, v.formen[i][j]));
        const ton = kannSprechen() ? knopf("🔊", () => sprich(...saetze), "klein leise") : null;
        ton?.setAttribute("aria-label", `${v.inf}, ${z.name} anhören`);
        return [el("p", {}, el("strong", { textContent: z.name }), ton ?? ""), el("p", {}, ...saetze.flatMap((t, j) => (j ? [el("br"), t] : [t])))];
      }))));
  window.scrollTo(0, 0);
}

// --- Diktat: fünf Sätze aus geschafften Lektionen, anfangs aus den ersten ---
function diktat() {
  const s = lies();
  const fertig = daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id));
  const quelle = fertig.length ? fertig : daten.kurs.lektionen.slice(0, 2);
  runde(mische(quelle.flatMap((l) => l.saetze.map(([de, ziel]) => ({ art: "diktatSatz", loesung: ziel, merke: schluessel(l, de), erklaerung: `${ziel} = ${de}` })))).slice(0, 5),
    null, { bild: "🎧", punkte: 10, art: "diktat" });
}

// --- Einstufungstest: je Stufe fünf Fragen, weiter nur mit mindestens vier Richtigen ---
const TEST_FRAGEN = 5;
const TEST_NOETIG = 4;

function testFragen(stufe) {
  const lektionen = daten.kurs.lektionen.filter((l) => (l.stufe ?? 1) === stufe);
  const luecken = mische(lektionen.filter((l) => l.luecken)).slice(0, 2).map((l) => lueckenAufgabe(l)(mische(l.luecken)[0]));
  // Wörter, die fast wie im Deutschen heißen, verraten nichts.
  const verraet = ([de, ziel]) => gleich(de.split(" ").at(-1), ziel.split(" ").at(-1));
  const woerter = mische(lektionen.filter((l) => !l.luecken)).slice(0, TEST_FRAGEN - luecken.length)
    .map((l) => wahlAufgabe(l)(mische(l.woerter.filter((w) => !verraet(w)))[0]));
  return [...woerter, ...luecken];
}

function einstufung() {
  let stufe = 1;
  let fragen = testFragen(1);
  let nr = 0;
  let richtige = 0;

  function frage() {
    if (nr === TEST_FRAGEN) {
      if (richtige < TEST_NOETIG || stufe === 3) return ergebnis();
      fragen = testFragen(++stufe);
      nr = richtige = 0;
    }
    const a = fragen[nr];
    const antwort = (stimmt) => {
      nr++;
      if (stimmt) richtige++;
      frage();
    };
    zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("progress", { max: 3 * TEST_FRAGEN, value: (stufe - 1) * TEST_FRAGEN + nr }), el("span", { textContent: "🧭" })),
      ...(a.art === "luecke"
        ? [el("h2", { textContent: "Was passt in die Lücke?" }), el("p", { className: "lueckensatz", textContent: a.frage }), el("p", { textContent: `(${a.de})` })]
        : [el("h2", { textContent: `Was heißt „${a.frage}“?` })]),
      ...a.optionen.map((o) => knopf(o, () => antwort(o === (a.luecke ?? a.loesung)))),
      knopf("Weiß ich nicht", () => antwort(false), "leise"));
  }

  function ergebnis() {
    try {
      aendere((s) => (s.einstieg[kursId(s)] = stufe));
    } catch {
      return zeige(el("p", { textContent: "Speichern hat nicht geklappt (privater Modus?)." }), knopf("Neu versuchen", ergebnis, "haupt"), knopf("Zur Übersicht", startSeite));
    }
    daten.auf = {}; // die Startseite klappt das passende Kapitel auf
    zeige(el("h1", { textContent: `🧭 Deine Stufe: ${STUFENNAMEN[stufe]}` }),
      el("p", { textContent: stufe === 1 ? "Fang am besten vorne an, dann hast du eine gute Grundlage." : "Auf der Startseite ist dein Einstieg aufgeklappt. Alle leichteren Lektionen sind offen, falls du etwas auffrischen möchtest." }),
      el("p", { textContent: "Der Test ist nur eine Empfehlung. Dein bisheriger Fortschritt bleibt, wie er ist." }),
      knopf("Los geht’s", startSeite, "haupt"));
  }

  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Einstufungstest" }), el("span", { textContent: "🧭" })),
    el("p", { textContent: `Höchstens ${3 * TEST_FRAGEN} Fragen, die immer schwieriger werden. Rate nicht, sondern tippe lieber auf „Weiß ich nicht“.` }),
    knopf("Test starten", frage, "haupt"));
}

// --- Statistik: Punkte je Tag, Trefferquote und schwierige Wörter ---
const VERLAUF_TAGE = 60;
const PATZER_MAX = 100; // nur die schwierigsten merken, damit die Sicherung kurz bleibt

// Zählt nur den ersten Versuch je Aufgabe. Wer eine Aufgabe beim Üben weiß, baut ihre Patzer wieder ab.
function zaehleAntwort(a, richtig, l) {
  if (a.gezaehlt || a.art === "paare") return;
  a.gezaehlt = true;
  const k = a.merke ?? a.wort;
  try {
    aendere((s) => {
      s.antworten[richtig ? 0 : 1]++;
      if (!k) return;
      if (!richtig) s.patzer[k] = (s.patzer[k] ?? 0) + 1;
      else if (!l && s.patzer[k] && --s.patzer[k] === 0) delete s.patzer[k];
      if (Object.keys(s.patzer).length > PATZER_MAX) s.patzer = Object.fromEntries(Object.entries(s.patzer).sort((x, y) => y[1] - x[1]).slice(0, PATZER_MAX));
    });
  } catch { /* zählt dann nicht mit */ }
}

function statistik() {
  const s = lies();
  const vor = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
  const tage = Array.from({ length: 7 }, (_, i) => vor(6 - i)).map((d) => [d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" }), s.verlauf[tagText(d)] ?? 0]);
  const hoechst = Math.max(s.ziel, ...tage.map(([, n]) => n));
  const summe = (woche) => Object.entries(s.verlauf).filter(([t]) => wochenNr(nrVonTag(t)) === woche).reduce((n, [, x]) => n + x, 0);
  const plan = daten.kurs.lektionen.flatMap((l) => (s.plan[l.id] ?? []).slice(0, l.woerter.length));
  const gesamt = s.antworten[0] + s.antworten[1];
  const texte = new Map(daten.kurs.lektionen.flatMap((l) => [...l.woerter, ...l.saetze, ...(l.luecken ?? []).map((x) => [x.satz, x.satz.replace("___", x.optionen[0]), x.de])]
    .map(([k, ziel, de]) => [schluessel(l, k), [de ?? k, ziel]])));
  const schwer = Object.entries(s.patzer).filter(([k]) => texte.has(k)).sort((a, b) => b[1] - a[1]).slice(0, 10);
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Statistik" }), el("span", { textContent: "📊" })),
    el("h3", { textContent: "Punkte der letzten 7 Tage" }),
    el("div", { className: "verlaufstage" }, ...tage.flatMap(([name, n]) => [el("span", { textContent: name }), el("progress", { max: hoechst, value: n, ariaLabel: name }), el("strong", { textContent: n })])),
    el("p", { textContent: `Diese Woche: ${summe(wochenNr())} Punkte · letzte Woche: ${summe(wochenNr() - 1)}` }),
    gesamt ? el("p", { textContent: `Trefferquote: ${Math.round((100 * s.antworten[0]) / gesamt)} % von ${gesamt} Antworten auf Anhieb richtig` }) : null,
    el("p", { textContent: "Punkte je Tag, Trefferquote und schwierige Wörter zählen erst seit dieser Funktion." }),
    el("h3", { textContent: `Wortschatz ${daten.kurs.sprache}` }),
    el("p", { textContent: `${plan.length} Wörter gelernt, davon ${plan.filter((x) => planStufe(x) >= 4).length} über Wochen behalten` + (eigeneVon(s).length ? `, dazu ${eigeneVon(s).length} eigene` : "") }),
    el("h3", { textContent: "Was dir schwerfällt" }),
    schwer.length ? el("ul", {}, ...schwer.map(([k, n]) => el("li", {}, el("span", { className: "breit" }, el("strong", { textContent: texte.get(k)[1] }), el("br"), texte.get(k)[0]), `${n}× falsch`)))
      : el("p", { textContent: "Noch nichts. Stark!" }),
    schwer.length ? knopf("🧩 In „Meine Lektion“ üben", meineLektion, "haupt") : null);
  window.scrollTo(0, 0);
}

// --- Meine Lektion: Fehler, schwierige und noch wacklige Wörter, aufgefüllt mit bekannten Sätzen ---
const MEINE_AUFGABEN = 12;
function meineLektion() {
  const s = lies();
  const fertig = daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id));
  const patzer = (l, w) => s.patzer[schluessel(l, w[0])] ?? 0;
  const schwer = fertig.flatMap((l) => l.woerter.filter((w) => patzer(l, w)).map((w) => [patzer(l, w), tippAufgabe(l)(w)])).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const wacklig = mische(geplant(s).filter((x) => x.l.id !== EIGENE)).sort((a, b) => a.stufe - b.stufe).map((x) => wahlAufgabe(x.l)(x.l.woerter[x.i]));
  const saetze = mische(fertig.flatMap((l) => l.saetze.map((satz) => [l, satz])));
  const hoeren = s.ton && kannSprechen() ? saetze.splice(0, 2).map(([l, satz]) => hoerAufgaben(l, l.woerter[0], satz)[1]) : [];
  const liste = [];
  const nimm = (aufgaben, bis) => {
    for (const a of aufgaben) if (liste.length < bis && !liste.some((x) => x.merke === a.merke)) liste.push(a);
  };
  nimm(mische(fehlerAufgaben(s)), 4);
  nimm(schwer, 7);
  nimm(wacklig, 9);
  nimm(saetze.map(([l, satz]) => satzAufgabe(l)(satz)), MEINE_AUFGABEN - hoeren.length);
  nimm(hoeren, MEINE_AUFGABEN);
  const heute = tagText(new Date());
  runde(liste, null, { bild: "🧩", punkte: s.meine.tag === heute ? 5 : 15, art: "meine", zusatz: { stand: (x) => (x.meine = { tag: heute, zahl: x.meine.zahl + 1 }) } });
}

// --- Königs-Challenge: schwere Prüfung über ein ganzes Kapitel mit drei Herzen, beliebig oft ---
const KOENIG_HERZEN = 3;
function koenigKnopf(kapitel, s) {
  const lektionen = daten.kurs.lektionen.filter((l) => l.kapitel === kapitel);
  const offen = lektionen.every((l) => s.fertig.includes(l.id));
  const da = s.koenig.includes(lektionen[0].id);
  const k = knopf(`${offen ? (da ? "✓ " : "") + "👑" : "🔒"} Königs-Challenge`, () => koenig(lektionen), "dialog koenig" + (da ? " fertig" : ""));
  k.disabled = !offen;
  return k;
}

function koenig(lektionen) {
  const id = lektionen[0].id; // Kapitelnamen gibt es in jeder Sprache, Kennungen nur einmal
  const da = lies().koenig.includes(id);
  const alle = (was, wie) => mische(lektionen.flatMap((l) => (l[was] ?? []).map(wie(l))));
  const luecken = alle("luecken", lueckenAufgabe).slice(0, 4);
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Königs-Challenge" }), el("span", { textContent: "👑" })),
    el("p", { textContent: `15 Aufgaben aus dem Kapitel „${lektionen[0].kapitel}“, fast nur Schreiben und Satzbau. Du hast ${KOENIG_HERZEN} Herzen und beliebig viele Versuche.` }),
    el("p", { textContent: da ? "Schon bestanden: 10 Punkte für die Wiederholung." : `Belohnung: 30 Punkte und ${GEMS.koenig} 💎` }),
    knopf("Los geht’s", () => runde(mische([...alle("woerter", tippAufgabe).slice(0, 8), ...luecken, ...alle("saetze", satzAufgabe).slice(0, 7 - luecken.length)]), null, {
      bild: "👑", punkte: da ? 10 : 30, art: "koenig", herzen: KOENIG_HERZEN, nochmal: () => koenig(lektionen),
      zusatz: { titel: "👑 Challenge bestanden!", gems: da ? 0 : GEMS.koenig, stand: (s) => { if (!s.koenig.includes(id)) s.koenig.push(id); } },
    }), "haupt"));
}

// --- Gems: nur im Spiel verdient, nicht käuflich ---
const GEMS = { runde: 1, ziel: 5, woche: 20, koenig: 15 };
const PREIS_SCHUTZ = 40;
const PREIS_DOPPELT = 20;
const DOPPELT_MINUTEN = 15;
const doppelt = (s) => s.doppeltBis > Date.now();

function gemsSeite() {
  const s = lies();
  const kaufe = (preis, wie) => () => {
    try {
      aendere((x) => {
        if (x.gems < preis) return;
        x.gems -= preis;
        wie(x);
      });
    } catch { /* nichts abgezogen */ }
    gemsSeite();
  };
  const schutz = knopf(`🧊 Serien-Schutz: ${PREIS_SCHUTZ} 💎`, kaufe(PREIS_SCHUTZ, (x) => x.schutz++), "lektion");
  schutz.disabled = s.gems < PREIS_SCHUTZ || s.schutz >= SCHUTZ_MAX;
  const punkte = knopf(`✨ ${DOPPELT_MINUTEN} Minuten doppelte Punkte: ${PREIS_DOPPELT} 💎`, kaufe(PREIS_DOPPELT, (x) => (x.doppeltBis = Date.now() + DOPPELT_MINUTEN * 60000)), "lektion");
  punkte.disabled = s.gems < PREIS_DOPPELT || doppelt(s);
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Gems" }), el("span", { textContent: `💎 ${s.gems}` })),
    el("h3", { textContent: "Eintauschen" }),
    schutz, el("p", { textContent: s.schutz >= SCHUTZ_MAX ? `Dein Vorrat ist voll (${SCHUTZ_MAX}).` : `Rettet deine Serie über einen verpassten Tag. Vorrat: ${s.schutz} von ${SCHUTZ_MAX}.` }),
    punkte, el("p", { textContent: doppelt(s) ? `Läuft noch ${Math.ceil((s.doppeltBis - Date.now()) / 60000)} Minuten.` : "Zählt für alles, was du in dieser Zeit abschließt. Die Zeit läuft sofort los." }),
    el("h3", { textContent: "So verdienst du Gems" }),
    el("ul", {}, ...[["Eine Runde mit mindestens 5 Punkten", GEMS.runde], ["Tagesziel erreicht", GEMS.ziel], ["Königs-Challenge zum ersten Mal bestanden", GEMS.koenig], ["Wochenaufgabe geschafft", GEMS.woche]]
      .map(([text, n]) => el("li", {}, el("span", { className: "breit", textContent: text }), `+${n} 💎`))),
    el("p", { textContent: "Gems gibt es nur fürs Lernen. Geld kosten sie nie." }));
}

// --- Sicherung: Fortschritt als Text auf ein anderes Gerät übertragen ---
const KENNUNG = "WORTFUNKE1:";
const alsCode = (s) => KENNUNG + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s))));

// Liest einen Sicherungstext. Übernimmt nur bekannte, gültige Angaben; sonst null.
function ausCode(text) {
  try {
    const rein = text.replace(/\s/g, "");
    const start = rein.indexOf(KENNUNG);
    if (start < 0) return null;
    const bytes = Uint8Array.from(atob(rein.slice(start + KENNUNG.length)), (c) => c.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(bytes));
    const zahl = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : 0);
    const texte = (x) => (Array.isArray(x) ? [...new Set(x.filter((t) => typeof t === "string"))] : []);
    const zahlen = (x, gut = () => true) => Object.fromEntries(Object.entries(x ?? {}).filter(([k, n]) => gut(k) && zahl(n) > 0));
    if (!Array.isArray(o.fertig) || !Array.isArray(o.tage)) return null;
    return {
      punkte: zahl(o.punkte), geuebt: zahl(o.geuebt), perfekt: zahl(o.perfekt), blitz: zahl(o.blitz), gesprochen: zahl(o.gesprochen), verben: zahl(o.verben), diktate: zahl(o.diktate),
      verlauf: zahlen(o.verlauf, (t) => /^\d{4}-\d{2}-\d{2}$/.test(t)), patzer: zahlen(o.patzer),
      antworten: [zahl(o.antworten?.[0]), zahl(o.antworten?.[1])], gems: zahl(o.gems), doppeltBis: Math.min(zahl(o.doppeltBis), Date.now() + DOPPELT_MINUTEN * 60000),
      koenig: texte(o.koenig), meine: { tag: String(o.meine?.tag ?? ""), zahl: zahl(o.meine?.zahl) },
      einstieg: Object.fromEntries(Object.keys(KURSE).filter((id) => [1, 2, 3].includes(o.einstieg?.[id])).map((id) => [id, o.einstieg[id]])),
      fertig: texte(o.fertig), dialoge: texte(o.dialoge), frei: texte(o.frei), geschichten: texte(o.geschichten), falsch: texte(o.falsch),
      eigene: Object.fromEntries(Object.keys(KURSE).filter((id) => Array.isArray(o.eigene?.[id])).map((id) => [id, o.eigene[id]
        .filter((w) => Array.isArray(w) && w.length === 3 && gueltigesWort(w[0]) && gueltigesWort(w[1]) && zahl(w[2]) > 0 && planStufe(w[2]) < ABSTAENDE.length)
        .slice(0, EIGENE_MAX)])),
      plan: Object.fromEntries(Object.entries(o.plan ?? {}).filter(([, x]) => Array.isArray(x) && x.every((n) => zahl(n) > 0 && planStufe(n) < ABSTAENDE.length))),
      tage: texte(o.tage).filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t)),
      ziel: ZIELE.includes(o.ziel) ? o.ziel : 20, ziele: zahl(o.ziele), schutz: Math.min(zahl(o.schutz), SCHUTZ_MAX),
      gerettet: texte(o.gerettet).filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t)),
      wochen: zahl(o.wochen), woche: { nr: zahl(o.woche?.nr), stand: zahl(o.woche?.stand), da: o.woche?.da === true },
      heute: { tag: String(o.heute?.tag ?? ""), punkte: zahl(o.heute?.punkte), da: o.heute?.da === true },
      sprache: Object.hasOwn(KURSE, o.sprache) ? o.sprache : "en",
    };
  } catch {
    return null;
  }
}

function sicherung() {
  const code = alsCode(lies());
  const feld = el("textarea", { value: code, readOnly: true, rows: 4, onfocus: () => feld.select() });
  feld.setAttribute("aria-label", "Dein Sicherungstext");
  const eingabe = el("textarea", { rows: 4, placeholder: "Sicherungstext hier einfügen" });
  const meldung = el("p");
  const kurz = (s) => `${s.punkte} Punkte und ${s.fertig.length} Lektionen`;
  const laden = knopf("Fortschritt übernehmen", () => {
    const neu = ausCode(eingabe.value);
    if (!neu) return meldung.replaceChildren("Das ist kein gültiger Sicherungstext. Bitte vollständig einfügen.");
    meldung.replaceChildren(`Die Sicherung enthält ${kurz(neu)}. Sie ersetzt den Stand auf diesem Gerät (${kurz(lies())}).`,
      knopf("Ja, ersetzen", () => {
        try {
          aendere((s) => Object.assign(s, neu));
        } catch {
          return meldung.replaceChildren("Speichern hat nicht geklappt.");
        }
        startSeite();
      }, "haupt"));
  });
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), el("h2", { textContent: "Sicherung" }), el("span", { textContent: "💾" })),
    el("p", { textContent: "Neues Handy? Kopiere diesen Text, schick ihn dir selbst und füge ihn auf dem neuen Gerät unten ein." }),
    feld, kopierKnopf(feld, "haupt"), el("h3", { textContent: "Sicherung einspielen" }), eingabe, laden, meldung);
}

function abzeichenSeite() {
  zeige(
    el("h2", { textContent: "Deine Abzeichen" }),
    el("ul", {}, ...abzeichen(lies()).map(ordenZeile)),
    knopf("Zurück", startSeite, "haupt"),
  );
}
const ordenZeile = (o) => el("li", { className: o.da ? "" : "fehlt" },
  el("span", { className: "bild", textContent: o.da ? o.bild : "🔒" }),
  el("span", {}, el("strong", { textContent: o.titel }), el("br"), o.text));

const schluessel = (l, de) => `${l.id}|${de}`;
const satzAufgabe = (l) => ([de, en]) => ({ art: "satz", frage: de, loesung: en, merke: schluessel(l, de) });
const tippAufgabe = (l) => ([de, en]) => ({ art: "tippen", frage: de, loesung: en, merke: schluessel(l, de) });
const wahlAufgabe = (l) => ([de, en]) => ({
  art: "wahl", frage: de, loesung: en, merke: schluessel(l, de),
  optionen: mische([en, ...mische(l.woerter.filter((w) => w[1] !== en)).slice(0, 2).map((w) => w[1])]),
});
// Lücke im Satz mit drei Möglichkeiten; die erste in der Kursdatei ist richtig.
const lueckenAufgabe = (l) => (x) => ({
  art: "luecke", frage: x.satz, de: x.de, luecke: x.optionen[0], optionen: mische(x.optionen),
  loesung: x.satz.replace("___", x.optionen[0]), warum: x.warum, merke: schluessel(l, x.satz),
});

// Gemerkte Fehler als Aufgaben; was es im Kurs nicht mehr gibt, fällt weg.
const fehlerAufgaben = (s) => daten.kurs.lektionen.flatMap((l) =>
  [...l.woerter.map(tippAufgabe(l)), ...l.saetze.map(satzAufgabe(l)), ...(l.luecken ?? []).map(lueckenAufgabe(l))]).filter((a) => s.falsch.includes(a.merke));

// Ein Wort verstehen und einen Satz nach Gehör legen.
const hoerAufgaben = (l, [wDe, wEn], [sDe, sEn]) => [
  {
    art: "hoerWahl", loesung: wEn, richtig: wDe, merke: schluessel(l, wDe), erklaerung: `${wEn} = ${wDe}`,
    optionen: mische([wDe, ...mische(l.woerter.filter((w) => w[0] !== wDe)).slice(0, 2).map((w) => w[0])]),
  },
  { art: "hoerSatz", loesung: sEn, merke: schluessel(l, sDe), erklaerung: `${sEn} = ${sDe}` },
];

// Eine Lektion: Auswahl, Paare, Satzbau und Tippen gemischt.
function baueAufgaben(l) {
  const woerter = mische(l.woerter);
  const saetze = mische(l.saetze);
  const gross = woerter.length >= 10; // dann kommt jedes Wort genau einmal in Auswahl, Tippen oder Paaren dran
  const n = gross ? 4 : 3;
  // Lektionen mit Lückensätzen üben vor allem die Regel, Wörter nur kurz.
  if (l.luecken) {
    const luecken = mische(l.luecken).map(lueckenAufgabe(l));
    return [
      { art: "paare", paare: woerter.slice(0, 4) },
      ...luecken.slice(0, 3),
      ...woerter.slice(4, 6).map(tippAufgabe(l)),
      ...luecken.slice(3),
      ...saetze.slice(0, 2).map(satzAufgabe(l)),
      ...(lies().ton && kannSprechen() ? hoerAufgaben(l, woerter[0], saetze.at(-1)) : []),
    ];
  }
  return [
    ...woerter.slice(0, n).map(wahlAufgabe(l)),
    { art: "paare", paare: gross ? woerter.slice(6, 10) : mische(l.woerter).slice(0, 4) },
    ...saetze.slice(0, (l.stufe ?? 1) + 1).map(satzAufgabe(l)),
    ...woerter.slice(n, n + 2).map(tippAufgabe(l)),
    ...(lies().ton && kannSprechen() ? hoerAufgaben(l, woerter[5] ?? woerter[0], saetze.at(-1)) : []),
  ];
}

const gleich = (a, b) => {
  const norm = (t) => ohneAkzente(t.toLowerCase()).replace(/[’‘`´]/g, "'").replace(/-/g, " ").replace(/[.,!?¿¡]/g, "").replace(/\s+/g, " ").trim();
  return norm(a) === norm(b);
};

const erreicht = () => new Set(abzeichen(lies()).filter((o) => o.da).map((o) => o.titel));

// Speichert das Ergebnis und zeigt es samt neuen Abzeichen. art: für die Wochenaufgabe. gelernt: zählt der Tag für die Serie?
function abschluss({ art, punkte: grund, hatte, titel, text, wie, gelernt = true, gems = 0 }) {
  const mal = doppelt(lies()) ? 2 : 1;
  const punkte = grund * mal;
  let neueGems = 0;
  let stand;
  let zielDa = false;
  let schutzNeu = false;
  let wocheNeu = false;
  let vorher = 0;
  try {
    stand = aendere((s) => {
      const heute = tagText(new Date());
      vorher = s.punkte;
      s.punkte += punkte;
      if (s.heute.tag !== heute) s.heute = { tag: heute, punkte: 0, da: false };
      s.heute.punkte += punkte;
      zielDa = !s.heute.da && s.heute.punkte >= s.ziel;
      if (zielDa) {
        s.heute.da = true;
        s.ziele++;
      }
      if (gelernt && !s.tage.includes(heute)) {
        rette(s); // falls die App über Tage offen war
        s.tage.push(heute);
        schutzNeu = serie(s) % 7 === 0 && s.schutz < SCHUTZ_MAX;
        if (schutzNeu) s.schutz++;
      }
      s.verlauf[heute] = (s.verlauf[heute] ?? 0) + punkte;
      for (const tag of Object.keys(s.verlauf).sort().slice(0, -VERLAUF_TAGE)) delete s.verlauf[tag];
      wocheNeu = zaehleWoche(s, gelernt ? art : "", punkte);
      neueGems = gems + (gelernt && grund >= 5 ? GEMS.runde : 0) + (zielDa ? GEMS.ziel : 0) + (wocheNeu ? GEMS.woche : 0);
      s.gems += neueGems;
      wie(s);
    });
  } catch {
    return zeige(el("p", { textContent: "Speichern hat nicht geklappt (privater Modus?)." }),
      knopf("Neu versuchen", () => abschluss({ art, punkte: grund, hatte, titel, text, wie, gelernt, gems }), "haupt"), knopf("Zur Übersicht", startSeite));
  }
  const neue = abzeichen(stand).filter((o) => o.da && !hatte.has(o.titel));
  zeige(el("h1", { textContent: titel }),
    el("p", { textContent: `+${punkte} Punkte${mal > 1 ? " (doppelt)" : ""}${neueGems ? ` · +${neueGems} 💎` : ""} · 🔥 ${tageWort(serie(stand))} in Folge` }),
    text ? el("p", { textContent: text }) : null,
    el("p", { textContent: zielDa ? "🎯 Tagesziel geschafft!" : stand.heute.da ? "" : `🎯 Heute ${stand.heute.punkte} von ${stand.ziel} Punkten` }),
    wocheNeu ? el("p", { textContent: `🎁 Wochenaufgabe geschafft! +${WOCHEN_BONUS} Bonuspunkte` }) : null,
    rang(stand.punkte) > rang(vorher) ? el("h3", { textContent: `Neuer Rang: ${RAENGE[rang(stand.punkte)][1]}` }) : null,
    schutzNeu ? el("p", { textContent: "🧊 Serien-Schutz verdient! Er rettet deine Serie über einen verpassten Tag." }) : null,
    neue.length ? el("h3", { textContent: "Neues Abzeichen!" }) : null,
    neue.length ? el("ul", {}, ...neue.map(ordenZeile)) : null,
    knopf("Weiter", startSeite, "haupt"));
}

const BLITZ_SEKUNDEN = 60;

// So viele Wörter wie möglich in 60 Sekunden, aus allen geschafften Lektionen.
function blitzrunde() {
  const s = lies();
  const hatte = erreicht();
  const woerter = daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id)).flatMap((l) => l.woerter);
  const schluss = Date.now() + BLITZ_SEKUNDEN * 1000;
  let stapel = [];
  let richtige = 0;
  const uhr = el("progress", { max: BLITZ_SEKUNDEN, value: BLITZ_SEKUNDEN });
  const zahl = el("span", { textContent: "⚡ 0" });
  const inhalt = el("section");
  zeige(el("header", {}, knopf("✕", startSeite, "klein"), uhr, zahl), inhalt);

  const takt = setInterval(() => {
    if (!uhr.isConnected) return clearInterval(takt); // abgebrochen
    uhr.value = (schluss - Date.now()) / 1000;
    if (Date.now() < schluss) return;
    clearInterval(takt);
    fertig();
  }, 200);

  function frage() {
    if (!stapel.length) stapel = mische(woerter);
    const [de, en] = stapel.pop();
    const andere = [...new Set(woerter.map((w) => w[1]))].filter((w) => w !== en);
    const knoepfe = mische([en, ...mische(andere).slice(0, 2)]).map((o) => knopf(o, (ev) => {
      const stimmt = o === en;
      if (stimmt) zahl.textContent = `⚡ ${++richtige}`;
      else ev.currentTarget.classList.add("daneben");
      knoepfe.find((b) => b.textContent === en).classList.add("treffer");
      knoepfe.forEach((b) => (b.disabled = true));
      setTimeout(frage, stimmt ? 200 : 1200); // bei Fehlern Zeit zum Lesen
    }));
    inhalt.replaceChildren(el("h2", { textContent: de }), ...knoepfe);
  }

  function fertig() {
    const rekord = richtige > s.blitz;
    abschluss({
      art: "blitz",
      punkte: Math.floor(richtige / 2),
      hatte,
      titel: `⚡ ${richtige} Richtige`,
      text: rekord ? "Neuer Rekord!" : `Dein Rekord: ${s.blitz}`,
      gelernt: richtige >= 10,
      wie: (x) => (x.blitz = Math.max(x.blitz, richtige)),
    });
  }

  frage();
}

const abfrage = (l) => runde(baueAufgaben(l), l);
// Neue Lektionen beginnen mit dem Kennenlernen, geschaffte direkt mit den Aufgaben.
const lektion = (l) => (lies().fertig.includes(l.id) ? abfrage(l) : kennenlernen(l));

// Stellt erst jedes Wort einzeln vor, dann alle Sätze der Lektion.
function kennenlernen(l, i = 0) {
  const schritte = l.woerter.length + 1;
  const kopf = el("header", {},
    knopf("✕", startSeite, "klein"),
    el("progress", { max: schritte, value: i }),
    el("span", { textContent: "👀" }));
  const zurueck = i ? knopf("Zurück", () => kennenlernen(l, i - 1)) : null;
  const direkt = knopf("Kenne ich schon, gleich zu den Aufgaben", () => abfrage(l), "leise");

  if (i < l.woerter.length) {
    const [de, en] = l.woerter[i];
    const weiter = knopf("Weiter", () => kennenlernen(l, i + 1), "haupt");
    zeige(kopf, el("h2", { textContent: "Neues Wort" }),
      el("div", { className: "karte" },
        el("strong", { textContent: en }),
        el("p", { textContent: de }),
        kannSprechen() ? knopf("🔊 Anhören", () => sprich(en)) : null,
        nachsprechen(en)),
      weiter, zurueck, direkt);
    weiter.focus();
    if (lies().ton) sprich(en);
    return;
  }
  zeige(kopf, el("h2", { textContent: "So benutzt du sie" }),
    l.tipp ? el("p", { className: "tipp", textContent: `💡 ${l.tipp}` }) : null,
    ...l.saetze.map(([de, en]) => el("div", { className: "karte klein-karte" },
      el("strong", { textContent: en }),
      el("p", { textContent: de }),
      kannSprechen() ? knopf("🔊 Anhören", () => sprich(en)) : null,
        nachsprechen(en))),
    knopf("Los geht’s", () => abfrage(l), "haupt"), zurueck);
  window.scrollTo(0, 0);
}

const uebung = () => runde(mische(fehlerAufgaben(lies())).slice(0, 8), null);

// Spielt Aufgaben durch. Ohne Lektion ist es eine Übung (Fehler oder Wiederholung): ohne Herzen.
// herzen: so viele Fehler beenden auch eine Runde ohne Lektion. nochmal: startet sie neu. zusatz: weitere Angaben für den Abschluss.
function runde(aufgaben, l, { bild = "🔁", punkte = 5, art = "fehler", herzen = Infinity, nochmal = null, zusatz = {} } = {}) {
  const leben = l && !lies().herzenAus ? daten.herzen : herzen;
  const gesamt = aufgaben.length;
  let geschafft = 0;
  let fehler = 0;
  const danebenGewesen = new Set();
  const hatte = erreicht();

  function naechste() {
    if (!aufgaben.length) return ende();
    const a = aufgaben[0];
    const kopf = el("header", {},
      knopf("✕", startSeite, "klein"),
      el("progress", { max: gesamt, value: geschafft }),
      el("span", { textContent: leben < Infinity ? `❤️ ${leben - fehler}` : l ? "♾️" : bild }));
    ({ wahl, luecke, paare, satz, tippen, hoerWahl, hoerSatz, diktatSatz })[a.art](a, kopf);
  }

  // Zeigt das Ergebnis; falsche Aufgaben kommen am Ende noch einmal.
  function werte(richtig, loesung, inhalt, hinweis = "") {
    const a = aufgaben.shift();
    if (richtig) geschafft++;
    else {
      fehler++;
      aufgaben.push(a);
      danebenGewesen.add(a.merke);
    }
    zaehleAntwort(a, richtig, l);
    if (a.plan) merkePlan(a.plan, richtig);
    a.plan = null; // Wiederkehrende Aufgaben derselben Runde zählen nicht mehr
    merkeErgebnis(a, richtig);
    inhalt.querySelectorAll("button, input").forEach((e) => (e.disabled = true));
    const weiter = knopf("Weiter", () => (fehler >= leben ? verloren() : naechste()), "haupt");
    inhalt.append(el("div", { className: richtig ? "richtig" : "falsch" },
      el("p", { textContent: (richtig ? "Richtig! " : "Leider falsch. Richtig: ") + (a.erklaerung ?? (richtig ? hinweis : loesung)) }),
      a.warum ? el("p", { textContent: `💡 ${a.warum}` }) : null,
      loesung && kannSprechen() ? knopf(`🔊 ${loesung}`, () => sprich(loesung)) : null,
      loesung ? nachsprechen(loesung) : null, weiter));
    weiter.focus();
    if (loesung && lies().ton) sprich(loesung);
  }

  // Falsches kommt auf die Übungsliste. Herunter kommt es nur, wenn es
  // in der Übung gleich beim ersten Mal stimmt.
  function merkeErgebnis(a, richtig) {
    if (!a.merke || (richtig && (l || danebenGewesen.has(a.merke)))) return;
    try {
      aendere((s) => {
        const vorher = s.falsch.length;
        s.falsch = s.falsch.filter((m) => m !== a.merke);
        if (!richtig) s.falsch.push(a.merke);
        else if (s.falsch.length < vorher) s.geuebt++;
      });
    } catch { /* ohne Speicher geht es ohne Übungsliste weiter */ }
  }

  function wahl(a, kopf) {
    const inhalt = el("section");
    inhalt.append(el("h2", { textContent: a.titel ?? `Was heißt „${a.frage}“?` }),
      ...a.optionen.map((o) => knopf(o, () => werte(o === a.loesung, a.loesung, inhalt))));
    zeige(kopf, inhalt);
  }

  function luecke(a, kopf) {
    const inhalt = el("section");
    inhalt.append(el("h2", { textContent: "Was passt in die Lücke?" }),
      el("p", { className: "lueckensatz", textContent: a.frage }), el("p", { textContent: `(${a.de})` }),
      ...a.optionen.map((o) => knopf(o, () => werte(o === a.luecke, a.loesung, inhalt))));
    zeige(kopf, inhalt);
  }

  function tippen(a, kopf) {
    const inhalt = el("section");
    const pruefe = () => {
      const richtig = gleich(feld.value, a.loesung);
      // Fehlende Akzente zählen nicht als Fehler, werden aber gezeigt.
      const akzente = richtig && feld.value.trim().toLowerCase().normalize() !== a.loesung.toLowerCase() && ohneAkzente(a.loesung) !== a.loesung;
      werte(richtig, a.loesung, inhalt, akzente ? `Achte auf die Schreibweise: ${a.loesung}` : "");
    };
    const feld = el("input", { placeholder: `auf ${daten.kurs.sprache}`, autocomplete: "off", autocapitalize: "off", spellcheck: false });
    inhalt.append(el("h2", { textContent: a.titel ?? `Schreibe „${a.frage}“ auf ${daten.kurs.sprache}` }),
      el("form", { onsubmit: (ev) => { ev.preventDefault(); if (feld.value.trim() && !feld.disabled) pruefe(); } },
        feld, el("button", { textContent: "Prüfen", className: "haupt" })));
    zeige(kopf, inhalt);
    feld.focus();
  }

  // Kopf einer Höraufgabe: spielt sofort ab. Wer gerade nichts hört, überspringt ohne Nachteil.
  function hoerKopf(a, titel) {
    sprich(a.loesung);
    return [
      el("h2", { textContent: titel }),
      knopf("🔊 Noch einmal hören", () => sprich(a.loesung), "haupt"),
      knopf("Kann gerade nichts hören", () => {
        for (let i = aufgaben.length - 1; i >= 0; i--) {
          if (aufgaben[i].art.startsWith("hoer")) {
            aufgaben.splice(i, 1);
            geschafft++;
          }
        }
        naechste();
      }, "leise"),
    ];
  }

  function hoerWahl(a, kopf) {
    const inhalt = el("section");
    inhalt.append(...hoerKopf(a, "Was hörst du?"),
      ...a.optionen.map((o) => knopf(o, () => werte(o === a.richtig, a.loesung, inhalt))));
    zeige(kopf, inhalt);
  }

  function diktatSatz(a, kopf) {
    const inhalt = el("section");
    const feld = el("input", { placeholder: "Was hörst du?", autocomplete: "off", autocapitalize: "off", spellcheck: false });
    const pruefe = () => {
      const form = (t) => hoerForm(t, false); // Ziffern und Kurzformen sind auch richtig
      const richtig = gleich(feld.value, a.loesung) || form(feld.value).join(" ") === form(a.loesung).join(" ");
      const da = form(feld.value);
      const fehlt = a.loesung.split(/\s+/).filter((w) => form(w).some((x) => !da.includes(x)));
      a.warum = richtig ? "" : fehlt.length ? `Achte auf: ${fehlt.join(" · ")}` : "Achte auf die Reihenfolge und auf überzählige Wörter.";
      werte(richtig, a.loesung, inhalt);
    };
    sprich(a.loesung);
    inhalt.append(el("h2", { textContent: "Schreibe, was du hörst" }),
      knopf("🔊 Noch einmal hören", () => sprich(a.loesung), "haupt"),
      knopf("🐢 Langsam", () => liesVor([a.loesung], 0.55)),
      el("form", { onsubmit: (ev) => { ev.preventDefault(); if (feld.value.trim() && !feld.disabled) pruefe(); } },
        feld, el("button", { textContent: "Prüfen", className: "haupt" })));
    zeige(kopf, inhalt);
    feld.focus();
  }

  const satz = (a, kopf) => satzbau(a, kopf, [el("h2", { textContent: `Übersetze: „${a.frage}“` })]);
  const hoerSatz = (a, kopf) => satzbau(a, kopf, hoerKopf(a, "Lege den Satz, den du hörst"));

  function satzbau(a, kopf, oben) {
    const inhalt = el("section");
    const { ablage, vorrat, antwortText } = bausteine(a.loesung);
    const pruefen = knopf("Prüfen", () => {
      const antwort = antwortText();
      if (!antwort) return;
      werte(gleich(antwort, a.loesung), a.loesung, inhalt);
    }, "haupt");
    inhalt.append(...oben, ablage, vorrat, pruefen);
    zeige(kopf, inhalt);
  }

  function paare(a, kopf) {
    const inhalt = el("section");
    let gewaehlt = null;
    let offen = a.paare.length;
    const feld = (text, paar, seite) => {
      const b = knopf(text, () => {
        if (seite === "en" && lies().ton) sprich(text);
        if (!gewaehlt || gewaehlt.seite === seite) {
          gewaehlt?.b.classList.remove("aktiv");
          gewaehlt = { b, paar, seite };
          b.classList.add("aktiv");
          return;
        }
        const stimmt = gewaehlt.paar === paar;
        gewaehlt.b.classList.remove("aktiv");
        if (stimmt) {
          gewaehlt.b.disabled = b.disabled = true;
          if (--offen === 0) werte(true, "", inhalt);
        } else {
          // Ein falsches Paar wackelt nur; Herzen kostet es nicht.
          b.classList.add("wackel");
          setTimeout(() => b.classList.remove("wackel"), 400);
        }
        gewaehlt = null;
      });
      return b;
    };
    const links = mische(a.paare.map((p, i) => [p[0], i])).map(([t, i]) => feld(t, i, "de"));
    const rechts = mische(a.paare.map((p, i) => [p[1], i])).map(([t, i]) => feld(t, i, "en"));
    inhalt.append(el("h2", { textContent: "Finde die Paare" }),
      el("div", { className: "paare" }, el("div", {}, ...links), el("div", {}, ...rechts)));
    zeige(kopf, inhalt);
  }

  function ende() {
    abschluss({
      art: l ? "lektion" : art,
      punkte: l ? Math.max(10, 10 + daten.herzen - fehler) : punkte,
      hatte,
      titel: zusatz.titel ?? "🎉 Geschafft!",
      text: l && fehler ? "Deine Fehler findest du auf der Startseite unter „Fehler üben“." : "",
      wie: (s) => {
        if (l && !s.fertig.includes(l.id)) s.fertig.push(l.id);
        if (l && !fehler) s.perfekt++;
        if (art === "verben") s.verben++;
        if (art === "diktat") s.diktate++;
        if (l) s.plan[l.id] ??= l.woerter.map(() => planEintrag(0, tagNr() + 1));
        zusatz.stand?.(s);
      },
      gems: zusatz.gems,
    });
  }

  function verloren() {
    zeige(el("h1", { textContent: "💔 Keine Herzen mehr" }),
      knopf("Noch einmal", nochmal ?? (() => abfrage(l)), "haupt"),
      l ? knopf("👀 Wörter ansehen", () => kennenlernen(l)) : null, knopf("Zur Übersicht", startSeite));
  }

  naechste();
}

startSeite();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

// Eine App, die lange im Hintergrund lag, lädt neu und holt so die neueste Version.
// Nur auf der Startseite, damit keine Lektion verloren geht.
let versteckt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) versteckt = Date.now();
  else if (versteckt && Date.now() - versteckt > 10 * 60 * 1000 && app.querySelector(".lektion")) location.reload();
});
