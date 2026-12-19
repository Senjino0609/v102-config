/* ============================================================
   V102 Config — macros.js
   Pestaña Macros: 15 ranuras en localStorage, editor, grabación
   de teclado/ratón, macros web y envío al teclado (PROTOCOLO.md §7).
   ============================================================ */

const { app, toast, confirmDialog, MODULES } = window.V102;

const SLOT_COUNT = 15;
const MAX_ACTIONS = 38;
const MAX_URL = 38;
const MIN_DELAY = 0;
const MAX_DELAY = 2540;
const DEFAULT_DELAY = 10;
const STORAGE_PREFIX = "keyboard_macro_";
const STORAGE_SUFFIX = "_v3";

const panel = document.getElementById("panel-macros");

/* ---------- Utilidades ---------- */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c == null) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  const u = document.createElementNS("http://www.w3.org/2000/svg", "use");
  u.setAttribute("href", `./assets/sprite.svg#i-${name}`);
  s.appendChild(u);
  return s;
}

/* ---------- Catálogo de teclas (event.code → HID usage) ---------- */

const KEY_USAGE = (() => {
  const map = {};
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((ch, i) => {
    map["Key" + ch] = 4 + i;
  });
  "1234567890".split("").forEach((d) => {
    map["Digit" + d] = d === "0" ? 39 : 29 + Number(d);
  });
  Object.assign(map, {
    Comma: 54, Period: 55, Semicolon: 51, Quote: 52, BracketLeft: 47, BracketRight: 48,
    Backspace: 42, Backquote: 53, Slash: 56, Backslash: 49, Minus: 45, Equal: 46,
    IntlRo: 135, IntlYen: 137, IntlBackslash: 100,
    AltLeft: 106, AltRight: 110, CapsLock: 57, ControlLeft: 104, ControlRight: 108,
    MetaLeft: 107, MetaRight: 111, OSLeft: 107, OSRight: 111, ShiftLeft: 105, ShiftRight: 109,
    ContextMenu: 101, Enter: 40, Space: 44, Tab: 43,
    Delete: 76, End: 77, Help: 117, Home: 74, Insert: 73, PageDown: 78, PageUp: 75,
    ArrowDown: 81, ArrowLeft: 80, ArrowRight: 79, ArrowUp: 82, Escape: 41,
    PrintScreen: 70, ScrollLock: 71, Pause: 72,
    AudioVolumeUp: 169, AudioVolumeDown: 170, AudioVolumeMute: 168,
    F1: 58, F2: 59, F3: 60, F4: 61, F5: 62, F6: 63, F7: 64, F8: 65, F9: 66, F10: 67, F11: 68, F12: 69,
    F13: 104, F14: 105, F15: 106, F16: 107, F17: 108, F18: 109, F19: 110, F20: 111, F21: 112, F22: 113, F23: 114, F24: 115,
    NumLock: 83, Numpad0: 98, Numpad1: 89, Numpad2: 90, Numpad3: 91, Numpad4: 92,
    Numpad5: 93, Numpad6: 94, Numpad7: 95, Numpad8: 96, Numpad9: 97,
    NumpadAdd: 87, NumpadComma: 54, NumpadDecimal: 99, NumpadDivide: 84,
    NumpadEnter: 88, NumpadEqual: 103, NumpadMultiply: 85, NumpadSubtract: 86,
  });
  return map;
})();

const KEY_NAMES = {
  Space: "Espacio", Enter: "Enter", Tab: "Tab", Escape: "Esc", Backspace: "Retroceso",
  Delete: "Supr", Insert: "Insert", Home: "Inicio", End: "Fin", PageUp: "Re Pág", PageDown: "Av Pág",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  ShiftLeft: "Mayús izq.", ShiftRight: "Mayús der.", ControlLeft: "Ctrl izq.", ControlRight: "Ctrl der.",
  AltLeft: "Alt izq.", AltRight: "Alt der.", MetaLeft: "Win izq.", MetaRight: "Win der.",
  CapsLock: "Bloq Mayús", ContextMenu: "Menú", PrintScreen: "Impr Pant", ScrollLock: "Bloq Despl", Pause: "Pausa",
  NumLock: "Bloq Num", NumpadEnter: "Enter (num)", NumpadAdd: "+ (num)", NumpadSubtract: "- (num)",
  NumpadMultiply: "* (num)", NumpadDivide: "/ (num)", NumpadDecimal: ". (num)", NumpadComma: ", (num)", NumpadEqual: "= (num)",
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", IntlBackslash: "\\ (intl)", IntlRo: "Ro", IntlYen: "¥",
};

const MOUSE_NAMES = ["Clic izquierdo", "Clic central", "Clic derecho", "Atrás", "Adelante"];

function keyLabel(e) {
  if (KEY_NAMES[e.code]) return KEY_NAMES[e.code];
  if (/^Numpad[0-9]$/.test(e.code)) return e.code.slice(6);
  if (e.key && e.key.length === 1) return e.key.toUpperCase();
  return e.code || "¿?";
}

/* ---------- Estado ---------- */

const state = {
  device: null,
  storageKey: null,
  slots: [],
  selected: 0,
  recording: false,
  recStart: 0,
  recLast: null,
  recPressed: new Set(),
  recMouse: new Set(),
  notice: "",
  lastApply: null,
  applying: false,
  refs: {},
};

const isWeb = (m) => String(m?.type) === "2";
const current = () => state.slots[state.selected] || null;

