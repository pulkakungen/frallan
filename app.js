"use strict";

/* =========================================================
   FRALLAN – kawaii uppgifts-app med kiwifågel & räv
   Målgrupp: Olle, snart 7 år, läser inte så bra än.
   Därför: max tre korta ord per text, inga bisatser, stora
   emoji och en högtalarknapp som läser upp uppgiften.
   ========================================================= */

const APP_VERSION = "v38 (22 dec, skor i inre hallen)";

const DEMO_MODE = new URLSearchParams(location.search).get("demo") === "1";
const STORAGE_KEY = DEMO_MODE ? "frallan_demo_state_v1" : "frallan_state_v1";

// Registrerar service workern och tar emot nya versioner direkt. Utan det
// kunde en telefon bli kvar på en gammal version hur länge som helst: den
// installerade appen stängs sällan helt, och först då byttes den ut.
async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    // updateViaCache: "none" gör att sw.js alltid hämtas från nätet. Utan det
    // får webbläsaren servera en sparad kopia i upp till tio minuter, och då
    // upptäcks ingen ny version fast den ligger ute.
    const reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });

    // Den nya workern hoppar över kön, så när den tar över laddar vi om en
    // gång och är då på senaste versionen.
    let laddarOm = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (laddarOm) return;
      laddarOm = true;
      location.reload();
    });

    reg.update().catch(() => {});
    // och leta efter nya versioner varje gång appen kommer fram igen
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) reg.update().catch(() => {});
    });
    return reg;
  } catch (e) {
    return null;
  }
}


/* ---------------------------------------------------------
   Djuren
   --------------------------------------------------------- */
// Maten följer djuret: kiwifågeln äter larver, räven äter möss.
const PETS = {
  kiwi: {
    label: "Kiwi",
    foodEmoji: "🐛",
    foodWord: "larv",
    names: ["Kiwi", "Nappe", "Pippi"],
    hungryBubbles: ["Jag vill ha en larv 🐛", "Larv, tack! 🥺"],
    foodMessages: ["Mums! 🐛", "Gott! 😋", "Tack! 💚"]
  },
  fox: {
    label: "Räv",
    foodEmoji: "🐭",
    foodWord: "mus",
    names: ["Rufus", "Luring", "Svansen"],
    hungryBubbles: ["Jag vill ha en mus 🐭", "Mus, tack! 🥺"],
    foodMessages: ["Mums! 🐭", "Gott! 😋", "Tack! 🧡"]
  }
};

function petCfg() {
  return PETS[state.petType] || PETS.kiwi;
}

/* ---------------------------------------------------------
   Uppgifter
   --------------------------------------------------------- */
// days: veckodagar (0=söndag ... 6=lördag). Ingen lista = varje dag.
const DAG_MAN = 1, DAG_TIS = 2, DAG_ONS = 3, DAG_TORS = 4, DAG_FRE = 5, DAG_LOR = 6, DAG_SON = 0;
const VARDAGAR = [DAG_MAN, DAG_TIS, DAG_ONS, DAG_TORS, DAG_FRE];
const ALLA_DAGAR = [DAG_SON, DAG_MAN, DAG_TIS, DAG_ONS, DAG_TORS, DAG_FRE, DAG_LOR];

// Läsbarare än att räkna upp sex veckodagar för hand.
function utom(...dagar) {
  return ALLA_DAGAR.filter((d) => !dagar.includes(d));
}

// Höstlovsveckan: måndag 26 oktober till söndag 1 november 2026. Olle går på
// fritids i stället för skolan, så några uppgifter ser annorlunda ut just den
// veckan. Fönstret är satt med datum, så vanliga veckan kommer tillbaka av sig
// själv på måndagen den 2 november utan att något behöver ändras.
const LOVVECKA = { fran: "2026-10-26", till: "2026-11-01" };

// Jullovet. Allt som rör skolan är avstängt till och med den 10 januari,
// skolan börjar den 11:e.
const JULLOV = { fran: "2026-12-22", till: "2027-01-10" };

// Frukt packas bara de dagar han faktiskt går till fritids.
const LOVVECKA_UTOM_FRITIDSDAGAR = {
  fran: LOVVECKA.fran,
  till: LOVVECKA.till,
  days: [DAG_MAN, DAG_FRE]
};

const TASK_SECTIONS = [
  {
    id: "morgon",
    emoji: "🌅",
    title: "Morgon",
    tasks: [
      { id: "vakna", emoji: "☀️", text: "Vakna" },
      { id: "klader", emoji: "👕", text: "Ta på kläder" },
      { id: "frukost", emoji: "🥣", text: "Ät frukost" },
      { id: "plocka-frukost", emoji: "🧽", text: "Plocka undan frukosten" },
      { id: "diskmaskin", emoji: "🫧", text: "Töm diskmaskinen" },
      { id: "tander-morgon", emoji: "🪥", text: "Borsta tänder" },
      { id: "frukt", emoji: "🍎", text: "Packa frukt", days: utom(DAG_LOR, DAG_SON), dolj: [LOVVECKA_UTOM_FRITIDSDAGAR, JULLOV] },
      { id: "gympa", emoji: "🩳", text: "Ta med gympakläder", days: [DAG_TIS, DAG_TORS], dolj: [LOVVECKA, JULLOV] },
      { id: "vaska", emoji: "🎒", text: "Ta väskan", days: VARDAGAR, dolj: JULLOV },
      { id: "skolan", emoji: "🏫", text: "Gå till skolan", days: VARDAGAR, dolj: [LOVVECKA, JULLOV] },
      { id: "fritids", emoji: "🧒", text: "Gå till fritids", days: [DAG_TIS, DAG_ONS, DAG_TORS], bara: LOVVECKA }
    ]
  },
  {
    id: "eftermiddag",
    emoji: "🌤️",
    title: "Eftermiddag",
    tasks: [
      { id: "gaby", emoji: "🧸", text: "Gullisar och Gaby" },
      { id: "lego", emoji: "🧱", text: "Ta undan lego" },
      { id: "magneter", emoji: "🧲", text: "Ta undan magneter" },
      { id: "bilar", emoji: "🚗", text: "Ta undan bilarna" },
      { id: "tvatt", emoji: "🧺", text: "Tvätt i korgen" },
      { id: "besticken", emoji: "🍴", text: "Töm besticken" },
      { id: "duka", emoji: "🍽️", text: "Duka" },
      { id: "duka-undan", emoji: "🧽", text: "Duka undan" },
      { id: "laslaxa", emoji: "📖", text: "Gör läsläxan", days: utom(DAG_FRE, DAG_LOR, DAG_SON), dolj: JULLOV },
      { id: "lasbingo", emoji: "🎯", text: "Läsbingo" },
      { id: "skrivbord", emoji: "🧹", text: "Städa skrivbordet", days: [DAG_LOR] },
      { id: "lordagsgodis", emoji: "🍬", text: "Handla lördagsgodis", days: [DAG_LOR] }
    ]
  },
  {
    // Tom från början. Hit hamnar engångsuppgifterna från föräldrapanelen,
    // och sektionen visas bara de dagar det faktiskt ligger något i den.
    id: "hemma",
    emoji: "🏠",
    title: "Hemma",
    tasks: []
  },
  {
    id: "kvall",
    emoji: "🌙",
    title: "Kväll",
    tasks: [
      { id: "duscha", emoji: "🚿", text: "Duscha", days: [DAG_ONS, DAG_FRE] },
      { id: "tander-kvall", emoji: "🪥", text: "Borsta tänder" },
      { id: "packa-vaska", emoji: "🎒", text: "Packa skolväskan", days: utom(DAG_FRE, DAG_LOR), dolj: [LOVVECKA, JULLOV] },
      { id: "saga", emoji: "📚", text: "Läs en saga" },
      { id: "sova", emoji: "😴", text: "Sova gott" }
    ]
  },
  {
    // Tillfälligt, se isJulstadActive - försvinner av sig själv efter julafton.
    // Delas med Sassas och Emils appar via Sassibrass worker, se JULSTAD_WORKER_URL.
    // Rum med uppgifter i en bestämd ordning: rooms styr lås/nedräknare,
    // tasks är den platta listan (alla rum ihop) som resten av appen
    // redan förstår sig på.
    id: "julstad",
    emoji: "🎄",
    title: "Julstäd",
    rooms: [
      {
        id: "vardagsrummet",
        title: "Vardagsrummet",
        emoji: "🛋️",
        tasks: [
          { id: "jul-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-damma", emoji: "🕸️", text: "Damma, från taket och neråt" },
          { id: "jul-torka-ytor", emoji: "🧽", text: "Dammtorka och torka ytor" },
          { id: "jul-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-moppa", emoji: "🪣", text: "Moppa golvet" },
          { id: "jul-piffa", emoji: "🛋️", text: "Piffa (vik filtar, fluffa kuddar)" },
          { id: "jul-pynta", emoji: "🎄", text: "Pynta" }
        ]
      },
      {
        id: "rosa-rummet",
        title: "Rosa rummet",
        emoji: "🌸",
        tasks: [
          { id: "jul-rosa-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-rosa-damma", emoji: "🕸️", text: "Damma, från taket och neråt" },
          { id: "jul-rosa-bokhyllor", emoji: "📚", text: "Damma och ställ i ordning bokhyllorna" },
          { id: "jul-rosa-torka-ytor", emoji: "🧽", text: "Dammtorka och torka ytor" },
          { id: "jul-rosa-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-rosa-moppa", emoji: "🪣", text: "Moppa golvet" },
          { id: "jul-rosa-piffa", emoji: "🛋️", text: "Piffa (vik filtar, fluffa kuddar)" },
          { id: "jul-rosa-pynta", emoji: "🎄", text: "Pynta" }
        ]
      },
      {
        id: "badrummet",
        title: "Badrummet",
        emoji: "🚿",
        tasks: [
          { id: "jul-bad-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-bad-damma", emoji: "🕸️", text: "Damma" },
          { id: "jul-bad-silar", emoji: "🕳️", text: "Tömma silar" },
          { id: "jul-bad-matta-ut", emoji: "📤", text: "Ta ut mattan" },
          { id: "jul-bad-golv", emoji: "🧹", text: "Töm golvet" },
          { id: "jul-bad-spegel", emoji: "🪞", text: "Putsa spegel och duschdörr" },
          { id: "jul-bad-toalett", emoji: "🚽", text: "Toalett" },
          { id: "jul-bad-handfat", emoji: "🚰", text: "Handfat" },
          { id: "jul-bad-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-bad-moppa", emoji: "🪣", text: "Moppa" },
          { id: "jul-bad-pynta", emoji: "🎄", text: "Pynta" },
          { id: "jul-bad-tillbaka", emoji: "📥", text: "Tillbaka med saker och mattan" }
        ]
      },
      {
        id: "ytterhallen",
        title: "Ytterhallen",
        emoji: "🥾",
        tasks: [
          { id: "jul-ytter-ut", emoji: "👟", text: "Allt ut (utomhus)" },
          { id: "jul-ytter-damma", emoji: "🕸️", text: "Damma" },
          { id: "jul-ytter-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-ytter-moppa", emoji: "🪣", text: "Moppa" },
          { id: "jul-ytter-skor", emoji: "👞", text: "Skor och jackor i ordning" }
        ]
      },
      {
        id: "inre-hallen",
        title: "Inre hallen",
        emoji: "🚪",
        tasks: [
          { id: "jul-inre-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-inre-damma", emoji: "🕸️", text: "Damma" },
          { id: "jul-inre-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-inre-moppa", emoji: "🪣", text: "Moppa" },
          { id: "jul-inre-skor", emoji: "👞", text: "Ställ skorna i ordning" }
        ]
      },
      {
        id: "trappan",
        title: "Trappan upp till andra våningen",
        emoji: "🪜",
        tasks: [
          { id: "jul-trappa-damma", emoji: "🕸️", text: "Damma" },
          { id: "jul-trappa-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-trappa-moppa", emoji: "🪣", text: "Moppa" }
        ]
      },
      {
        id: "koket",
        title: "Köket",
        emoji: "🍽️",
        tasks: [
          { id: "jul-kok-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-kok-skap", emoji: "🚪", text: "Torka alla skåp" },
          { id: "jul-kok-kakel", emoji: "🧽", text: "Torka kakel och bänkar" },
          { id: "jul-kok-dammsuga", emoji: "🧹", text: "Dammsug" },
          { id: "jul-kok-moppa", emoji: "🪣", text: "Moppa" },
          { id: "jul-kok-pynta", emoji: "🎄", text: "Pynta" }
        ]
      },
      {
        id: "badrummet-uppe",
        title: "Badrummet där uppe",
        emoji: "🛁",
        tasks: [
          { id: "jul-baduppe-matta", emoji: "📤", text: "Ta ut mattan" },
          { id: "jul-baduppe-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-baduppe-handfat", emoji: "🚰", text: "Handfat" },
          { id: "jul-baduppe-spegel", emoji: "🪞", text: "Spegel" },
          { id: "jul-baduppe-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-baduppe-moppa", emoji: "🪣", text: "Moppa" }
        ]
      },
      {
        // Tänds inte förrän sent på kvällen, se visibleFrom.
        id: "sassas-rum",
        title: "Sassas rum",
        emoji: "🛏️",
        visibleFrom: new Date(2026, 11, 22, 18, 0, 0),
        tasks: [
          { id: "jul-sassa-plocka", emoji: "🧺", text: "Plocka undan" },
          { id: "jul-sassa-damma", emoji: "🕸️", text: "Damma" },
          { id: "jul-sassa-dammsuga", emoji: "🧹", text: "Dammsuga" },
          { id: "jul-sassa-moppa", emoji: "🪣", text: "Moppa" }
        ]
      }
    ],
    get tasks() {
      return this.rooms.filter((r) => !r.visibleFrom || new Date() >= r.visibleFrom).flatMap((r) => r.tasks);
    }
  }
];

