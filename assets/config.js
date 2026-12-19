/* ============================================================
   V102 Config — config.js
   Pestaña Configuración: suspensión, inactividad, perilla,
   sistema operativo y teclas Fn (PROTOCOLO.md §4).
   Lee la config completa, cambia solo estos campos y la
   reescribe para no pisar la iluminación.
   ============================================================ */

const { app, toast, MODULES } = window.V102;

const root = document.getElementById("panel-ajustes");
root.innerHTML = "";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
};

const SLEEP_OPTS = [
  [0, "5 minutos"],
  [1, "10 minutos"],
  [2, "15 minutos"],
  [3, "20 minutos"],
  [4, "25 minutos"],
  [5, "30 minutos"],
  [6, "35 minutos"],
];
const IDLE_OPTS = [
  [0, "10 segundos"],
  [1, "1 minuto"],
  [2, "2 minutos"],
  [3, "3 minutos"],
];
const WK_OPTS = [
  [0, "Cambia efectos de luz (con Fn)"],
  [1, "Control multimedia por defecto (volumen/play)"],
];
const OS_OPTS = [
  [0, "Windows"],
  [1, "macOS"],
];
const FN_OPTS = [
  [0, "Fn + F1…F12"],
  [1, "F1…F12 directas"],
];

/* Config de ejemplo para el modo demo (misma forma que parseKeyboardConfig). */
let demoCfg = {
  sleepEn: 1,
  sleepTmr: 2,
  lightingOnOff: 1,
  idleTime: 1,
  wkSet: 0,
  osType: 0,
  fnFree: 0,
  usbLightingSet: 4,
  prfLightingSet: 4,
  bleLightingSet: 4,
  spdBrt: [3, 3, 3, 3, 3, 0x23, 3, 3, 3],
  breatheMonoWaveOption: 0,
  logoColorType: 0,
  wkmode: 0,
};

const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-${name}"></use></svg>`;
const options = (list) => list.map(([val, label]) => `<option value="${val}">${label}</option>`).join("");

root.innerHTML = `
  <div class="cf-view" id="cf-view-empty" hidden>
    <div class="card">
      <div class="empty-state">
        ${icon("plug")}
        <div>
          <strong>No hay teclado conectado</strong><br />
          Conecta tu EWEADN V102 por cable USB-C para leer y cambiar sus ajustes, o activa el modo demo para probar la interfaz.
        </div>
        <button type="button" class="btn btn-primary" id="cf-connect">${icon("plug")}<span>Conectar teclado</span></button>
      </div>
    </div>
  </div>

  <div class="cf-view" id="cf-view-loading" hidden>
    <div class="cf-loading" role="status">
      <span class="cf-spinner" aria-hidden="true"></span>
      <span>Leyendo la configuración del teclado…</span>
    </div>
  </div>

  <div class="cf-view" id="cf-view-error" hidden>
    <div class="card">
      <div class="empty-state">
        ${icon("circle-alert")}
        <div>
          <strong>No se pudo leer la configuración</strong><br />
          <span id="cf-error-text">Revisa que el teclado siga conectado por cable e inténtalo de nuevo.</span>
        </div>
        <button type="button" class="btn btn-primary" id="cf-retry">${icon("refresh-cw")}<span>Reintentar</span></button>
      </div>
    </div>
  </div>

  <div class="cf-view" id="cf-view-form" hidden>
    <div class="card">
      <div class="card-head cf-head">
        <h2 class="card-title">${icon("clock")} Energía y reposo</h2>
        <p class="card-hint">Ahorra batería apagando la luz cuando no usas el teclado.</p>
      </div>
      <div class="cf-setting">
        <div class="cf-setting-text">
          <label class="control-label cf-title" for="cf-sleep">${icon("moon")} Suspensión automática</label>
          <p class="cf-desc" id="cf-sleep-desc">El teclado entra en reposo tras un tiempo sin uso.</p>
        </div>
        <label class="switch cf-switch">
          <input type="checkbox" id="cf-sleep" aria-describedby="cf-sleep-desc" />
          <span class="switch-track"></span>
          <b>Activar</b>
        </label>
      </div>
      <div class="cf-setting" id="cf-sleep-tmr-row">
        <div class="cf-setting-text">
          <label class="control-label cf-title" for="cf-sleep-tmr">${icon("timer")} Tiempo de suspensión</label>
          <p class="cf-desc" id="cf-sleep-tmr-desc">Cuánto espera sin actividad antes de suspenderse. Al activar la suspensión se pone en 15 minutos.</p>
        </div>
        <select id="cf-sleep-tmr" aria-describedby="cf-sleep-tmr-desc">${options(SLEEP_OPTS)}</select>
      </div>
      <div class="cf-setting">
        <div class="cf-setting-text">
          <label class="control-label cf-title" for="cf-idle">${icon("clock")} Apagar la luz por inactividad</label>
          <p class="cf-desc" id="cf-idle-desc">Tiempo sin pulsar teclas tras el cual se apaga la iluminación.</p>
        </div>
        <select id="cf-idle" aria-describedby="cf-idle-desc">${options(IDLE_OPTS)}</select>
      </div>
    </div>

    <div class="card">
      <div class="card-head cf-head">
        <h2 class="card-title">${icon("settings")} Perilla y teclado</h2>
        <p class="card-hint">Comportamiento de la perilla y de las teclas de función según tu sistema.</p>
      </div>
      <div class="cf-setting" id="cf-wk-row">
        <div class="cf-setting-text">
          <label class="control-label cf-title" for="cf-wk">${icon("circle-gauge")} Perilla (tecla del scroll)</label>
          <p class="cf-desc" id="cf-wk-desc">Elige entre cambiar los efectos de luz con Fn o usar la perilla como control multimedia.</p>
        </div>
        <select id="cf-wk" aria-describedby="cf-wk-desc">${options(WK_OPTS)}</select>
      </div>
      <div class="cf-setting">
        <div class="cf-setting-text">
          <label class="control-label cf-title" for="cf-os">${icon("monitor")} Sistema operativo</label>
          <p class="cf-desc" id="cf-os-desc">Ajusta las teclas modificadoras (Ctrl, Alt, Cmd) al sistema que uses.</p>
        </div>
        <select id="cf-os" aria-describedby="cf-os-desc">${options(OS_OPTS)}</select>
      </div>
      <div class="cf-setting" id="cf-fn-row">
        <div class="cf-setting-text">
          <label class="control-label cf-title" for="cf-fn">${icon("command")} Teclas F1 a F12 (Fn libre)</label>
          <p class="cf-desc" id="cf-fn-desc">Con «Fn + F1…F12», las teclas F comparten su función multimedia con Fn. Con «F1…F12 directas», actúan como función normal sin mantener Fn.</p>
        </div>
        <select id="cf-fn" aria-describedby="cf-fn-desc">${options(FN_OPTS)}</select>
      </div>
    </div>

    <div class="card cf-actions">
      <div class="cf-actions-info">
        <div class="cf-conn">
          <span class="pill" id="cf-conn-pill"><span class="dot"></span><span id="cf-conn-text">—</span></span>
          <span class="cf-conn-hint" id="cf-conn-hint"></span>
        </div>
        <p class="cf-actions-note">
          ${icon("info")}
          <span>Los cambios se guardan en el teclado al pulsar «Aplicar cambios». Se conserva la iluminación actual.</span>
        </p>
      </div>
      <button type="button" class="btn btn-primary" id="cf-apply">${icon("save")}<span>Aplicar cambios</span></button>
    </div>
  </div>
`;

