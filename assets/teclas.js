/* ============================================================
   V102 Config — teclas.js
   Pestaña Teclas: mapa visual del V102 (layout K100, 99 teclas),
   capas Estándar/FN, catálogo de funciones, test de teclas y
   escritura de matriz + tablas custom 8/9 (PROTOCOLO.md §5 y §8).
   Solo edita el contenido de #panel-teclas y las clases tk-.
   ============================================================ */

const { app, toast, confirmDialog, MODULES } = window.V102;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const esc = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

/* ---------- Layout K100 (posiciones exactas del HUB oficial) ----------
   [index en matriz, code (HID/layout), nombre, x, y, w, h, mode?] */

const LAYOUT_RAW = [
  [14, 41, "Esc", 0, 0, 1, 1],
  [29, 58, "F1", 2, 0, 1, 1],
  [31, 59, "F2", 3, 0, 1, 1],
  [23, 60, "F3", 4, 0, 1, 1],
  [25, 61, "F4", 5, 0, 1, 1],
  [40, 62, "F5", 6.5, 0, 1, 1],
  [41, 63, "F6", 7.5, 0, 1, 1],
  [7, 64, "F7", 8.5, 0, 1, 1],
  [8, 65, "F8", 9.5, 0, 1, 1],
  [9, 66, "F9", 11, 0, 1, 1],
  [12, 67, "F10", 12, 0, 1, 1],
  [10, 68, "F11", 13, 0, 1, 1],
  [11, 69, "F12", 14, 0, 1, 1],
  [124, 73, "Ins", 15.25, 0, 1, 1],
  [93, 178, "Media", 19.5, 0, 1, 1, 2],
  [26, 53, "~", 0, 1.25, 1, 1],
  [19, 30, "1", 1, 1.25, 1, 1],
  [36, 31, "2", 2, 1.25, 1, 1],
  [20, 32, "3", 3, 1.25, 1, 1],
  [24, 33, "4", 4, 1.25, 1, 1],
  [21, 34, "5", 5, 1.25, 1, 1],
  [22, 35, "6", 6, 1.25, 1, 1],
  [102, 36, "7", 7, 1.25, 1, 1],
  [103, 37, "8", 8, 1.25, 1, 1],
  [104, 38, "9", 9, 1.25, 1, 1],
  [107, 39, "0", 10, 1.25, 1, 1],
  [27, 45, "-", 11, 1.25, 1, 1],
  [28, 46, "+", 12, 1.25, 1, 1],
  [35, 42, "Backspace", 13, 1.25, 2, 1],
  [106, 75, "PgUp", 15.25, 1.25, 1, 1],
  [70, 83, "Num", 16.5, 1.25, 1, 1],
  [71, 84, "/", 17.5, 1.25, 1, 1],
  [72, 85, "*", 18.5, 1.25, 1, 1],
  [73, 86, "-", 19.5, 1.25, 1, 1],
  [46, 43, "Tap", 0, 2.25, 1.5, 1],
  [50, 20, "Q", 1.5, 2.25, 1, 1],
  [48, 26, "W", 2.5, 2.25, 1, 1],
  [49, 8, "E", 3.5, 2.25, 1, 1],
  [15, 21, "R", 4.5, 2.25, 1, 1],
  [16, 23, "T", 5.5, 2.25, 1, 1],
  [64, 28, "Y", 6.5, 2.25, 1, 1],
  [65, 24, "U", 7.5, 2.25, 1, 1],
  [66, 12, "I", 8.5, 2.25, 1, 1],
  [69, 18, "O", 9.5, 2.25, 1, 1],
  [83, 19, "P", 10.5, 2.25, 1, 1],
  [84, 47, "[", 11.5, 2.25, 1, 1],
  [85, 48, "]", 12.5, 2.25, 1, 1],
  [88, 49, "\\", 13.5, 2.25, 1.5, 1],
  [125, 78, "PgDn", 15.25, 2.25, 1, 1],
  [89, 95, "7", 16.5, 2.25, 1, 1],
  [90, 96, "8", 17.5, 2.25, 1, 1],
  [91, 97, "9", 18.5, 2.25, 1, 1],
  [92, 87, "+", 19.5, 2.25, 1, 2],
  [149, 57, "Caps", 0, 3.25, 1.75, 1],
  [44, 4, "A", 1.75, 3.25, 1, 1],
  [45, 22, "S", 2.75, 3.25, 1, 1],
  [47, 7, "D", 3.75, 3.25, 1, 1],
  [4, 9, "F", 4.75, 3.25, 1, 1],
  [18, 10, "G", 5.75, 3.25, 1, 1],
  [122, 11, "H", 6.75, 3.25, 1, 1],
  [34, 13, "J", 7.75, 3.25, 1, 1],
  [33, 14, "K", 8.75, 3.25, 1, 1],
  [30, 15, "L", 9.75, 3.25, 1, 1],
  [32, 51, ";", 10.75, 3.25, 1, 1],
  [123, 52, "'", 11.75, 3.25, 1, 1],
  [3, 40, "Enter", 12.75, 3.25, 2.25, 1],
  [105, 76, "Del", 15.25, 3.25, 1, 1],
  [108, 92, "4", 16.5, 3.25, 1, 1],
  [109, 93, "5", 17.5, 3.25, 1, 1],
  [110, 94, "6", 18.5, 3.25, 1, 1],
  [98, 105, "LeftShift", 0, 4.25, 2.25, 1],
  [0, 29, "Z", 2.25, 4.25, 1, 1],
  [17, 27, "X", 3.25, 4.25, 1, 1],
  [1, 6, "C", 4.25, 4.25, 1, 1],
  [2, 25, "V", 5.25, 4.25, 1, 1],
  [132, 5, "B", 6.25, 4.25, 1, 1],
  [141, 17, "N", 7.25, 4.25, 1, 1],
  [151, 16, "M", 8.25, 4.25, 1, 1],
  [145, 54, "<", 9.25, 4.25, 1, 1],
  [143, 55, ">", 10.25, 4.25, 1, 1],
  [144, 56, "?", 11.25, 4.25, 1, 1],
  [112, 109, "RightShift", 12.25, 4.25, 1.75, 1],
  [51, 82, "↑", 14.28, 4.5, 1, 1],
  [127, 89, "1", 16.5, 4.25, 1, 1],
  [128, 90, "2", 17.5, 4.25, 1, 1],
  [129, 91, "3", 18.5, 4.25, 1, 1],
  [130, 88, "Enter", 19.5, 4.25, 1, 2],
  [118, 104, "LeftCtrl", 0, 5.25, 1.25, 1],
  [62, 107, "LeftWin", 1.25, 5.25, 1.25, 1],
  [78, 106, "LeftAlt", 2.5, 5.25, 1.25, 1],
  [43, 44, "Space", 3.75, 5.25, 6.25, 1],
  [76, 110, "RightAlt", 10, 5.25, 1, 1],
  [142, 3, "Fn", 11, 5.25, 1, 1],
  [115, 108, "RightCtrl", 12, 5.25, 1, 1],
  [52, 80, "←", 13.28, 5.5, 1, 1],
  [53, 81, "↓", 14.28, 5.5, 1, 1],
  [54, 79, "→", 15.28, 5.5, 1, 1],
  [147, 98, "0", 16.5, 5.25, 2, 1],
  [148, 99, ".", 18.5, 5.25, 1, 1],
];

const LAYOUT = LAYOUT_RAW.map(([index, code, name, x, y, w, h, mode = 1]) => ({ index, code, name, x, y, w, h, mode }));

/** Nombres de la matriz que en el layout oficial vienen con el símbolo con Shift. */
const DISPLAY_BY_CODE = { 43: "Tab", 46: "=", 53: "`", 54: ",", 55: ".", 56: "/" };
const layoutDisplayName = (lk) => DISPLAY_BY_CODE[lk.code] || lk.name;

/** Restricciones de edición (PROTOCOLO.md §5.6). */
const FN_RESTRICTED = new Set([30, 31, 32, 33, 34, 22, 4]); // 1,2,3,4,5,S,A
const FN_KEY_CODE = 3;
const MAX_CUSTOM = 12;

