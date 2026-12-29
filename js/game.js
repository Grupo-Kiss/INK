(() => {
  const SAVE_KEY = "ink-web-save-v1";
  const DIRS = ["up", "left", "right", "down"];
  const DIR_LABEL = { up: "Norte", left: "Oeste", right: "Este", down: "Sur" };
  const DIR_ARROW = { up: "↑", left: "←", right: "→", down: "↓" };
  const TONE_COLOR = {
    positive: "#50ffa0",
    careful: "#ffb446",
    risky: "#ff505a",
    negative: "#50aaff"
  };
  const CITY_IMAGES = ["alley", "rain", "dusk", "canal", "moon", "fog", "thomBack", "thomProfile", "scout", "warrior"];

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
    level: document.getElementById("stat-level"),
    xp: document.getElementById("stat-xp"),
    bitacora: document.getElementById("bitacora-panel"),
    bitacoraBody: document.getElementById("bitacora-body"),
    minigame: document.getElementById("minigame"),
    minigameTitle: document.getElementById("minigame-title"),
    minigameHelp: document.getElementById("minigame-help"),
    minigameBody: document.getElementById("minigame-body"),
    dialog: document.getElementById("dialog"),
    dialogTitle: document.getElementById("dialog-title"),
    dialogText: document.getElementById("dialog-text"),
    music: document.getElementById("music"),
    continueBtn: document.getElementById("btn-continue"),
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
    skin: 16,
    log: [],
    personality: { up: 0, left: 0, right: 0, down: 0 },
    seenEncounters: [],
    pendingTattoo: null,
    ritualDelay: 0,
    musicOn: false,
    tutorialHidden: false
  });

  let state = defaultState();
  let currentCard = null;
  let drag = null;
  let busy = false;
  let bitacoraTab = "tattoos";
  let dialogQueue = [];

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const tattooById = (id) => INK_DATA.tattoos.find((t) => t.id === id);

  function save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    els.continueBtn.disabled = false;
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return { ...defaultState(), ...JSON.parse(raw) };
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
    els.reborns.textContent = state.reborns;
    els.level.textContent = state.level;
    els.xp.style.width = `${state.xp % 100}%`;
    const hideHint = state.tutorialHidden || Boolean(currentCard && currentCard.guide);
    els.tutorial.style.display = hideHint ? "none" : "block";
  }

  const STAT_INFO = {
    karma: {
      title: "Karma",
      text: "El karma es tu vida. Casi cada decisión gasta un poco. Si llega a 0, reencarnas: vuelves a empezar en la ciudad y conservas Clean, INK, nivel y la bitácora."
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

  function showDialog(title, text) {
    return new Promise((resolve) => {
      dialogQueue.push(resolve);
      els.dialogTitle.textContent = title;
      els.dialogText.textContent = text;
      els.dialog.classList.add("active");
    });
  }

  function closeDialog() {
    els.dialog.classList.remove("active");
    const resolve = dialogQueue.shift();
    if (resolve) resolve();
  }

  function generateStoryText() {
    const g = window.INK_GENERATOR;
    return `${pick(g.characters)} ${pick(g.starts)} ${pick(g.places)} ${pick(g.middles)} ${pick(g.actions)} ${pick(g.ends)}`;
  }

  function cityDecision(dir) {
    const tone = { up: "positive", left: "careful", right: "risky", down: "negative" }[dir];
    const inkMap = { up: 0.4, left: 0.2, right: 0.5, down: -0.2 };
    const cleanMap = { up: 14, left: 10, right: 8, down: 3 };
    const karmaMap = { up: -1, left: -1, right: -3, down: -2 };
    return {
      text: pick(INK_DATA.cityChoices[dir]),
      next: "CITY",
      ink: inkMap[dir],
      clean: cleanMap[dir],
      karma: karmaMap[dir],
      tone
    };
  }

  function makeCityCard() {
    if (state.ritualDelay <= 0 && state.clean >= nextTattooCost() && state.skin > 0 && !state.pendingTattoo) {
      state.pendingTattoo = nextLockedTattoo();
    }
    if (state.pendingTattoo) {
      const tattoo = tattooById(state.pendingTattoo);
      return {
        id: "ritual-city",
        speaker: "Limpiador Marcaris",
        title: "Umbral de limpieza",
        text: `Tienes suficientes puntos Clean para remover ${tattoo.name}. El ritual pide una última decisión: honrar la historia o arrancarla sin mirarla.`,
        image: "logo",
        decisions: {
          up: { text: "Escuchar la historia y removerlo", next: "CITY", ink: 0.6, clean: -nextTattooCost(), karma: -1, tone: "positive", removeTattoo: tattoo.id },
          left: { text: "Removerlo con cuidado, en silencio", next: "CITY", ink: 0.4, clean: -nextTattooCost(), karma: -1, tone: "careful", removeTattoo: tattoo.id },
          right: { text: "Venderlo a un Marcaris desconocido", next: "CITY", ink: 0.8, clean: -Math.round(nextTattooCost() * 0.6), karma: -3, tone: "risky", removeTattoo: tattoo.id, sold: true },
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

    const story = generateStoryText();
    return {
      id: "generated",
      speaker: "La ciudad",
      title: "Una encrucijada",
      text: story,
      image: pick(CITY_IMAGES),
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
    return 180 + removed * 70;
  }

  function nextLockedTattoo() {
    const owned = new Set(state.tattoos.map((t) => t.id));
    const available = INK_DATA.tattoos.filter((t) => !owned.has(t.id));
    return (available[0] || INK_DATA.tattoos[0]).id;
  }

  function resolveCard() {
    if (state.mode === "city" || state.nodeId === "CITY") {
      state.mode = "city";
      state.nodeId = "CITY";
      currentCard = makeCityCard();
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
    els.art.style.backgroundImage = `url("${INK_DATA.images[card.image] || INK_DATA.images.fog}")`;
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
    busy = true;
    hideTutorial();

    if (decision.minigame) {
      const won = await runMinigame(decision.minigame);
      if (!won) {
        state.karma -= 6;
        state.clean += 4;
        await showDialog("El miedo resiste", "El desafío no salió limpio. Pierdes karma, pero la cueva te deja pasar con una cicatriz nueva.");
      } else {
        state.clean += 100;
        await showDialog("Desafío superado", "El miedo cede. Ganas 100 puntos Clean y un artefacto para el ritual.");
      }
    }

    state.karma = clamp(state.karma + (decision.karma || 0), 0, 100);
    state.clean = Math.max(0, state.clean + (decision.clean || 0));
    state.ink = Math.max(0, Number((state.ink + (decision.ink || 0)).toFixed(2)));
    state.personality[dir] += 1;
    gainXp(8 + Math.round((decision.ink || 0) * 10));

    if (decision.removeTattoo) {
      grantTattoo(decision.removeTattoo, decision.sold);
      state.pendingTattoo = null;
      state.ritualDelay = 0;
      state.skin = Math.max(0, state.skin - 1);
    }
    if (decision.skipTattoo) {
      state.pendingTattoo = null;
      state.ritualDelay = 8;
    }
    if (decision.next === "CITY") state.mode = "city";
    if (state.mode === "city" && !decision.skipTattoo && !decision.removeTattoo && state.ritualDelay > 0) {
      state.ritualDelay -= 1;
    }

    state.log.unshift({
      title: currentCard.title,
      choice: decision.text,
      dir,
      at: Date.now()
    });
    state.log = state.log.slice(0, 80);

    const next = decision.next || "CITY";
    state.nodeId = next;
    save();
    updateHud();

    if (state.karma <= 0) {
      await reincarnate();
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
    state.mode = "city";
    state.nodeId = "CITY";
    state.seenEncounters = [];
    state.pendingTattoo = null;
    state.ritualDelay = 3;
    gainXp(25);
    save();
    await showDialog(
      "Has reencarnado",
      "Tus memorias persisten en la tinta. Conservas Clean, INK, nivel y los tatuajes de la bitácora. Una nueva historia comienza en la ciudad."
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

  function renderBitacora() {
    const body = els.bitacoraBody;
    if (bitacoraTab === "tattoos") {
      const skinLeft = state.skin;
      body.innerHTML = `
        <div class="body-map">
          <div class="skin"><div class="ink-layer" style="opacity:${clamp(skinLeft / 16, 0.12, 1)}"></div></div>
          <div>
            <strong>Piel marcada</strong>
            <p class="muted">${skinLeft} ecos siguen en el cuerpo. ${state.tattoos.length} historias viven en la bitácora.</p>
          </div>
        </div>
        <div class="tattoo-grid">
          ${state.tattoos.length ? state.tattoos.map((t) => `
            <article class="tattoo-card">
              <h3>${t.name}</h3>
              <p class="muted">${t.category} · ${t.rarity} · ${t.status}</p>
              <p>${t.story}</p>
              <p class="muted">INK ${t.ink} · Market ${t.market} · ${t.acquiredAt}</p>
            </article>
          `).join("") : `<p class="muted">Todavía no removiste ningún tatuaje. Completa el ritual del primer nivel.</p>`}
        </div>`;
    } else if (bitacoraTab === "log") {
      body.innerHTML = state.log.length
        ? state.log.map((item) => `<article class="log-item"><strong>${item.title}</strong><p>${DIR_ARROW[item.dir]} ${item.choice}</p></article>`).join("")
        : `<p class="muted">Aún no hay decisiones registradas.</p>`;
    } else {
      const canBuy = state.ink >= 8;
      body.innerHTML = `
        <article class="market-item">
          <h3>Cambiar INK por Clean</h3>
          <p class="muted">Los Marcaris cambian 8 INK por 120 puntos Clean.</p>
          <button class="btn" id="btn-trade" ${canBuy && state.flags.market ? "" : "disabled"}>Intercambiar</button>
        </article>
        <article class="market-item">
          <h3>Colección</h3>
          <p class="muted">${state.flags.market ? "El market está abierto." : "El market se abre al terminar el primer ritual."}</p>
          <p>Valor estimado: ${state.tattoos.reduce((n, t) => n + t.market, 0)} créditos de historia.</p>
        </article>`;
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
    els.bitacora.classList.add("active");
    renderBitacora();
  }

  function startGame(fresh) {
    state = fresh ? defaultState() : (load() || defaultState());
    showScreen("game");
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
        "Desliza la carta o toca una dirección. Norte es optimista, este es arriesgado, oeste es conservador y sur es pesimista. El karma es tu vida: si llega a 0, reencarnas y conservas Clean, INK y la bitácora. Usa Pantalla completa o la tecla F para jugar a pantalla completa."
      );
    };
    els.fullscreenButtons.forEach((btn) => {
      if (btn) btn.onclick = () => toggleFullscreen();
    });
    document.addEventListener("fullscreenchange", syncFullscreenUi);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUi);
    document.getElementById("dialog-ok").onclick = closeDialog;
    document.querySelectorAll(".hud .stat").forEach((btn) => {
      btn.onclick = () => showStatInfo(btn.dataset.info);
    });
    document.getElementById("btn-bitacora").onclick = openBitacora;
    document.getElementById("btn-close-bitacora").onclick = () => els.bitacora.classList.remove("active");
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
    els.continueBtn.disabled = !load();
    syncFullscreenUi();
  }

  init();
})();