const $ = (sel) => root.querySelector(sel);
const views = {
  empty: $("#cf-view-empty"),
  loading: $("#cf-view-loading"),
  error: $("#cf-view-error"),
  form: $("#cf-view-form"),
};
const els = {
  sleep: $("#cf-sleep"),
  sleepTmr: $("#cf-sleep-tmr"),
  sleepTmrRow: $("#cf-sleep-tmr-row"),
  idle: $("#cf-idle"),
  wk: $("#cf-wk"),
  wkRow: $("#cf-wk-row"),
  os: $("#cf-os"),
  fn: $("#cf-fn"),
  fnRow: $("#cf-fn-row"),
  apply: $("#cf-apply"),
  applyText: $("#cf-apply span"),
  connPill: $("#cf-conn-pill"),
  connText: $("#cf-conn-text"),
  connHint: $("#cf-conn-hint"),
  errorText: $("#cf-error-text"),
};

let currentDev = null;
let loaded = false;
let loading = false;
let loadToken = 0;
let saving = false;
let hasKnob = true;
const form = { sleepEn: 1, sleepTmr: 2, idleTime: 1, wkSet: 0, osType: 0, fnFree: 0 };

function showView(name) {
  for (const [key, el] of Object.entries(views)) el.hidden = key !== name;
}

function updateConn(dev) {
  const info = dev.info();
  if (dev.demo) {
    els.connPill.dataset.state = "demo";
    els.connText.textContent = "Demo";
    els.connHint.textContent = "Modo demo: los cambios se simulan y no salen al teclado.";
  } else {
    els.connPill.dataset.state = "on";
    els.connText.textContent = info.mode || "Cable";
    els.connHint.textContent = "Conexión actual del teclado.";
  }
}

function syncControls() {
  const sleepOn = form.sleepEn === 1;
  els.sleep.checked = sleepOn;
  els.sleepTmr.value = String(form.sleepTmr);
  els.sleepTmr.disabled = !sleepOn;
  els.sleepTmrRow.classList.toggle("is-disabled", !sleepOn);
  els.idle.value = String(form.idleTime);
  els.wk.value = String(form.wkSet);
  els.wkRow.hidden = !hasKnob;
  els.os.value = String(form.osType);
  els.fn.value = String(form.fnFree);
  els.fnRow.hidden = form.osType !== 0;
}

function fillForm(cfg) {
  form.sleepEn = cfg.sleepEn ? 1 : 0;
  form.sleepTmr = clamp(cfg.sleepTmr, 0, 6, 2);
  form.idleTime = clamp(cfg.idleTime, 0, 3, 0);
  form.wkSet = cfg.wkSet === 1 ? 1 : 0;
  form.osType = cfg.osType === 1 ? 1 : 0;
  form.fnFree = cfg.fnFree ? 1 : 0;
  syncControls();
}