/* ---------- Catálogo de funciones (PROTOCOLO.md §5.7) ----------
   Fila: [nombre visible, type, code1, code2] */

const RAW_CATS = [
  {
    id: "basic",
    name: "Básico",
    icon: "i-keyboard",
    rows: [
      ["A", 0, 0, 4], ["B", 0, 0, 5], ["C", 0, 0, 6], ["D", 0, 0, 7], ["E", 0, 0, 8], ["F", 0, 0, 9], ["G", 0, 0, 10], ["H", 0, 0, 11], ["I", 0, 0, 12],
      ["J", 0, 0, 13], ["K", 0, 0, 14], ["L", 0, 0, 15], ["M", 0, 0, 16], ["N", 0, 0, 17], ["O", 0, 0, 18], ["P", 0, 0, 19], ["Q", 0, 0, 20],
      ["R", 0, 0, 21], ["S", 0, 0, 22], ["T", 0, 0, 23], ["U", 0, 0, 24], ["V", 0, 0, 25], ["W", 0, 0, 26], ["X", 0, 0, 27], ["Y", 0, 0, 28],
      ["Z", 0, 0, 29], ["1", 0, 0, 30], ["2", 0, 0, 31], ["3", 0, 0, 32], ["4", 0, 0, 33], ["5", 0, 0, 34], ["6", 0, 0, 35], ["7", 0, 0, 36],
      ["8", 0, 0, 37], ["9", 0, 0, 38], ["0", 0, 0, 39], ["Espacio", 0, 0, 44], ["-", 0, 0, 45], ["=", 0, 0, 46], ["[", 0, 0, 47], ["]", 0, 0, 48],
      ["\\", 0, 0, 49], [";", 0, 0, 51], ["'", 0, 0, 52], ["`", 0, 0, 53], [",", 0, 0, 54], [".", 0, 0, 55], ["/", 0, 0, 56],
    ],
  },
  {
    id: "special",
    name: "Especial",
    icon: "i-command",
    rows: [
      ["Esc", 0, 0, 41], ["Tab", 0, 0, 43], ["Bloq Mayús", 0, 0, 57], ["Ctrl izq.", 0, 0, 104], ["Shift izq.", 0, 0, 105],
      ["Alt izq.", 0, 0, 106], ["Win izq.", 0, 0, 107], ["Ctrl der.", 0, 0, 108], ["Shift der.", 0, 0, 109], ["Alt der.", 0, 0, 110],
      ["Win der.", 0, 0, 111], ["Menú", 0, 0, 101], ["Enter", 0, 0, 40], ["Retroceso", 0, 0, 42], ["Impr pant", 0, 0, 70],
      ["Bloq Despl", 0, 0, 71], ["Pausa", 0, 0, 72], ["Supr", 0, 0, 76], ["F1", 0, 0, 58], ["F2", 0, 0, 59], ["F3", 0, 0, 60], ["F4", 0, 0, 61],
      ["F5", 0, 0, 62], ["F6", 0, 0, 63], ["F7", 0, 0, 64], ["F8", 0, 0, 65], ["F9", 0, 0, 66], ["F10", 0, 0, 67], ["F11", 0, 0, 68], ["F12", 0, 0, 69],
      ["Insert", 0, 0, 73], ["Inicio", 0, 0, 74], ["Fin", 0, 0, 77], ["Re Pág", 0, 0, 75], ["Av Pág", 0, 0, 78], ["↑", 0, 0, 82], ["↓", 0, 0, 81],
      ["←", 0, 0, 80], ["→", 0, 0, 79],
    ],
  },
  {
    id: "multimedia",
    name: "Multimedia",
    icon: "i-volume-2",
    rows: [
      ["Volumen +", 1, 144, 233], ["Volumen -", 1, 144, 234], ["Silenciar", 1, 144, 226], ["Reproducir/Pausa", 1, 144, 205],
      ["Detener", 1, 144, 183], ["Pista anterior", 1, 144, 182], ["Pista siguiente", 1, 144, 181], ["Multimedia", 1, 145, 131],
      ["Calculadora", 1, 145, 146], ["Mi PC", 1, 145, 148], ["Correo", 1, 145, 138], ["Brillo de pantalla +", 1, 144, 111],
      ["Brillo de pantalla -", 1, 144, 112],
    ],
  },
  {
    id: "mouse",
    name: "Ratón",
    icon: "i-mouse-pointer",
    rows: [
      ["Clic izquierdo", 11, 16, 1], ["Clic central", 1, 16, 4], ["Clic derecho", 1, 16, 2], ["Avanzar", 1, 16, 16],
      ["Retroceder", 1, 16, 8], ["Tecla de disparo", 1, 48, 1],
    ],
  },
  {
    id: "shortcuts",
    name: "Atajos",
    icon: "i-zap",
    rows: [
      ["CTRL+A", 1, 81, 4], ["CTRL+C", 1, 81, 6], ["CTRL+V", 1, 81, 25], ["CTRL+S", 1, 81, 22], ["CTRL+Z", 1, 81, 29], ["Win+R", 1, 88, 21],
      ["Win+Q", 1, 88, 20], ["Win+I", 1, 88, 12], ["Win+D", 1, 88, 7], ["Win+E", 1, 88, 8], ["Win+M", 1, 88, 16], ["Win+Tab", 1, 88, 43],
      ["Alt+Tab", 1, 84, 43], ["Win+↑", 1, 88, 82], ["Win+↓", 1, 88, 81], ["CTRL+SHIFT+ESC", 1, 81, 41],
    ],
  },
  {
    id: "light",
    name: "Luz",
    icon: "i-lightbulb",
    rows: [["Cambiar efecto de luz", 1, 208, 3], ["Encender/apagar luz", 1, 208, 4]],
  },
  {
    id: "macro",
    name: "Macro",
    icon: "i-list",
    rows: [
      ["Macro 1", 2, 208, 16], ["Macro 2", 2, 208, 17], ["Macro 3", 2, 208, 18], ["Macro 4", 2, 208, 19], ["Macro 5", 2, 208, 20],
      ["Macro 6", 2, 208, 21], ["Macro 7", 2, 208, 22], ["Macro 8", 2, 208, 23], ["Macro 9", 2, 208, 24], ["Macro 10", 2, 208, 25],
      ["Macro 11", 2, 208, 26], ["Macro 12", 2, 208, 27],
    ],
  },
];

const CATS = RAW_CATS.map(({ rows, ...rest }) => ({
  ...rest,
  entries: rows.map(([name, type, code1, code2]) => ({
    name,
    type,
    code1,
    code2,
    code3: 0,
    lang: "",
    cat: rest.id,
    catName: rest.name,
  })),
}));
const ALL_ENTRIES = CATS.flatMap((cat) => cat.entries);
const ENTRY_BY_SIG = new Map();
for (const entry of ALL_ENTRIES) {
  const sig = `${entry.type}:${entry.code1}:${entry.code2}`;
  if (!ENTRY_BY_SIG.has(sig)) ENTRY_BY_SIG.set(sig, entry);
}

const CAT_TABS = [{ id: "all", name: "Todas", icon: "i-layers" }, ...CATS.map(({ id, name, icon }) => ({ id, name, icon }))];

/** Nombres largos abreviados para las teclas del mapa. */
const CAP_SHORT = {
  LeftCtrl: "Ctrl", RightCtrl: "Ctrl", LeftShift: "Shift", RightShift: "Shift",
  LeftAlt: "Alt", RightAlt: "Alt", LeftWin: "Win", RightWin: "Win",
  Backspace: "Bksp", Caps: "Caps", Space: "Space",
  "Bloq Mayús": "Caps", Retroceso: "Bksp", "Impr pant": "PrtSc", "Bloq Despl": "ScrLk",
  "Re Pág": "PgUp", "Av Pág": "PgDn", Inicio: "Home", Fin: "End", Supr: "Del", Insert: "Ins", Menú: "Menú",
  "Volumen +": "Vol+", "Volumen -": "Vol-", Silenciar: "Mute", "Reproducir/Pausa": "Play",
  Detener: "Stop", "Pista anterior": "Prev", "Pista siguiente": "Next", Calculadora: "Calc",
  "Mi PC": "Mi PC", Correo: "Mail",
  "Brillo de pantalla +": "Bril+", "Brillo de pantalla -": "Bril-",
  "Clic izquierdo": "Clic izq", "Clic central": "Clic med", "Clic derecho": "Clic der",
  "Tecla de disparo": "Disparo", "Cambiar efecto de luz": "Luz fx", "Encender/apagar luz": "Luz",
  "CTRL+A": "Ctrl+A", "CTRL+C": "Ctrl+C", "CTRL+V": "Ctrl+V", "CTRL+S": "Ctrl+S", "CTRL+Z": "Ctrl+Z",
  "CTRL+SHIFT+ESC": "C+S+Esc",
};