function defaultMacro(i) {
  return { name: `Macro ${i + 1}`, type: "1", count: 0, webUrl: "", delayTime: DEFAULT_DELAY, delayType: "2", list: [] };
}

function normalizeAction(a) {
  if (!a || typeof a !== "object") return null;
  const code = Number(a.code);
  if (!Number.isFinite(code)) return null;
  return {
    name: typeof a.name === "string" ? a.name : `Código ${code}`,
    code: Math.max(0, Math.min(255, Math.round(code))),
    type: Number(a.type) === 1 ? 1 : 2,
    action: Number.isFinite(Number(a.action)) ? Number(a.action) : 1,
    time: Number.isFinite(Number(a.time)) ? Math.max(0, Number(a.time)) : 0,
    delay: Number.isFinite(Number(a.delay)) ? Math.max(0, Number(a.delay)) : 0,
  };
}

function normalizeMacro(m, i) {
  const def = defaultMacro(i);
  if (!m || typeof m !== "object") return def;
  const type = String(m.type) === "2" ? "2" : "1";
  const dtRaw = String(m.delayType);
  const delayType = dtRaw === "0" ? "0" : dtRaw === "1" ? "1" : "2";
  let delayTime = Number(m.delayTime);
  if (!Number.isFinite(delayTime)) delayTime = DEFAULT_DELAY;
  delayTime = Math.max(MIN_DELAY, Math.min(MAX_DELAY, Math.round(delayTime)));
  if (delayType === "0") delayTime = 0;
  const list = Array.isArray(m.list)
    ? m.list.map(normalizeAction).filter(Boolean).slice(0, MAX_ACTIONS)
    : [];
  return {
    name: typeof m.name === "string" && m.name.trim() ? m.name : def.name,
    type,
    count: Number.isFinite(Number(m.count)) ? Number(m.count) : 0,
    webUrl: typeof m.webUrl === "string" ? m.webUrl : "",
    delayTime,
    delayType,
    list,
  };
}

function storageKeyFor(dev) {
  let sn = dev?.infoData?.drvSN;
  if (sn == null) {
    try {
      sn = dev?.info?.()?.drvSN;
    } catch {
      sn = null;
    }
  }
  const n = Number.isFinite(Number(sn)) ? Number(sn) & 0xffff : 0x0101;
  return `${STORAGE_PREFIX}${n.toString(16).padStart(4, "0")}${STORAGE_SUFFIX}`;
}

function save() {
  if (!state.storageKey) return false;
  try {
    localStorage.setItem(state.storageKey, JSON.stringify(state.slots));
    return true;
  } catch {
    return false;
  }
}

function loadSlots(key) {
  let raw = null;
  let needsSave = false;
  try {
    raw = localStorage.getItem(key);
  } catch {
    raw = null;
  }
  let arr = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed;
      else needsSave = true;
    } catch {
      needsSave = true;
    }
  } else {
    needsSave = true;
  }
  if (arr.length < SLOT_COUNT) needsSave = true;
  const slots = [];
  for (let i = 0; i < SLOT_COUNT; i++) slots.push(normalizeMacro(arr[i], i));
  state.slots = slots;
  if (needsSave) save();
  return slots;
}

function syncFor(dev) {
  const key = storageKeyFor(dev);
  if (state.device === dev && state.storageKey === key) return false;
  stopRecording();
  state.device = dev;
  state.storageKey = key;
  state.selected = 0;
  state.notice = "";
  state.lastApply = null;
  state.applying = false;
  loadSlots(key);
  return true;
}

/* ---------- Macros web (§7.3) ---------- */

function encodeUrl(url) {
  const actions = [];
  const bad = [];
  for (const ch of String(url || "")) {
    let r = -1;
    switch (ch) {
      case ".": r = 55; break;
      case "/": r = 56; break;
      case ":": r = 51; break;
      case "-": case "_": case "?": r = 45; break;
      case "=": r = 46; break;
      case "&": r = 54; break;
      case "@": r = 47; break;
      default:
        if (/[a-zA-Z]/.test(ch)) r = ch.toUpperCase().charCodeAt(0) - 65 + 4;
        else if (/[0-9]/.test(ch)) r = ch === "0" ? 39 : parseInt(ch, 10) + 29;
    }
    if (r < 0) {
      bad.push(ch);
      continue;
    }
    actions.push({ name: ch, code: r, type: 2, action: 1, time: 0, delay: 0 });
  }
  return { actions, bad };
}

function checkWeb(macro) {
  const url = String(macro?.webUrl || "");
  if (!url) return { ok: false, error: "Escribe una dirección web para la macro.", actions: [], bad: [] };
  if (url.length > MAX_URL) {
    return { ok: false, error: `La URL no puede pasar de ${MAX_URL} caracteres (tiene ${url.length}).`, actions: [], bad: [] };
  }
  const { actions, bad } = encodeUrl(url);
  if (bad.length) {
    const list = [...new Set(bad)].map((c) => `«${c}»`).join(", ");
    return { ok: false, error: `Caracteres no admitidos: ${list}. Usa letras, números y . / : - _ ? = & @`, actions, bad };
  }
  return { ok: true, error: "", actions, bad: [] };
}

/* ---------- Payload al teclado (§7.2 / §7.3) ---------- */

