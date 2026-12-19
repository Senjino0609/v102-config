/* ============================================================
   V102 Config — app.js
   Núcleo de la interfaz: navegación, estado, tema aurora
   sincronizado con el color del teclado y utilidades UI.
   ============================================================ */

import { createDemoDevice, createWebHidDevice, EFFECTS, COLORS, FX_COLORS } from "./device.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- Tema: derivar acentos del color del teclado ---------- */

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}
function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

/** Aplica un color (hex) como acento y deriva los tonos de la aurora. */
export function applyAccent(hex) {
  const rgb = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(rgb);
  const sat = Math.max(45, Math.min(92, s));
  const light = Math.max(50, Math.min(66, l));
  const accent = rgbToHex(hslToRgb(h, sat, light));
  const accent2 = rgbToHex(hslToRgb(h + 42, sat + 6, light - 4));
  const accent3 = rgbToHex(hslToRgb(h - 48, sat, light + 2));
  const ink = l > 58 ? "#04121a" : "#05060a";
  const root = document.documentElement.style;
  root.setProperty("--accent", accent);
  root.setProperty("--accent-2", accent2);
  root.setProperty("--accent-3", accent3);
  root.setProperty("--accent-ink", ink);
  root.setProperty("--accent-soft", `rgba(${rgb.map((v) => Math.round(v)).join(",")}, 0.16)`);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", accent);
}

/* ---------- Utilidades UI ---------- */

function toast(message, kind = "ok") {
  const host = $("#toasts");
  const el = document.createElement("div");
  el.className = "toast";
  el.dataset.kind = kind;
  const icon = kind === "error" ? "i-circle-alert" : kind === "info" ? "i-info" : "i-circle-check";
  el.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#${icon}"></use></svg><span></span>`;
  el.querySelector("span").textContent = message;
  host.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 240);
  }, 2600);
}

function confirmDialog({ title, text, confirmText = "Confirmar" }) {
  return new Promise((resolve) => {
    const dlg = $("#confirm-modal");
    $("#modal-title").textContent = title;
    $("#modal-text").textContent = text;
    $("#modal-ok").textContent = confirmText;
    const onClose = () => {
      dlg.removeEventListener("close", onClose);
      resolve(dlg.returnValue === "ok");
    };
    dlg.addEventListener("close", onClose);
    dlg.returnValue = "";
    dlg.showModal();
  });
}

/* ---------- Estado de la app ---------- */

const TABS = {
  luces: {
    title: "Iluminación",
    sub: "Efectos, color, brillo y luz del logo. El fondo y los acentos siguen el color de tu teclado.",
  },
  teclas: {
    title: "Teclas",
    sub: "Asigna funciones y atajos a cada tecla, en la capa estándar y en la capa FN.",
  },
  macros: {
    title: "Macros",
    sub: "Graba secuencias, ajusta el retardo entre acciones y envíalas a una tecla Macro.",
  },
  ajustes: {
    title: "Configuración",
    sub: "Suspensión, uso de la perilla, sistema operativo y comportamiento de las teclas Fn.",
  },
  info: {
    title: "Información",
    sub: "Versiones, dirección MAC, número de serie y restablecimiento de fábrica.",
  },
  diagnostico: {
    title: "Diagnóstico",
    sub: "Comprueba si Edge o Chrome ven tu teclado como dispositivo HID: sin filtro, con el filtro oficial del HUB y por su ID.",
  },
};

const app = {
  device: null,
  demo: new URLSearchParams(location.search).has("demo"),
  light: { on: true, effect: "wave", color: "#00FFFF", brightness: 80, speed: 3, logo: "sync", breathColor: 0, waveColor: 0 },
};

/* ---------- Navegación ---------- */