// Julstäd delat mellan Sassas, Olles och Emils appar: 22-24 dec, julafton
// kl 17. Samma uträkning i alla tre, se Sassibrass app.js för originalet.
function isJulstadActive(date = new Date()) {
  const start = new Date(2026, 11, 22, 0, 0, 0);
  const end = new Date(2026, 11, 24, 17, 0, 0);
  return date >= start && date <= end;
}

function dayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 1);
  return Math.floor((date - start) / 86400000) + 1;
}

function datumStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Ett fönster är { fran, till } med datum i båda ändar inräknade, och kan ha
// days om det bara ska gälla vissa veckodagar inom fönstret.
function inomFonster(fonster, date) {
  const d = datumStr(date);
  if (d < fonster.fran || d > fonster.till) return false;
  if (fonster.days && !fonster.days.includes(date.getDay())) return false;
  return true;
}

// task.days: bara vissa veckodagar. task.parity: "even"/"odd" ger varannan dag.
// task.dolj: göms inom ett datumfönster. task.bara: finns bara inom ett.
function isTaskActiveOnDate(task, date) {
  // dolj får vara ett fönster eller flera, en uppgift kan ju ligga nere
  // under både ett höstlov och ett jullov.
  const dolda = !task.dolj ? [] : Array.isArray(task.dolj) ? task.dolj : [task.dolj];
  if (dolda.some((f) => inomFonster(f, date))) return false;
  if (task.bara && !inomFonster(task.bara, date)) return false;
  if (task.days && !task.days.includes(date.getDay())) return false;
  if (task.parity) {
    const isEven = dayOfYear(date) % 2 === 0;
    if (task.parity === "even" && !isEven) return false;
    if (task.parity === "odd" && isEven) return false;
  }
  return true;
}
// Julstäd-uppgifter (id börjar på "jul-") lever i egna fält som inte nollas
// varje dygn, allt annat använder den vanliga dagsstatusen.
function isJulstadTaskId(id) {
  return id.startsWith("jul-");
}
function isTaskDone(taskId) {
  return isJulstadTaskId(taskId) ? !!state.julstadDone[taskId] : !!state.completedToday[taskId];
}

function activeTasksForSection(section, date) {
  const d = date === undefined ? new Date() : date;
  if (section.id === "julstad" && !isJulstadActive(d)) return [];
  return section.tasks.filter((t) => isTaskActiveOnDate(t, d)).concat(extrasForSection(section.id, d));
}
/* ---------------------------------------------------------
   Servern: dagens läge skickas upp, engångsuppgifter hämtas ner
   --------------------------------------------------------- */
const PUSH_WORKER_URL = "https://frallan-push.bella-sassibrass.workers.dev";
// Julstäd är gemensamt för Sassas, Olles och Emils appar, så den pratar
// med Sassibrass egen worker istället för Frallans egen.
const JULSTAD_WORKER_URL = "https://sassibrass-push.bella-sassibrass.workers.dev";
const EXTRA_STORAGE = "frallan_extra_v1";
let extraTasks = [];

function loadExtras() {
  try {
    const raw = localStorage.getItem(EXTRA_STORAGE);
    const list = raw ? JSON.parse(raw) : [];
    extraTasks = Array.isArray(list) ? list : [];
  } catch (e) {
    extraTasks = [];
  }
}

// Panelen känner inte till den här appens sektioner, så allt som inte
// matchar en riktig sektion hamnar under Hemma i stället för att tyst
// försvinna.
const EXTRA_DEFAULT_SECTION = "hemma";

function extraSectionId(task) {
  return TASK_SECTIONS.some((sec) => sec.id === task.section) ? task.section : EXTRA_DEFAULT_SECTION;
}

function extrasForSection(sectionId, date) {
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return extraTasks.filter((t) => extraSectionId(t) === sectionId && t.date === key);
}

async function fetchExtras() {
  try {
    const res = await fetch(PUSH_WORKER_URL + "/extra?date=" + todayStr());
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data.tasks)) return;
    extraTasks = data.tasks;
    localStorage.setItem(EXTRA_STORAGE, JSON.stringify(extraTasks));
    if (state.petType) {
      renderTaskSections();
      updateStatsUI();
    }
  } catch (e) {
    // ingen uppkoppling, de sparade får duga
  }
}

// Julstäd delas mellan Sassas, Olles och Emils appar (och föräldrapanelen),
// via Sassibrass egen worker som gemensam källa. fetchJulstad hämtar vad
// någon annan hunnit bocka av, syncJulstadToggle skickar ens egna ändringar.
async function fetchJulstad() {
  if (!isJulstadActive()) return;
  try {
    const res = await fetch(JULSTAD_WORKER_URL + "/julstad");
    if (!res.ok) return;
    const data = await res.json();
    const serverDone = data.done || {};
    const localDone = state.julstadDone || {};
    // Union, inte en ren överskrivning, så en lokal avbockning som ännu
    // inte hunnit till servern inte tappas.
    const missingOnServer = Object.keys(localDone).filter((id) => !serverDone[id]);

    state.julstadDone = { ...serverDone, ...localDone };
    state.julstadRewarded = { ...(data.rewarded || {}), ...(state.julstadRewarded || {}) };
    state.julstadStars = Math.max(typeof data.stars === "number" ? data.stars : 0, state.julstadStars || 0);
    saveState();
    if (state.petType) {
      renderTaskSections();
      updateStatsUI();
    }

    missingOnServer.forEach((taskId) => syncJulstadToggle(taskId, true));
  } catch (e) {
    // ingen uppkoppling, det lokalt sparade läget får duga tills vidare
  }
}

async function syncJulstadToggle(taskId, done) {
  try {
    const res = await fetch(JULSTAD_WORKER_URL + "/julstad/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId, done })
    });
    if (!res.ok) return;
    const data = await res.json();
    state.julstadDone = data.done || {};
    state.julstadRewarded = data.rewarded || {};
    state.julstadStars = typeof data.stars === "number" ? data.stars : state.julstadStars;
    saveState();
    renderTaskSections();
    updateStatsUI();
  } catch (e) {
    // ingen uppkoppling, den egna avbockningen står kvar lokalt tills vidare
  }
}

// Skickar dagens läge så föräldrapanelen kan visa det. Misslyckas det gör
// det ingenting, appen fungerar precis lika bra utan.
/* ---------------------------------------------------------
   Hela uppgiftslistan till föräldrapanelen. Räknas fyra veckor
   framåt, så både jämna och udda veckor och varannan dag syns.
   --------------------------------------------------------- */
const VECKODAG_KORT = ["sön", "mån", "tis", "ons", "tor", "fre", "lör"];

function scheduleSummary() {
  const start = new Date();
  const rader = [];
  TASK_SECTIONS.forEach((section) => {
    section.tasks.forEach((task) => {
      const traffar = {};
      let totalt = 0;
      for (let i = 0; i < 28; i++) {
        const d = new Date(start);
        d.setDate(d.getDate() + i);
        if (!isTaskActiveOnDate(task, d)) continue;
        traffar[d.getDay()] = (traffar[d.getDay()] || 0) + 1;
        totalt += 1;
      }
      if (!totalt) return;

      const dagar = Object.keys(traffar)
        .map(Number)
        .sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));

      let nar;
      if (task.date) nar = task.date;
      else if (dagar.length === 7 && totalt >= 26) nar = "varje dag";
      else if (dagar.length === 7) nar = "varannan dag";
      else {
        const varannanVecka = dagar.every((d) => traffar[d] <= 2);
        nar = dagar.map((d) => VECKODAG_KORT[d]).join(" ") + (varannanVecka ? " (varannan vecka)" : "");
      }

      rader.push({ section: section.title, text: task.text, when: nar, reward: rewardForTask(task.id) });
    });
  });
  return rader;
}

