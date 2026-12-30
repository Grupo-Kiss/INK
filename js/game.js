(() => {
  const SAVE_KEY = "ink-web-save-v1";
  const DIRS = ["up", "left", "right", "down"];
  const DIR_LABEL = { up: "Norte", left: "Oeste", right: "Este", down: "Sur" };
  const DIR_ARROW = { up: "↑", left: "←", right: "→", down: "↓" };
  const DIR_MEANING = { up: "optimista", left: "conservador", right: "arriesgado", down: "pesimista" };
  const TONE_COLOR = {
    positive: "#50ffa0",
    careful: "#ffb446",
    risky: "#ff505a",
    negative: "#50aaff"
  };
  const CITY_IMAGES = [
    "alley", "rain", "dusk", "canal", "moon", "fog",
    "thomBack", "thomProfile", "scout", "warrior",
    "neonAlley", "tunnels", "factory", "rooftop", "temple", "station",
    "studio", "bridge", "graffiti", "window", "cloak", "sagePlaza",
    "mapTattoo", "cave", "plaza", "ritualAltar"
  ];

  const els = {
    title: document.getElementById("title-screen"),
    game: document.getElementById("game-screen"),
    card: document.getElementById("card"),
    art: document.getElementById("card-art"),
    speaker: document.getElementById("card-speaker"),
    titleText: document.getElementById("card-title"),
    text: document.getElementById("card-text"),
    compass: document.getElementById("compass"),
    preview: document.getElementById("preview"),
    previewText: document.getElementById("preview-text"),
    tutorial: document.getElementById("tutorial"),
    karma: document.getElementById("stat-karma"),
    clean: document.getElementById("stat-clean"),
    ink: document.getElementById("stat-ink"),
    reborns: document.getElementById("stat-reborns"),
    rebornsLabel: document.getElementById("stat-reborns-label"),
    level: document.getElementById("stat-level"),
    xp: document.getElementById("stat-xp"),
    bitacora: document.getElementById("bitacora-panel"),
    bitacoraBody: document.getElementById("bitacora-body"),
    bitacoraSub: document.getElementById("bitacora-sub"),
    tattooDetail: document.getElementById("tattoo-detail"),
    minigame: document.getElementById("minigame"),
    minigameTitle: document.getElementById("minigame-title"),
    minigameHelp: document.getElementById("minigame-help"),
    minigameBody: document.getElementById("minigame-body"),
    dialog: document.getElementById("dialog"),
    dialogTitle: document.getElementById("dialog-title"),
    dialogText: document.getElementById("dialog-text"),
    music: document.getElementById("music"),
    continueBtn: document.getElementById("btn-continue"),
    bitacoraTitle: document.getElementById("btn-bitacora-title"),
    fullscreenButtons: [
      document.getElementById("btn-fullscreen"),
      document.getElementById("btn-fullscreen-title")
    ]
  };

  const defaultState = () => ({
    karma: 100,
    clean: 0,
    ink: 0,
    level: 1,
    xp: 0,
    reborns: 0,
    nodeId: "tutorial-welcome",
    mode: "story",
    flags: {},
    tattoos: [],
    skin: 100,
    log: [],
    personality: { up: 0, left: 0, right: 0, down: 0 },
    seenEncounters: [],
    pendingTattoo: null,
    ritualDelay: 0,
    musicOn: false,
    tutorialHidden: false,
    lastCityImage: null,
    lastCityTitle: null,
    nightsDate: null,
    nightsLeft: 2,
    nightOpen: false,
    nightVow: null,
    nightVowDone: false,
    nightKarmaStart: 100,
    nightTattoosStart: 0,
    nightPersonality: { up: 0, left: 0, right: 0, down: 0 }
  });

  const NIGHTS_PER_DAY = 2;
  const VOWS = [
    { id: "recover", title: "Recuperar un eco", text: "Esta noche, remueve un tatuaje y guarda su historia.", rewardClean: 40, rewardInk: 0 },
    { id: "sell", title: "Vender una marca", text: "Esta noche, vende un tatuaje a un Marcaris.", rewardClean: 0, rewardInk: 2 },
    { id: "steady", title: "Llegar entero al ritual", text: "Esta noche, llega al umbral de limpieza con karma 40 o más.", rewardClean: 30, rewardInk: 0 },
    { id: "listen", title: "Escuchar a un Marcaris", text: "Esta noche, encuentra a Yonas, Dianna, Braston o Elihas y elige un camino.", rewardClean: 0, rewardInk: 1.5 }
  ];

  let state = defaultState();
  let currentCard = null;
  let drag = null;
  let busy = false;
  let bitacoraTab = "tattoos";
  let tattooFilter = "all";
  let tattooCategory = "all";
  let tattooQuery = "";
  let dialogQueue = [];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function pickCityImage() {
    const pool = CITY_IMAGES.filter((key) => key !== state.lastCityImage);
    const image = pick(pool.length ? pool : CITY_IMAGES);
    state.lastCityImage = image;
    return image;
  }
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const tattooById = (id) => INK_DATA.tattoos.find((t) => t.id === id);

  function syncSaveButtons() {
    const hasSave = Boolean(load());
    els.continueBtn.disabled = !hasSave;
    if (els.bitacoraTitle) els.bitacoraTitle.disabled = !hasSave;
  }

  function save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    els.continueBtn.disabled = false;
    if (els.bitacoraTitle) els.bitacoraTitle.disabled = false;
  }

  function migrateSave(saved) {
    const total = INK_DATA.tattoos.length;
    const owned = Array.isArray(saved.tattoos) ? saved.tattoos.length : 0;
    const remaining = Math.max(0, total - owned);
    if (!Number.isFinite(saved.skin) || saved.skin + owned < total) {
      saved.skin = remaining;
    }
    saved.flags = saved.flags || {};
    const log = Array.isArray(saved.log) ? saved.log : [];
    const playedOpenCity = saved.nodeId === "CITY"
      || saved.mode === "city"
      || owned > 1
      || log.some((item) => item.title === "Umbral de limpieza" || item.title === "Una encrucijada");
    if (saved.flags.firstTattoo && playedOpenCity && !saved.flags.chapter9Done) {
      saved.flags.chapter2Done = true;
      saved.flags.chapter3Done = true;
      saved.flags.chapter4Done = true;
      saved.flags.chapter5Done = true;
      saved.flags.chapter6Done = true;
      saved.flags.chapter7Done = true;
      saved.flags.chapter8Done = true;
      saved.flags.chapter9Done = true;
      saved.mode = "city";
      saved.nodeId = "CITY";
    }
    if (!Number.isFinite(saved.nightsLeft)) saved.nightsLeft = NIGHTS_PER_DAY;
    if (!saved.nightPersonality) saved.nightPersonality = { up: 0, left: 0, right: 0, down: 0 };
    return saved;
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return migrateSave({ ...defaultState(), ...JSON.parse(raw) });
    } catch {
      return null;
    }
  }

  function showScreen(name) {
    els.title.classList.toggle("active", name === "title");
    els.game.classList.toggle("active", name === "game");
  }

  function updateHud() {
    els.karma.textContent = Math.round(state.karma);
    els.clean.textContent = Math.round(state.clean);
    els.ink.textContent = Number(state.ink.toFixed(1));
    els.reborns.textContent = cityUnlocked()
      ? `${state.nightOpen ? NIGHTS_PER_DAY - state.nightsLeft : Math.max(0, NIGHTS_PER_DAY - state.nightsLeft)}/${NIGHTS_PER_DAY}`
      : state.reborns;
    if (els.rebornsLabel) els.rebornsLabel.textContent = cityUnlocked() ? "Noche" : "Reborns";
    els.level.textContent = state.level;
    els.xp.style.width = `${state.xp % 100}%`;
    const hideHint = state.tutorialHidden || Boolean(currentCard && currentCard.guide);
    els.tutorial.style.display = hideHint ? "none" : "block";
  }

  const STAT_INFO = {
    karma: {
      title: "Karma",
      text: "El karma es tu vida. En la historia, si llega a 0 reencarnas y sigues el capítulo. En la ciudad, cada vida es una noche: si el karma llega a 0, la noche se cierra. Hay dos noches por día. Conservas Clean, INK, nivel y la bitácora."
    },
    clean: {
      title: "Clean",
      text: "Clean son puntos de limpieza. Los ganas al decidir y al superar desafíos. Cuando tienes suficientes, un Marcaris te ofrece el ritual para remover un tatuaje."
    },
    ink: {
      title: "INK",
      text: "INK es la tinta de las historias. Sube cuando remueves un tatuaje y recuperas su eco. En el market de la bitácora puedes cambiar INK por Clean."
    }
  };

  function showStatInfo(key) {
    const info = STAT_INFO[key];
    if (!info) return;
    showDialog(info.title, info.text);
  }

  function showDialog(title, text, options = {}) {
    return new Promise((resolve) => {
      dialogQueue.push(resolve);
      els.dialogTitle.textContent = title;
      els.dialogText.textContent = text;
      const extra = document.getElementById("dialog-bitacora");
      if (extra) extra.hidden = !options.bitacora;
      els.dialog.classList.add("active");
    });
  }

  function closeDialog() {
    els.dialog.classList.remove("active");
    const extra = document.getElementById("dialog-bitacora");
    if (extra) extra.hidden = true;
    const resolve = dialogQueue.shift();
    if (resolve) resolve();
  }

  function cleanFragment(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }

  function stripEndPunct(text) {
    return cleanFragment(text).replace(/[.!?…]+$/g, "").trim();
  }

  function capitalize(text) {
    const value = cleanFragment(text);
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
  }

  function ensureSentence(text) {
    const value = capitalize(stripEndPunct(text));
    return value ? `${value}.` : "";
  }

  function needsAction(text) {
    return /\b(a|al|para|por|que|debía|debia|decidió|decidio|decid[ií]a|comenzó|comen[zc]o|empezó|empezo|impulsó|impulso|hora de|momento de|tiempo de|pensar en|obligado a|tentado a|propicio para|esencial|evitar|dejar de)$/i.test(stripEndPunct(text));
  }

  function needsPlace(text) {
    return /\b(en|hacia)$/i.test(stripEndPunct(text));
  }

  function needsTopic(text) {
    return /\b(sobre|dudar de|pensar sobre|reflexionar sobre)$/i.test(stripEndPunct(text));
  }

  function isFeminine(character) {
    return /(Tatuada|Dañada|Marcada|\bLa |\bla )/.test(character)
      || /^(Rita|Sofia|Luna|Tessa|Zara|Elena|Maya|Clara|Raven|Vera|Dahlia|Ivy|Nora|Laura|Penelope|Martha|Miriam|Moria)\b/.test(character);
  }

  function polishSpanish(text, feminine) {
    let value = cleanFragment(text)
      .replace(/(^|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ])a el\b/gi, "$1al")
      .replace(/(^|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ])de el\b/gi, "$1del")
      .replace(/\bal el\b/gi, "al")
      .replace(/\ba la la\b/gi, "a la");
    if (feminine) {
      value = value
        .replace(/atraído/g, "atraída")
        .replace(/perdido/g, "perdida")
        .replace(/observado/g, "observada")
        .replace(/aliviado/g, "aliviada")
        .replace(/tentado/g, "tentada")
        .replace(/obligado/g, "obligada")
        .replace(/lo llevó/g, "la llevó")
        .replace(/lo llevaron/g, "la llevaron")
        .replace(/lo distrajo/g, "la distrajo")
        .replace(/lo hizo/g, "la hizo")
        .replace(/lo hicieron/g, "la hicieron")
        .replace(/lo rodeaba/g, "la rodeaba")
        .replace(/lo envolvía/g, "la envolvía")
        .replace(/lo impulsó/g, "la impulsó")
        .replace(/lo invadió/g, "la invadió")
        .replace(/lo llenó/g, "la llenó")
        .replace(/lo inundó/g, "la inundó")
        .replace(/lo acechaba/g, "la acechaba")
        .replace(/lo cubría/g, "la cubría")
        .replace(/en él/g, "en ella")
        .replace(/de él/g, "de ella")
        .replace(/sí mismo/g, "sí misma");
    } else {
      value = value
        .replace(/atraída/g, "atraído")
        .replace(/perdida/g, "perdido")
        .replace(/observada/g, "observado")
        .replace(/aliviada/g, "aliviado")
        .replace(/tentada/g, "tentado")
        .replace(/obligada/g, "obligado")
        .replace(/sí misma/g, "sí mismo");
    }
    return value;
  }

  function generateStory() {
    const g = window.INK_GENERATOR;
    const character = cleanFragment(pick(g.characters));
    const start = cleanFragment(pick(g.starts));
    const place = cleanFragment(pick(g.places));
    const middle = cleanFragment(pick(g.middles));
    const action = stripEndPunct(pick(g.actions));
    const end = cleanFragment(pick(g.ends));
    const feminine = isFeminine(character);

    const startLine = /^(la|el|un|una|su|las|los)\b/i.test(start)
      ? `${character}. ${capitalize(start)} ${place}`
      : `${character} ${start} ${place}`;
    const opening = ensureSentence(polishSpanish(startLine.replace(/\bal el\b/gi, "al"), feminine));
    let development;
    if (needsPlace(middle)) {
      development = ensureSentence(polishSpanish(`${stripEndPunct(middle)} ${place}`, feminine));
    } else if (needsTopic(middle)) {
      development = ensureSentence(polishSpanish(`${stripEndPunct(middle)} lo ocurrido`, feminine));
    } else if (needsAction(middle)) {
      development = ensureSentence(polishSpanish(`${stripEndPunct(middle)} ${action}`, feminine));
    } else {
      development = ensureSentence(polishSpanish(middle, feminine));
    }

    return {
      place,
      text: [opening, development, ensureSentence(end)].filter(Boolean).join(" ")
    };
  }

  function cityDecision(dir) {
    const tone = { up: "positive", left: "careful", right: "risky", down: "negative" }[dir];
    const inkMap = { up: 0.2, left: 0.2, right: 0.6, down: 0 };
    const cleanMap = { up: 6, left: 12, right: 16, down: 0 };
    const karmaMap = { up: 0, left: -1, right: -3, down: 1 };
    return {
      text: pick(INK_DATA.cityChoices[dir]),
      next: "CITY",
      ink: inkMap[dir],
      clean: cleanMap[dir],
      karma: karmaMap[dir],
      tone,
      shadow: dir === "right"
    };
  }

  function makeCityCard() {
    if (state.ritualDelay <= 0 && state.clean >= nextTattooCost() && state.skin > 0 && !state.pendingTattoo) {
      state.pendingTattoo = nextLockedTattoo();
    }
    if (state.pendingTattoo) {
      const tattoo = tattooById(state.pendingTattoo);
      const cost = nextTattooCost();
      if (state.nightVow === "steady" && state.karma >= 40) state.nightVowDone = true;
      return {
        id: "ritual-city",
        speaker: "Limpiador Marcaris",
        title: tattoo.name,
        text: `Umbral de limpieza. El ritual pide ${cost} Clean para remover esta marca. Puedes honrar su historia, quitarla en silencio, venderla o esperar.`,
        image: "logo",
        artSrc: tattooImageSrc(tattoo),
        decisions: {
          up: { text: "Escuchar la historia y removerlo", next: "CITY", ink: 0.6, clean: -cost, karma: -1, tone: "positive", removeTattoo: tattoo.id },
          left: { text: "Removerlo con cuidado, en silencio", next: "CITY", ink: 0.4, clean: -cost, karma: -1, tone: "careful", removeTattoo: tattoo.id },
          right: { text: "Venderlo a un Marcaris desconocido", next: "CITY", ink: 0.8, clean: -Math.round(cost * 0.6), karma: -3, tone: "risky", removeTattoo: tattoo.id, sold: true },
          down: { text: "Todavía no estoy listo", next: "CITY", ink: -0.1, clean: 0, karma: -1, tone: "negative", skipTattoo: true }
        }
      };
    }

    const unseen = INK_DATA.encounters.filter((e) => !state.seenEncounters.includes(e.id));
    if (unseen.length && Math.random() < 0.28) {
      const encounter = pick(unseen);
      state.seenEncounters.push(encounter.id);
      return {
        ...encounter,
        decisions: Object.fromEntries(
          DIRS.map((dir) => [dir, { ...encounter.decisions[dir], next: "CITY" }])
        )
      };
    }

    let story = generateStory();
    for (let i = 0; i < 6 && capitalize(story.place) === state.lastCityTitle; i += 1) {
      story = generateStory();
    }
    const title = capitalize(story.place);
    state.lastCityTitle = title;
    return {
      id: "generated",
      speaker: "La ciudad",
      title,
      text: story.text,
      image: pickCityImage(),
      decisions: {
        up: cityDecision("up"),
        left: cityDecision("left"),
        right: cityDecision("right"),
        down: cityDecision("down")
      }
    };
  }

  function nextTattooCost() {
    const removed = state.tattoos.length;
    return 180 + removed * 16;
  }

  function nextLockedTattoo() {
    const owned = new Set(state.tattoos.map((t) => t.id));
    const available = INK_DATA.tattoos.filter((t) => !owned.has(t.id));
    return (available[0] || INK_DATA.tattoos[0]).id;
  }

  function pendingStoryChapter() {
    if (state.flags.firstTattoo && !state.flags.chapter2Done) return "ch2";
    if (state.flags.chapter2Done && !state.flags.chapter3Done) return "ch3";
    if (state.flags.chapter3Done && !state.flags.chapter4Done) return "ch4";
    if (state.flags.chapter4Done && !state.flags.chapter5Done) return "ch5";
    if (state.flags.chapter5Done && !state.flags.chapter6Done) return "ch6";
    if (state.flags.chapter6Done && !state.flags.chapter7Done) return "ch7";
    if (state.flags.chapter7Done && !state.flags.chapter8Done) return "ch8";
    if (state.flags.chapter8Done && !state.flags.chapter9Done) return "ch9";
    return null;
  }

  function todayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function cityUnlocked() {
    return Boolean(state.flags.chapter9Done) && !pendingStoryChapter()
      && (state.mode === "city" || state.nodeId === "CITY");
  }

  function vowById(id) {
    return VOWS.find((vow) => vow.id === id) || VOWS[0];
  }

  function refreshNights() {
    const today = todayKey();
    if (state.nightsDate !== today) {
      state.nightsDate = today;
      state.nightsLeft = NIGHTS_PER_DAY;
      state.nightOpen = false;
      state.nightVow = null;
      state.nightVowDone = false;
    }
    if (!Number.isFinite(state.nightsLeft)) state.nightsLeft = NIGHTS_PER_DAY;
  }

  function closedCityCard() {
    return {
      id: "city-closed",
      speaker: "La ciudad",
      title: "La ciudad duerme",
      text: "Hoy ya viviste tus dos noches. Lo ganado sigue en la bitácora. Mañana la ciudad vuelve a abrir dos vidas.",
      image: "moon",
      decisions: {
        up: { text: "Abrir la bitácora", next: "CITY", ink: 0, clean: 0, karma: 0, tone: "positive", openBitacora: true },
        left: { text: "Revisar la colección", next: "CITY", ink: 0, clean: 0, karma: 0, tone: "careful", openBitacora: true },
        right: { text: "Mirar el market", next: "CITY", ink: 0, clean: 0, karma: 0, tone: "risky", openBitacora: true },
        down: { text: "Esperar a mañana", next: "CITY", ink: 0, clean: 0, karma: 0, tone: "negative", openBitacora: true }
      }
    };
  }

  async function beginNight() {
    refreshNights();
    if (!cityUnlocked() || state.nightOpen || state.nightsLeft <= 0) return false;
    state.nightsLeft -= 1;
    state.nightOpen = true;
    state.karma = 100;
    state.nightKarmaStart = 100;
    state.nightTattoosStart = state.tattoos.length;
    state.nightPersonality = { up: 0, left: 0, right: 0, down: 0 };
    state.nightVowDone = false;
    state.nightVow = pick(VOWS).id;
    state.pendingTattoo = null;
    save();
    updateHud();
    renderCard();
    const vow = vowById(state.nightVow);
    const nightNumber = NIGHTS_PER_DAY - state.nightsLeft;
    await showDialog(
      `Noche ${nightNumber} de ${NIGHTS_PER_DAY}`,
      `${vow.title}. ${vow.text} Norte cuida el karma, oeste limpia con calma, este arriesga una sombra y sur guarda la vida.`
    );
    return true;
  }

  function markVowProgress(card, decision) {
    if (!state.nightOpen || state.nightVowDone) return;
    if (state.nightVow === "recover" && decision.removeTattoo && !decision.sold) state.nightVowDone = true;
    if (state.nightVow === "sell" && decision.removeTattoo && decision.sold) state.nightVowDone = true;
    if (state.nightVow === "listen" && ["yonas", "dianna", "braston", "elihas"].includes(card.id)) state.nightVowDone = true;
    if (state.nightVow === "steady" && card.id === "ritual-city" && state.karma >= 40) state.nightVowDone = true;
  }

  function dominantNightPath() {
    const counts = DIRS.map((dir) => ({ dir, n: state.nightPersonality[dir] || 0 }));
    const top = [...counts].sort((a, b) => b.n - a.n)[0];
    if (!top || !top.n) return "Todavía no hay un camino dominante.";
    return `Tu camino más usado fue ${DIR_LABEL[top.dir]} (${DIR_MEANING[top.dir]}).`;
  }

  async function endNight() {
    const vow = vowById(state.nightVow);
    if (state.nightVowDone) {
      state.clean += vow.rewardClean || 0;
      state.ink = Number((state.ink + (vow.rewardInk || 0)).toFixed(2));
    }
    const gained = Math.max(0, state.tattoos.length - (state.nightTattoosStart || 0));
    const spent = Math.max(0, (state.nightKarmaStart || 100) - 0);
    state.nightOpen = false;
    state.karma = 100;
    state.reborns += 1;
    state.pendingTattoo = null;
    save();
    updateHud();
    const reward = state.nightVowDone
      ? `Voto cumplido: ${vow.title}. ${vow.rewardClean ? `+${vow.rewardClean} Clean.` : ""} ${vow.rewardInk ? `+${vow.rewardInk} INK.` : ""}`.trim()
      : `Voto abierto: ${vow.title}. Lo ganado esta noche se queda igual.`;
    await showDialog(
      "La noche se cierra",
      `${reward} Tatuajes de esta noche: ${gained}. Karma al cierre: 0 de ${state.nightKarmaStart || 100}. ${dominantNightPath()} ${state.nightsLeft > 0 ? `Te queda ${state.nightsLeft} noche.` : "La ciudad duerme hasta mañana."}`
    );
    if (state.nightsLeft > 0) await beginNight();
  }

  function resolveCard() {
    const chapter = pendingStoryChapter();
    if (chapter) {
      const nodeId = String(state.nodeId || "");
      const onChapter = nodeId.startsWith(`${chapter}-`);
      const finishingPrev = (chapter === "ch2" && nodeId === "ritual-clean")
        || (chapter === "ch3" && nodeId === "ch2-end")
        || (chapter === "ch4" && nodeId === "ch3-end")
        || (chapter === "ch5" && nodeId === "ch4-end")
        || (chapter === "ch6" && nodeId === "ch5-end")
        || (chapter === "ch7" && nodeId === "ch6-end")
        || (chapter === "ch8" && nodeId === "ch7-end")
        || (chapter === "ch9" && nodeId === "ch8-end");
      state.mode = "story";
      if (!onChapter && !finishingPrev) state.nodeId = `${chapter}-start`;
    }
    if (state.mode === "city" || state.nodeId === "CITY") {
      state.mode = "city";
      state.nodeId = "CITY";
      currentCard = state.nightOpen ? makeCityCard() : closedCityCard();
      return currentCard;
    }
    const node = INK_DATA.nodes[state.nodeId] || INK_DATA.nodes["tutorial-welcome"];
    currentCard = { id: state.nodeId, ...node };
    return currentCard;
  }

  function applyCardArrival(card) {
    if (card.flags) Object.assign(state.flags, card.flags);
    if (card.rewardTattoo && !state.tattoos.some((tattoo) => tattoo.id === card.rewardTattoo)) {
      grantTattoo(card.rewardTattoo);
      state.skin = Math.max(0, state.skin - 1);
    }
    if (card.flags?.tutorialDone) {
      state.ritualDelay = Math.max(state.ritualDelay || 0, 5);
    }
    save();
    updateHud();
  }

  function renderCard() {
    const card = resolveCard();
    applyCardArrival(card);
    els.art.style.backgroundImage = `url("${card.artSrc || INK_DATA.images[card.image] || INK_DATA.images.fog}")`;
    els.speaker.textContent = card.speaker;
    els.titleText.textContent = card.title;
    els.text.textContent = card.text;
    els.compass.innerHTML = DIRS.map((dir) => {
      const decision = card.decisions[dir];
      return `<button class="choice ${dir}" data-dir="${dir}"><small>${DIR_ARROW[dir]} ${DIR_LABEL[dir]}</small>${decision.text}</button>`;
    }).join("");
    els.card.style.transform = "";
    els.card.style.opacity = "1";
    els.preview.classList.remove("show");
    updateHud();
  }

  function preview(dir) {
    if (!currentCard || !dir) return;
    const decision = currentCard.decisions[dir];
    els.previewText.textContent = `${DIR_ARROW[dir]} ${decision.text}`;
    els.previewText.style.color = TONE_COLOR[decision.tone] || "#fff";
    els.preview.classList.add("show");
    [...els.compass.children].forEach((btn) => btn.classList.toggle("active", btn.dataset.dir === dir));
  }

  function clearPreview() {
    els.preview.classList.remove("show");
    [...els.compass.children].forEach((btn) => btn.classList.remove("active"));
  }

  function hideTutorial() {
    if (!state.tutorialHidden) {
      state.tutorialHidden = true;
      els.tutorial.style.display = "none";
    }
  }

  function gainXp(amount) {
    state.xp += amount;
    while (state.xp >= 100) {
      state.xp -= 100;
      state.level += 1;
    }
  }

  async function applyDecision(dir) {
    if (busy || !currentCard) return;
    const decision = currentCard.decisions[dir];
    if (!decision) return;
    if (decision.openBitacora) {
      openBitacora();
      return;
    }
    busy = true;
    hideTutorial();

    if (decision.minigame) {
      const won = await runMinigame(decision.minigame);
      if (!won) {
        state.karma -= 6;
        state.clean += 4;
        await showDialog("El desafío resiste", "No salió limpio. Pierdes karma, pero el camino sigue abierto.");
      } else {
        state.clean += 100;
        await showDialog("Desafío superado", "El miedo cede. Ganas 100 puntos Clean.");
      }
    }

    state.karma = clamp(state.karma + (decision.karma || 0), 0, 100);
    state.clean = Math.max(0, state.clean + (decision.clean || 0));
    state.ink = Math.max(0, Number((state.ink + (decision.ink || 0)).toFixed(2)));
    state.personality[dir] += 1;
    if (state.nightOpen) state.nightPersonality[dir] = (state.nightPersonality[dir] || 0) + 1;
    gainXp(8 + Math.round((decision.ink || 0) * 10));
    markVowProgress(currentCard, decision);
    if (decision.shadow && state.mode === "city" && Math.random() < 0.35) {
      state.karma = clamp(state.karma - 4, 0, 100);
      await showDialog("Una sombra te sigue", "El camino del este cobró de más. Pierdes 4 de karma.");
    }

    if (decision.removeTattoo) {
      grantTattoo(decision.removeTattoo, decision.sold);
      state.pendingTattoo = null;
      state.ritualDelay = 4;
      state.skin = Math.max(0, state.skin - 1);
    }
    if (decision.skipTattoo) {
      state.pendingTattoo = null;
      state.ritualDelay = 8;
    }
    if (decision.next === "CITY") state.mode = "city";
    if (state.flags.chapter9Done && state.mode === "city" && !state.nightOpen) {
      refreshNights();
    }
    if (state.mode === "city" && !decision.skipTattoo && !decision.removeTattoo && state.ritualDelay > 0) {
      state.ritualDelay -= 1;
    }

    state.log.unshift({
      title: currentCard.title,
      speaker: currentCard.speaker,
      choice: decision.text,
      dir,
      karma: decision.karma || 0,
      clean: decision.clean || 0,
      ink: decision.ink || 0,
      at: Date.now()
    });
    state.log = state.log.slice(0, 80);

    const next = decision.next || "CITY";
    state.nodeId = next;
    save();
    updateHud();

    if (decision.removeTattoo) {
      const recovered = tattooById(decision.removeTattoo);
      await showDialog(
        decision.sold ? "Tatuaje vendido" : "Historia recuperada",
        decision.sold
          ? `${recovered.name} pasó a un Marcaris. Su eco queda en la bitácora.`
          : `${recovered.name} quedó guardado en la bitácora. La ciudad sigue abierta.`,
        { bitacora: true }
      );
    }

    if (state.karma <= 0) {
      if (cityUnlocked() && state.nightOpen) await endNight();
      else await reincarnate();
    }

    if (state.flags.chapter9Done && state.mode === "city" && !state.nightOpen && state.nightsLeft > 0) {
      await beginNight();
    }

    els.card.style.opacity = "0";
    setTimeout(() => {
      renderCard();
      busy = false;
    }, 180);
  }

  function grantTattoo(id, sold) {
    if (state.tattoos.some((t) => t.id === id)) return;
    const tattoo = tattooById(id);
    if (!tattoo) return;
    state.tattoos.push({
      ...tattoo,
      acquiredAt: new Date().toLocaleDateString("es-AR"),
      status: sold ? "vendido" : "removido"
    });
    state.ink = Number((state.ink + tattoo.ink).toFixed(2));
    if (sold) state.clean += Math.round(tattoo.market / 2);
  }

  async function reincarnate() {
    state.reborns += 1;
    state.karma = 100;
    state.seenEncounters = [];
    state.pendingTattoo = null;
    state.ritualDelay = 3;
    const chapter = pendingStoryChapter();
    if (chapter) {
      state.mode = "story";
      state.nodeId = `${chapter}-start`;
    } else {
      state.mode = "city";
      state.nodeId = "CITY";
    }
    gainXp(25);
    save();
    await showDialog(
      "Has reencarnado",
      "Tus memorias persisten en la tinta. Conservas Clean, INK, nivel y los tatuajes de la bitácora. La historia sigue: esta reencarnación no gasta una noche de la ciudad."
    );
  }

  function runMinigame(type) {
    return new Promise((resolve) => {
      els.minigame.classList.add("active");
      if (type === "targets") startTargets(resolve);
      else if (type === "hypnosis") startHypnosis(resolve);
      else if (type === "ttt") startTtt(resolve);
      else startTetris(resolve);
    });
  }

  function endMinigame(resolve, won) {
    els.minigame.classList.remove("active");
    els.minigameBody.innerHTML = "";
    resolve(won);
  }

  function startTargets(resolve) {
    els.minigameTitle.textContent = "Tiro al blanco";
    els.minigameHelp.textContent = "Toca 4 marcas de neón. Cada una dura unos segundos.";
    els.minigameBody.innerHTML = `<div class="targets" id="targets"></div><p class="muted" id="mg-score">0 / 4</p>`;
    const box = document.getElementById("targets");
    let hits = 0;
    let left = 6;
    let closed = false;
    const finish = (won) => {
      if (closed) return;
      closed = true;
      endMinigame(resolve, won);
    };
    const spawn = () => {
      if (closed) return;
      if (hits >= 4) return finish(true);
      if (left <= 0) return finish(hits >= 4);
      const t = document.createElement("button");
      t.className = "target";
      t.style.left = `${8 + Math.random() * 68}%`;
      t.style.top = `${8 + Math.random() * 58}%`;
      t.onclick = () => {
        if (closed || !t.isConnected) return;
        hits += 1;
        left -= 1;
        document.getElementById("mg-score").textContent = `${hits} / 4`;
        t.remove();
        spawn();
      };
      box.appendChild(t);
      setTimeout(() => {
        if (closed || !t.isConnected) return;
        left -= 1;
        t.remove();
        spawn();
      }, 2800);
    };
    spawn();
  }

  function startHypnosis(resolve) {
    els.minigameTitle.textContent = "Hipnosis";
    els.minigameHelp.textContent = "Mantén pulsado y suelta cuando la barra esté en la zona verde.";
    els.minigameBody.innerHTML = `<div class="meter"><i id="hypno-bar"></i><b class="meter-zone"></b></div><button class="btn primary" id="hypno-btn">Sostener</button>`;
    const bar = document.getElementById("hypno-bar");
    const btn = document.getElementById("hypno-btn");
    let value = 0;
    let dir = 1;
    let holding = false;
    const timer = setInterval(() => {
      if (!holding) return;
      value += dir * 3;
      if (value >= 100 || value <= 0) dir *= -1;
      bar.style.width = `${value}%`;
    }, 40);
    const stop = () => {
      if (!holding) return;
      holding = false;
      clearInterval(timer);
      endMinigame(resolve, value >= 58 && value <= 90);
    };
    btn.addEventListener("pointerdown", (e) => {
      holding = true;
      btn.setPointerCapture(e.pointerId);
    });
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointercancel", stop);
  }

  function startTtt(resolve) {
    els.minigameTitle.textContent = "La X";
    els.minigameHelp.textContent = "Gana o empata el tatetí contra la sombra.";
    els.minigameBody.innerHTML = `<div class="ttt" id="ttt"></div>`;
    const board = Array(9).fill("");
    const root = document.getElementById("ttt");
    const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const winner = () => {
      for (const [a,b,c] of lines) {
        if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
      }
      return board.every(Boolean) ? "draw" : null;
    };
    const draw = () => {
      root.innerHTML = board.map((v, i) => `<button data-i="${i}">${v}</button>`).join("");
    };
    const ai = () => {
      const empty = board.map((v, i) => v ? null : i).filter((v) => v !== null);
      if (!empty.length) return;
      board[pick(empty)] = "O";
    };
    draw();
    root.onclick = (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const i = Number(btn.dataset.i);
      if (board[i]) return;
      board[i] = "X";
      let result = winner();
      if (!result) {
        ai();
        result = winner();
      }
      draw();
      if (result) endMinigame(resolve, result !== "O");
    };
  }

  function startTetris(resolve) {
    els.minigameTitle.textContent = "Pieza de tetris";
    els.minigameHelp.textContent = "Encaja 4 piezas tocando la columna correcta. Tienes tiempo de sobra.";
    els.minigameBody.innerHTML = `<p class="muted" id="tet-score">0 / 4</p><div class="compass" id="tet-cols"></div>`;
    let score = 0;
    let needed = Math.floor(Math.random() * 4);
    const labels = ["I", "O", "T", "L"];
    const render = () => {
      document.getElementById("tet-score").textContent = `${score} / 4 · busca la columna ${labels[needed]}`;
      document.getElementById("tet-cols").innerHTML = labels.map((label, i) => `<button class="choice" data-i="${i}">${label}</button>`).join("");
    };
    render();
    document.getElementById("tet-cols").onclick = (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (Number(btn.dataset.i) === needed) score += 1;
      if (score >= 4) return endMinigame(resolve, true);
      needed = Math.floor(Math.random() * 4);
      render();
    };
    setTimeout(() => {
      if (els.minigame.classList.contains("active")) endMinigame(resolve, score >= 3);
    }, 20000);
  }

  function ownedTattoo(id) {
    return state.tattoos.find((tattoo) => tattoo.id === id);
  }

  function collectionStats() {
    const total = INK_DATA.tattoos.length;
    const owned = state.tattoos.length;
    const sold = state.tattoos.filter((tattoo) => tattoo.status === "vendido").length;
    const kept = owned - sold;
    const ink = state.tattoos.reduce((sum, tattoo) => sum + (tattoo.ink || 0), 0);
    const market = state.tattoos.reduce((sum, tattoo) => sum + (tattoo.market || 0), 0);
    return { total, owned, sold, kept, ink, market };
  }

  function syncBitacoraChrome() {
    const stats = collectionStats();
    if (els.bitacoraSub) {
      els.bitacoraSub.textContent = `${stats.owned}/${stats.total} historias · ${state.skin} ecos en la piel`;
    }
    document.querySelectorAll(".tab").forEach((tab) => {
      if (tab.dataset.tab === "tattoos") tab.textContent = `Tatuajes ${stats.owned}/${stats.total}`;
      if (tab.dataset.tab === "log") tab.textContent = `Decisiones ${state.log.length}`;
      if (tab.dataset.tab === "market") tab.textContent = "Market";
    });
  }

  function tattooImageSrc(catalog) {
    return (catalog && catalog.image) || "assets/art/tattoos/placeholder.svg";
  }

  function closeTattooDetail() {
    if (!els.tattooDetail) return;
    els.tattooDetail.hidden = true;
    els.tattooDetail.classList.remove("active");
    els.tattooDetail.innerHTML = "";
  }

  function openTattooDetail(id, locked) {
    const catalog = tattooById(id);
    if (!catalog || !els.tattooDetail) return;
    const owned = ownedTattoo(id);
    els.tattooDetail.hidden = false;
    els.tattooDetail.classList.add("active");
    if (locked || !owned) {
      els.tattooDetail.innerHTML = `
        <button class="btn ghost detail-back" id="btn-close-detail">Volver</button>
        <p class="detail-kicker">Historia sellada</p>
        <h3>Aún no recuperaste esta marca</h3>
        <p class="muted">${catalog.category} · ${catalog.rarity} · ${catalog.size}</p>
        <p>Cuando limpies este tatuaje, su historia va a vivir acá. Mientras tanto, solo se ve el rastro.</p>
        <div class="detail-stats">
          <span>INK ?</span>
          <span>Market ?</span>
          <span>Clean ${catalog.clean}</span>
        </div>`;
    } else {
      els.tattooDetail.innerHTML = `
        <button class="btn ghost detail-back" id="btn-close-detail">Volver</button>
        <img class="detail-art" src="${tattooImageSrc(catalog)}" alt="${owned.name}" />
        <p class="detail-kicker">${owned.status === "vendido" ? "Vendido a un Marcaris" : "Removido y guardado"}</p>
        <h3>${owned.name}</h3>
        <p class="muted">${owned.category} · ${owned.rarity} · ${owned.size}</p>
        <p class="detail-story">${owned.story}</p>
        <div class="detail-stats">
          <span>INK ${owned.ink}</span>
          <span>Market ${owned.market}</span>
          <span>Clean ${owned.clean}</span>
        </div>
        <p class="muted">Recuperado el ${owned.acquiredAt}</p>`;
    }
    const back = document.getElementById("btn-close-detail");
    if (back) back.onclick = closeTattooDetail;
  }

  function tattooTile(catalog) {
    const owned = ownedTattoo(catalog.id);
    if (!owned) {
      return `<button type="button" class="tattoo-tile locked" data-tattoo="${catalog.id}" data-locked="1">
        <span class="tile-mark">?</span>
        <strong>Historia sellada</strong>
        <small>${catalog.category} · ${catalog.rarity}</small>
      </button>`;
    }
    return `<button type="button" class="tattoo-tile ${owned.status === "vendido" ? "sold" : "kept"}" data-tattoo="${catalog.id}">
      <img class="tile-art" src="${tattooImageSrc(catalog)}" alt="" />
      <strong>${owned.name}</strong>
      <small>${owned.category} · ${owned.rarity}</small>
      <em>${owned.status}</em>
    </button>`;
  }

  function renderTattooCollection() {
    const stats = collectionStats();
    const filters = [
      { id: "all", label: "Todas" },
      { id: "kept", label: `Guardadas ${stats.kept}` },
      { id: "sold", label: `Vendidas ${stats.sold}` },
      { id: "locked", label: `Selladas ${stats.total - stats.owned}` }
    ];
    const query = tattooQuery.trim().toLowerCase();
    const items = INK_DATA.tattoos.filter((catalog) => {
      const owned = ownedTattoo(catalog.id);
      if (tattooFilter === "kept" && !(owned && owned.status !== "vendido")) return false;
      if (tattooFilter === "sold" && !(owned && owned.status === "vendido")) return false;
      if (tattooFilter === "locked" && owned) return false;
      if (tattooCategory !== "all" && catalog.category !== tattooCategory) return false;
      if (!query) return true;
      const haystack = `${catalog.name} ${catalog.category} ${catalog.rarity} ${owned ? owned.story : ""}`.toLowerCase();
      return haystack.includes(query);
    }).sort((a, b) => {
      const rank = (catalog) => {
        const owned = ownedTattoo(catalog.id);
        if (owned && owned.status !== "vendido") return 0;
        if (owned) return 1;
        return 2;
      };
      return rank(a) - rank(b);
    });
    const categories = ["all", ...new Set(INK_DATA.tattoos.map((tattoo) => tattoo.category))];
    els.bitacoraBody.innerHTML = `
      <article class="collection-hero">
        <div class="body-map">
          <div class="skin"><div class="ink-layer" style="opacity:${clamp(state.skin / Math.max(INK_DATA.tattoos.length, 1), 0.12, 1)}"></div></div>
          <div>
            <strong>Colección de ecos</strong>
            <p class="muted">${stats.owned} de ${stats.total} historias recuperadas. ${state.skin} marcas siguen en el cuerpo.</p>
            <div class="collect-bar"><i style="width:${Math.round((stats.owned / stats.total) * 100)}%"></i></div>
          </div>
        </div>
        <div class="collect-meta">
          <span><b>${stats.ink}</b> INK reunido</span>
          <span><b>${stats.market}</b> valor market</span>
        </div>
      </article>
      <label class="search-wrap">
        <span class="muted">Buscar</span>
        <input id="tattoo-search" type="search" placeholder="Nombre, categoría o historia" value="${tattooQuery.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}" />
      </label>
      <div class="filter-row">
        ${filters.map((filter) => `<button type="button" class="filter-chip ${tattooFilter === filter.id ? "active" : ""}" data-filter="${filter.id}">${filter.label}</button>`).join("")}
      </div>
      <div class="filter-row">
        ${categories.map((category) => `<button type="button" class="filter-chip ${tattooCategory === category ? "active" : ""}" data-category="${category}">${category === "all" ? "Todas las categorías" : category}</button>`).join("")}
      </div>
      ${stats.owned ? "" : `<p class="muted empty-note">Todavía no removiste ningún tatuaje. Completa el ritual del primer nivel para abrir la primera historia.</p>`}
      ${items.length ? `<div class="tattoo-grid">${items.map(tattooTile).join("")}</div>` : `<p class="muted empty-note">No hay tatuajes en este filtro.</p>`}`;
    els.bitacoraBody.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.onclick = () => {
        tattooFilter = btn.dataset.filter;
        renderBitacora();
      };
    });
    els.bitacoraBody.querySelectorAll("[data-category]").forEach((btn) => {
      btn.onclick = () => {
        tattooCategory = btn.dataset.category;
        renderBitacora();
      };
    });
    const search = document.getElementById("tattoo-search");
    if (search) {
      search.oninput = () => {
        tattooQuery = search.value;
        renderBitacora();
        const again = document.getElementById("tattoo-search");
        if (again) {
          again.focus();
          again.setSelectionRange(tattooQuery.length, tattooQuery.length);
        }
      };
    }
    els.bitacoraBody.querySelectorAll("[data-tattoo]").forEach((btn) => {
      btn.onclick = () => openTattooDetail(btn.dataset.tattoo, btn.dataset.locked === "1");
    });
  }

  function renderBitacora() {
    const body = els.bitacoraBody;
    closeTattooDetail();
    syncBitacoraChrome();
    if (bitacoraTab === "tattoos") {
      renderTattooCollection();
    } else if (bitacoraTab === "log") {
      const counts = DIRS.map((dir) => ({ dir, n: state.personality[dir] || 0 }));
      const total = counts.reduce((sum, item) => sum + item.n, 0);
      const top = [...counts].sort((a, b) => b.n - a.n)[0];
      const bias = total && top.n
        ? `Tu camino más usado es ${DIR_LABEL[top.dir]} (${DIR_MEANING[top.dir]}): ${top.n} de ${total} decisiones.`
        : "Todavía no hay un camino dominante.";
      const summary = `
        <article class="log-summary">
          <strong>Para qué sirve</strong>
          <p>Aquí queda cada elección: la carta, la dirección y lo que hiciste. Sirve para recordar tu historia, ver si te inclinas al optimismo, el riesgo, la cautela o la duda, y entender por qué cambió el karma.</p>
          <p class="muted">${bias}</p>
          <div class="log-counts">
            ${counts.map((item) => `<span>${DIR_ARROW[item.dir]} ${DIR_LABEL[item.dir]} <strong>${item.n}</strong></span>`).join("")}
          </div>
        </article>`;
      body.innerHTML = summary + (state.log.length
        ? state.log.map((item) => {
          const when = item.at ? new Date(item.at).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }) : "";
          const deltas = [
            item.karma ? `Karma ${item.karma > 0 ? "+" : ""}${item.karma}` : "",
            item.clean ? `Clean ${item.clean > 0 ? "+" : ""}${item.clean}` : "",
            item.ink ? `INK ${item.ink > 0 ? "+" : ""}${item.ink}` : ""
          ].filter(Boolean).join(" · ");
          return `<article class="log-item">
            <strong>${item.title}</strong>
            ${item.speaker ? `<p class="muted">${item.speaker}</p>` : ""}
            <p>${DIR_ARROW[item.dir] || ""} ${DIR_LABEL[item.dir] || ""} · ${DIR_MEANING[item.dir] || ""}</p>
            <p>${item.choice}</p>
            ${deltas ? `<p class="muted">${deltas}</p>` : ""}
            ${when ? `<p class="muted">${when}</p>` : ""}
          </article>`;
        }).join("")
        : `<p class="muted">Aún no hay decisiones registradas. Cada carta que elijas aparece aquí.</p>`);
    } else {
      const stats = collectionStats();
      const canBuy = state.ink >= 8;
      const tradeHint = !state.flags.market
        ? "El market se abre al terminar el primer ritual."
        : canBuy
          ? `Tienes ${Number(state.ink.toFixed(1))} INK. El cambio está disponible.`
          : `Tienes ${Number(state.ink.toFixed(1))} INK. Hacen falta 8 para intercambiar.`;
      body.innerHTML = `
        <article class="market-item">
          <h3>Cambiar INK por Clean</h3>
          <p class="muted">Los Marcaris cambian 8 INK por 120 puntos Clean.</p>
          <p class="muted">${tradeHint}</p>
          <button class="btn" id="btn-trade" ${canBuy && state.flags.market ? "" : "disabled"}>Intercambiar</button>
        </article>
        <article class="market-item">
          <h3>Valor de la colección</h3>
          <p class="muted">${state.flags.market ? "El market está abierto." : "El market se abre al terminar el primer ritual."}</p>
          <p><b>${stats.market}</b> créditos de historia · ${stats.owned} piezas</p>
        </article>
        ${state.tattoos.length ? `<div class="market-list">${state.tattoos.map((tattoo) => `
          <button type="button" class="market-row" data-tattoo="${tattoo.id}">
            <img class="market-art" src="${tattooImageSrc(tattooById(tattoo.id) || tattoo)}" alt="" />
            <span>
              <strong>${tattoo.name}</strong>
              <small>${tattoo.status} · ${tattoo.category}</small>
            </span>
            <b>${tattoo.market}</b>
          </button>`).join("")}</div>` : `<p class="muted empty-note">Cuando recuperes un tatuaje, vas a poder ver su valor acá.</p>`}`;
      body.querySelectorAll("[data-tattoo]").forEach((btn) => {
        btn.onclick = () => openTattooDetail(btn.dataset.tattoo, false);
      });
      const trade = document.getElementById("btn-trade");
      if (trade) {
        trade.onclick = () => {
          if (state.ink < 8) return;
          state.ink = Number((state.ink - 8).toFixed(2));
          state.clean += 120;
          save();
          updateHud();
          renderBitacora();
        };
      }
    }
  }

  function openBitacora() {
    if (!els.game.classList.contains("active")) {
      const saved = load();
      if (!saved) return;
      state = saved;
    }
    els.bitacora.classList.add("active");
    renderBitacora();
  }

  function closeBitacora() {
    closeTattooDetail();
    els.bitacora.classList.remove("active");
  }

  async function startGame(fresh) {
    state = fresh ? defaultState() : (load() || defaultState());
    refreshNights();
    showScreen("game");
    if (!fresh && cityUnlocked() && !state.nightOpen && state.nightsLeft > 0) {
      await beginNight();
    }
    renderCard();
    save();
  }

  function pointerDir(dx, dy) {
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return null;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  }

  function onPointerDown(e) {
    if (busy || els.bitacora.classList.contains("active") || els.minigame.classList.contains("active") || els.dialog.classList.contains("active")) return;
    if (e.target.closest("button")) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    els.card.setPointerCapture(e.pointerId);
    hideTutorial();
  }

  function onPointerMove(e) {
    if (!drag) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    const rot = drag.dx * 0.08;
    els.card.style.transform = `translate(${drag.dx}px, ${drag.dy}px) rotate(${rot}deg)`;
    const dir = pointerDir(drag.dx, drag.dy);
    if (dir) preview(dir);
    else clearPreview();
  }

  function onPointerUp() {
    if (!drag) return;
    const dir = pointerDir(drag.dx, drag.dy);
    const far = Math.abs(drag.dx) > 90 || Math.abs(drag.dy) > 90;
    els.card.style.transform = "";
    clearPreview();
    drag = null;
    if (far && dir) applyDecision(dir);
  }

  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isImmersive() {
    return Boolean(fullscreenElement()) || document.body.classList.contains("immersive");
  }

  function syncFullscreenUi() {
    const active = isImmersive();
    els.fullscreenButtons.forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle("active", active);
      if (btn.id === "btn-fullscreen") {
        btn.textContent = active ? "🡼" : "⛶";
        btn.title = active ? "Salir de pantalla completa" : "Pantalla completa";
        btn.setAttribute("aria-label", btn.title);
      } else {
        btn.textContent = active ? "Salir de pantalla completa" : "Pantalla completa";
      }
    });
  }

  async function toggleFullscreen() {
    try {
      if (fullscreenElement()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
      } else if (document.body.classList.contains("immersive")) {
        document.body.classList.remove("immersive");
      } else {
        const root = document.documentElement;
        const request = root.requestFullscreen || root.webkitRequestFullscreen;
        if (request) {
          await request.call(root);
        } else {
          document.body.classList.add("immersive");
        }
      }
    } catch {
      document.body.classList.toggle("immersive", !document.body.classList.contains("immersive"));
    }
    syncFullscreenUi();
  }

  function bind() {
    document.getElementById("btn-new").onclick = () => startGame(true);
    document.getElementById("btn-continue").onclick = () => startGame(false);
    document.getElementById("btn-howto").onclick = () => {
      showDialog(
        "Cómo se juega",
        "Desliza la carta o toca una dirección. Norte es optimista, este es arriesgado, oeste es conservador y sur es pesimista. El karma es tu vida: si llega a 0, reencarnas y conservas Clean, INK y la bitácora. La historia de Thom no tiene tope diario. Cuando se abre la ciudad, cada vida es una noche y hay dos noches por día. Cada noche trae un voto: recuperar un eco, vender una marca, llegar entero al ritual o escuchar a un Marcaris. Norte cuida el karma, oeste limpia con calma, este arriesga una sombra y sur guarda la vida. Si se acaban las dos noches, la ciudad duerme hasta mañana y la bitácora sigue abierta. Abre la bitácora con el botón Bitácora o la tecla B. Usa Pantalla completa o la tecla F para jugar a pantalla completa."
      );
    };
    els.fullscreenButtons.forEach((btn) => {
      if (btn) btn.onclick = () => toggleFullscreen();
    });
    document.addEventListener("fullscreenchange", syncFullscreenUi);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUi);
    document.getElementById("dialog-ok").onclick = closeDialog;
    const dialogBitacora = document.getElementById("dialog-bitacora");
    if (dialogBitacora) {
      dialogBitacora.onclick = () => {
        closeDialog();
        openBitacora();
      };
    }
    document.querySelectorAll(".hud .stat").forEach((btn) => {
      btn.onclick = () => showStatInfo(btn.dataset.info);
    });
    document.getElementById("btn-bitacora").onclick = openBitacora;
    if (els.bitacoraTitle) els.bitacoraTitle.onclick = openBitacora;
    document.getElementById("btn-close-bitacora").onclick = closeBitacora;
    document.getElementById("btn-music").onclick = async () => {
      if (state.musicOn) {
        els.music.pause();
        state.musicOn = false;
      } else {
        try { await els.music.play(); state.musicOn = true; } catch { /* autoplay blocked */ }
      }
      save();
    };
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.onclick = () => {
        bitacoraTab = tab.dataset.tab;
        document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === tab));
        closeTattooDetail();
        renderBitacora();
      };
    });
    els.compass.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-dir]");
      if (btn) applyDecision(btn.dataset.dir);
    });
    els.card.addEventListener("pointerdown", onPointerDown);
    els.card.addEventListener("pointermove", onPointerMove);
    els.card.addEventListener("pointerup", onPointerUp);
    els.card.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("keydown", (e) => {
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        if (els.tattooDetail && els.tattooDetail.classList.contains("active")) closeTattooDetail();
        else if (els.bitacora.classList.contains("active")) closeBitacora();
        else if (!els.minigame.classList.contains("active") && !els.dialog.classList.contains("active")) openBitacora();
        return;
      }
      if (e.key === "Escape" && els.bitacora.classList.contains("active")) {
        if (els.tattooDetail && els.tattooDetail.classList.contains("active")) closeTattooDetail();
        else closeBitacora();
        return;
      }
      const map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
      if (!map[e.key] || !els.game.classList.contains("active")) return;
      if (els.dialog.classList.contains("active") || els.bitacora.classList.contains("active") || els.minigame.classList.contains("active")) return;
      e.preventDefault();
      preview(map[e.key]);
      applyDecision(map[e.key]);
    });
  }

  function init() {
    bind();
    syncSaveButtons();
    syncFullscreenUi();
  }

  init();
})();