function capLabel(name) {
  if (!name) return "";
  if (CAP_SHORT[name]) return CAP_SHORT[name];
  if (name.length > 9) return `${name.slice(0, 8)}…`;
  return name;
}

/** event.code → HID usage (mapa del test de teclas del HUB, PROTOCOLO.md §9). */
const CODE_TO_USAGE = {
  Escape: 41, F1: 58, F2: 59, F3: 60, F4: 61, F5: 62, F6: 63, F7: 64, F8: 65, F9: 66, F10: 67, F11: 68, F12: 69,
  PrintScreen: 70, ScrollLock: 71, Pause: 72, Backquote: 53, Digit1: 30, Digit2: 31, Digit3: 32, Digit4: 33,
  Digit5: 34, Digit6: 35, Digit7: 36, Digit8: 37, Digit9: 38, Digit0: 39, Minus: 45, Equal: 46, Backspace: 42,
  Insert: 73, Home: 74, PageUp: 75, Tab: 43, KeyQ: 20, KeyW: 26, KeyE: 8, KeyR: 21, KeyT: 23, KeyY: 28,
  KeyU: 24, KeyI: 12, KeyO: 18, KeyP: 19, BracketLeft: 47, BracketRight: 48, Backslash: 49, Delete: 76,
  End: 77, PageDown: 78, CapsLock: 57, KeyA: 4, KeyS: 22, KeyD: 7, KeyF: 9, KeyG: 10, KeyH: 11, KeyJ: 13,
  KeyK: 14, KeyL: 15, Semicolon: 51, Quote: 52, Enter: 40, ShiftLeft: 105, KeyZ: 29, KeyX: 27, KeyC: 6,
  KeyV: 25, KeyB: 5, KeyN: 17, KeyM: 16, Comma: 54, Period: 55, Slash: 56, ShiftRight: 109, ArrowUp: 82,
  ControlLeft: 104, MetaLeft: 107, AltLeft: 106, Space: 44, AltRight: 110, ContextMenu: 101, ControlRight: 108,
  ArrowLeft: 80, ArrowDown: 81, ArrowRight: 79, NumLock: 83, NumpadDivide: 84, NumpadMultiply: 85,
  NumpadSubtract: 86, Numpad7: 95, Numpad8: 96, Numpad9: 97, NumpadAdd: 87, Numpad4: 92, Numpad5: 93,
  Numpad6: 94, Numpad1: 89, Numpad2: 90, Numpad3: 91, NumpadEnter: 88, Numpad0: 98, NumpadDecimal: 99,
  Alt: 106, AltGraph: 110,
};
const USAGE_TO_POS = new Map();
LAYOUT.forEach((lk, pos) => {
  if (!USAGE_TO_POS.has(lk.code)) USAGE_TO_POS.set(lk.code, pos);
});

/* ---------- Estado de teclas ---------- */

function makeDefaultKey(lk, layer) {
  return {
    index: lk.index,
    layer,
    keyValue: lk.code,
    keyName: layoutDisplayName(lk),
    lang: "",
    type: 0,
    code1: 0,
    code2: lk.code,
    code3: 0,
  };
}

function makeDefaultLayers() {
  return [LAYOUT.map((lk) => makeDefaultKey(lk, 0)), LAYOUT.map((lk) => makeDefaultKey(lk, 1))];
}

const isModified = (key) => key.type !== 0 || key.code2 !== key.keyValue;
const countsInLayer = (key, layer) => (layer === 0 ? key.type !== 0 : isModified(key));

const initialLayers = makeDefaultLayers();
const state = {
  dev: null,
  boundFor: null,
  loading: false,
  layers: initialLayers,
  appliedSig: JSON.stringify(initialLayers),
  layer: 0,
  selected: 0,
  cat: "basic",
  query: "",
  testing: false,
  pressed: new Set(),
  tested: new Set(),
  notice: null,
};

function customCount(layer) {
  return state.layers[layer].filter((key) => countsInLayer(key, layer)).length;
}

function selectedKey() {
  return state.layers[state.layer][state.selected];
}

function kbMaxRowFor(dev) {
  return (dev && dev.variantInfo && dev.variantInfo.kbMaxRow) || 19;
}

function catalogEntry(key) {
  return ENTRY_BY_SIG.get(`${key.type}:${key.code1}:${key.code2}`) || null;
}

/* ---------- Persistencia local (por drvSN hex4) ---------- */

function storageKey(dev) {
  let sn = dev && dev.infoData ? dev.infoData.drvSN : null;
  if (sn == null && dev && typeof dev.info === "function") {
    try {
      sn = dev.info().drvSN;
    } catch {
      sn = null;
    }
  }
  if (!Number.isFinite(sn)) sn = 0x0101;
  return `v102config_keys_${(sn & 0xffff).toString(16).toUpperCase().padStart(4, "0")}_p${profileIndex()}`;
}

function profileIndex() {
  try {
    const p = Number(localStorage.getItem("v102config_profile") || 0);
    return Number.isFinite(p) ? Math.max(0, Math.min(4, p)) : 0;
  } catch {
    return 0;
  }
}

function validateLayers(raw) {
  if (!Array.isArray(raw) || raw.length !== 2) return null;
  const out = [];
  for (let layerIdx = 0; layerIdx < 2; layerIdx++) {
    const arr = raw[layerIdx];
    if (!Array.isArray(arr) || arr.length !== LAYOUT.length) return null;
    const layer = [];
    for (let pos = 0; pos < LAYOUT.length; pos++) {
      const lk = LAYOUT[pos];
      const k = arr[pos];
      if (!k || typeof k !== "object") return null;
      const type = Number.isFinite(Number(k.type)) ? Math.max(0, Math.trunc(Number(k.type))) : 0;
      const code1 = Number.isFinite(Number(k.code1)) ? Number(k.code1) & 0xff : 0;
      const code2 = Number.isFinite(Number(k.code2)) ? Number(k.code2) & 0xff : lk.code;
      const code3 = Number.isFinite(Number(k.code3)) ? Number(k.code3) & 0xff : 0;
      const keyName = typeof k.keyName === "string" && k.keyName ? k.keyName : layoutDisplayName(lk);
      const lang = typeof k.lang === "string" ? k.lang : "";
      layer.push({ index: lk.index, layer: layerIdx, keyValue: lk.code, keyName, lang, type, code1, code2, code3 });
    }
    out.push(layer);
  }
  const count0 = out[0].filter((k) => k.type !== 0).length;
  const count1 = out[1].filter(isModified).length;
  if (count0 > MAX_CUSTOM || count1 > MAX_CUSTOM) return null;
  return out;
}

function loadLocal(dev) {
  if (!dev || dev.demo) return null;
  try {
    const raw = localStorage.getItem(storageKey(dev));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1) return null;
    return validateLayers(data.layers);
  } catch {
    return null;
  }
}

function saveLocal() {
  const dev = state.dev;
  if (!dev || dev.demo) return;
  try {
    localStorage.setItem(storageKey(dev), JSON.stringify({ v: 1, layers: state.layers }));
  } catch {
    /* almacenamiento lleno o bloqueado: no es crítico */
  }
}

function clearLocal() {
  const dev = state.dev;
  if (!dev || dev.demo) return;
  try {
    localStorage.removeItem(storageKey(dev));
  } catch {
    /* ignorar */
  }
}

/* ---------- Referencias del DOM ---------- */

let els = null;
let keyEls = [];
let fnButtons = [];
let catButtons = [];
let bindSeq = 0;
let bindPromise = null;