function buildPayload(idx, macro) {
  if (isWeb(macro)) {
    const check = checkWeb(macro);
    if (!check.ok) return { error: check.error };
    return {
      payload: [idx, check.actions.length, 0, ...check.actions.map((a) => a.code & 0xff)],
      count: check.actions.length,
    };
  }
  const list = Array.isArray(macro.list) ? macro.list.slice(0, MAX_ACTIONS) : [];
  const delay = Math.max(MIN_DELAY, Math.min(MAX_DELAY, Math.round(Number(macro.delayTime) || 0)));
  let i = delay / 10;
  if (delay < 1) i = 1;
  else if (delay > 255) i = 255;
  i = Math.trunc(i);
  const flags = (1 | i) & 0xff;
  const codes = list.map((a) => {
    let r = Number(a.code) || 0;
    if (Number(a.type) === 1) {
      if (r === 0) r = 112;
      else if (r === 2) r = 113;
      else if (r === 1) r = 114;
      else if (r === 3) r = 115;
      else if (r === 4) r = 116;
    }
    if (Number(a.action) === 1) r |= 0x80;
    return r & 0xff;
  });
  return { payload: [idx, codes.length, flags, ...codes], count: codes.length };
}

function actionCount(m) {
  if (isWeb(m)) return encodeUrl(m.webUrl || "").actions.length;
  return Array.isArray(m.list) ? m.list.length : 0;
}

function isMouseName(code) {
  return MOUSE_NAMES[Number(code)] || `Botón ${code}`;
}

function actionKind(a) {
  const act = Number(a.action);
  if (act === 1) return "down";
  if (act === 2) return "up";
  if (act === 3) return "wheel-down";
  if (act === 4) return "wheel-up";
  return "other";
}

function actionKindLabel(a) {
  const act = Number(a.action);
  if (act === 1) return "Pulsar";
  if (act === 2) return "Soltar";
  if (act === 3) return "Rueda abajo";
  if (act === 4) return "Rueda arriba";
  return "Acción";
}

function formatTime(ms) {
  const n = Math.max(0, Number(ms) || 0);
  if (n < 1000) return `${n} ms`;
  return `${(n / 1000).toFixed(2).replace(".", ",")} s`;
}

function isSlotEmpty(m) {
  return !(m?.webUrl || "").trim() && (!Array.isArray(m?.list) || m.list.length === 0);
}

/* ---------- Estado vacío (sin teclado) ---------- */

function renderEmpty() {
  if (!panel) return;
  stopRecording();
  state.refs = {};
  panel.replaceChildren(
    h("div", { class: "card mc-empty-card" },
      h("div", { class: "empty-state mc-empty" },
        icon("plug-zap"),
        h("div", {},
          h("strong", { text: "Conecta tu teclado para editar tus macros" }),
          h("br"),
          "Las macros se guardan en este navegador y se envían al EWEADN V102 por WebHID."
        ),
        h("button", {
          type: "button",
          class: "btn btn-primary",
          id: "mc-connect",
          onclick: () => document.getElementById("btn-connect")?.click(),
        }, icon("plug"), h("span", { text: "Conectar teclado" })),
        h("p", { class: "mc-hint", text: "¿Sin teclado a mano? Activa «Modo demo» arriba para probar la interfaz." })
      )
    )
  );
}

/* ---------- Interfaz ---------- */