function syncStateToWorker() {
  if (!state.petType) return;
  const tasks = [];
  TASK_SECTIONS.forEach((section) => {
    activeTasksForSection(section).forEach((t) => {
      tasks.push({ id: t.id, text: t.text, done: !!state.completedToday[t.id] });
    });
  });
  fetch(PUSH_WORKER_URL + "/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      allDoneToday: tasks.length > 0 && tasks.every((t) => t.done),
      tasks,
      hunger: state.hunger,
      happiness: state.happiness,
      level: state.level,
      streak: state.streak,
      petName: state.petName,
      schedule: scheduleSummary()
    })
  }).catch(() => {});
}

/* ---------------------------------------------------------
   Synk mellan Olles enheter
   --------------------------------------------------------- */
// Hela spelläget ligger hos workern. Enheten med den senaste ändringen
// vinner: varje sparning stämplas med klockslag, och både appen och servern
// vägrar ta emot ett äldre läge. Demoläget synkar aldrig, det ska inte röra
// den riktiga sparningen.
let adopterarFjarrlage = false;
let pushTimer = null;

const PUSH_DELAY_MS = 900;

// Nycklar som hör till enheten och inte ska resa med. Resten speglas.
const LOKALA_NYCKLAR = ["lastStatDecayAt", "sectionsCollapsed"];

function lageAttSkicka() {
  const kopia = Object.assign({}, state);
  LOKALA_NYCKLAR.forEach((k) => delete kopia[k]);
  return kopia;
}

function pushaLage() {
  if (DEMO_MODE || !state.petType || adopterarFjarrlage) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    fetch(PUSH_WORKER_URL + "/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lageAttSkicka())
    }).catch(() => {});
  }, PUSH_DELAY_MS);
}

// Hämtar hem det senaste läget och tar över det om det är nyare än vårt.
// Lokala nycklar lämnas orörda, så den här enhetens hunger inte hoppar
// bakåt bara för att en annan enhet var öppen nyss.
async function hamtaLage() {
  if (DEMO_MODE) return;
  try {
    const res = await fetch(PUSH_WORKER_URL + "/state");
    if (!res.ok) return;
    const fjarr = await res.json();
    if (!fjarr || typeof fjarr.updatedAt !== "string") return;
    if (state.updatedAt && fjarr.updatedAt <= state.updatedAt) return;

    adopterarFjarrlage = true;
    const lokalt = {};
    LOKALA_NYCKLAR.forEach((k) => (lokalt[k] = state[k]));
    state = Object.assign(defaultState(), fjarr, lokalt);
    saveState();
    adopterarFjarrlage = false;

    if (state.petType) {
      handleDailyReset();
      applyStatDecay();
      recordToday();
      renderAll();
      checkEggAndBaby();
    }
  } catch (e) {
    // ingen uppkoppling, det sparade läget får duga
  }
}

function totalTasksForDate(date) {
  // Julstäd räknas inte in i dagens vanliga uppgiftstotal - den lever i
  // egna fält över flera dagar, se isTaskDone.
  return TASK_SECTIONS.filter((sec) => sec.id !== "julstad").reduce(
    (s, sec) => s + activeTasksForSection(sec, date).length,
    0
  );
}
// En uppgift som tagits bort mitt på dagen ska inte ligga kvar i räkningen och
// ge 6 av 5. Därför räknas bara de klarade som faktiskt gäller det datumet.
function antalKlaradaForDatum(date) {
  const d = date === undefined ? new Date() : date;
  let n = 0;
  TASK_SECTIONS.forEach((sec) => {
    activeTasksForSection(sec, d).forEach((t) => {
      if (state.completedToday[t.id]) n += 1;
    });
  });
  return n;
}

function totalTasksToday() {
  return totalTasksForDate(new Date());
}

const XP_PER_TASK = 10;
// Lagret rymmer ett dygns behov. Åtta matningar ger 96 hungerpoäng och ett
// vaket dygn kostar 90, så inget han tjänar in går till spillo bara för att
// han bockar av en hel sektion innan han matar.
const MAX_FOOD = 8;
const MAX_LOVE = 8;

// Varje uppgift ger antingen mat eller kärlek, inte båda. Gav den båda nådde
// lagret taket på nolltid och knapparna slutade betyda något. Fördelningen
// varvas jämnt över listan och är låst till uppgiftens id, så samma uppgift
// ger alltid samma sak.
// Morgonen lutar mot mat. Djuret har svultit hela natten, och på lördag och
// söndag finns bara fem morgonuppgifter att tjäna på, eftersom frukt, väska
// och skola faller bort. Mönstret ger fyra mat de dagarna, vilket är precis
// vad lagret rymmer, och fem på en vardag.
const REWARD_PATTERN = {
  morgon: ["food", "love", "food", "food", "food", "love", "food", "love", "food"]
};

const TASK_REWARD = {};
TASK_SECTIONS.forEach((section) => {
  const pattern = REWARD_PATTERN[section.id];
  section.tasks.forEach((task, i) => {
    const fromPattern = pattern && pattern[i];
    TASK_REWARD[task.id] = fromPattern || (i % 2 === 0 ? "food" : "love");
  });
});

// Engångsuppgifter bär med sig sitt eget val från panelen: mat, kärlek,
// båda eller ingenting. Workern kallar fältet reward, panelen gives, så
// vi tittar efter båda. Vanliga uppgifter följer mönstret ovan.
function rewardForTask(taskId) {
  const extra = extraTasks.find((t) => t.id === taskId);
  if (extra) {
    const valt = extra.reward || extra.gives;
    return ["love", "both", "none"].includes(valt) ? valt : "food";
  }
  return TASK_REWARD[taskId] === "love" ? "love" : "food";
}

// Snabbare nivåer än i Sassibrass: en sjuåring behöver se att det händer saker.
function xpToNext(level) {
  return 100 + (level - 1) * 40;
}

/* ---------------------------------------------------------
   Korta peppmeddelanden
   --------------------------------------------------------- */
const TASK_MESSAGES = [
  "Bra jobbat! 🎉",
  "Så duktig! ⭐",
  "Wow! 🌟",
  "Toppen! 👏",
  "Du är bäst! 💚",
  "Ja! 🎊",
  "Snyggt! ✨",
  "Grymt! 🔥",
  "Perfekt! 🏅",
  "Heja dig! 💪"
];

const SECTION_COMPLETE_MESSAGES = ["Hela listan klar! 🎉", "Allt klart! 🏆", "Woho! 🎊"];
const ALL_DONE_MESSAGES = ["Hela dagen klar! 🏆", "Du klarade allt! 🌟", "Bäst i hela världen! 👑"];
const LEVEL_UP_MESSAGES = ["Ny nivå! 🆙", "Du gick upp! 🌟", "Ditt djur blev starkare! 💪"];
const LOVE_MESSAGES = ["Kram! 🤗", "Jag gillar dig! 💚", "Mysigt! 💛"];

const GREETING_MORNING = ["God morgon! ☀️", "Hej! Ny dag! 🌅"];
const GREETING_AFTERNOON = ["Hej igen! 🌳", "Hur går det? 🦊"];
const GREETING_EVENING = ["God kväll! 🌙", "Snart natt! ✨"];

const LOW_HAPPINESS_BUBBLE = ["Jag vill ha en kram 🤗", "Klappa mig! 🥺"];
const SLEEP_BUBBLE = ["Zzz... 😴", "God natt! 🌙", "Jag sover nu 💤"];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function isConsecutiveDay(prevStr, curStr) {
  if (!prevStr) return false;
  const prev = new Date(prevStr + "T00:00:00");
  const cur = new Date(curStr + "T00:00:00");
  return Math.round((cur - prev) / 86400000) === 1;
}

/* ---------------------------------------------------------
   Uppläsning – Olle läser inte så bra, så appen får läsa högt
   --------------------------------------------------------- */
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "sv-SE";
    utter.rate = 0.9;
    const svVoice = window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith("sv"));
    if (svVoice) utter.voice = svVoice;
    window.speechSynthesis.speak(utter);
  } catch (e) {
    /* uppläsning är en bonus, aldrig ett krav */
  }
}

/* ---------------------------------------------------------
   State
   --------------------------------------------------------- */
function defaultState() {
  return {
    petType: null,
    petName: "",
    level: 1,
    xp: 0,
    food: 2,
    love: 2,
    hunger: 80,
    happiness: 80,
    lastStatDecayAt: null,
    hasEgg: false,
    eggFoundAt: null,
    eggStageSeen: 0,
    hasBaby: false,
    babyName: "",
    eggLevel: 30,
    streak: 0,
    lastActiveDate: null,
    completedToday: {},
    rewardedToday: {},
    // Julstäd lever över flera dagar (22-24 dec) och delas med Sassas och
    // Emils appar, så den rör sig i egna fält som dagsåterställningen
    // aldrig nollar. julstadStars räknas om till skumtomtar, 5 = 1 tomte.
    julstadDone: {},
    julstadRewarded: {},
    julstadStars: 0,
    totalCompleted: 0,
    sectionsCollapsed: {},
    halloween: "auto",
    halloweenSatt: null,
    history: {},
    updatedAt: null
  };
}

// Demoläget fyller på med ett färdigt djur och en veckas historik, så appen
// går att visa upp utan att röra Olles riktiga sparning.
function seedDemoState() {
  const s = defaultState();
  s.petType = "kiwi";
  s.petName = "Nappe";
  s.level = 7;
  s.xp = 120;
  s.food = 3;
  s.love = 3;
  s.hunger = 72;
  s.happiness = 88;
  s.streak = 4;
  s.totalCompleted = 61;
  s.lastActiveDate = todayStr();
  s.lastStatDecayAt = new Date().toISOString();

  const today = new Date();
  for (let back = 6; back >= 0; back--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const tasks = [];
    TASK_SECTIONS.forEach((section) => {
      activeTasksForSection(section, d).forEach((t, i) => {
        // äldre dagar är nästan helt klara, dagens är halvvägs
        const done = back === 0 ? i % 2 === 0 : back % 4 !== 0 || i % 5 !== 0;
        tasks.push({ id: t.id, text: t.text, done });
      });
    });
    const done = tasks.filter((t) => t.done).length;
    s.history[key] = { tasks, done, total: tasks.length, allDone: done === tasks.length };
    if (back === 0) tasks.forEach((t) => { if (t.done) s.completedToday[t.id] = true; });
  }
  return s;
}

let state = loadState();
if (DEMO_MODE && !state.petType) {
  state = seedDemoState();
  saveState();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return Object.assign(defaultState(), JSON.parse(raw));
  } catch (e) {
    return defaultState();
  }
}