const TEMPLATE = `
<div class="tk-root" data-ready="false">
  <div class="empty-state tk-empty" id="tk-empty" hidden>
    <svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-plug"></use></svg>
    <div>
      <strong>Conecta tu V102 para editar las teclas</strong><br />
      Enchufa el teclado por cable USB-C y pulsa «Conectar teclado». El mapa y el editor están visibles pero deshabilitados hasta que haya conexión.
    </div>
    <button type="button" class="btn btn-primary" id="tk-btn-connect">
      <svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-plug"></use></svg>
      <span>Conectar teclado</span>
    </button>
  </div>

  <fieldset class="tk-fieldset" id="tk-fieldset" disabled>
    <div class="card tk-map-card">
      <div class="card-head tk-head">
        <div class="tk-head-title">
          <h2 class="card-title"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-keyboard"></use></svg> Mapa de teclas</h2>
          <p class="card-hint">Elige una tecla del mapa para ver o cambiar su función en la capa activa.</p>
        </div>
        <div class="tk-head-tools">
          <span class="pill" id="tk-pill" data-state="demo" hidden><span class="dot"></span><span id="tk-pill-text">Demo</span></span>
          <div class="tk-seg" role="group" aria-label="Capa de edición">
            <button type="button" data-layer="0" aria-pressed="true">Estándar</button>
            <button type="button" data-layer="1" aria-pressed="false">FN</button>
          </div>
        </div>
      </div>
      <div class="tk-toolbar">
        <span class="tk-status" id="tk-status" role="status" aria-live="polite">Sin conexión</span>
        <span class="tk-count" id="tk-count">0/12 personalizadas</span>
        <span class="spacer"></span>
        <button type="button" class="btn btn-ghost btn-sm" id="tk-test" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-activity"></use></svg>
          <span>Probar teclas</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="tk-test-clear" hidden>Limpiar</button>
        <button type="button" class="btn btn-ghost btn-sm" id="tk-reset-all">
          <svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-rotate-ccw"></use></svg>
          <span>Restablecer todas</span>
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="tk-apply">
          <svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-save"></use></svg>
          <span>Aplicar cambios</span>
        </button>
      </div>
      <p class="tk-layer-note" id="tk-layer-note" hidden>En la capa FN no se pueden cambiar las teclas 1, 2, 3, 4, 5, S ni A. La tecla Fn solo acepta teclas básicas.</p>
      <p class="tk-test-hint" id="tk-test-hint" hidden>Pulsa las teclas de tu teclado físico: se iluminan al pulsarlas y quedan marcadas como probadas al soltarlas. Usa «Limpiar» o «Terminar prueba» al acabar.</p>
      <p class="tk-notice" id="tk-notice" hidden role="status"></p>
      <div class="tk-stage">
        <div class="tk-scroll">
          <div class="tk-board" id="tk-board" role="group" aria-label="Mapa de teclas del V102"></div>
        </div>
      </div>
      <div class="tk-legend" aria-hidden="true">
        <span class="tk-legend-item"><span class="tk-sw tk-sw-sel"></span>Seleccionada</span>
        <span class="tk-legend-item"><span class="tk-sw tk-sw-mod"></span>Modificada</span>
        <span class="tk-legend-item"><span class="tk-sw tk-sw-lock"></span>Bloqueada en FN</span>
        <span class="tk-legend-item"><span class="tk-sw tk-sw-pressed"></span>Pulsada</span>
        <span class="tk-legend-item"><span class="tk-sw tk-sw-tested"></span>Probada</span>
      </div>
    </div>

    <div class="tk-editor-grid">
      <div class="card tk-editor-card">
        <div class="card-head">
          <h2 class="card-title"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-command"></use></svg> Tecla seleccionada</h2>
        </div>
        <div class="tk-selected" id="tk-selected"></div>
        <p class="tk-sel-note" id="tk-sel-note" hidden></p>
        <div class="tk-sel-actions">
          <button type="button" class="btn btn-ghost btn-sm" id="tk-reset-key">
            <svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-rotate-ccw"></use></svg>
            <span>Restablecer tecla</span>
          </button>
        </div>
      </div>

      <div class="card tk-picker-card">
        <div class="card-head tk-head">
          <div class="tk-head-title">
            <h2 class="card-title"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-list"></use></svg> Funciones disponibles</h2>
            <p class="card-hint" id="tk-picker-hint">Elige una función para la tecla seleccionada.</p>
          </div>
          <span class="tk-counter" id="tk-results">0 funciones</span>
        </div>
        <div class="tk-cats" id="tk-cats" role="group" aria-label="Categorías de funciones"></div>
        <div class="tk-fn-tools">
          <input type="search" class="tk-search" id="tk-search" placeholder="Buscar función…" aria-label="Buscar función" autocomplete="off" spellcheck="false" />
        </div>
        <div class="tk-fn-grid" id="tk-fn-grid" role="group" aria-label="Funciones"></div>
      </div>
    </div>
  </fieldset>
</div>`;

/* ---------- Construcción del mapa ---------- */

function buildMap() {
  const maxX = Math.max(...LAYOUT.map((k) => k.x + k.w));
  const maxY = Math.max(...LAYOUT.map((k) => k.y + k.h));
  const PAD = 0.12;
  const totalW = maxX + PAD * 2;
  const totalH = maxY + PAD * 2;
  els.board.style.aspectRatio = `${totalW} / ${totalH}`;
  els.board.innerHTML = "";
  keyEls = [];
  LAYOUT.forEach((lk, pos) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tk-key";
    btn.dataset.pos = String(pos);
    if (lk.mode === 2) btn.dataset.round = "1";
    btn.style.left = `${(((lk.x + PAD) / totalW) * 100).toFixed(3)}%`;
    btn.style.top = `${(((lk.y + PAD) / totalH) * 100).toFixed(3)}%`;
    btn.style.width = `${((lk.w / totalW) * 100).toFixed(3)}%`;
    btn.style.height = `${((lk.h / totalH) * 100).toFixed(3)}%`;
    const label = document.createElement("span");
    label.className = "tk-key-label";
    btn.appendChild(label);
    btn.addEventListener("click", () => {
      if (state.testing) return;
      selectKey(pos);
    });
    els.board.appendChild(btn);
    keyEls.push(btn);
  });
}

function renderMap() {
  if (!els) return;
  const kb = kbMaxRowFor(state.dev);
  const layerKeys = state.layers[state.layer];
  const layerName = state.layer === 0 ? "Estándar" : "FN";
  LAYOUT.forEach((lk, pos) => {
    const btn = keyEls[pos];
    if (!btn) return;
    const key = layerKeys[pos];
    const restricted = state.layer === 1 && FN_RESTRICTED.has(lk.code);
    const mod = isModified(key);
    const labelText = key.keyName || layoutDisplayName(lk);
    btn.querySelector(".tk-key-label").textContent = capLabel(labelText);
    btn.setAttribute("aria-pressed", String(pos === state.selected));
    btn.dataset.mod = mod ? "true" : "false";
    btn.disabled = restricted;
    if (state.testing) {
      const t = state.pressed.has(pos) ? "pressed" : state.tested.has(pos) ? "tested" : "";
      if (t) btn.dataset.test = t;
      else delete btn.dataset.test;
    } else {
      delete btn.dataset.test;
    }
    const row = Math.floor(key.index / kb) + 1;
    const col = (key.index % kb) + 1;
    const aria = [labelText, `capa ${layerName}`, `fila ${row}, col ${col}`];
    if (mod) aria.push("modificada");
    if (restricted) aria.push("bloqueada en capa FN");
    if (state.testing) {
      if (state.pressed.has(pos)) aria.push("pulsada");
      else if (state.tested.has(pos)) aria.push("probada");
    }
    btn.setAttribute("aria-label", aria.join(", "));
    btn.title = `${labelText} · fila ${row}, col ${col}`;
  });
}

function selectKey(pos) {
  if (!state.dev || state.loading || state.testing) return;
  if (state.layer === 1 && FN_RESTRICTED.has(LAYOUT[pos].code)) return;
  state.selected = pos;
  renderAll();
}