function render() {
  const dev = app.device;
  if (!dev) {
    renderEmpty();
    return;
  }
  if (!panel) return;
  syncFor(dev);
  const demo = !!dev.demo;

  /* Lista lateral */
  const listHost = h("div", { class: "mc-list", role: "group", "aria-label": "Macros guardadas" });
  const newBtn = h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: newMacro },
    icon("plus"), h("span", { text: "Nueva" }));
  const resetBtn = h("button", { type: "button", class: "btn btn-danger btn-sm btn-block", onclick: resetAll },
    icon("rotate-ccw"), h("span", { text: "Restablecer todas las macros" }));
  const side = h("aside", { class: "card mc-side", "aria-label": "Ranuras de macro" },
    h("div", { class: "card-head mc-side-head" },
      h("h2", { class: "card-title" }, icon("list"), h("span", { text: "Ranuras" })),
      newBtn
    ),
    listHost,
    h("div", { class: "mc-side-foot" }, resetBtn)
  );

  /* Editor */
  const editorTitle = h("span", { text: "Editar macro" });
  const title = h("h2", { class: "card-title", id: "mc-editor-title" }, icon("zap"), editorTitle);
  const hint = h("p", { class: "card-hint", id: "mc-editor-hint" });

  const nameInput = h("input", {
    type: "text", class: "mc-input", id: "mc-name", maxlength: "24",
    autocomplete: "off", spellcheck: "false", placeholder: "Nombre de la macro",
  });
  nameInput.addEventListener("input", onNameInput);
  nameInput.addEventListener("change", onNameCommit);

  const typeNormal = h("button", {
    type: "button", class: "btn btn-sm mc-seg-btn", "aria-pressed": "true",
    onclick: () => setType("1"),
  }, icon("keyboard"), h("span", { text: "Teclado y ratón" }));
  const typeWeb = h("button", {
    type: "button", class: "btn btn-sm mc-seg-btn", "aria-pressed": "false",
    onclick: () => setType("2"),
  }, icon("globe"), h("span", { text: "Página web" }));

  const urlInput = h("input", {
    type: "text", class: "mc-input", id: "mc-url", inputmode: "url",
    autocomplete: "off", spellcheck: "false", placeholder: "www.ejemplo.com",
    "aria-describedby": "mc-url-hint mc-url-err",
  });
  urlInput.addEventListener("input", onUrlInput);
  const urlCount = h("span", { class: "mc-url-count mono", id: "mc-url-count", "aria-live": "polite", text: `0/${MAX_URL}` });
  const urlErr = h("p", { class: "mc-err", id: "mc-url-err", role: "alert", hidden: "" });
  const webBlock = h("div", { class: "mc-field mc-web", id: "mc-web-block", hidden: "" },
    h("label", { class: "mc-label", for: "mc-url", text: "Dirección web (URL)" }),
    h("div", { class: "mc-url-row" }, urlInput, urlCount),
    h("p", { class: "mc-hint", id: "mc-url-hint", text: "Máximo 38 caracteres. El teclado la escribe como pulsaciones de teclas (letras, números y . / : - _ ? = & @)." }),
    urlErr
  );

  const delayType = h("select", { id: "mc-delay-type", "aria-label": "Tipo de retardo" },
    h("option", { value: "0", text: "Sin retardo" }),
    h("option", { value: "1", text: "Automático" }),
    h("option", { value: "2", text: "Uniforme" })
  );
  delayType.addEventListener("change", onDelayTypeChange);
  const delayTime = h("input", {
    type: "number", id: "mc-delay-time", class: "mc-input mc-num",
    min: String(MIN_DELAY), max: String(MAX_DELAY), step: "10", inputmode: "numeric",
    "aria-label": "Retardo en milisegundos",
  });
  delayTime.addEventListener("input", onDelayTimeInput);
  delayTime.addEventListener("change", onDelayTimeCommit);
  const delayBlock = h("div", { class: "mc-field", id: "mc-delay-block" },
    h("span", { class: "mc-label", text: "Retardo entre acciones" }),
    h("div", { class: "mc-delay-row" },
      h("label", { class: "mc-inline", for: "mc-delay-type" },
        h("span", { class: "mc-inline-label", text: "Tipo" }), delayType),
      h("label", { class: "mc-inline", for: "mc-delay-time" },
        h("span", { class: "mc-inline-label", text: "Cada acción" }), delayTime, h("span", { class: "mc-inline-label", text: "ms" }))
    ),
    h("p", { class: "mc-hint", text: "Retardo global de 0 a 2540 ms. El protocolo envía un solo valor para toda la macro y el teclado lo recorta a 255 ms; el mínimo interno es de 10 ms." })
  );

  const recBtn = h("button", {
    type: "button", class: "btn mc-rec", id: "mc-rec", "aria-pressed": "false",
    onclick: toggleRecording,
  }, icon("play"), h("span", { text: "Grabar" }));
  const recCount = h("span", { class: "mc-count mono", id: "mc-count", text: `0 / ${MAX_ACTIONS} acciones` });
  const recHint = h("span", { class: "mc-hint", id: "mc-rec-hint", text: "Pulsa «Grabar» y teclea la secuencia. También se registran los botones del ratón." });
  const clearBtn = h("button", { type: "button", class: "btn btn-ghost btn-sm", onclick: clearActions },
    icon("trash-2"), h("span", { text: "Limpiar" }));
  const notice = h("p", { class: "mc-notice", id: "mc-notice", role: "status", hidden: "" });
  const actionsList = h("ol", { class: "mc-actions", id: "mc-actions", "aria-label": "Acciones de la macro" });
  const recordBlock = h("div", { class: "mc-record-block", id: "mc-record-block" },
    h("div", { class: "mc-record-bar" },
      recBtn,
      h("div", { class: "mc-rec-info" }, recCount, recHint),
      clearBtn
    ),
    notice,
    actionsList
  );

  const status = h("p", { class: "mc-status", id: "mc-status", "aria-live": "polite" });
  const applyBtn = h("button", {
    type: "button", class: "btn btn-primary", id: "mc-apply", onclick: applyMacro,
  }, icon("upload"), h("span", { text: "Aplicar macro al teclado" }));
  const foot = h("div", { class: "mc-foot" }, status, applyBtn);

  const editor = h("section", { class: "card mc-editor", "aria-label": "Editor de macro" },
    h("div", { class: "card-head mc-editor-head" }, title, hint),
    h("div", { class: "mc-form" },
      h("label", { class: "mc-field", for: "mc-name" },
        h("span", { class: "mc-label", text: "Nombre" }), nameInput),
      h("div", { class: "mc-field" },
        h("span", { class: "mc-label", id: "mc-type-label", text: "Tipo de macro" }),
        h("div", { class: "mc-seg", role: "group", "aria-labelledby": "mc-type-label" }, typeNormal, typeWeb)),
      webBlock,
      delayBlock
    ),
    recordBlock,
    foot
  );

  const nodes = [];
  if (demo) {
    nodes.push(h("div", { class: "mc-banner", role: "note" },
      icon("info"),
      h("span", { text: "Modo demo: las macros se guardan en este navegador y los envíos se simulan; no se escribe nada en un teclado real." })
    ));
  }
  nodes.push(h("div", { class: "mc-layout" }, side, editor));
  panel.replaceChildren(...nodes);

  state.refs = {
    listHost,
    editor,
    editorTitle,
    hint,
    nameInput,
    typeNormal,
    typeWeb,
    webBlock,
    urlInput,
    urlCount,
    urlErr,
    delayBlock,
    delayType,
    delayTime,
    recordBlock,
    recBtn,
    recCount,
    recHint,
    clearBtn,
    notice,
    actionsList,
    status,
    applyBtn,
    applyLabel: applyBtn.querySelector("span"),
  };

  renderList();
  syncEditor();
}