function switchTab(tab) {
  $$(".nav button[data-tab]").forEach((b) => {
    const active = b.dataset.tab === tab;
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  $$(".tab-panel").forEach((p) => (p.hidden = p.id !== `panel-${tab}`));
  const meta = TABS[tab];
  if (meta) {
    $("#page-title").textContent = meta.title;
  }
  const mod = MODULES[tab];
  if (mod && mod.onShow) {
    try {
      mod.onShow();
    } catch (err) {
      console.warn("onShow", tab, err);
    }
  }
  history.replaceState(null, "", `?${app.demo ? "demo=1&" : ""}#${tab}`);
}

const MODULES = {}; // los módulos de pestaña se registran aquí (onShow)

/* ---------- Render de Iluminación ---------- */

const EFFECT_ICON = {
  wave: "i-waves", breath: "i-wind", rainbow: "i-droplets", run: "i-skip-forward",
  ripple: "i-radio", solid: "i-sun", tide: "i-orbit", tricolor: "i-palette", collision: "i-zap", off: "i-power-off",
};

/* ---------- Vista previa del teclado (98 teclas) ---------- */

const KB_FN = [
  ["Esc", 1], null, ["F1", 1], ["F2", 1], ["F3", 1], ["F4", 1], null,
  ["F5", 1], ["F6", 1], ["F7", 1], ["F8", 1], null, ["F9", 1], ["F10", 1], ["F11", 1], ["F12", 1],
];
const KB_GAPS = { 1: 0.55, 6: 0.45, 12: 0.45 };
const KB_ROWS = [
  [["`", 1], ["1", 1], ["2", 1], ["3", 1], ["4", 1], ["5", 1], ["6", 1], ["7", 1], ["8", 1], ["9", 1], ["0", 1], ["-", 1], ["=", 1], ["⌫", 2]],
  [["Tab", 1.5], ["Q", 1], ["W", 1], ["E", 1], ["R", 1], ["T", 1], ["Y", 1], ["U", 1], ["I", 1], ["O", 1], ["P", 1], ["[", 1], ["]", 1], ["\\", 1.5]],
  [["Caps", 1.75], ["A", 1], ["S", 1], ["D", 1], ["F", 1], ["G", 1], ["H", 1], ["J", 1], ["K", 1], ["L", 1], [";", 1], ["'", 1], ["Enter", 2.25]],
  [["Shift", 2.25], ["Z", 1], ["X", 1], ["C", 1], ["V", 1], ["B", 1], ["N", 1], ["M", 1], [",", 1], [".", 1], ["/", 1], ["Shift", 1.75], ["↑", 1]],
  [["Ctrl", 1.25], ["Win", 1.25], ["Alt", 1.25], ["Space", 5.25], ["Alt", 1], ["Fn", 1], ["Ctrl", 1], ["←", 1], ["↓", 1], ["→", 1]],
];
const KB_NAV = ["Del", "PgUp", "PgDn"];
const KB_NUMPAD = [
  ["Num", 1], ["/", 1], ["*", 1], ["-", 1],
  ["7", 1], ["8", 1], ["9", 1], ["+", 1, "r"],
  ["4", 1], ["5", 1], ["6", 1],
  ["1", 1], ["2", 1], ["3", 1], ["Enter", 1, "r"],
  ["0", 1, "c"], [".", 1],
];
const KB_TOTAL_U = 21;

function kbKey(label, u, extra = {}) {
  const el = document.createElement("span");
  el.className = "kb-key";
  el.dataset.k = label.length > 4 ? label.slice(0, 3) : label;
  el.style.setProperty("--u", String(u));
  const x = extra.x ?? 0;
  const row = extra.row ?? 1;
  el.style.setProperty("--i", String(extra.i ?? 0));
  el.style.setProperty("--r", String(row));
  el.style.setProperty("--d", String(Math.min(1, Math.abs(x - KB_TOTAL_U / 2) / (KB_TOTAL_U / 2)).toFixed(3)));
  el.style.setProperty("--e", String(Math.min(1, Math.min(x, KB_TOTAL_U - x) / (KB_TOTAL_U / 2)).toFixed(3)));
  if (extra.span === "r") el.dataset.r = "2";
  if (extra.span === "c") el.dataset.c = "2";
  return el;
}

function buildKeyboard() {
  const fn = $("#kb-fn");
  let x = 0;
  KB_FN.forEach((k, idx) => {
    if (!k) {
      const g = document.createElement("span");
      g.className = "kb-gap";
      g.style.setProperty("--u", String(KB_GAPS[idx] ?? 0.5));
      fn.appendChild(g);
      x += KB_GAPS[idx] ?? 0.5;
      return;
    }
    const [label, u] = k;
    fn.appendChild(kbKey(label, u, { x: x + u / 2, row: 0, i: idx }));
    x += u;
  });

  const main = $("#kb-main");
  KB_ROWS.forEach((row, r) => {
    const rowEl = document.createElement("div");
    rowEl.className = "kb-row";
    let cx = 0;
    row.forEach(([label, u], idx) => {
      rowEl.appendChild(kbKey(label, u, { x: cx + u / 2, row: r + 1, i: idx }));
      cx += u;
    });
    main.appendChild(rowEl);
  });

  const nav = $("#kb-nav");
  for (let r = 0; r < 5; r++) {
    if (r < KB_NAV.length) {
      nav.appendChild(kbKey(KB_NAV[r], 1, { x: 15.6 + 0.5, row: r + 1, i: r }));
    } else {
      const sp = document.createElement("span");
      sp.className = "kb-key kb-spacer";
      nav.appendChild(sp);
    }
  }

  const pad = $("#kb-numpad");
  let col = 0, pr = 0;
  KB_NUMPAD.forEach(([label, u, span], idx) => {
    const key = kbKey(label, u, { x: 17.3 + col + 0.5, row: pr + 1, i: idx % 4, span });
    if (span === "r") pr += 1;
    pad.appendChild(key);
    col = (col + 1) % 4;
    if (col === 0) pr += 1;
  });
}

/* ---------- Render de luces ---------- */

function renderEffects() {
  const host = $("#effect-chips");
  host.innerHTML = "";
  for (const fx of EFFECTS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.effect = fx.id;
    b.setAttribute("aria-pressed", String(app.light.effect === fx.id));
    b.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#${fx.icon || EFFECT_ICON[fx.id] || "i-sparkles"}"></use></svg><span></span>`;
    b.querySelector("span").textContent = fx.name;
    b.addEventListener("click", () => {
      app.light.effect = fx.id;
      renderEffects();
      syncLightingPreview();
    });
    host.appendChild(b);
  }
}

function renderSwatches() {
  const host = $("#swatches");
  host.innerHTML = "";
  for (const c of COLORS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch";
    b.style.setProperty("--sw", c.hex);
    b.setAttribute("aria-pressed", String(app.light.color.toLowerCase() === c.hex.toLowerCase()));
    b.setAttribute("aria-label", c.name);
    b.title = c.name;
    b.addEventListener("click", () => setLightColor(c.hex, c.name));
    host.appendChild(b);
  }
}

function nearestProtocolColor(hex) {
  const rgb = hexToRgb(hex);
  let best = COLORS[0], bestD = Infinity;
  for (const c of COLORS) {
    const cr = hexToRgb(c.hex);
    const d = (cr[0] - rgb[0]) ** 2 + (cr[1] - rgb[1]) ** 2 + (cr[2] - rgb[2]) ** 2;
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

function setLightColor(hex, name) {
  // El teclado solo tiene colores fijos: si el efecto es Color fijo, ajustamos al más cercano.
  if (app.light.effect === "solid") {
    const near = nearestProtocolColor(hex);
    if (near.hex.toLowerCase() !== hex.toLowerCase()) { hex = near.hex; name = near.name; }
  }
  app.light.color = hex;
  $("#color-custom").value = hex;
  renderSwatches();
  applyAccent(hex);
  syncLightingPreview();
}

function syncLightingPreview() {
  const fx = EFFECTS.find((e) => e.id === app.light.effect) || EFFECTS[0];
  const c = COLORS.find((x) => x.hex.toLowerCase() === app.light.color.toLowerCase());
  const on = app.light.on && app.light.effect !== "off";
  const board = $("#kb-board");
  const stage = $("#kb-stage");
  board.dataset.glow = on ? "on" : "off";
  board.dataset.effect = app.light.effect;
  const durations = [5.2, 4.2, 3.2, 2.4, 1.8];
  stage.style.setProperty("--fx-dur", `${durations[Math.max(0, Math.min(4, app.light.speed - 1))]}s`);
  stage.style.setProperty("--bri", String(Math.max(0, Math.min(1, app.light.brightness / 100))));
  $("#kb-effect-name").textContent = fx ? fx.name : "—";
  $("#kb-color-name").textContent = c ? c.name : app.light.color;
  const br = $("#kb-brillo");
  if (br) br.textContent = `${app.light.brightness}%`;
  $("#light-power").checked = app.light.on;

  // Color de respiración / ola (solo aplica a esos dos efectos)
  const fxRow = $("#fx-color-row");
  if (fxRow) {
    const isBreath = app.light.effect === "breath";
    const isWave = app.light.effect === "wave";
    fxRow.hidden = !(isBreath || isWave);
    if (isBreath || isWave) {
      $("#fx-color-label").textContent = isBreath ? "Color de respiración" : "Color de ola";
      const sel = $("#fx-color-select");
      if (sel) sel.value = String(isBreath ? app.light.breathColor : app.light.waveColor);
    }
  }
}

function updateSliderFill(input) {
  const min = Number(input.min), max = Number(input.max), val = Number(input.value);
  const pct = ((val - min) / (max - min)) * 100;
  input.style.setProperty("--fill", `${pct}%`);
}

/* ---------- Estado del dispositivo en la barra ---------- */

function renderDeviceCard() {
  const d = app.device;
  const pill = $("#conn-pill");
  const text = $("#conn-text");
  const variant = $("#device-variant");
  if (!d) {
    pill.dataset.state = "off";
    text.textContent = "Sin conectar";
    variant.textContent = "Cable USB-C";
    $("#stat-battery").textContent = "—";
    $("#stat-mode").textContent = "—";
    $("#battery-fill").style.width = "0%";
    $("#btn-connect").classList.add("btn-primary");
    $("#btn-connect").querySelector("span").textContent = "Conectar teclado";
    return;
  }
  const info = d.info();
  variant.textContent = `${info.variant || "V102"} · FW ${info.firmware || "—"}`;
  if (info.demo) {
    pill.dataset.state = "demo";
    text.textContent = "Demo";
  } else {
    pill.dataset.state = "on";
    text.textContent = "Conectado";
  }
  $("#stat-battery").textContent = info.battery != null ? `${info.battery}%` : "—";
  $("#stat-mode").textContent = info.mode || "—";
  $("#battery-fill").style.width = `${info.battery ?? 0}%`;
  $("#btn-connect").classList.remove("btn-primary");
  $("#btn-connect").querySelector("span").textContent = info.demo ? "Salir del demo" : "Desconectar";
}

async function connectDevice() {
  if (app.device) {
    await app.device.close?.();
    app.device = null;
    app.demo = false;
    renderDeviceCard();
    toast("Teclado desconectado", "info");
    return;
  }
  try {
    const dev = await createWebHidDevice();
    app.device = dev;
    await onDeviceReady(dev);
  } catch (err) {
    if (err && err.name === "NotFoundError") return; // el usuario cerró el diálogo
    toast(err?.message || "No se pudo conectar el teclado", "error");
  }
}

async function startDemo() {
  if (app.demo && app.device) {
    app.demo = false;
    await app.device?.close?.();
    app.device = null;
    renderDeviceCard();
    return;
  }
  if (app.device && !app.device.demo) {
    try {
      await app.device.close?.();
    } catch {
      /* ignorar */
    }
    app.device = null;
  }
  app.demo = true;
  const dev = createDemoDevice({ ...app.light });
  app.device = dev;
  await onDeviceReady(dev);
  toast("Modo demo: teclado simulado", "info");
}

async function onDeviceReady(dev) {
  renderDeviceCard();
  try {
    const cfg = await dev.readLighting();
    Object.assign(app.light, cfg);
    setLightColor(app.light.color, COLORS.find((c) => c.hex.toLowerCase() === app.light.color.toLowerCase())?.name);
    $("#brightness").value = app.light.brightness;
    $("#speed").value = app.light.speed;
    $("#brightness-val").textContent = `${app.light.brightness}%`;
    $("#speed-val").textContent = `${app.light.speed}/5`;
    $("#logo-light").value = app.light.logo || "sync";
    updateSliderFill($("#brightness"));
    updateSliderFill($("#speed"));
    renderEffects();
    syncLightingPreview();
    const logoCard = $("#logo-card");
    if (logoCard && dev.variantInfo) logoCard.hidden = !dev.variantInfo.hasLogo;
    await Promise.all(Object.values(MODULES).map((m) => m.onReady?.(dev)));
    toast(dev.info().demo ? "Demo cargado" : "Teclado conectado", "ok");
  } catch (err) {
    toast("No se pudo leer la configuración del teclado", "error");
  }
}

/* ---------- Wiring ---------- */

function init() {
  // Parámetros de URL para probar estados: ?demo=1&fx=rainbow&color=%23ff4d5e&bri=50&speed=1
  const q = new URLSearchParams(location.search);
  if (q.get("fx") && EFFECTS.some((e) => e.id === q.get("fx"))) app.light.effect = q.get("fx");
  if (q.get("color")) app.light.color = q.get("color");
  if (q.get("bri") != null && q.get("bri") !== "") app.light.brightness = Math.max(0, Math.min(100, Number(q.get("bri"))));
  if (q.get("speed")) app.light.speed = Math.max(1, Math.min(5, Number(q.get("speed"))));

  $$(".nav button[data-tab]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

  // Perfiles de teclado (0..4) guardados en el navegador; los módulos escuchan "v102:profile"
  const profileSel = $("#profile-select");
  if (profileSel) {
    const savedProfile = Math.max(0, Math.min(4, Number(localStorage.getItem("v102config_profile") || 0) || 0));
    app.profile = savedProfile;
    profileSel.value = String(savedProfile);
    profileSel.addEventListener("change", () => {
      app.profile = Math.max(0, Math.min(4, Number(profileSel.value) || 0));
      try {
        localStorage.setItem("v102config_profile", String(app.profile));
      } catch {
        /* ignorar */
      }
      window.dispatchEvent(new CustomEvent("v102:profile", { detail: { index: app.profile } }));
      toast(`Perfil ${app.profile + 1} seleccionado`);
    });
  }
  $("#btn-connect").addEventListener("click", connectDevice);
  $("#btn-demo").addEventListener("click", startDemo);

  buildKeyboard();
  renderEffects();
  renderSwatches();
  applyAccent(app.light.color);
  $("#brightness").value = app.light.brightness;
  $("#speed").value = app.light.speed;
  $("#brightness-val").textContent = `${app.light.brightness}%`;
  $("#speed-val").textContent = `${app.light.speed}/5`;
  $("#color-custom").value = app.light.color;
  syncLightingPreview();

  $("#light-power").addEventListener("change", (e) => {
    app.light.on = e.target.checked;
    syncLightingPreview();
  });

  $("#brightness").addEventListener("input", (e) => {
    app.light.brightness = Number(e.target.value);
    $("#brightness-val").textContent = `${app.light.brightness}%`;
    updateSliderFill(e.target);
    syncLightingPreview();
  });
  $("#speed").addEventListener("input", (e) => {
    app.light.speed = Number(e.target.value);
    $("#speed-val").textContent = `${app.light.speed}/5`;
    updateSliderFill(e.target);
    syncLightingPreview();
  });
  const fxSel = $("#fx-color-select");
  if (fxSel) {
    for (const fc of FX_COLORS) {
      const o = document.createElement("option");
      o.value = String(fc.val);
      o.textContent = fc.name;
      fxSel.appendChild(o);
    }
    fxSel.addEventListener("change", (e) => {
      const val = Number(e.target.value);
      if (app.light.effect === "breath") app.light.breathColor = val;
      else if (app.light.effect === "wave") app.light.waveColor = val;
      const fc = FX_COLORS.find((x) => x.val === val);
      if (fc && fc.hex) setLightColor(fc.hex, fc.name);
      syncLightingPreview();
    });
  }
  $("#color-custom").addEventListener("input", (e) => setLightColor(e.target.value, "Personalizado"));
  $("#logo-light").addEventListener("change", (e) => (app.light.logo = e.target.value));

  $("#btn-apply-lights").addEventListener("click", async () => {
    if (!app.device) {
      toast("Conecta el teclado (o activa el modo demo) para aplicar cambios", "info");
      return;
    }
    const btn = $("#btn-apply-lights");
    btn.disabled = true;
    try {
      await app.device.writeLighting({ ...app.light });
      toast(app.device.demo ? "Iluminación aplicada (demo: no se escribió al teclado)" : "Iluminación aplicada al teclado");
    } catch (err) {
      toast(err?.message || "No se pudo aplicar la iluminación", "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("#btn-reset-lights").addEventListener("click", async () => {
    if (!app.device) return toast("Conecta el teclado para recargar la iluminación", "info");
    const btn = $("#btn-reset-lights");
    btn.disabled = true;
    try {
      const cfg = await app.device.resetLighting();
      Object.assign(app.light, cfg);
      $("#brightness").value = app.light.brightness;
      $("#speed").value = app.light.speed;
      $("#brightness-val").textContent = `${app.light.brightness}%`;
      $("#speed-val").textContent = `${app.light.speed}/5`;
      $("#logo-light").value = app.light.logo || "sync";
      updateSliderFill($("#brightness"));
      updateSliderFill($("#speed"));
      renderEffects();
      setLightColor(app.light.color, COLORS.find((c) => c.hex.toLowerCase() === app.light.color.toLowerCase())?.name);
      syncLightingPreview();
      toast(app.device.demo ? "Iluminación releída (demo)" : "Iluminación releída del teclado");
    } catch (err) {
      toast(err?.message || "No se pudo leer la iluminación del teclado", "error");
    } finally {
      btn.disabled = false;
    }
  });

  // Desconexión del cable USB: limpiar el estado y avisar
  if ("hid" in navigator && !window.__v102HidHooked) {
    window.__v102HidHooked = true;
    try {
      navigator.hid.addEventListener("disconnect", (e) => {
        if (app.device && app.device.raw === e.device) {
          app.device = null;
          app.demo = false;
          renderDeviceCard();
          toast("Teclado desconectado", "info");
        }
      });
    } catch {
      /* ignorar */
    }
  }

  // sliders: relleno inicial
  updateSliderFill($("#brightness"));
  updateSliderFill($("#speed"));

  // Estado inicial: demo por URL (?demo=1) o sin conectar
  renderDeviceCard();
  if (app.demo) startDemo();

  // pestaña por hash
  const initial = (location.hash || "#luces").replace("#", "");
  switchTab(TABS[initial] ? initial : "luces");
}

export { app, toast, confirmDialog, switchTab, MODULES };

// Puente para módulos de pestaña (teclas.js, macros.js, config.js, info.js)
window.V102 = { app, toast, confirmDialog, MODULES, switchTab };

init();

// PWA: service worker (red primero, caché de respaldo) para poder instalarla como app
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

// Módulos de pestaña (se registran en MODULES)
Promise.all([import("./teclas.js"), import("./macros.js"), import("./config.js"), import("./info.js"), import("./diagnostico.js")])
  .catch((err) => console.warn("módulos", err))
  .finally(() => {
    const t = (location.hash || "#luces").replace("#", "");
    const m = MODULES[t];
    if (m && m.onShow) m.onShow();
  });