/* ---------- Categorías y catálogo ---------- */

function buildCategoryButtons() {
  els.cats.innerHTML = "";
  catButtons = [];
  CAT_TABS.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tk-cat";
    btn.dataset.cat = cat.id;
    btn.setAttribute("aria-pressed", String(cat.id === state.cat));
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#${cat.icon}"></use></svg><span></span>`;
    btn.querySelector("span").textContent = cat.name;
    btn.addEventListener("click", () => {
      if (state.testing) return;
      state.cat = cat.id;
      if (state.query) {
        state.query = "";
        els.search.value = "";
      }
      rebuildPicker();
      updateCategoryButtons();
      renderEditor();
    });
    els.cats.appendChild(btn);
    catButtons.push(btn);
  });
}

function updateCategoryButtons() {
  if (!catButtons.length) return;
  const searching = !!state.query.trim();
  catButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(!searching && btn.dataset.cat === state.cat));
  });
}

function currentEntries() {
  const q = state.query.trim().toLowerCase();
  if (q) {
    return ALL_ENTRIES.filter((entry) => {
      if (entry.name.toLowerCase().includes(q)) return true;
      if (entry.catName.toLowerCase().includes(q)) return true;
      if (String(entry.code2) === q) return true;
      if (`0x${entry.code2.toString(16)}` === q) return true;
      return false;
    });
  }
  if (state.cat === "all") return ALL_ENTRIES;
  const cat = CATS.find((c) => c.id === state.cat) || CATS[0];
  return cat.entries;
}

function rebuildPicker() {
  if (!els) return;
  const entries = currentEntries();
  els.fnGrid.innerHTML = "";
  els.fnGrid.scrollTop = 0;
  fnButtons = [];
  if (!entries.length) {
    const p = document.createElement("p");
    p.className = "tk-fn-empty";
    p.textContent = "No hay funciones que coincidan con la búsqueda.";
    els.fnGrid.appendChild(p);
  } else {
    entries.forEach((entry) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tk-fn";
      const span = document.createElement("span");
      span.textContent = entry.name;
      btn.appendChild(span);
      btn.addEventListener("click", () => assignEntry(entry));
      els.fnGrid.appendChild(btn);
      fnButtons.push({ btn, entry });
    });
  }
  const n = entries.length;
  const suffix = state.query.trim() ? " en todas las categorías" : "";
  els.results.textContent = `${n} ${n === 1 ? "función" : "funciones"}${suffix}`;
  updateCategoryButtons();
  updatePickerStates();
}

function updatePickerStates() {
  if (!els) return;
  const pos = state.selected;
  const lk = LAYOUT[pos];
  const key = state.layers[state.layer][pos];
  const layerName = state.layer === 0 ? "Estándar" : "FN";
  const restricted = state.layer === 1 && FN_RESTRICTED.has(lk.code);
  const fnKey = lk.code === FN_KEY_CODE;
  if (restricted) {
    els.pickerHint.textContent = "Esta tecla está bloqueada en la capa FN.";
  } else if (fnKey) {
    els.pickerHint.textContent = `Tecla Fn (capa ${layerName}): solo acepta teclas básicas.`;
  } else {
    els.pickerHint.textContent = `Elige una función para la tecla ${key.keyName || layoutDisplayName(lk)} (capa ${layerName}).`;
  }
  for (const { btn, entry } of fnButtons) {
    const isCurrent = entry.type === key.type && entry.code1 === key.code1 && entry.code2 === key.code2;
    btn.setAttribute("aria-pressed", String(!!isCurrent));
    const blocked = restricted || (fnKey && entry.type !== 0);
    btn.disabled = blocked || state.testing;
    btn.title = blocked
      ? fnKey && entry.type !== 0
        ? "La tecla Fn solo acepta teclas básicas"
        : "Tecla bloqueada en la capa FN"
      : `${entry.catName} · type ${entry.type} · code1 ${entry.code1} · code2 ${entry.code2}`;
  }
}

/* ---------- Editor de la tecla seleccionada ---------- */

function renderEditor() {
  if (!els) return;
  const pos = state.selected;
  const lk = LAYOUT[pos];
  const layer = state.layer;
  const layerName = layer === 0 ? "Estándar" : "FN";
  const key = state.layers[layer][pos];
  const kb = kbMaxRowFor(state.dev);
  const row = Math.floor(key.index / kb);
  const col = key.index % kb;
  const mod = isModified(key);
  const restricted = layer === 1 && FN_RESTRICTED.has(lk.code);
  const fnKey = lk.code === FN_KEY_CODE;

  let assignLabel = "Igual al original";
  if (mod) {
    if (key.type === 0) {
      assignLabel = `Tecla básica: ${key.keyName}`;
    } else {
      const ent = catalogEntry(key);
      assignLabel = `${ent ? ent.catName : "Función"}: ${key.keyName}`;
    }
  }
  const displayName = key.keyName || layoutDisplayName(lk);
  els.selected.innerHTML = `
    <div class="tk-sel-top">
      <span class="tk-keycap" aria-hidden="true">${esc(displayName)}</span>
      <div class="tk-sel-info">
        <div class="tk-sel-name">
          <span>${esc(displayName)}</span>
          <span class="tk-tag" data-mod="${mod ? "true" : "false"}">${mod ? "Modificada" : "Original"}</span>
        </div>
        <div class="tk-sel-meta">${esc(layoutDisplayName(lk))} · ${layerName} · Fila ${row + 1}, col ${col + 1} · índice ${key.index}</div>
      </div>
    </div>
    <dl class="tk-facts">
      <div><dt>Asignada</dt><dd>${esc(assignLabel)}</dd></div>
      <div><dt>Original</dt><dd>${esc(layoutDisplayName(lk))} · HID ${lk.code}</dd></div>
      <div><dt>Códigos</dt><dd class="mono">type ${key.type} · code1 ${key.code1} · code2 ${key.code2}</dd></div>
    </dl>`;

  let note = null;
  if (restricted) {
    note = { kind: "warn", text: "Bloqueada en la capa FN: las teclas 1, 2, 3, 4, 5, S y A no se pueden cambiar." };
  } else if (fnKey) {
    note = { kind: "info", text: "La tecla Fn no acepta funciones, atajos ni macros: solo puede cambiarse por una tecla básica." };
  } else if (customCount(layer) >= MAX_CUSTOM && !countsInLayer(key, layer)) {
    note = {
      kind: "warn",
      text: `Límite alcanzado (${MAX_CUSTOM}/${MAX_CUSTOM}). Restablece otra tecla antes de asignar una nueva función en la capa ${layerName}.`,
    };
  }
  if (note) {
    els.selNote.hidden = false;
    els.selNote.dataset.kind = note.kind;
    els.selNote.textContent = note.text;
  } else {
    els.selNote.hidden = true;
    els.selNote.textContent = "";
  }
  els.resetKey.disabled = restricted || !mod;
}

/* ---------- Barra de estado, avisos y disponibilidad ---------- */

function computeStatus() {
  if (!state.dev) return "Sin conexión";
  if (state.loading) return "Leyendo el teclado…";
  if (state.testing) return `Prueba de teclas: ${state.tested.size} de ${LAYOUT.length} detectadas`;
  if (JSON.stringify(state.layers) !== state.appliedSig) return "Cambios sin aplicar";
  return "Sin cambios pendientes";
}

function updateStatusText() {
  if (els) els.status.textContent = computeStatus();
}

function renderNotice() {
  if (!els) return;
  if (!state.notice) {
    els.notice.hidden = true;
    els.notice.textContent = "";
    els.notice.removeAttribute("data-kind");
    return;
  }
  els.notice.hidden = false;
  els.notice.dataset.kind = state.notice.kind || "info";
  els.notice.textContent = state.notice.text;
}

function setNotice(kind, text) {
  state.notice = { kind, text };
  renderNotice();
}

function clearNotice() {
  if (!state.notice) return;
  state.notice = null;
  renderNotice();
}