function renderList() {
  const host = state.refs.listHost;
  if (!host) return;
  const items = state.slots.map((m, i) => {
    const count = actionCount(m);
    const web = isWeb(m);
    const empty = isSlotEmpty(m);
    const meta = empty ? "Vacía" : `${web ? "Web" : "Normal"} · ${count} ${count === 1 ? "acción" : "acciones"}`;
    const name = (m.name || "").trim() || `Macro ${i + 1}`;
    return h("button", {
      type: "button",
      class: "mc-item",
      "aria-current": i === state.selected ? "true" : "false",
      onclick: () => selectMacro(i),
    },
      h("span", { class: "mc-item-idx mono", "aria-hidden": "true", text: String(i + 1).padStart(2, "0") }),
      h("span", { class: "mc-item-body" },
        h("span", { class: "mc-item-name", text: name }),
        h("span", { class: "mc-item-meta", text: meta })
      ),
      h("span", { class: "mc-item-badge mono", "data-empty": empty ? "true" : "false", "aria-hidden": "true", text: String(count) })
    );
  });
  host.replaceChildren(...items);
}

function updateEditorTitle() {
  const r = state.refs;
  const macro = current();
  if (!r.editorTitle || !macro) return;
  r.editorTitle.textContent = `Editar ${(macro.name || "").trim() || `Macro ${state.selected + 1}`}`;
}

function syncEditor() {
  const r = state.refs;
  const macro = current();
  if (!macro || !r.nameInput) return;
  const web = isWeb(macro);
  const idx = state.selected;

  updateEditorTitle();
  r.hint.textContent = `Ranura ${idx + 1} de ${SLOT_COUNT} · los cambios se guardan en este navegador`;
  if (r.nameInput.value !== (macro.name || "")) r.nameInput.value = macro.name || "";
  r.typeNormal.setAttribute("aria-pressed", String(!web));
  r.typeWeb.setAttribute("aria-pressed", String(web));
  r.webBlock.hidden = !web;
  r.delayBlock.hidden = web;
  r.recordBlock.hidden = web;

  if (web) {
    if (r.urlInput.value !== (macro.webUrl || "")) r.urlInput.value = macro.webUrl || "";
    updateUrlUI();
  } else {
    r.delayType.value = macro.delayType === "0" ? "0" : macro.delayType === "1" ? "1" : "2";
    r.delayTime.value = String(macro.delayTime ?? DEFAULT_DELAY);
    r.delayTime.disabled = macro.delayType === "0";
    r.actionsList.classList.remove("mc-actions-preview");
    updateActions();
    updateCount();
    updateNotice();
    updateApplyState();
  }
  updateRecordUI();
  renderStatus();
}

function updateRecordUI() {
  const r = state.refs;
  if (!r.recBtn) return;
  const recording = state.recording;
  r.recBtn.setAttribute("aria-pressed", String(recording));
  const label = r.recBtn.querySelector("span");
  if (label) label.textContent = recording ? "Detener" : "Grabar";
  const use = r.recBtn.querySelector("use");
  if (use) use.setAttribute("href", `./assets/sprite.svg#i-${recording ? "x" : "play"}`);
  r.recHint.textContent = recording
    ? "Grabando… Pulsa Esc o haz clic en «Detener» para terminar."
    : "Pulsa «Grabar» y teclea la secuencia. También se registran los botones del ratón.";
  if (r.editor) r.editor.dataset.recording = recording ? "true" : "false";
}

function updateActions() {
  const r = state.refs;
  const macro = current();
  if (!macro || !r.actionsList) return;
  const web = isWeb(macro);
  r.actionsList.classList.toggle("mc-actions-preview", web);
  r.actionsList.setAttribute("aria-label", web ? "Vista previa de la URL como pulsaciones" : "Acciones de la macro");
  const list = web ? encodeUrl(macro.webUrl || "").actions : (macro.list || []);
  if (!list.length) {
    r.actionsList.replaceChildren(
      h("li", {
        class: "mc-actions-empty",
        text: web
          ? "Escribe una URL para ver las pulsaciones que se enviarán al teclado."
          : "Sin acciones todavía. Pulsa «Grabar» y teclea la secuencia, o cambia a «Página web» para escribir una URL.",
      })
    );
    return;
  }
  const rows = list.slice(0, MAX_ACTIONS).map((a, k) => actionRow(a, k, web));
  r.actionsList.replaceChildren(...rows);
}

function actionRow(a, k, readonly) {
  const isMouse = Number(a.type) === 1;
  const kind = actionKind(a);
  const kindLabel = actionKindLabel(a);
  const codeHex = `0x${(Number(a.code) || 0).toString(16).padStart(2, "0").toUpperCase()}`;
  const sub = isMouse ? `Ratón · ${isMouseName(a.code)}` : `Teclado · HID ${codeHex}`;
  const li = h("li", { class: "mc-action" },
    h("span", { class: "mc-action-idx mono", "aria-hidden": "true", text: String(k + 1).padStart(2, "0") }),
    h("span", { class: "mc-action-main" },
      h("span", { class: "mc-action-name", text: a.name || (isMouse ? isMouseName(a.code) : "Tecla") }),
      h("span", { class: "mc-action-sub", text: sub })
    ),
    h("span", { class: "mc-action-kind", "data-action": kind, text: kindLabel })
  );
  if (!readonly) {
    li.appendChild(h("span", { class: "mc-action-time mono", text: formatTime(a.time) }));
    li.appendChild(h("button", {
      type: "button",
      class: "btn btn-icon btn-sm mc-del",
      title: "Borrar acción",
      "aria-label": `Borrar acción ${k + 1}: ${a.name || "Tecla"}, ${kindLabel.toLowerCase()}`,
      onclick: () => removeAction(k),
    }, icon("trash-2")));
  }
  return li;
}

