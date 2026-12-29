"use strict";

const app = document.getElementById("app");
let daten = null; // Kurs, Herzen und Stand
const HERZEN = 5;
const SCHLUESSEL = "wortfunke";

// Baut ein Element. Texte werden nie als HTML eingesetzt.
function el(tag, eigenschaften = {}, ...kinder) {
  const e = Object.assign(document.createElement(tag), eigenschaften);
  e.append(...kinder.filter((k) => k !== null));
  return e;
}
const knopf = (text, onclick, klasse = "") => el("button", { type: "button", textContent: text, onclick, className: klasse });
const zeige = (...kinder) => app.replaceChildren(...kinder.filter((k) => k !== null));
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
  try {
    const s = JSON.parse(localStorage.getItem(SCHLUESSEL));
    if (s && Array.isArray(s.fertig) && Array.isArray(s.tage)) return s;
  } catch { /* kaputt oder gesperrt: neu anfangen */ }
  return { punkte: 0, fertig: [], tage: [] };
}

// Datum in der Ortszeit, z. B. 2026-03-10.
const tagText = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

// Tage in Folge; zählt auch, wenn heute noch nicht gelernt wurde.
function serie(tage) {
  const d = new Date();
  if (!tage.includes(tagText(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (tage.includes(tagText(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function speichere(lektionId, punkte) {
  const s = lies();
  const heute = tagText(new Date());
  s.punkte += punkte;
  if (!s.fertig.includes(lektionId)) s.fertig.push(lektionId);
  if (!s.tage.includes(heute)) s.tage.push(heute);
  localStorage.setItem(SCHLUESSEL, JSON.stringify(s));
  return s;
}

async function startSeite() {
  if (!daten) {
    try {
      const antwort = await fetch("kurs.json");
      if (!antwort.ok) throw new Error();
      daten = { kurs: await antwort.json(), herzen: HERZEN };
    } catch {
      return zeige(el("p", { textContent: "Lektionen konnten nicht geladen werden." }), knopf("Neu versuchen", startSeite));
    }
  }
  const s = lies();
  const heute = s.tage.includes(tagText(new Date()));
  const lektionen = daten.kurs.lektionen.flatMap((l, i) => {
    const vorher = daten.kurs.lektionen[i - 1];
    const fertig = s.fertig.includes(l.id);
    // Schon Geschafftes bleibt offen, auch wenn davor neue Lektionen dazukommen.
    const offen = fertig || !vorher || s.fertig.includes(vorher.id);
    const b = knopf((fertig ? "✓ " : offen ? "▶ " : "🔒 ") + l.titel, () => lektion(l), "lektion" + (fertig ? " fertig" : ""));
    b.disabled = !offen;
    return l.kapitel && l.kapitel !== vorher?.kapitel ? [el("h3", { textContent: l.kapitel }), b] : [b];
  });
  zeige(
    el("header", {},
      el("span", { textContent: `🔥 ${serie(s.tage)}`, title: "Tage in Folge" }),
      el("span", { textContent: `⭐ ${s.punkte}`, title: "Punkte" })),
    el("h1", { textContent: "Wortfunke" }),
    el("h2", { textContent: daten.kurs.sprache }),
    el("p", { textContent: `${daten.kurs.lektionen.filter((l) => s.fertig.includes(l.id)).length} von ${daten.kurs.lektionen.length} Lektionen geschafft` }),
    el("p", { textContent: heute ? "Heute schon gelernt. Stark!" : "Heute fehlt noch eine Lektion." }),
    ...lektionen,
  );
}

// Eine Lektion: Auswahl, Paare, Satzbau und Tippen gemischt.
function baueAufgaben(l) {
  const woerter = mische(l.woerter);
  const saetze = mische(l.saetze);
  return [
    ...woerter.slice(0, 3).map(([de, en]) => ({
      art: "wahl", frage: de, loesung: en,
      optionen: mische([en, ...mische(l.woerter.filter((w) => w[1] !== en)).slice(0, 2).map((w) => w[1])]),
    })),
    { art: "paare", paare: mische(l.woerter).slice(0, 4) },
    ...saetze.slice(0, 2).map(([de, en]) => ({ art: "satz", frage: de, loesung: en })),
    ...woerter.slice(3, 5).map(([de, en]) => ({ art: "tippen", frage: de, loesung: en })),
  ];
}

const gleich = (a, b) => {
  const norm = (t) => t.toLowerCase().replace(/[.,!?]/g, "").replace(/\s+/g, " ").trim();
  return norm(a) === norm(b);
};

function lektion(l) {
  const aufgaben = baueAufgaben(l);
  const gesamt = aufgaben.length;
  let geschafft = 0;
  let fehler = 0;

  function naechste() {
    if (!aufgaben.length) return ende();
    const a = aufgaben[0];
    const kopf = el("header", {},
      knopf("✕", startSeite, "klein"),
      el("progress", { max: gesamt, value: geschafft }),
      el("span", { textContent: `❤️ ${daten.herzen - fehler}` }));
    ({ wahl, paare, satz, tippen })[a.art](a, kopf);
  }

  // Zeigt das Ergebnis; falsche Aufgaben kommen am Ende noch einmal.
  function werte(richtig, loesung, inhalt) {
    const a = aufgaben.shift();
    if (richtig) geschafft++;
    else {
      fehler++;
      aufgaben.push(a);
    }
    inhalt.querySelectorAll("button, input").forEach((e) => (e.disabled = true));
    const weiter = knopf("Weiter", () => (fehler >= daten.herzen ? verloren() : naechste()), "haupt");
    inhalt.append(el("div", { className: richtig ? "richtig" : "falsch" },
      el("p", { textContent: richtig ? "Richtig!" : `Leider falsch. Richtig: ${loesung}` }), weiter));
    weiter.focus();
  }

  function wahl(a, kopf) {
    const inhalt = el("section");
    inhalt.append(el("h2", { textContent: `Was heißt „${a.frage}“?` }),
      ...a.optionen.map((o) => knopf(o, () => werte(o === a.loesung, a.loesung, inhalt))));
    zeige(kopf, inhalt);
  }

  function tippen(a, kopf) {
    const inhalt = el("section");
    const feld = el("input", { placeholder: "auf Englisch", autocomplete: "off", autocapitalize: "off", spellcheck: false });
    inhalt.append(el("h2", { textContent: `Schreibe „${a.frage}“ auf Englisch` }),
      el("form", { onsubmit: (ev) => { ev.preventDefault(); if (feld.value.trim() && !feld.disabled) werte(gleich(feld.value, a.loesung), a.loesung, inhalt); } },
        feld, el("button", { textContent: "Prüfen", className: "haupt" })));
    zeige(kopf, inhalt);
    feld.focus();
  }

  function satz(a, kopf) {
    const inhalt = el("section");
    const ablage = el("div", { className: "ablage" });
    const vorrat = el("div", { className: "vorrat" });
    for (const wort of mische(a.loesung.split(" "))) {
      const b = knopf(wort, () => (b.parentNode === vorrat ? ablage : vorrat).append(b), "wort");
      vorrat.append(b);
    }
    const pruefen = knopf("Prüfen", () => {
      if (!ablage.children.length) return;
      const antwort = [...ablage.children].map((b) => b.textContent).join(" ");
      werte(gleich(antwort, a.loesung), a.loesung, inhalt);
    }, "haupt");
    inhalt.append(el("h2", { textContent: `Übersetze: „${a.frage}“` }), ablage, vorrat, pruefen);
    zeige(kopf, inhalt);
  }

  function paare(a, kopf) {
    const inhalt = el("section");
    let gewaehlt = null;
    let offen = a.paare.length;
    const feld = (text, paar, seite) => {
      const b = knopf(text, () => {
        if (!gewaehlt || gewaehlt.seite === seite) {
          gewaehlt?.b.classList.remove("aktiv");
          gewaehlt = { b, paar, seite };
          b.classList.add("aktiv");
          return;
        }
        const passt = gewaehlt.paar === paar;
        gewaehlt.b.classList.remove("aktiv");
        if (passt) {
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
    const punkte = 10 + daten.herzen - fehler;
    let stand;
    try {
      stand = speichere(l.id, punkte);
    } catch {
      return zeige(el("p", { textContent: "Speichern hat nicht geklappt (privater Modus?)." }), knopf("Neu versuchen", ende, "haupt"));
    }
    zeige(el("h1", { textContent: "🎉 Geschafft!" }),
      el("p", { textContent: `+${punkte} Punkte · 🔥 ${serie(stand.tage)} in Folge` }),
      knopf("Weiter", startSeite, "haupt"));
  }

  function verloren() {
    zeige(el("h1", { textContent: "💔 Keine Herzen mehr" }),
      knopf("Noch einmal", () => lektion(l), "haupt"), knopf("Zur Übersicht", startSeite));
  }

  naechste();
}

startSeite();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