function renderAvailability() {
  if (!els) return;
  const connected = !!state.dev;
  els.root.dataset.ready = connected ? "true" : "false";
  els.root.dataset.loading = state.loading ? "true" : "false";
  els.root.dataset.testing = state.testing && connected ? "true" : "false";
  els.empty.hidden = connected;
  els.fieldset.disabled = !connected || state.loading;
  els.fieldset.setAttribute("aria-busy", String(state.loading));
  els.pill.hidden = !(state.dev && state.dev.demo);
  if (state.dev && state.dev.demo) els.pillText.textContent = "Demo";
}

function renderToolbar() {
  if (!els) return;
  els.layerBtns.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(Number(btn.dataset.layer) === state.layer));
    btn.disabled = state.testing;
  });
  const count = customCount(state.layer);
  els.count.textContent = `${count}/12 ${state.layer === 0 ? "personalizadas" : "modificadas"}`;
  els.count.dataset.full = count >= MAX_CUSTOM ? "true" : "false";
  els.status.textContent = computeStatus();
  els.test.setAttribute("aria-pressed", String(state.testing));
  els.testLabel.textContent = state.testing ? "Terminar prueba" : "Probar teclas";
  els.testClear.hidden = !state.testing;
  els.testHint.hidden = !state.testing;
  els.layerNote.hidden = state.layer !== 1;
  els.resetAll.disabled = state.testing;
  els.apply.disabled = state.testing;
  els.editorGrid.inert = state.testing;
  els.board.inert = state.testing;
  renderNotice();
}

function renderAll() {
  if (!els) return;
  renderAvailability();
  renderToolbar();
  renderMap();
  renderEditor();
  updateCategoryButtons();
  updatePickerStates();
}

/* ---------- Asignación / capas ---------- */

function setLayer(layer) {
  if (!state.dev || state.loading || state.testing) return;
  if (state.layer === layer) return;
  state.layer = layer;
  clearNotice();
  renderAll();
}

function assignEntry(entry) {
  if (!state.dev) {
    toast("Conecta el teclado para editar las teclas", "info");
    return;
  }
  if (state.loading || state.testing) return;
  const pos = state.selected;
  const layer = state.layer;
  const lk = LAYOUT[pos];
  if (layer === 1 && FN_RESTRICTED.has(lk.code)) return;
  if (lk.code === FN_KEY_CODE && entry.type !== 0) {
    toast("La tecla Fn solo acepta teclas básicas", "info");
    return;
  }
  const cur = state.layers[layer][pos];
  const next = {
    ...cur,
    keyName: entry.name,
    lang: entry.lang || "",
    type: entry.type,
    code1: entry.code1,
    code2: entry.code2,
    code3: 0,
  };
  const wouldCount = countsInLayer(next, layer);
  if (wouldCount && !countsInLayer(cur, layer) && customCount(layer) >= MAX_CUSTOM) {
    const kind = layer === 0 ? "funciones" : "teclas modificadas";
    toast(`Límite de 12 ${kind} por capa alcanzado. Restablece otra tecla primero.`, "error");
    setNotice("warn", `Límite alcanzado: ${MAX_CUSTOM}/${MAX_CUSTOM} ${kind} en la capa ${layer === 0 ? "Estándar" : "FN"}. Restablece otra tecla antes de asignar una nueva.`);
    return;
  }
  clearNotice();
  state.layers[layer][pos] = next;
  saveLocal();
  renderAll();
}

/* ---------- Aplicar al teclado ---------- */

function buildCustomTable(layer, kb) {
  const out = new Array(40).fill(0);
  for (let i = 0; i < MAX_CUSTOM; i++) out[i] = 0xff;
  let count = 0;
  const arr = state.layers[layer];
  for (let pos = 0; pos < arr.length && count < MAX_CUSTOM; pos++) {
    const key = arr[pos];
    const qualifies = layer === 0 ? key.type !== 0 : isModified(key);
    if (!qualifies) continue;
    const row = Math.floor(key.index / kb) & 7;
    const col = key.index % kb & 31;
    out[count] = (row << 5) | col;
    if (layer === 1 && key.type === 0) {
      out[12 + 2 * count] = 80;
      out[13 + 2 * count] = key.code2 & 0xff;
    } else {
      out[12 + 2 * count] = key.code1 & 0xff;
      out[13 + 2 * count] = key.code2 & 0xff;
    }
    count++;
  }
  return out;
}

function setLoading(on) {
  state.loading = on;
  if (els) {
    renderAvailability();
    updateStatusText();
  }
}

/* ---------- Macros asignados (envío al aplicar teclas, §7.4) ---------- */

function macroStorageKeyFor(dev) {
  let sn = dev && dev.infoData ? dev.infoData.drvSN : null;
  if (sn == null && dev && typeof dev.info === "function") {
    try {
      sn = dev.info().drvSN;
    } catch {
      sn = null;
    }
  }
  if (!Number.isFinite(sn)) sn = 0x0101;
  return `keyboard_macro_${(sn & 0xffff).toString(16).padStart(4, "0")}_v3`;
}

function encodeMacroPayload(idx, macro) {
  if (!macro || typeof macro !== "object") return null;
  const isWeb = String(macro.type) === "2";
  if (isWeb) {
    const url = String(macro.webUrl || "");
    if (!url || url.length > 38) return null;
    const codes = [];
    for (const ch of url) {
      let code = -1;
      if (ch >= "a" && ch <= "z") code = ch.charCodeAt(0) - 97 + 4;
      else if (ch >= "A" && ch <= "Z") code = ch.charCodeAt(0) - 65 + 4;
      else if (ch >= "1" && ch <= "9") code = 30 + (ch.charCodeAt(0) - 49);
      else if (ch === "0") code = 39;
      else if (ch === ".") code = 55;
      else if (ch === "/") code = 56;
      else if (ch === ":") code = 51;
      else if (ch === "-" || ch === "_" || ch === "?") code = 45;
      else if (ch === "=") code = 46;
      else if (ch === "&") code = 54;
      else if (ch === "@") code = 47;
      if (code < 0) return null;
      codes.push(code & 0xff);
      if (codes.length >= 38) break;
    }
    return [idx & 0xff, codes.length & 0xff, 0, ...codes];
  }
  const list = Array.isArray(macro.list) ? macro.list.slice(0, 38) : [];
  const delay = Math.max(0, Math.min(2540, Math.round(Number(macro.delayTime) || 0)));
  let i = delay / 10;
  if (delay < 1) i = 1;
  else if (delay > 255) i = 255;
  const flags = (1 | Math.trunc(i)) & 0xff;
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
  return [idx & 0xff, codes.length & 0xff, flags, ...codes];
}

async function sendAssignedMacros(proto, dev) {
  let slots;
  try {
    const raw = localStorage.getItem(macroStorageKeyFor(dev));
    if (!raw) return 0;
    slots = JSON.parse(raw);
  } catch {
    return 0;
  }
  if (!Array.isArray(slots)) return 0;
  const wanted = new Set();
  for (const layer of state.layers) {
    for (const k of layer) {
      if (k.type === 2 && k.code1 === 208 && k.code2 >= 16 && k.code2 <= 27) wanted.add(k.code2 - 16);
    }
  }
  let sent = 0;
  for (const idx of wanted) {
    const payload = encodeMacroPayload(idx, slots[idx]);
    if (!payload) continue;
    await proto.setMacro(payload);
    sent++;
    await wait(150);
  }
  return sent;
}