function saveState() {
  if (!adopterarFjarrlage) state.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  pushaLage();
}

// Historiken är underlaget för rapporten. En post per dag, med alla
// uppgifter som gällde just den dagen och om de blev gjorda.
const HISTORY_MAX_DAYS = 400;

function recordToday() {
  const tasks = [];
  TASK_SECTIONS.forEach((section) => {
    activeTasksForSection(section).forEach((t) => {
      tasks.push({ id: t.id, text: t.text, done: !!state.completedToday[t.id] });
    });
  });
  const done = tasks.filter((t) => t.done).length;
  state.history[todayStr()] = { tasks, done, total: tasks.length, allDone: tasks.length > 0 && done === tasks.length };

  const dates = Object.keys(state.history).sort();
  while (dates.length > HISTORY_MAX_DAYS) delete state.history[dates.shift()];
  saveState();
  syncStateToWorker();
}

function handleDailyReset() {
  const today = todayStr();
  if (state.lastActiveDate === today) return;

  if (state.lastActiveDate) {
    const igar = new Date(state.lastActiveDate + "T00:00:00");
    const wasFullDay = antalKlaradaForDatum(igar) >= totalTasksForDate(igar);
    const consecutive = isConsecutiveDay(state.lastActiveDate, today);

    if (wasFullDay && (consecutive || state.streak === 0)) {
      state.streak += 1;
    } else if (!consecutive || !wasFullDay) {
      state.streak = 0;
    }
  }

  state.completedToday = {};
  state.rewardedToday = {};
  state.lastActiveDate = today;
  saveState();
}

const HUNGER_DECAY_PER_HOUR = 6;
const HAPPINESS_DECAY_PER_HOUR = 3;

// Timmar mellan två tidpunkter då djuret var vaket. Nätter räknas bort dag
// för dag, så uträkningen stämmer även om appen varit stängd länge.
function awakeHoursBetween(from, to) {
  if (to <= from) return 0;
  let awake = 0;
  const dag = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 400 && dag <= to; i++) {
    const vaknar = new Date(dag);
    vaknar.setHours(NIGHT_TO_HOUR, 0, 0, 0);
    const somnar = new Date(dag);
    somnar.setHours(NIGHT_FROM_HOUR, 0, 0, 0);
    const start = Math.max(from.getTime(), vaknar.getTime());
    const slut = Math.min(to.getTime(), somnar.getTime());
    if (slut > start) awake += (slut - start) / (60 * 60 * 1000);
    dag.setDate(dag.getDate() + 1);
  }
  return awake;
}

// Hunger och humör sjunker med verklig förfluten tid, men bara medan djuret
// är vaket. Ett sovande djur blir inte hungrigt, och utan den regeln gick
// dygnet back på helgerna: uppgifterna räckte inte till nattens förbrukning.
function applyStatDecay() {
  const now = new Date();
  if (!state.lastStatDecayAt) {
    state.lastStatDecayAt = now.toISOString();
    saveState();
    return;
  }
  const hoursElapsed = awakeHoursBetween(new Date(state.lastStatDecayAt), now);
  if (hoursElapsed < 0.1) {
    state.lastStatDecayAt = now.toISOString();
    saveState();
    return;
  }

  state.hunger = Math.round(clamp(state.hunger - hoursElapsed * HUNGER_DECAY_PER_HOUR, 10, 100));
  state.happiness = Math.round(clamp(state.happiness - hoursElapsed * HAPPINESS_DECAY_PER_HOUR, 10, 100));
  state.lastStatDecayAt = now.toISOString();
  saveState();
}

/* ---------------------------------------------------------
   Båda djuren är riktiga illustrationer, inte ritade i kod.
   Varje min och varje nivå har sin egen pose ur bildarken.
   --------------------------------------------------------- */
// Kiwifågeln har sju uppsättningar: vardag, vår bland tulpaner, höst i
// lövhög, vinter med mössa och halsduk, stjärngossestrut lucciaveckan,
// tomteluva från den 16 december och snödriva i januari. Samma poser och
// samma nummer i alla, bara andra teckningar, så humör, sömn och nivåer
// fungerar likadant hela året.
function kiwiFil(n) {
  const nr = String(n).padStart(2, "0");
  if (arTomte()) return `djur/kiwi-tomte-${nr}.png`;
  if (arLucia()) return `djur/kiwi-lucia-${nr}.png`;
  if (arJanuari()) return `djur/kiwi-januari-${nr}.png`;
  if (arVinter()) return `djur/kiwi-vinter-${nr}.png`;
  if (arVar()) return `djur/kiwi-var-${nr}.png`;
  if (arHost()) return `djur/kiwi-host-${nr}.png`;
  return `djur/kiwi-${nr}.png`;
}

const PET_ART = {
  kiwi: {
    file: (n) => kiwiFil(n),
    mood: { yum: 2, love: 7 },
    sleep: 5,
    wonder: 0,
    tear: 3,
    idle: [
      { level: 1, pose: 1, label: "Kiwi" },
      { level: 5, pose: 8, label: "Promenaden" },
      { level: 10, pose: 6, label: "Spanaren" },
      { level: 15, pose: 4, label: "Vilostunden" }
    ]
  },
  fox: {
    file: (n) => `djur/rav-${String(n).padStart(2, "0")}.svg`,
    mood: { yum: 2, love: 16 },
    sleep: 11,
    wonder: 15,
    tear: 4,
    idle: [
      { level: 1, pose: 0, label: "Räven" },
      { level: 2, pose: 13, label: "Spanaren" },
      { level: 4, pose: 7, label: "Vinkaren" },
      { level: 6, pose: 5, label: "Promenaden" },
      { level: 8, pose: 10, label: "Springaren" },
      { level: 10, pose: 18, label: "Vintermössan" },
      { level: 12, pose: 12, label: "Trollkarlen" },
      { level: 14, pose: 14, label: "Ballongen" },
      { level: 16, pose: 17, label: "Boken" },
      { level: 18, pose: 6, label: "Kurragömma" }
    ]
  }
};

const NIGHT_FROM_HOUR = 21;
const NIGHT_TO_HOUR = 6;

function isNight(date) {
  const h = (date === undefined ? new Date() : date).getHours();
  return h >= NIGHT_FROM_HOUR || h < NIGHT_TO_HOUR;
}

function artFor(type) {
  return PET_ART[type] || PET_ART.kiwi;
}

// Nya poser låses upp varannan nivå och blir djurets vardagsutseende.
function idlePose(type, level) {
  const unlocked = artFor(type).idle.filter((p) => level >= p.level);
  return unlocked[unlocked.length - 1] || artFor(type).idle[0];
}

// Ordningen är medveten: en min som just spelas upp går före allt, sedan
// riktigt dåligt mående, sedan natten, sedan lite dåligt mående, och sist
// nivåns vanliga pose. Tåren går före natten, annars sover djuret gott
// samtidigt som bubblan ber om mat.
function poseNumber(type, mood, level) {
  const art = artFor(type);
  if (mood in art.mood) return art.mood[mood];
  const lowest = Math.min(state.hunger, state.happiness);
  if (lowest <= 15) return art.tear;
  if (isNight()) return art.sleep;
  if (lowest <= 30) return art.wonder;
  return idlePose(type, level).pose;
}

// Sover djuret just nu? Bubblan ska säga något annat då.
function isSleeping() {
  return currentMood === "happy" && isNight() && Math.min(state.hunger, state.happiness) > 15;
}

function petSizeScale(level) {
  if (level >= 20) return 1.4;
  if (level >= 14) return 1.28;
  if (level >= 7) return 1.14;
  return 1;
}

/* ---------------------------------------------------------
   Halloween: ett lakan över djuret, med urklipp för ögonen och
   för nosen eller näbben. Slås på av sig själv veckan runt
   halloween, och kan tvingas med ?halloween=1 eller av med =0.
   --------------------------------------------------------- */
const HALLOWEEN_FRAN = { manad: 10, dag: 24 }; // 24 oktober
const HALLOWEEN_TILL = { manad: 11, dag: 1 };  // till och med 1 november

// Hösten är längre än halloween. Löven börjar falla samtidigt som lakanet
// kommer på och ligger kvar till och med den 30 november, med orange
// bakgrund. Pumpor, spindelväv, fladdermus och spöke hör bara till
// halloweenveckan. Den 1 december tar vintern vid med några snöflingor.
const HOST_FRAN = { manad: 10, dag: 24 }; // 24 oktober
const HOST_TILL = { manad: 11, dag: 30 }; // till och med 30 november
const VINTER_FRAN = { manad: 12, dag: 1 };  // 1 december
const VINTER_TILL = { manad: 2, dag: 29 };  // till och med sista februari

// Våren: tulpaner och körsbärsblom, från den 1 mars till och med den 14 april.
const VAR_FRAN = { manad: 3, dag: 1 };
const VAR_TILL = { manad: 4, dag: 14 };

// Ett fönster som { manad, dag } i båda ändar, båda dagarna inräknade.
// Fönstret får gå över ett årsskifte, därför jämförelsen i två delar.
function inomSasong(fran, till, d) {
  const nu = (d.getMonth() + 1) * 100 + d.getDate();
  const a = fran.manad * 100 + fran.dag;
  const b = till.manad * 100 + till.dag;
  return a <= b ? nu >= a && nu <= b : nu >= a || nu <= b;
}

function arHalloween(date) {
  const d = date === undefined ? new Date() : date;
  // Ett manuellt val gäller bara dagen ut. Annars skulle ett ?halloween=1
  // sitta kvar i telefonen för evigt och djuret aldrig bli sig likt igen.
  const manuellt = state.halloweenSatt === todayStr() ? state.halloween : "auto";
  if (manuellt === "on") return true;
  if (manuellt === "off") return false;
  return inomSasong(HALLOWEEN_FRAN, HALLOWEEN_TILL, d);
}

// Halloween räknas alltid som höst, även när det slagits på för hand.
function arHost(date) {
  const d = date === undefined ? new Date() : date;
  return arHalloween(d) || inomSasong(HOST_FRAN, HOST_TILL, d);
}

// Januariuppsättningen, kiwin i en snödriva, gäller hela januari och sedan
// till och med vecka 8. Veckonumret räknas fram, så slutdatumet flyttar sig
// med kalendern: söndagen den 28 februari 2027, den 27 februari 2028.
function isoVecka(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // Torsdagen i samma vecka avgör vilket år veckan hör till.
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const forsta = new Date(d.getFullYear(), 0, 4);
  forsta.setDate(forsta.getDate() + 3 - ((forsta.getDay() + 6) % 7));
  return 1 + Math.round((d - forsta) / 604800000);
}