function updateCount() {
  const r = state.refs;
  const macro = current();
  if (!macro || !r.recCount) return;
  const n = actionCount(macro);
  r.recCount.textContent = `${n} / ${MAX_ACTIONS} acciones`;
  r.recCount.dataset.full = n >= MAX_ACTIONS ? "true" : "false";
  const web = isWeb(macro);
  r.recBtn.disabled = !web && !state.recording && n >= MAX_ACTIONS;
  r.clearBtn.disabled = web || n === 0;
}

function updateNotice() {
  const r = state.refs;
  const macro = current();
  if (!r.notice || !macro) return;
  if (isWeb(macro)) {
    r.notice.hidden = true;
    r.notice.textContent = "";
    return;
  }
  const n = (macro.list || []).length;
  if (state.notice) {
    r.notice.hidden = false;
    r.notice.textContent = state.notice;
  } else if (n >= MAX_ACTIONS) {
    r.notice.hidden = false;
    r.notice.textContent = "Límite alcanzado: 38 acciones es el máximo por macro.";
  } else {
    r.notice.hidden = true;
    r.notice.textContent = "";
  }
}

function updateUrlUI() {
  const r = state.refs;
  const macro = current();
  if (!r.urlInput || !macro || !isWeb(macro)) return;
  const url = r.urlInput.value;
  r.urlCount.textContent = `${url.length}/${MAX_URL}`;
  r.urlCount.dataset.state = url.length > MAX_URL ? "over" : "ok";
  const check = checkWeb(macro);
  const showErr = url.length > 0 && !check.ok;
  r.urlErr.hidden = !showErr;
  r.urlErr.textContent = showErr ? check.error : "";
  r.urlInput.setAttribute("aria-invalid", showErr ? "true" : "false");
  updateActions();
  updateCount();
  updateNotice();
  updateApplyState();
}

function updateApplyState() {
  const r = state.refs;
  const macro = current();
  if (!r.applyBtn || !macro) return;
  const web = isWeb(macro);
  const check = web ? checkWeb(macro) : null;
  r.applyBtn.title = web && check && !check.ok
    ? check.error
    : "Envía la macro seleccionada al teclado; para usarla, asígnala a una tecla en la pestaña Teclas";
  if (state.applying) return;
  r.applyLabel.textContent = `Aplicar Macro ${state.selected + 1} al teclado`;
  r.applyBtn.disabled = !!(web && check && !check.ok);
}

function renderStatus() {
  const r = state.refs;
  if (!r.status) return;
  const a = state.lastApply;
  if (!a) {
    r.status.textContent = app.device?.demo
      ? "Modo demo: los envíos se simulan; nada sale hacia un teclado real."
      : "Los cambios se guardan en este navegador. «Aplicar» envía la macro al teclado; asígnala a una tecla en la pestaña Teclas.";
    return;
  }
  const hh = String(a.at.getHours()).padStart(2, "0");
  const mm = String(a.at.getMinutes()).padStart(2, "0");
  const count = `${a.count} ${a.count === 1 ? "acción" : "acciones"}`;
  r.status.textContent = `${a.demo ? "Simulada en demo" : "Enviada al teclado"}: Macro ${a.idx + 1} · ${count} · ${hh}:${mm}`;
}

function setApplying(on) {
  state.applying = on;
  const r = state.refs;
  if (!r.applyBtn) return;
  r.applyBtn.disabled = on;
  r.applyLabel.textContent = on ? "Enviando…" : `Aplicar Macro ${state.selected + 1} al teclado`;
  if (!on) updateApplyState();
}

/* ---------- Acciones de la interfaz ---------- */

function selectMacro(i, opts = {}) {
  if (i < 0 || i >= SLOT_COUNT) return;
  if (state.recording) stopRecording();
  state.selected = i;
  state.notice = "";
  renderList();
  syncEditor();
  if (opts.focusName && state.refs.nameInput) {
    state.refs.nameInput.focus();
    state.refs.nameInput.select();
  }
}

function newMacro() {
  const currentEmpty = current() && isSlotEmpty(current());
  const free = currentEmpty ? state.selected : state.slots.findIndex(isSlotEmpty);
  if (free < 0) {
    toast("Las 15 ranuras ya tienen contenido. Limpia una macro para reutilizarla.", "info");
    return;
  }
  selectMacro(free, { focusName: true });
}

function onNameInput(e) {
  const macro = current();
  if (!macro) return;
  macro.name = e.target.value;
  save();
  updateEditorTitle();
  renderList();
}

function onNameCommit(e) {
  const macro = current();
  if (!macro) return;
  const clean = e.target.value.trim();
  macro.name = clean || `Macro ${state.selected + 1}`;
  if (e.target.value !== macro.name) e.target.value = macro.name;
  save();
  updateEditorTitle();
  renderList();
}

function setType(type) {
  const macro = current();
  if (!macro) return;
  const next = type === "2" ? "2" : "1";
  if (String(macro.type) === next) return;
  if (state.recording) stopRecording();
  macro.type = next;
  state.notice = "";
  save();
  syncEditor();
  renderList();
}

function onUrlInput(e) {
  const macro = current();
  if (!macro || !isWeb(macro)) return;
  macro.webUrl = e.target.value;
  save();
  updateUrlUI();
  renderList();
}