async function applyAll({ afterResetKey = false } = {}) {
  const dev = state.dev;
  if (!dev) {
    toast("Conecta el teclado (o activa el modo demo) para aplicar cambios", "info");
    return false;
  }
  if (state.testing) stopTest();
  if (customCount(0) > MAX_CUSTOM || customCount(1) > MAX_CUSTOM) {
    toast("Hay más de 12 teclas personalizadas en una capa. Restablece alguna antes de aplicar.", "error");
    return false;
  }
  clearNotice();
  setLoading(true);
  try {
    if (dev.demo) {
      await wait(220);
      state.appliedSig = JSON.stringify(state.layers);
      saveLocal();
      toast(afterResetKey ? "Tecla restablecida (demo)" : "Cambios aplicados (demo)", "ok");
      return true;
    }
    const proto = dev.proto;
    if (!proto) throw new Error("Este dispositivo no expone el protocolo de teclas.");
    const kb = kbMaxRowFor(dev);

    // 1) Leer la matriz actual para conservar los bytes desconocidos.
    const rows = [];
    for (let r = 0; r < 8; r++) {
      const data = await proto.getRow(r);
      if (!data) throw new Error(`No se pudo leer la fila ${r + 1} de la matriz del teclado.`);
      rows.push(Array.from({ length: 20 }, (_, i) => (data[i] ?? 0) & 0xff));
    }

    // 2) Pisar solo las teclas básicas (type 0) de la capa Estándar.
    const outRows = rows.map((row) => [...row]);
    for (const key of state.layers[0]) {
      if (key.type !== 0) continue;
      const r = Math.floor(key.index / kb);
      const c = key.index % kb;
      if (r >= 0 && r < 8 && c >= 0 && c < 20) outRows[r][c] = key.code2 & 0xff;
    }
    const table8 = buildCustomTable(0, kb);
    const table9 = buildCustomTable(1, kb);

    // 3) Escribir filas y tablas custom 8 (Estándar) y 9 (FN).
    for (let r = 0; r < 8; r++) {
      await proto.setRow(r, kb, outRows[r]);
    }
    await proto.setCustomKeys(8, table8);
    await proto.setCustomKeys(9, table9);

    // 3b) Enviar el contenido de las macros referenciadas por teclas tipo macro (PROTOCOLO §7.4).
    let macrosSent = 0;
    try {
      macrosSent = await sendAssignedMacros(proto, dev);
    } catch {
      /* el envío de macros no bloquea la matriz */
    }

    // 4) Re-leer para confirmar.
    const verify = [];
    for (let r = 0; r < 8; r++) {
      const data = await proto.getRow(r);
      if (!data) throw new Error(`No se pudo verificar la fila ${r + 1} del teclado.`);
      verify.push(Array.from({ length: 20 }, (_, i) => (data[i] ?? 0) & 0xff));
    }
    let rowsOk = true;
    for (let r = 0; r < 8 && rowsOk; r++) {
      for (let c = 0; c < kb; c++) {
        if (verify[r][c] !== outRows[r][c]) {
          rowsOk = false;
          break;
        }
      }
    }
    let customOk = true;
    try {
      const c8 = await proto.getCustomKeys(8);
      if (c8 && c8.length >= 40) {
        for (let i = 0; i < 40; i++) {
          if (((c8[i] ?? 0) & 0xff) !== table8[i]) {
            customOk = false;
            break;
          }
        }
      }
      const c9 = await proto.getCustomKeys(9);
      if (c9 && c9.length >= 40) {
        for (let i = 0; i < 40; i++) {
          if (((c9[i] ?? 0) & 0xff) !== table9[i]) {
            customOk = false;
            break;
          }
        }
      }
    } catch {
      /* la tabla custom no siempre responde; la matriz ya se verificó */
    }

    if (!rowsOk || !customOk) {
      const msg = "Los cambios se enviaron, pero la relectura no coincide con lo escrito. Revisa el cable USB y vuelve a pulsar «Aplicar cambios».";
      toast(msg, "error");
      setNotice("warn", msg);
      return false;
    }
    state.appliedSig = JSON.stringify(state.layers);
    saveLocal();
    toast(
      (afterResetKey ? "Tecla restablecida y aplicada al teclado" : "Teclas aplicadas al teclado") +
        (macrosSent ? ` · ${macrosSent} macro(s) enviada(s)` : ""),
      "ok"
    );
    return true;
  } catch (err) {
    const msg = err?.message || "No se pudieron aplicar los cambios";
    toast(msg, "error");
    setNotice("error", msg);
    return false;
  } finally {
    setLoading(false);
    renderAll();
  }
}

/* ---------- Restablecer ---------- */

async function resetSelectedKey() {
  const dev = state.dev;
  if (!dev) {
    toast("Conecta el teclado para restablecer la tecla", "info");
    return;
  }
  if (state.loading) return;
  if (state.testing) stopTest();
  const pos = state.selected;
  const layer = state.layer;
  const lk = LAYOUT[pos];
  if (layer === 1 && FN_RESTRICTED.has(lk.code)) return;
  const cur = state.layers[layer][pos];
  if (!isModified(cur)) return;
  state.layers[layer][pos] = {
    ...cur,
    keyName: layoutDisplayName(lk),
    lang: "",
    type: 0,
    code1: 0,
    code2: lk.code,
    code3: 0,
  };
  clearNotice();
  saveLocal();
  renderAll();
  await applyAll({ afterResetKey: true });
}

async function doResetAll() {
  const dev = state.dev;
  if (!dev) {
    toast("Conecta el teclado para restablecer", "info");
    return;
  }
  if (state.loading) return;
  if (state.testing) stopTest();
  const ok = await confirmDialog({
    title: "¿Restablecer todas las teclas?",
    text: "Se borrarán las funciones y atajos personalizados de las dos capas (Estándar y FN) y se restablecerán los macros guardados en el teclado. Esta acción no se puede deshacer.",
    confirmText: "Restablecer todas",
  });
  if (!ok) return;
  clearNotice();
  setLoading(true);
  try {
    if (dev.demo) {
      await wait(240);
    } else {
      if (!dev.proto) throw new Error("Este dispositivo no expone el protocolo de teclas.");
      await dev.proto.resetAllKeys();
      await dev.proto.resetAllMacros();
    }
    state.layers = makeDefaultLayers();
    state.appliedSig = JSON.stringify(state.layers);
    state.testing = false;
    state.pressed.clear();
    state.tested.clear();
    if (dev.demo) saveLocal();
    else clearLocal();
    toast(dev.demo ? "Todas las teclas restablecidas (demo)" : "Teclas y macros restablecidos en el teclado", "ok");
  } catch (err) {
    const msg = err?.message || "No se pudieron restablecer las teclas";
    toast(msg, "error");
    setNotice("error", msg);
  } finally {
    setLoading(false);
    renderAll();
  }
}

/* ---------- Test de teclas ---------- */

function setTestAttr(pos) {
  const btn = keyEls[pos];
  if (!btn) return;
  if (!state.testing) {
    delete btn.dataset.test;
    return;
  }
  const t = state.pressed.has(pos) ? "pressed" : state.tested.has(pos) ? "tested" : "";
  if (t) btn.dataset.test = t;
  else delete btn.dataset.test;
}

function startTest() {
  if (!state.dev) {
    toast("Conecta el teclado para probar las teclas", "info");
    return;
  }
  if (state.loading) return;
  state.testing = true;
  state.pressed.clear();
  state.tested.clear();
  clearNotice();
  renderAll();
  if (els.test && typeof els.test.focus === "function") els.test.focus({ preventScroll: true });
}

function stopTest() {
  if (!state.testing) return;
  state.testing = false;
  state.pressed.clear();
  state.tested.clear();
  renderAll();
}

function clearTest() {
  if (!state.testing) return;
  state.pressed.clear();
  state.tested.clear();
  renderMap();
  updateStatusText();
}

function testTargetIgnored(e) {
  if (!els) return true;
  if (els.panel.hidden) return true;
  const target = e.target;
  if (target && typeof target.closest === "function" && target.closest("input, textarea, select, [contenteditable]")) return true;
  if (target === els.test || target === els.testClear) return true;
  return false;
}

function onKeyDown(e) {
  if (!state.testing || testTargetIgnored(e)) return;
  const usage = CODE_TO_USAGE[e.code];
  if (usage === undefined) return;
  if (e.code !== "Tab") e.preventDefault();
  if (e.repeat) return;
  const pos = USAGE_TO_POS.get(usage);
  if (pos === undefined) return;
  if (!state.pressed.has(pos)) {
    state.pressed.add(pos);
    setTestAttr(pos);
    updateStatusText();
  }
}

function onKeyUp(e) {
  if (!state.testing || testTargetIgnored(e)) return;
  const usage = CODE_TO_USAGE[e.code];
  if (usage === undefined) return;
  if (e.code !== "Tab") e.preventDefault();
  const pos = USAGE_TO_POS.get(usage);
  if (pos === undefined) return;
  if (state.pressed.delete(pos)) {
    state.tested.add(pos);
    setTestAttr(pos);
    updateStatusText();
  }
}