// Tomteluvan går före i början av januari, den kollas först i kiwiFil.
function arJanuari(date) {
  const d = date === undefined ? new Date() : date;
  const m = d.getMonth() + 1;
  if (m === 1) return true;
  return m === 2 && isoVecka(d) <= 8;
}

// Stjärngossestruten bärs lucciaveckan, den 10 till 14 december.
const LUCIA_FRAN = { manad: 12, dag: 10 };
const LUCIA_TILL = { manad: 12, dag: 14 };

function arLucia(date) {
  const d = date === undefined ? new Date() : date;
  return arVinter(d) && inomSasong(LUCIA_FRAN, LUCIA_TILL, d);
}

// Tomteluvan gäller från den 16 december till och med trettondedagen.
// Fönstret går över ett årsskifte, det klarar inomSasong.
const TOMTE_FRAN = { manad: 12, dag: 16 };
const TOMTE_TILL = { manad: 1, dag: 6 };

function arTomte(date) {
  const d = date === undefined ? new Date() : date;
  return arVinter(d) && inomSasong(TOMTE_FRAN, TOMTE_TILL, d);
}

function arVar(date) {
  const d = date === undefined ? new Date() : date;
  if (arHalloween(d)) return false;
  return inomSasong(VAR_FRAN, VAR_TILL, d);
}

function arVinter(date) {
  const d = date === undefined ? new Date() : date;
  // Ett påslaget halloween ska inte ge snö, det vore bara förvirrande.
  if (arHalloween(d)) return false;
  return inomSasong(VINTER_FRAN, VINTER_TILL, d);
}

/* ---------------------------------------------------------
   Adventsljusen
   Första advent är den första söndagen från och med den 27 november, så
   datumet flyttar sig varje år och räknas fram i stället för att skrivas in.
   Ett nytt ljus ställs dit på fredagen före varje advent och tänds på
   söndagen. Ljusen står kvar till tjugondag Knut.
   --------------------------------------------------------- */
function forstaAdvent(ar) {
  const d = new Date(ar, 10, 27);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  return d;
}

// Returnerar { placerade, tanda } eller null när det inte är advent.
function adventLage(date) {
  const d = date === undefined ? new Date() : date;
  // I januari hör julen till året före, annars till det år vi står i.
  const ar = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
  const a1 = forstaAdvent(ar);
  const forstaFredag = new Date(a1);
  forstaFredag.setDate(forstaFredag.getDate() - 2);
  const slut = new Date(ar + 1, 0, 13, 23, 59, 59); // tjugondag Knut
  if (d < forstaFredag || d > slut) return null;

  let placerade = 0, tanda = 0;
  for (let i = 0; i < 4; i++) {
    const sondag = new Date(a1);
    sondag.setDate(sondag.getDate() + i * 7);
    const fredag = new Date(sondag);
    fredag.setDate(fredag.getDate() - 2);
    if (d >= fredag) placerade = i + 1;
    if (d >= sondag) tanda = i + 1;
  }
  return { placerade, tanda };
}

// Ljusen brinner ner en bit för varje vecka de stått tända, så det första
// ljuset är kortast när det fjärde ställs dit.
const LJUS_BREDD = 13, LJUS_GLAPP = 5, LJUS_HOJD = 40, LJUS_NER_PER_VECKA = 4;

function ljusSVG(placerade, tanda) {
  const bredd = placerade * LJUS_BREDD + (placerade - 1) * LJUS_GLAPP + 10;
  const mark = 48;
  let delar = `<rect x="1" y="${mark}" width="${bredd - 2}" height="6" rx="3" fill="#c8922f"/>`;
  for (let i = 0; i < placerade; i++) {
    const x = 5 + i * (LJUS_BREDD + LJUS_GLAPP);
    const veckor = i < tanda ? tanda - i - 1 : 0;
    const hojd = Math.max(16, LJUS_HOJD - LJUS_NER_PER_VECKA * veckor);
    const topp = mark - hojd;
    const mitt = x + LJUS_BREDD / 2;
    delar += `<rect x="${x}" y="${topp}" width="${LJUS_BREDD}" height="${hojd}" rx="4" fill="#e8584f"/>`;
    delar += `<rect x="${x + 2.5}" y="${topp + 4}" width="3" height="${Math.max(4, hojd - 9)}" rx="1.5" fill="#ffb3ad" opacity="0.55"/>`;
    delar += `<rect x="${mitt - 0.8}" y="${topp - 4}" width="1.6" height="4.5" rx="0.8" fill="#6b4a2f"/>`;
    if (i < tanda) {
      // Lågan är en droppe: spetsig upptill, rund nertill. Två ellipser blev
      // bara en ring, för den inre fyllde nästan ut den yttre.
      const bas = topp - 7.2, spets = topp - 15;
      delar += `<g class="ljus-laga" style="transform-origin:${mitt}px ${topp - 3}px;animation-delay:-${i * 0.4}s">` +
        `<path d="M ${mitt} ${spets} C ${mitt + 3.5} ${spets + 4} ${mitt + 3.9} ${bas - 1.8} ${mitt + 3.9} ${bas} ` +
        `A 3.9 3.9 0 1 1 ${mitt - 3.9} ${bas} C ${mitt - 3.9} ${bas - 1.8} ${mitt - 3.5} ${spets + 4} ${mitt} ${spets} Z" fill="#ffae2e"/>` +
        `<ellipse cx="${mitt}" cy="${bas + 0.6}" rx="1.4" ry="2.1" fill="#fff6c8"/></g>`;
    }
  }
  // Ritytan börjar ovanför noll. Lågan på ett helt ljus når upp till -7, och
  // utan marginalen klipptes toppen av så att den såg ut som en kopp.
  return `<svg class="advent-ljus" viewBox="0 -10 ${bredd} 64" width="${bredd}" height="64" aria-hidden="true">${delar}</svg>`;
}

// Halloweenbilden är ritad, inte genererad. Mina egna försök att rita ett
// lakan blev aldrig bra, så kiwin bär den teckning som skickades in. Räven
// har ingen än och går därför som vanligt.
const SPOKBILD = {
  kiwi: "djur/kiwi-halloween.png"
};

function harSpokbild(type) {
  return !!SPOKBILD[type];
}

function ghostSVG(type) {
  return `<img class="pet-art" src="${SPOKBILD[type]}" alt="" draggable="false">`;
}

/* Pumpor, höstlöv, fladdermöss och spindelväv. Byggs en gång när lakanet är
   på och plockas bort igen när det är över, så inget pynt ligger kvar och
   snurrar i onödan under resten av året. */
// Bara de två höstlöven. Axet var grönt och såg ut som gräs.
const PYNT_LOV = ["\u{1F342}", "\u{1F341}"];

// Spindelväv i sidans två övre hörn.
function halloweenPyntHTML() {
  return (
    '<span class="pynt-vav vanster">\u{1F578}\uFE0F</span>' +
    '<span class="pynt-vav hoger">\u{1F578}\uFE0F</span>'
  );
}

// Några få snöflingor, i glesa banor och olika fart.
const SNOFLINGOR = [
  { left: 16, dur: 19, delay: 0, storlek: 1.1 },
  { left: 42, dur: 26, delay: 9, storlek: 0.85 },
  { left: 66, dur: 22, delay: 4, storlek: 1 },
  { left: 87, dur: 29, delay: 14, storlek: 0.8 }
];

function stageSnoHTML() {
  return SNOFLINGOR.map(
    (f) =>
      `<span class="fall-del fall-flinga" style="left:${f.left}%;font-size:${f.storlek}rem;animation-duration:${f.dur}s;animation-delay:-${f.delay}s">\u2744\uFE0F</span>`
  ).join("");
}

// Under halloweenveckan flyger en fladdermus förbi i djurets ruta. Löven som
// föll här är borttagna: höstkiwin står i en egen lövhög, och två lager löv
// blev rörigt.
function stageFallHTML(halloween) {
  if (!halloween) return "";
  return '<span class="fall-del fall-flmus" style="animation-duration:26s;animation-delay:-3s">\u{1F987}</span>';
}

// Löv som redan landat, utspridda längs marken bredvid djuret. De två
// ytterst står över när pumporna är framme, annars blir hörnen för fulla.
// vinkel gör att de ser nedblåsta ut i stället för uppradade.
const MARKLOV = [
  { left: 1, storlek: 1.15, vinkel: -18, kant: true },
  { left: 13, storlek: 1.35, vinkel: 9 },
  { left: 27, storlek: 1, vinkel: -7 },
  { left: 43, storlek: 1.25, vinkel: 14 },
  { left: 59, storlek: 1.05, vinkel: -12 },
  { left: 74, storlek: 1.3, vinkel: 6 },
  { left: 90, storlek: 1.1, vinkel: -15, kant: true }
];

function stagePyntHTML(halloween, host, advent) {
  const delar = [];
  if (advent) {
    delar.push(`<span class="advent-stall">${ljusSVG(advent.placerade, advent.tanda)}</span>`);
  }
  if (halloween) {
    delar.push('<span class="stage-pynt-del stage-pumpa-stor">\u{1F383}</span>');
    delar.push('<span class="stage-pynt-del stage-pumpa-liten">\u{1F383}</span>');
  }
  // Höstkiwin står redan i en lövhög, så marklöven hoppas över då. Under
  // halloweenveckan bär kiwin lakanet i stället och då behövs de igen.
  if (!host || (state.petType === "kiwi" && !halloween)) return delar.join("");
  MARKLOV.forEach((l, i) => {
    if (halloween && l.kant) return;
    // Vänstra hörnet är ljusstakens plats när den står framme.
    if (advent && l.left < 30) return;
    delar.push(
      `<span class="stage-lov" style="left:${l.left}%;font-size:${l.storlek}rem;--vinkel:${l.vinkel}deg;animation-duration:${6 + i}s;animation-delay:-${i}s">${PYNT_LOV[i % PYNT_LOV.length]}</span>`
    );
  });
  return delar.join("");
}

// Nyckeln säger vilken uppsättning som ligger i lagret. Byter den, byggs
// lagret om. Annars skulle pumporna bli kvar när halloween tar slut men
// löven fortsätter.
function fyllPyntLager(lager, pa, nyckel, html) {
  if (!lager) return;
  if (!pa) {
    if (!lager.hidden) {
      lager.innerHTML = "";
      lager.dataset.pynt = "";
    }
    lager.hidden = true;
    return;
  }
  if (lager.dataset.pynt !== nyckel) {
    lager.innerHTML = html();
    lager.dataset.pynt = nyckel;
  }
  lager.hidden = false;
}