function onDelayTypeChange(e) {
  const macro = current();
  if (!macro || isWeb(macro)) return;
  macro.delayType = ["0", "1", "2"].includes(e.target.value) ? e.target.value : "2";
  if (macro.delayType === "0") {
    macro.delayTime = 0;
    state.refs.delayTime.value = "0";
  } else if (!macro.delayTime) {
    macro.delayTime = DEFAULT_DELAY;
    state.refs.delayTime.value = String(DEFAULT_DELAY);
  }
  state.refs.delayTime.disabled = macro.delayType === "0";
  save();
}

function onDelayTimeInput(e) {
  const macro = current();
  if (!macro || isWeb(macro) || macro.delayType === "0") return;
  const raw = e.target.value;
  if (raw === "") return;
  let v = Number(raw);
  if (!Number.isFinite(v)) return;
  if (v > MAX_DELAY) v = MAX_DELAY;
  if (v < MIN_DELAY) v = MIN_DELAY;
  v = Math.round(v);
  if (String(v) !== raw) e.target.value = String(v);
  macro.delayTime = v;
  save();
}

function onDelayTimeCommit(e) {
  const macro = current();
  if (!macro || isWeb(macro) || macro.delayType === "0") return;
  let v = Number(e.target.value);
  if (!Number.isFinite(v) || e.target.value === "") v = DEFAULT_DELAY;
  v = Math.max(MIN_DELAY, Math.min(MAX_DELAY, Math.round(v)));
  macro.delayTime = v;
  e.target.value = String(v);
  save();
}

function removeAction(index) {
  const macro = current();
  if (!macro || isWeb(macro)) return;
  if (state.recording) stopRecording();
  if (index < 0 || index >= macro.list.length) return;
  macro.list.splice(index, 1);
  state.notice = "";
  save();
  updateActions();
  updateCount();
  updateNotice();
  renderList();
}

async function clearActions() {
  const macro = current();
  if (!macro || isWeb(macro)) return;
  if (!macro.list.length) return;
  if (state.recording) stopRecording();
  const ok = await confirmDialog({
    title: `¿Limpiar las acciones de ${(macro.name || "").trim() || `Macro ${state.selected + 1}`}?`,
    text: "Se borrarán todas las acciones grabadas de esta macro. El nombre y el retardo se conservan.",
    confirmText: "Limpiar",
  });
  if (!ok) return;
  macro.list = [];
  state.notice = "";
  save();
  updateActions();
  updateCount();
  updateNotice();
  renderList();
  toast("Acciones borradas", "info");
}

/* ---------- Grabación ---------- */

function toggleRecording() {
  if (state.recording) stopRecording();
  else startRecording();
}

function startRecording() {
  const macro = current();
  if (!macro || isWeb(macro)) return;
  if ((macro.list || []).length >= MAX_ACTIONS) {
    toast("Esta macro ya tiene el máximo de 38 acciones", "info");
    return;
  }
  stopRecording();
  state.recording = true;
  state.notice = "";
  state.recStart = performance.now();
  state.recLast = null;
  state.recPressed.clear();
  state.recMouse.clear();
  window.addEventListener("keydown", onRecKeyDown, true);
  window.addEventListener("keyup", onRecKeyUp, true);
  window.addEventListener("mousedown", onRecMouseDown, true);
  window.addEventListener("mouseup", onRecMouseUp, true);
  window.addEventListener("contextmenu", onRecContextMenu, true);
  updateRecordUI();
  updateNotice();
  const btn = state.refs.recBtn;
  if (btn) btn.focus({ preventScroll: true });
}

function stopRecording() {
  if (!state.recording) return;
  state.recording = false;
  window.removeEventListener("keydown", onRecKeyDown, true);
  window.removeEventListener("keyup", onRecKeyUp, true);
  window.removeEventListener("mousedown", onRecMouseDown, true);
  window.removeEventListener("mouseup", onRecMouseUp, true);
  window.removeEventListener("contextmenu", onRecContextMenu, true);
  state.recPressed.clear();
  state.recMouse.clear();
  updateRecordUI();
}

function onRecKeyDown(e) {
  if (!state.recording) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  if (e.code === "Escape") {
    stopRecording();
    return;
  }
  if (!e.code || state.recPressed.has(e.code)) return;
  const usage = KEY_USAGE[e.code];
  if (usage === undefined) return;
  state.recPressed.add(e.code);
  pushAction({ name: keyLabel(e), code: usage, type: 2, action: 1, time: 0, delay: 0 });
}

function onRecKeyUp(e) {
  if (!state.recording) return;
  e.preventDefault();
  e.stopPropagation();
  if (!e.code || !state.recPressed.has(e.code)) return;
  state.recPressed.delete(e.code);
  const usage = KEY_USAGE[e.code];
  if (usage === undefined) return;
  pushAction({ name: keyLabel(e), code: usage, type: 2, action: 2, time: 0, delay: 0 });
}

function isUiTarget(target) {
  return target instanceof Element && !!target.closest("button, input, select, textarea, a, label, dialog");
}

function onRecMouseDown(e) {
  if (!state.recording) return;
  if (e.button < 0 || e.button > 4) return;
  if (isUiTarget(e.target)) return;
  if (state.recMouse.has(e.button)) return;
  e.preventDefault();
  state.recMouse.add(e.button);
  pushAction({
    name: MOUSE_NAMES[e.button] || `Botón ${e.button}`,
    code: e.button, type: 1, action: 1, time: 0, delay: 0,
  });
}