function onWindowBlur() {
  if (!state.testing || !state.pressed.size) return;
  const pressed = [...state.pressed];
  state.pressed.clear();
  pressed.forEach(setTestAttr);
  updateStatusText();
}

/* ---------- Ciclo de vida del dispositivo ---------- */

function bindDevice(dev) {
  if (state.dev === dev && bindPromise) return bindPromise;
  if (state.dev === dev && state.boundFor === dev && !state.loading) return Promise.resolve();

  const seq = ++bindSeq;
  state.dev = dev;
  state.boundFor = null;
  state.loading = true;
  state.notice = null;
  state.testing = false;
  state.pressed.clear();
  state.tested.clear();
  state.layer = 0;
  state.selected = 0;
  state.cat = "basic";
  state.query = "";
  if (els) {
    els.search.value = "";
    if (els.fnGrid) els.fnGrid.scrollTop = 0;
  }
  const saved = dev.demo ? null : loadLocal(dev);
  state.layers = saved || makeDefaultLayers();
  state.appliedSig = JSON.stringify(state.layers);
  rebuildPicker();
  renderAll();

  const promise = (async () => {
    try {
      if (dev.demo) {
        await wait(140);
      } else {
        const proto = dev.proto;
        if (!proto) throw new Error("Este dispositivo no expone el protocolo de teclas.");
        let rowsOk = true;
        const rowsRead = [];
        for (let r = 0; r < 8; r++) {
          const row = await proto.getRow(r);
          if (seq !== bindSeq) return;
          if (!row) {
            rowsOk = false;
            break;
          }
          rowsRead.push(Array.from({ length: 20 }, (_, i) => (row[i] ?? 0) & 0xff));
        }
        if (seq !== bindSeq) return;
        // Igual que el HUB oficial (PROTOCOLO §5.4): si la asociación física de índices
        // difiere del layout, corregir el índice de cada tecla buscando su código original en la matriz.
        if (rowsOk && rowsRead.length === 8) {
          const kb = kbMaxRowFor(dev);
          let fixed = 0;
          state.layers.forEach((layer) => {
            layer.forEach((k, pos) => {
              const original = LAYOUT[pos] && LAYOUT[pos].code;
              if (original == null) return;
              let found = -1;
              for (let r = 0; r < 8 && found < 0; r++) {
                for (let c = 0; c < kb; c++) {
                  if (rowsRead[r][c] === (original & 0xff)) {
                    found = r * kb + c;
                    break;
                  }
                }
              }
              if (found >= 0 && found !== k.index) {
                k.index = found;
                fixed++;
              }
            });
          });
          if (fixed > 0) {
            state.appliedSig = JSON.stringify(state.layers);
            setNotice("info", "Se ajustó la posición de " + fixed + " tecla(s) según la matriz real del teclado.");
          }
        }
        try {
          await proto.getCustomKeys(8);
        } catch {
          /* lectura opcional */
        }
        if (seq !== bindSeq) return;
        try {
          await proto.getCustomKeys(9);
        } catch {
          /* lectura opcional */
        }
        if (seq !== bindSeq) return;
        if (!rowsOk) {
          setNotice("warn", "No se pudo leer la matriz completa del teclado; se muestran los valores guardados o por defecto. «Aplicar cambios» volverá a intentar la lectura.");
        }
      }
    } catch (err) {
      if (seq === bindSeq) {
        const msg = err?.message || "No se pudieron leer las teclas del teclado";
        toast(msg, "error");
        setNotice("error", msg);
      }
    } finally {
      if (seq === bindSeq) {
        state.loading = false;
        state.boundFor = dev;
        bindPromise = null;
        renderAll();
      }
    }
  })();
  bindPromise = promise;
  return promise;
}

function unbindDevice() {
  bindSeq++;
  bindPromise = null;
  state.dev = null;
  state.boundFor = null;
  state.loading = false;
  state.notice = null;
  state.testing = false;
  state.pressed.clear();
  state.tested.clear();
  renderAll();
}

function syncDevice() {
  const dev = app.device || null;
  if (dev) {
    if (state.boundFor !== dev && !(state.dev === dev && bindPromise)) bindDevice(dev);
  } else if (state.dev || state.boundFor) {
    unbindDevice();
  }
}

function observeApp() {
  const target = document.getElementById("conn-pill");
  if (!target || typeof MutationObserver === "undefined") return;
  const observer = new MutationObserver(() => syncDevice());
  observer.observe(target, { attributes: true, childList: true, subtree: true, characterData: true });
}

/* ---------- Montaje del panel ---------- */

function initPanel() {
  if (els) return;
  const panel = document.getElementById("panel-teclas");
  if (!panel) return;
  panel.innerHTML = TEMPLATE;
  els = {
    panel,
    root: $(".tk-root", panel),
    empty: $("#tk-empty", panel),
    btnConnect: $("#tk-btn-connect", panel),
    fieldset: $("#tk-fieldset", panel),
    pill: $("#tk-pill", panel),
    pillText: $("#tk-pill-text", panel),
    layerBtns: $$(".tk-seg button[data-layer]", panel),
    status: $("#tk-status", panel),
    count: $("#tk-count", panel),
    test: $("#tk-test", panel),
    testLabel: $("#tk-test span", panel),
    testClear: $("#tk-test-clear", panel),
    resetAll: $("#tk-reset-all", panel),
    apply: $("#tk-apply", panel),
    notice: $("#tk-notice", panel),
    layerNote: $("#tk-layer-note", panel),
    testHint: $("#tk-test-hint", panel),
    board: $("#tk-board", panel),
    selected: $("#tk-selected", panel),
    selNote: $("#tk-sel-note", panel),
    resetKey: $("#tk-reset-key", panel),
    pickerHint: $("#tk-picker-hint", panel),
    results: $("#tk-results", panel),
    cats: $("#tk-cats", panel),
    search: $("#tk-search", panel),
    fnGrid: $("#tk-fn-grid", panel),
    editorGrid: $(".tk-editor-grid", panel),
  };

  els.btnConnect.addEventListener("click", () => {
    const connectBtn = document.getElementById("btn-connect");
    if (connectBtn) connectBtn.click();
  });
  els.layerBtns.forEach((btn) => btn.addEventListener("click", () => setLayer(Number(btn.dataset.layer))));
  els.test.addEventListener("click", () => (state.testing ? stopTest() : startTest()));
  els.testClear.addEventListener("click", clearTest);
  els.resetAll.addEventListener("click", doResetAll);
  els.apply.addEventListener("click", () => applyAll());
  els.resetKey.addEventListener("click", resetSelectedKey);
  els.search.addEventListener("input", () => {
    if (state.testing) return;
    state.query = els.search.value;
    rebuildPicker();
    updateCategoryButtons();
    renderEditor();
  });

  buildCategoryButtons();
  buildMap();
  observeApp();
  rebuildPicker();
  syncDevice();
  renderAll();
}

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
window.addEventListener("blur", onWindowBlur);

// Cambio de perfil (selector de la barra lateral): carga las teclas del perfil y las aplica.
window.addEventListener("v102:profile", async () => {
  const dev = state.dev;
  if (!dev || state.loading) return;
  try {
    if (state.testing) stopTest();
    const saved = dev.demo ? null : loadLocal(dev);
    state.layers = saved || makeDefaultLayers();
    state.appliedSig = JSON.stringify(state.layers);
    state.selected = 0;
    state.layer = 0;
    state.cat = "basic";
    state.query = "";
    if (els && els.search) els.search.value = "";
    rebuildPicker();
    renderAll();
    if (dev.demo) {
      state.appliedSig = JSON.stringify(state.layers);
      toast(`Perfil ${profileIndex() + 1} cargado (demo)`);
      return;
    }
    await applyAll();
  } catch (err) {
    console.warn("perfil", err);
    toast("No se pudo cambiar el perfil", "error");
  }
});

MODULES.teclas = {
  onReady(dev) {
    initPanel();
    return bindDevice(dev);
  },
  onShow() {
    initPanel();
    syncDevice();
    renderAll();
  },
};

initPanel();