function renderHalloweenPynt() {
  const halloween = arHalloween();
  const host = arHost();
  const vinter = arVinter();
  const advent = adventLage();
  const fallNyckel = halloween ? "halloween" : vinter ? "vinter" : "host";
  const markNyckel =
    (halloween ? "halloween" : host ? "host" : "") +
    (advent ? `advent${advent.placerade}-${advent.tanda}` : "");
  fyllPyntLager(document.getElementById("halloween-pynt"), halloween, "halloween", halloweenPyntHTML);
  fyllPyntLager(document.getElementById("stage-fall"), halloween || vinter, fallNyckel, () =>
    vinter ? stageSnoHTML() : stageFallHTML(halloween)
  );
  fyllPyntLager(document.getElementById("stage-pynt"), host || !!advent, markNyckel, () =>
    stagePyntHTML(halloween, host, advent)
  );
}

// Kiwifågelns rader är avstängda: de nya teckningarna är luddiga och saknar
// tydlig hals, så påritade plagg ser klistrade ut. Mössa och halsduk ritas in
// i teckningarna i stället. Proportionen är kvar så raderna går att tända.
// Var mössan och halsduken sitter i varje pose. a är posens höjd delad med
// bredden, h är [x, y, bredd] för mössans brätte och s detsamma för
// halsduken, allt som andelar av bilden. Siffrorna är uppmätta ur varje
// teckning och sedan efterjusterade för hand där djuret ligger ner eller
// redan har något på huvudet. null betyder att plagget hoppas över.
const VINTERPLAGG = {
 kiwi: [
  { a: 1.35, h: null, s: null },
  { a: 1.412, h: null, s: null },
  { a: 0.681, h: null, s: null },
  { a: 0.757, h: null, s: null },
  { a: 0.906, h: null, s: null },
  { a: 0.725, h: null, s: null },
  { a: 1.53, h: null, s: null },
  { a: 0.927, h: null, s: null },
  { a: 0.817, h: null, s: null }
 ],
 fox: [
  { a: 1.071, h: [0.525,0.153,0.34], s: [0.593,0.393,0.52] },
  { a: 1.261, h: [0.608,0.148,0.34], s: [0.598,0.39,0.455] },
  { a: 1.037, h: [0.365,0.152,0.34], s: [0.43,0.391,0.52] },
  { a: 1.054, h: [0.41,0.148,0.34], s: [0.388,0.39,0.52] },
  { a: 1.339, h: [0.52,0.46,0.27], s: [0.5,0.71,0.3] },
  { a: 0.825, h: [0.578,0.16,0.22], s: [0.5,0.394,0.52] },
  { a: 1.094, h: [0.5,0.5,0.32], s: [0.5,0.8,0.5] },
  { a: 1.099, h: [0.328,0.153,0.329], s: [0.4,0.393,0.52] },
  { a: 1.06, h: [0.55,0.153,0.34], s: [0.6,0.393,0.52] },
  { a: 1.254, h: [0.453,0.153,0.276], s: [0.573,0.393,0.482] },
  { a: 0.938, h: [0.568,0.152,0.34], s: [0.53,0.391,0.52] },
  { a: 0.826, h: null, s: [0.51,0.394,0.52] },
  { a: 1.161, h: null, s: [0.557,0.39,0.52] },
  { a: 0.878, h: [0.575,0.156,0.332], s: [0.605,0.393,0.477] },
  { a: 0.992, h: [0.735,0.148,0.34], s: [0.53,0.39,0.52] },
  { a: 0.988, h: [0.637,0.153,0.34], s: [0.562,0.393,0.52] },
  { a: 0.979, h: [0.583,0.152,0.338], s: [0.573,0.391,0.52] },
  { a: 1.03, h: null, s: [0.573,0.393,0.473] },
  { a: 1.009, h: null, s: null },
  { a: 1.192, h: [0.522,0.153,0.34], s: [0.54,0.393,0.52] }
 ]
};

/* Mössa och halsduk ritas i ett eget lager ovanpå teckningen. Lagret har
   samma proportioner som posen och skalas på samma sätt, så plaggen följer
   djuret oavsett hur stort det ritas. Att rita in dem i filerna hade krävt
   fyrtio nya teckningar. */
const PLAGG_GRON = "#3f9a6a", PLAGG_MORK = "#348257", PLAGG_KRAM = "#f6f1e3", PLAGG_LINJE = "#4a3426";

function mossaSVG(cx, by, w, lw) {
  const h = w * 0.72;
  return `<g transform="translate(${cx} ${by})" stroke="${PLAGG_LINJE}"
             stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round">
    <path d="M ${-w / 2} 0 C ${-w * 0.46} ${-h} ${w * 0.46} ${-h} ${w / 2} 0 Z" fill="${PLAGG_GRON}"/>
    <path d="M ${-w * 0.2} ${-h * 0.82} C ${-w * 0.08} ${-h * 0.93} ${w * 0.05} ${-h * 0.93} ${w * 0.14} ${-h * 0.8}"
          fill="none" stroke="${PLAGG_MORK}" stroke-width="${lw * 0.8}"/>
    <rect x="${-w * 0.55}" y="${-w * 0.17}" width="${w * 1.1}" height="${w * 0.22}" rx="${w * 0.11}" fill="${PLAGG_KRAM}"/>
    <circle cx="0" cy="${-h - w * 0.03}" r="${w * 0.155}" fill="${PLAGG_KRAM}"/>
  </g>`;
}

function halsdukSVG(cx, sy, w, lw) {
  const t = w * 0.19, b = w * 0.26;
  return `<g transform="translate(${cx} ${sy})" stroke="${PLAGG_LINJE}"
             stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round">
    <path d="M ${w * 0.09} ${w * 0.15} l ${b} ${-w * 0.02} l ${b * 0.2} ${w * 0.44} l ${-b * 1.1} ${w * 0.05} Z" fill="${PLAGG_GRON}"/>
    <path d="M ${w * 0.09 + b * 0.09} ${w * 0.47} l ${b * 1.06} ${-w * 0.035} l ${b * 0.09} ${w * 0.12} l ${-b * 1.12} ${w * 0.035} Z"
          fill="${PLAGG_KRAM}" stroke="none"/>
    <path d="M ${-w / 2} 0 Q 0 ${w * 0.3} ${w / 2} 0 L ${w / 2} ${t} Q 0 ${w * 0.3 + t} ${-w / 2} ${t} Z" fill="${PLAGG_GRON}"/>
    <path d="M ${-w * 0.16} ${w * 0.195} l ${w * 0.1} ${-0.004} l 0 ${t} l ${-w * 0.1} 0.004 Z"
          fill="${PLAGG_KRAM}" stroke="none"/>
  </g>`;
}

// B är bildens bredd i lagrets egna enheter. Höjden följer posens proportion,
// så en cirkel blir en cirkel och inte en ellips.
const PLAGG_B = 100;

function vinterplaggSVG(type, pose) {
  const rad = (VINTERPLAGG[type] || VINTERPLAGG.kiwi)[pose];
  if (!rad || (!rad.h && !rad.s)) return "";
  const H = PLAGG_B * rad.a;
  const lw = PLAGG_B * 0.026;
  let delar = "";
  if (rad.s) delar += halsdukSVG(rad.s[0] * PLAGG_B, rad.s[1] * H, rad.s[2] * PLAGG_B, lw);
  if (rad.h) delar += mossaSVG(rad.h[0] * PLAGG_B, rad.h[1] * H, rad.h[2] * PLAGG_B, lw);
  return `<svg class="pet-plagg" viewBox="0 0 ${PLAGG_B} ${H}" aria-hidden="true">${delar}</svg>`;
}

function petSVG(type, mood, level) {
  if (arHalloween() && harSpokbild(type)) return ghostSVG(type);
  const art = artFor(type);
  const pose = poseNumber(type, mood, level);
  const plagg = arVinter() ? vinterplaggSVG(type, pose) : "";
  return `<img class="pet-art" src="${art.file(pose)}" alt="" draggable="false">${plagg}`;
}

let currentMood = "happy";
function updatePetAvatars(mood) {
  currentMood = mood || currentMood;
  const svg = petSVG(state.petType, currentMood, state.level);
  const mini = document.getElementById("pet-avatar");
  const big = document.getElementById("pet-avatar-big");
  if (mini) mini.innerHTML = svg;
  if (big) big.innerHTML = svg;

  const sizeWrap = document.getElementById("pet-size-wrap");
  if (sizeWrap) sizeWrap.style.transform = `scale(${petSizeScale(state.level)})`;
}

function flashMood(mood, duration = 1400) {
  updatePetAvatars(mood);
  setTimeout(() => updatePetAvatars("happy"), duration);
}

/* ---------------------------------------------------------
   UI: toasts, konfetti, flygande emoji
   --------------------------------------------------------- */