function onRecMouseUp(e) {
  if (!state.recording) return;
  if (!state.recMouse.has(e.button)) return;
  state.recMouse.delete(e.button);
  pushAction({
    name: MOUSE_NAMES[e.button] || `Botón ${e.button}`,
    code: e.button, type: 1, action: 2, time: 0, delay: 0,
  });
}

function onRecContextMenu(e) {
  if (state.recording) e.preventDefault();
}

function pushAction(action) {
  const macro = current();
  if (!macro || isWeb(macro)) return;
  const list = macro.list;
  if (list.length >= MAX_ACTIONS) {
    stopRecording();
    return;
  }
  const now = performance.now();
  action.time = Math.max(0, Math.round(now - state.recStart));
  action.delay = state.recLast == null ? 0 : Math.min(5000, Math.max(0, Math.round(now - state.recLast)));
  state.recLast = now;
  list.push(action);
  save();
  updateActions();
  updateCount();
  renderList();
  if (list.length >= MAX_ACTIONS) {
    stopRecording();
    state.notice = "Se llegó al máximo de 38 acciones; la grabación se detuvo.";
    updateNotice();
    updateCount();
    toast("Límite alcanzado: 38 acciones por macro", "info");
  }
}

/* ---------- Envío y restablecimiento ---------- */

async function applyMacro() {
  const dev = app.device;
  if (!dev) {
    toast("Conecta el teclado para aplicar la macro", "info");
    return;
  }
  if (state.applying) return;
  const idx = state.selected;
  const macro = current();
  if (!macro) return;
  if (state.recording) stopRecording();
  if (isWeb(macro)) {
    const check = checkWeb(macro);
    if (check.ok) {
      macro.list = check.actions;
      save();
    }
  }
  const built = buildPayload(idx, macro);
  if (built.error) {
    toast(built.error, "error");
    return;
  }
  const plural = (n) => `${n} ${n === 1 ? "acción" : "acciones"}`;
  setApplying(true);
  try {
    if (dev.demo) {
      await wait(350);
      toast(
        built.count
          ? `Demo: Macro ${idx + 1} simulada (${plural(built.count)}, sin teclado real)`
          : `Demo: Macro ${idx + 1} vacía simulada (sin teclado real)`,
        "info"
      );
      state.lastApply = { idx, count: built.count, at: new Date(), demo: true };
    } else {
      if (!dev.proto?.setMacro) throw new Error("El dispositivo no expone el envío de macros");
      await dev.proto.setMacro(built.payload);
      toast(`Macro ${idx + 1} enviada al teclado (${plural(built.count)})`);
      state.lastApply = { idx, count: built.count, at: new Date(), demo: false };
    }
  } catch (err) {
    toast(err?.message || "No se pudo enviar la macro al teclado", "error");
  } finally {
    setApplying(false);
    renderStatus();
  }
}

async function resetAll() {
  const dev = app.device;
  if (!dev) {
    toast("Conecta el teclado para restablecer las macros", "info");
    return;
  }
  if (state.recording) stopRecording();
  const ok = await confirmDialog({
    title: "¿Restablecer todas las macros?",
    text: "Se vaciarán las 15 ranuras: acciones, direcciones web y retardos vuelven a sus valores por defecto. Los nombres se conservan. En un teclado real también se borran las macros guardadas en el dispositivo.",
    confirmText: "Restablecer",
  });
  if (!ok) return;
  state.slots = state.slots.map((m, i) => ({
    ...defaultMacro(i),
    name: (m.name || "").trim() || `Macro ${i + 1}`,
  }));
  save();
  state.selected = 0;
  state.notice = "";
  state.lastApply = null;
  if (dev.demo) {
    await wait(250);
    toast("Demo: macros restablecidas en este navegador (simulado)", "info");
  } else {
    try {
      if (!dev.proto?.resetAllMacros) throw new Error("El dispositivo no expone el restablecimiento de macros");
      await dev.proto.resetAllMacros();
      toast("Macros restablecidas en el teclado y en este navegador");
    } catch (err) {
      toast(err?.message || "No se pudieron restablecer las macros del teclado", "error");
    }
  }
  if (app.device === dev) {
    renderList();
    syncEditor();
    renderStatus();
  }
}

/* ---------- Integración con la app ---------- */

function onReady(dev) {
  if (!dev) return;
  syncFor(dev);
  state.selected = 0;
  stopRecording();
  render();
}

function onShow() {
  if (!app.device) {
    state.device = null;
    state.storageKey = null;
    state.lastApply = null;
    renderEmpty();
    return;
  }
  stopRecording();
  syncFor(app.device);
  render();
}

function watchDeviceControls() {
  const check = () => {
    if (!panel) return;
    const dev = app.device || null;
    if (dev) {
      if (dev !== state.device || !panel.querySelector(".mc-layout")) {
        syncFor(dev);
        render();
      }
    } else if (state.device || !panel.querySelector(".mc-empty-card")) {
      state.device = null;
      state.storageKey = null;
      state.lastApply = null;
      state.applying = false;
      renderEmpty();
    }
  };
  for (const id of ["btn-connect", "btn-demo"]) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    btn.addEventListener("click", () => {
      setTimeout(check, 80);
      setTimeout(check, 350);
      setTimeout(check, 900);
      setTimeout(check, 1600);
    });
  }
}

function init() {
  if (!panel) return;
  if (app.device) {
    syncFor(app.device);
    render();
  } else {
    renderEmpty();
  }
  watchDeviceControls();
  new MutationObserver(() => {
    if (panel.hidden && state.recording) stopRecording();
  }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
}

MODULES.macros = { onReady, onShow };
init();