async function readConfig(dev) {
  if (dev.demo) {
    await wait(80);
    return { ...demoCfg, spdBrt: [...demoCfg.spdBrt] };
  }
  return await dev.proto.getKeyboardConfig();
}

async function writeConfig(dev, cfg) {
  if (dev.demo) {
    await wait(280);
    demoCfg = { ...cfg, spdBrt: [...cfg.spdBrt] };
    return;
  }
  await dev.proto.setKeyboardConfig(cfg);
  await wait(160);
}

async function loadConfig(dev) {
  const token = ++loadToken;
  loading = true;
  loaded = false;
  showView("loading");
  try {
    const cfg = await readConfig(dev);
    if (token !== loadToken || currentDev !== dev) return;
    hasKnob = dev.demo ? true : !!dev.variantInfo?.hasKnobSetting;
    fillForm(cfg);
    updateConn(dev);
    loaded = true;
    showView("form");
  } catch (err) {
    if (token !== loadToken || currentDev !== dev) return;
    els.errorText.textContent = err?.message || "Revisa que el teclado siga conectado por cable e inténtalo de nuevo.";
    showView("error");
  } finally {
    if (token === loadToken) loading = false;
  }
}

/* ---------- Eventos ---------- */

$("#cf-connect").addEventListener("click", () => document.getElementById("btn-connect")?.click());

$("#cf-retry").addEventListener("click", () => {
  if (currentDev && currentDev === app.device) loadConfig(currentDev);
});

els.sleep.addEventListener("change", () => {
  form.sleepEn = els.sleep.checked ? 1 : 0;
  if (form.sleepEn === 1) {
    // Como la app oficial: al activar la suspensión, el tiempo queda en 15 minutos.
    form.sleepTmr = 2;
    els.sleepTmr.value = "2";
  }
  syncControls();
});
els.sleepTmr.addEventListener("change", () => {
  form.sleepTmr = clamp(els.sleepTmr.value, 0, 6, 2);
});
els.idle.addEventListener("change", () => {
  form.idleTime = clamp(els.idle.value, 0, 3, 0);
});
els.wk.addEventListener("change", () => {
  form.wkSet = els.wk.value === "1" ? 1 : 0;
});
els.os.addEventListener("change", () => {
  form.osType = els.os.value === "1" ? 1 : 0;
  syncControls();
});
els.fn.addEventListener("change", () => {
  form.fnFree = els.fn.value === "1" ? 1 : 0;
});

els.apply.addEventListener("click", async () => {
  const dev = currentDev || app.device;
  if (!dev || saving) return;

  form.sleepEn = els.sleep.checked ? 1 : 0;
  form.sleepTmr = clamp(els.sleepTmr.value, 0, 6, 2);
  form.idleTime = clamp(els.idle.value, 0, 3, 0);
  form.osType = els.os.value === "1" ? 1 : 0;
  form.fnFree = els.fn.value === "1" ? 1 : 0;
  form.wkSet = els.wk.value === "1" ? 1 : 0;

  saving = true;
  els.apply.disabled = true;
  els.applyText.textContent = "Aplicando…";
  try {
    // Lee la config actual para conservar luces y demás campos.
    const cfg = await readConfig(dev);
    const next = {
      ...cfg,
      sleepEn: form.sleepEn,
      sleepTmr: form.sleepTmr,
      idleTime: form.idleTime,
      osType: form.osType,
    };
    if (hasKnob) next.wkSet = form.wkSet;
    if (form.osType === 0) next.fnFree = form.fnFree;
    await writeConfig(dev, next);
    if (dev.demo) toast("Cambios simulados en modo demo (no se enviaron al teclado)", "info");
    else toast("Configuración aplicada al teclado");
  } catch (err) {
    toast(err?.message || "No se pudo aplicar la configuración", "error");
  } finally {
    saving = false;
    els.apply.disabled = false;
    els.applyText.textContent = "Aplicar cambios";
  }
});

/* ---------- Registro en la app ---------- */

function syncWithApp() {
  const dev = app.device || null;
  if (!dev) {
    currentDev = null;
    loaded = false;
    loading = false;
    loadToken++;
    showView("empty");
    return;
  }
  if (dev !== currentDev) {
    currentDev = dev;
    loaded = false;
    return loadConfig(dev);
  }
  if (!loaded && !loading) return loadConfig(dev);
  if (loaded) updateConn(dev);
}

// app.js no avisa a los módulos al desconectar o salir del demo: resincroniza tras esos clics.
["btn-connect", "btn-demo"].forEach((id) => {
  document.getElementById(id)?.addEventListener("click", () => setTimeout(syncWithApp, 180));
});

MODULES.ajustes = {
  onReady(dev) {
    if (dev === currentDev && loading) return;
    if (dev === currentDev && loaded) {
      updateConn(dev);
      return;
    }
    currentDev = dev;
    return loadConfig(dev);
  },
  onShow() {
    return syncWithApp();
  },
};