function showToast(text, big) {
  const layer = document.getElementById("toast-layer");
  const el = document.createElement("div");
  el.className = "toast" + (big ? " big" : "");
  el.textContent = text;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

const CONFETTI_COLORS = ["#ff8f6b", "#8ad6b0", "#ffd93d", "#7fc4ef", "#f0913f"];
function burstConfetti(count) {
  const layer = document.getElementById("confetti-layer");
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "confetti-piece";
    const size = 6 + Math.random() * 6;
    el.style.left = Math.random() * 100 + "vw";
    el.style.width = size + "px";
    el.style.height = size * 0.6 + "px";
    el.style.background = pick(CONFETTI_COLORS);
    el.style.animationDuration = 1.6 + Math.random() * 1.2 + "s";
    el.style.opacity = String(0.8 + Math.random() * 0.2);
    layer.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
}

function floatEmojiFromPet(emoji) {
  const stage = document.querySelector(".pet-stage");
  if (!stage) return;
  const el = document.createElement("div");
  el.className = "float-emoji";
  el.textContent = emoji;
  const rect = stage.getBoundingClientRect();
  el.style.left = rect.width / 2 - 12 + (Math.random() * 40 - 20) + "px";
  el.style.top = "50px";
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

/* ---------------------------------------------------------
   Rendering
   --------------------------------------------------------- */
function setBubble(text) {
  const el = document.getElementById("pet-bubble");
  if (el) el.textContent = text;
}

function greetingForNow() {
  const h = new Date().getHours();
  if (h < 10) return pick(GREETING_MORNING);
  if (h < 17) return pick(GREETING_AFTERNOON);
  return pick(GREETING_EVENING);
}

function updateStatsUI() {
  const cfg = petCfg();
  updatePetAvatars();
  document.getElementById("pet-name-display").textContent = state.petName;
  document.getElementById("pet-level").textContent = "Nivå " + state.level;
  document.getElementById("hunger-icon").textContent = cfg.foodEmoji;
  document.getElementById("feed-emoji").textContent = cfg.foodEmoji;

  const xpPct = clamp((state.xp / xpToNext(state.level)) * 100, 0, 100);
  document.getElementById("xp-fill").style.width = xpPct + "%";
  document.getElementById("hunger-fill").style.width = state.hunger + "%";
  document.getElementById("happiness-fill").style.width = state.happiness + "%";

  document.getElementById("streak-count").textContent = state.streak;
  document.getElementById("food-count").textContent = state.food;
  document.getElementById("love-count").textContent = state.love;

  document.getElementById("feed-btn").disabled = state.food <= 0;
  document.getElementById("love-btn").disabled = state.love <= 0;

  const doneCount = antalKlaradaForDatum();
  const totalToday = totalTasksToday();
  document.getElementById("daily-progress-text").textContent = `${doneCount} / ${totalToday}`;
  document.getElementById("daily-progress-fill").style.width = clamp((doneCount / totalToday) * 100, 0, 100) + "%";

  if (isSleeping()) setBubble(pick(SLEEP_BUBBLE));
  else if (state.hunger <= 25) setBubble(pick(cfg.hungryBubbles));
  else if (state.happiness <= 25) setBubble(pick(LOW_HAPPINESS_BUBBLE));
}

function renderTaskSections() {
  const container = document.getElementById("task-sections");
  container.innerHTML = "";

  TASK_SECTIONS.forEach((section) => {
    const todaysTasks = activeTasksForSection(section);
    if (todaysTasks.length === 0) return;

    const doneInSection = todaysTasks.filter((t) => isTaskDone(t.id)).length;
    const collapsed = !!state.sectionsCollapsed[section.id];

    const sectionEl = document.createElement("div");
    sectionEl.className = "task-section" + (collapsed ? " collapsed" : "");
    sectionEl.innerHTML = `
      <div class="task-section-header" data-section="${section.id}">
        <span class="task-section-emoji">${section.emoji}</span>
        <span class="task-section-title">${section.title}</span>
        <span class="task-section-progress">${doneInSection}/${todaysTasks.length}</span>
        <span class="task-section-chevron">▾</span>
      </div>
      ${section.rooms ? renderRoomsHTML(section) : renderFlatTaskListHTML(section, todaysTasks)}
    `;
    container.appendChild(sectionEl);
  });
}

function renderFlatTaskListHTML(section, todaysTasks) {
  return `
    <ul class="task-list">
      ${todaysTasks
        .map((t) => {
          const done = isTaskDone(t.id);
          return `
          <li class="task-item${done ? " done" : ""}" data-task="${t.id}" data-section="${section.id}">
            <span class="task-checkbox">${done ? "✓" : ""}</span>
            <span class="task-emoji">${t.emoji}</span>
            <span class="task-label">${t.text}</span>
            <button class="speak-btn" data-speak="${t.text}" title="Lyssna" aria-label="Lyssna">🔊</button>
          </li>`;
        })
        .join("")}
    </ul>
  `;
}

// Rum med uppgifter i en bestämd ordning: nästa uppgift "tänds" först när
// den förra är avbockad, plus en nedräknare per rum.
function renderRoomsHTML(section) {
  const visibleRooms = section.rooms.filter((r) => !r.visibleFrom || new Date() >= r.visibleFrom);
  const stars = state.julstadStars || 0;
  const tomtar = Math.floor(stars / 5);
  const starsTillNext = stars % 5;
  return `
    <div class="julstad-stars">⭐ ${stars} stjärnor samlade, ${tomtar} skumtomtar intjänade (${starsTillNext}/5 till nästa)</div>
    <div class="julstad-rooms">
      ${visibleRooms
        .map((room) => {
          const doneInRoom = room.tasks.filter((t) => isTaskDone(t.id)).length;
          const kvar = room.tasks.length - doneInRoom;
          return `
          <div class="julstad-room">
            <div class="julstad-room-header">
              <span class="julstad-room-emoji">${room.emoji}</span>
              <span class="julstad-room-title">${room.title}</span>
              <span class="julstad-room-countdown">${kvar === 0 ? "Klart! 🎉" : kvar + " kvar"}</span>
            </div>
            <ul class="task-list">
              ${room.tasks
                .map((t, i) => {
                  const done = isTaskDone(t.id);
                  const locked = !done && room.tasks.slice(0, i).some((prev) => !isTaskDone(prev.id));
                  return `
                  <li class="task-item${done ? " done" : ""}${locked ? " locked" : ""}" data-task="${t.id}" data-section="${section.id}">
                    <span class="task-checkbox">${done ? "✓" : locked ? "🔒" : ""}</span>
                    <span class="task-emoji">${t.emoji}</span>
                    <span class="task-label">${t.text}</span>
                    ${locked ? "" : `<button class="speak-btn" data-speak="${t.text}" title="Lyssna" aria-label="Lyssna">🔊</button>`}
                  </li>`;
                })
                .join("")}
            </ul>
          </div>`;
        })
        .join("")}
    </div>
  `;
}

function renderAll() {
  // Orange bakgrund hela hösten och blå hela vintern. Sätts vid varje
  // omritning, så en app som legat öppen över midnatt byter färg själv.
  document.body.classList.toggle("host", arHost());
  document.body.classList.toggle("vinter", arVinter());
  renderHalloweenPynt();
  updatePetAvatars("happy");
  updateStatsUI();
  renderTaskSections();
  renderBabyAvatar();
  setBubble(greetingForNow());
  document.getElementById("demo-badge").hidden = !DEMO_MODE;
}

/* ---------------------------------------------------------
   Ägget: dyker upp på nivå 30. Det spricker lite mer för varje dygn och
   kläcks på tredje dagen. Inga val och ingen text att läsa, bara något
   gulligt att gå och vänta på.
   --------------------------------------------------------- */
const BABY_NAMES = { kiwi: "Lillkiwi", fox: "Lillräv" };

const EGG_HATCH_DAYS = 6;

// 0 = helt ägg, 1 till 5 = en ny spricka för varje dygn, 6 = dags att kläckas.
function eggStage() {
  if (!state.eggFoundAt) return 0;
  const days = (Date.now() - new Date(state.eggFoundAt).getTime()) / 86400000;
  return clamp(Math.floor(days), 0, EGG_HATCH_DAYS);
}

function eggSVG(stage) {
  const crack = (d) =>
    `<path d="${d}" stroke="#8a6a4a" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const cracks = [
    crack("M40 60 l9 -8 -5 -9 8 -7"),
    crack("M62 88 l10 -7 -4 -10 11 -6"),
    crack("M28 92 l11 5 2 11 10 4"),
    crack("M52 34 l-8 8 7 8 -6 7"),
    crack("M70 110 l-10 3 -3 10 -9 4")
  ];
  return `
  <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="132" rx="26" ry="4" fill="#000" opacity="0.07"/>
    <path d="M50 12 C72 12 86 48 86 78 C86 108 70 126 50 126 C30 126 14 108 14 78 C14 48 28 12 50 12 Z"
          fill="#fdf3e3" stroke="#8a6a4a" stroke-width="4" stroke-linejoin="round"/>
    <ellipse cx="38" cy="52" rx="6" ry="4" fill="#e8d3b4"/>
    <ellipse cx="62" cy="72" rx="7" ry="5" fill="#e8d3b4"/>
    <ellipse cx="44" cy="96" rx="5" ry="4" fill="#e8d3b4"/>
    ${cracks.slice(0, stage).join("")}
  </svg>`;
}

function renderBabyAvatar() {
  const wrap = document.getElementById("baby-avatar-wrap");
  if (!wrap) return;

  const tag = document.getElementById("baby-name-tag");

  if (state.hasEgg) {
    wrap.hidden = false;
    document.getElementById("baby-avatar").innerHTML = eggSVG(eggStage());
    tag.hidden = true;
    return;
  }
  if (!state.hasBaby) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  document.getElementById("baby-avatar").innerHTML = petSVG(state.petType, "happy", 1);
  tag.hidden = false;
  tag.textContent = state.babyName;
}

function hatchEgg() {
  state.hasEgg = false;
  state.hasBaby = true;
  state.babyName = BABY_NAMES[state.petType] || "Lillen";
  saveState();
  renderBabyAvatar();
  showToast("Ägget kläcktes! 🐣", true);
  burstConfetti(50);
}

// Körs vid varje start och vid varje ny nivå: lägger ägget, visar nya
// sprickor en gång var, och kläcker när tiden är inne.
function checkEggAndBaby() {
  if (!state.hasEgg && !state.hasBaby && state.level >= state.eggLevel) {
    state.hasEgg = true;
    state.eggFoundAt = new Date().toISOString();
    state.eggStageSeen = 0;
    saveState();
    renderBabyAvatar();
    showToast("Ett ägg! 🥚", true);
    burstConfetti(30);
    return;
  }

  if (!state.hasEgg) return;

  const stage = eggStage();
  if (stage >= EGG_HATCH_DAYS) {
    hatchEgg();
    return;
  }
  if (stage > state.eggStageSeen) {
    state.eggStageSeen = stage;
    saveState();
    renderBabyAvatar();
    showToast("Ägget spricker! 🥚", true);
    burstConfetti(20);
  }
}

/* ---------------------------------------------------------
   Logik
   --------------------------------------------------------- */
function completeTask(taskId, sectionId) {
  const julstad = isJulstadTaskId(taskId);
  const doneMap = julstad ? state.julstadDone : state.completedToday;
  const rewardedMap = julstad ? state.julstadRewarded : state.rewardedToday;

  if (doneMap[taskId]) {
    delete doneMap[taskId];
    if (julstad) syncJulstadToggle(taskId, false);
    recordToday();
    renderTaskSections();
    updateStatsUI();
    return;
  }

  doneMap[taskId] = true;
  if (julstad) syncJulstadToggle(taskId, true);

  if (!rewardedMap[taskId]) {
    rewardedMap[taskId] = true;
    const reward = rewardForTask(taskId);
    if (reward !== "none") state.xp += XP_PER_TASK;
    if (reward === "food" || reward === "both") state.food = clamp(state.food + 1, 0, MAX_FOOD);
    if (reward === "love" || reward === "both") state.love = clamp(state.love + 1, 0, MAX_LOVE);
    state.totalCompleted += 1;
    if (julstad) state.julstadStars = (state.julstadStars || 0) + 1;

    const levelBefore = state.level;
    let leveledUp = false;
    while (state.xp >= xpToNext(state.level)) {
      state.xp -= xpToNext(state.level);
      state.level += 1;
      state.food = clamp(state.food + 2, 0, MAX_FOOD);
      state.love = clamp(state.love + 2, 0, MAX_LOVE);
      leveledUp = true;
    }

    showToast(pick(TASK_MESSAGES));
    if (reward !== "none") {
      burstConfetti(14);
      flashMood(reward === "love" ? "love" : "yum", 900);
      floatEmojiFromPet(reward === "love" ? "💚" : petCfg().foodEmoji);
    }

    if (leveledUp) {
      setTimeout(() => {
        showToast(pick(LEVEL_UP_MESSAGES), true);
        burstConfetti(30);
      }, 350);

      const newAccessory = artFor(state.petType).idle.find(
        (t) => t.level > levelBefore && t.level <= state.level
      );
      const newSizeTier = [7, 14, 20].find((l) => l > levelBefore && l <= state.level);
      let extraDelay = 900;
      if (newAccessory) {
        setTimeout(() => {
          showToast(`Nytt utseende: ${newAccessory.label}! ✨`, true);
          burstConfetti(24);
        }, extraDelay);
        extraDelay += 550;
      }
      if (newSizeTier) {
        setTimeout(() => {
          showToast("Djuret växte! 🌟", true);
          burstConfetti(24);
        }, extraDelay);
      }

      checkEggAndBaby();
    }

    const section = TASK_SECTIONS.find((s) => s.id === sectionId);
    const sectionDone = activeTasksForSection(section).every((t) => isTaskDone(t.id));
    if (sectionDone) {
      setTimeout(() => showToast(pick(SECTION_COMPLETE_MESSAGES)), leveledUp ? 750 : 400);
      burstConfetti(20);
    }

    // Julstäd räknas inte med i "allt klart idag"-firandet, det är en egen
    // flerdagarsgrej vid sidan av den vanliga dagslistan.
    if (!julstad && antalKlaradaForDatum() >= totalTasksToday()) {
      setTimeout(() => {
        showToast(pick(ALL_DONE_MESSAGES), true);
        burstConfetti(50);
      }, sectionDone ? 1100 : 500);
    }
  }

  recordToday();
  renderTaskSections();
  updateStatsUI();
}

function pulseBigAvatar() {
  const big = document.getElementById("pet-avatar-big");
  big.classList.add("pulse-once");
  setTimeout(() => big.classList.remove("pulse-once"), 500);
}

function feedPet() {
  if (state.food <= 0) return;
  const cfg = petCfg();
  state.food -= 1;
  state.hunger = clamp(state.hunger + 12, 0, 100);
  saveState();
  updateStatsUI();
  floatEmojiFromPet(cfg.foodEmoji);
  setBubble(pick(cfg.foodMessages));
  flashMood("yum", 900);
  pulseBigAvatar();
}

function lovePet() {
  if (state.love <= 0) return;
  state.love -= 1;
  state.happiness = clamp(state.happiness + 20, 0, 100);
  saveState();
  updateStatsUI();
  floatEmojiFromPet("💚");
  setBubble(pick(LOVE_MESSAGES));
  flashMood("love", 900);
  pulseBigAvatar();
}

/* ---------------------------------------------------------
   Startskärm
   --------------------------------------------------------- */
function initStartScreen() {
  let chosenPet = null;
  const choices = document.querySelectorAll(".pet-choice");
  const nameInput = document.getElementById("pet-name-input");
  const suggestions = document.getElementById("name-suggestions");
  const startBtn = document.getElementById("start-btn");

  function validateStart() {
    startBtn.disabled = !(chosenPet && nameInput.value.trim().length > 0);
  }

  // Namnförslag att trycka på, så Olle slipper skriva om han inte vill.
  function renderSuggestions() {
    suggestions.innerHTML = "";
    if (!chosenPet) return;
    PETS[chosenPet].names.forEach((name) => {
      const btn = document.createElement("button");
      btn.className = "name-chip";
      btn.type = "button";
      btn.textContent = name;
      btn.addEventListener("click", () => {
        nameInput.value = name;
        suggestions.querySelectorAll(".name-chip").forEach((c) => c.classList.remove("selected"));
        btn.classList.add("selected");
        validateStart();
      });
      suggestions.appendChild(btn);
    });
  }

  choices.forEach((btn) => {
    btn.querySelector(".pet-avatar-preview").innerHTML = petSVG(btn.dataset.pet, "happy", 1);
    btn.addEventListener("click", () => {
      chosenPet = btn.dataset.pet;
      choices.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      renderSuggestions();
      validateStart();
    });
  });

  nameInput.addEventListener("input", validateStart);

  startBtn.addEventListener("click", () => {
    if (!chosenPet || !nameInput.value.trim()) return;
    state.petType = chosenPet;
    state.petName = nameInput.value.trim().slice(0, 12);
    state.lastActiveDate = todayStr();
    saveState();
    showAppScreen();
  });
}

function showAppScreen() {
  document.getElementById("screen-start").classList.remove("active");
  document.getElementById("screen-app").classList.add("active");
  renderAll();
  checkEggAndBaby();
}

/* ---------------------------------------------------------
   Events
   --------------------------------------------------------- */
function initAppEvents() {
  document.getElementById("task-sections").addEventListener("click", (e) => {
    const speakBtn = e.target.closest(".speak-btn");
    if (speakBtn) {
      speak(speakBtn.dataset.speak);
      return;
    }
    const header = e.target.closest(".task-section-header");
    if (header) {
      const id = header.dataset.section;
      state.sectionsCollapsed[id] = !state.sectionsCollapsed[id];
      saveState();
      renderTaskSections();
      return;
    }
    const item = e.target.closest(".task-item");
    if (item) {
      if (item.classList.contains("locked")) return;
      completeTask(item.dataset.task, item.dataset.section);
    }
  });

  document.getElementById("feed-btn").addEventListener("click", feedPet);
  document.getElementById("love-btn").addEventListener("click", lovePet);

  document.getElementById("pet-bubble").addEventListener("click", (e) => speak(e.currentTarget.textContent));

  document.getElementById("reset-btn").addEventListener("click", () => {
    if (confirm("Vill du börja om från början? Allt sparat försvinner.")) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  });
}

/* ---------------------------------------------------------
   Init
   --------------------------------------------------------- */
// Föräldrapåfyllning. Två vägar in, för en app som ligger på hemskärmen har
// egen lagring skild från webbläsarens: en länk som öppnas i webbläsaren når
// alltså inte den kopia Olle använder. Därför finns påfyllningen också inuti
// appen, bakom ett långt tryck på nivåbrickan som han inte råkar göra.
function topUp() {
  state.hunger = 100;
  state.happiness = 100;
  state.food = MAX_FOOD;
  state.love = MAX_LOVE;
  state.lastStatDecayAt = new Date().toISOString();
  saveState();
  updateStatsUI();
  showToast("Påfyllt! 🍀", true);
  burstConfetti(30);
}

// Öppna appen med ?fyll=1 för att fylla lagret, och ?niva=2 för att sätta
// nivån. Erfarenheten rörs inte, så mätaren står kvar där den var.
// Parametrarna plockas bort ur adressen direkt, så en omladdning inte gör om
// det och han inte blir kvar på en länk som ändrar läget varje gång.
function applyUrlActions() {
  const params = new URLSearchParams(location.search);
  const fyll = params.get("fyll") === "1";
  const niva = parseInt(params.get("niva"), 10);
  const bytNiva = Number.isFinite(niva) && niva >= 1 && niva <= 99;
  // Värdet måste läsas ut nu, innan parametern plockas bort ur adressen.
  const spoke = params.get("halloween");
  const harSpoke = spoke === "1" || spoke === "0";
  if (!fyll && !bytNiva && !harSpoke) return;

  params.delete("fyll");
  params.delete("niva");
  params.delete("halloween");
  const rest = params.toString();
  history.replaceState(null, "", location.pathname + (rest ? "?" + rest : ""));

  if (!state.petType) return;

  if (harSpoke) {
    state.halloween = spoke === "1" ? "on" : "off";
    state.halloweenSatt = todayStr();
    saveState();
    showToast(spoke === "1" ? "Halloween på! 👻" : "Halloween av", true);
  }

  if (bytNiva) {
    state.level = niva;
    saveState();
    showToast("Nivå " + niva + "! 🌟", true);
  }
  if (fyll) topUp();
  else if (harSpoke) renderAll();
  else {
    updateStatsUI();
    updatePetAvatars();
  }
}

// Fem snabba tryck på nivåbrickan. Ett långt tryck lät smidigare men fungerar
// dåligt med finger: pekskärmen skickar små rörelser hela tiden, och webbläsaren
// lägger sig i med markering och långtrycksmeny. Tryck är entydiga.
const TOP_UP_TAPS = 5;
const TOP_UP_WINDOW_MS = 3000;

function initTopUpTaps() {
  const badge = document.getElementById("pet-level");
  if (!badge) return;

  let taps = 0;
  let timer = null;

  badge.addEventListener("click", () => {
    taps += 1;
    clearTimeout(timer);

    // liten puff som kvitto, och tydligare ju närmare man kommer
    badge.classList.remove("tapped");
    void badge.offsetWidth;
    badge.classList.add("tapped");
    if (taps >= 3) badge.textContent = "Nivå " + state.level + " " + "•".repeat(taps - 2);

    if (taps >= TOP_UP_TAPS) {
      taps = 0;
      updateStatsUI();
      if (confirm("Fylla på mat och kramar?")) topUp();
      return;
    }

    timer = setTimeout(() => {
      taps = 0;
      updateStatsUI();
    }, TOP_UP_WINDOW_MS);
  });
}

const HAMTNING_TIMEOUT_MS = 2500;

async function init() {
  loadExtras();
  initAppEvents();
  initTopUpTaps();
  registerServiceWorker();

  // Hämta hem det delade läget innan dagens nollställning. Gör vi tvärtom
  // nollställer en enhet som varit stängd över natten sitt eget gamla läge,
  // stämplar det som nytt och skriver över de andras framsteg. Appen får
  // aldrig fastna på det här, så en långsam uppkoppling ger upp efter en
  // stund och det sparade läget används.
  await Promise.race([
    hamtaLage(),
    new Promise((klar) => setTimeout(klar, HAMTNING_TIMEOUT_MS))
  ]);

  handleDailyReset();
  applyStatDecay();
  applyUrlActions();
  if (state.petType) recordToday();
  fetchExtras();
  syncStateToWorker();
  fetchJulstad();

  // hämta om när appen kommer fram igen, så den tar vid där en annan enhet
  // slutade och nya extrauppgifter dyker upp, och så Julstäd visar vad
  // Sassa/Emil hunnit bocka av medan appen låg still
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      hamtaLage();
      fetchExtras();
      syncStateToWorker();
      fetchJulstad();
    }
  });

  // pollar medan appen är öppen, så en avbockning i en annan app dyker upp
  // utan att man behöver byta flik och tillbaka
  setInterval(fetchJulstad, 20000);

  const vEl = document.getElementById("app-version");
  if (vEl) vEl.textContent = APP_VERSION;

  if (state.petType) {
    showAppScreen();
  } else {
    document.getElementById("screen-start").classList.add("active");
    initStartScreen();
  }
}

document.addEventListener("DOMContentLoaded", init);
