/* ============================================================
   V102 Config — info.js
   Pestaña Información: datos del teclado (PROTOCOLO.md §3),
   actualización de datos y restablecimientos (§10).
   ============================================================ */

const { app, toast, confirmDialog, MODULES } = window.V102;

const root = document.getElementById("panel-info");
root.innerHTML = "";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="./assets/sprite.svg#i-${name}"></use></svg>`;

root.innerHTML = `
  <div class="in-view" id="in-view-empty" hidden>
    <div class="card">
      <div class="empty-state">
        ${icon("info")}
        <div>
          <strong>No hay teclado conectado</strong><br />
          Conecta tu EWEADN V102 por cable USB-C para ver sus datos, o activa el modo demo para probar la interfaz.
        </div>
        <button type="button" class="btn btn-primary" id="in-connect">${icon("plug")}<span>Conectar teclado</span></button>
      </div>
    </div>
  </div>

  <div class="in-view" id="in-view-content" hidden>
    <div class="grid-2 in-top">
      <div class="card">
        <div class="card-head cf-head">
          <h2 class="card-title">${icon("cpu")} Identidad</h2>
          <div class="in-head-actions">
            <span class="pill" id="in-state-pill" data-state="on"><span class="dot"></span><span id="in-state-text">Conectado</span></span>
            <button type="button" class="btn btn-ghost btn-sm" id="in-refresh">${icon("refresh-cw")}<span>Actualizar datos</span></button>
          </div>
        </div>
        <div class="in-identity">
          <h3 class="in-name" id="in-variant">—</h3>
          <span class="in-demo-note" id="in-demo-note" hidden>Demo · datos simulados</span>
        </div>
        <dl class="in-facts">
          <div class="in-fact"><dt>ID de dispositivo</dt><dd class="mono" id="in-device-id">—</dd></div>
          <div class="in-fact"><dt>Versión de firmware</dt><dd class="mono" id="in-firmware">—</dd></div>
          <div class="in-fact"><dt>VID / PID</dt><dd class="mono" id="in-vidpid">—</dd></div>
          <div class="in-fact"><dt>Dirección MAC</dt><dd class="mono" id="in-mac">—</dd></div>
        </dl>
      </div>

      <div class="card">
        <div class="card-head cf-head">
          <h2 class="card-title">
            <svg viewBox="0 0 24 24" aria-hidden="true"><use id="in-batt-icon" href="./assets/sprite.svg#i-battery"></use></svg>
            Batería y conexión
          </h2>
        </div>
        <div class="in-batt">
          <div class="in-batt-row">
            <span class="in-batt-value mono" id="in-battery">—</span>
            <span class="in-batt-state" id="in-charging"></span>
          </div>
          <div class="battery-bar in-batt-bar" aria-hidden="true"><span id="in-battery-fill"></span></div>
          <p class="in-batt-help">Nivel reportado por el teclado. Pulsa «Actualizar datos» para volver a leerlo.</p>
        </div>
        <hr class="divider" />
        <dl class="in-facts in-facts-single">
          <div class="in-fact"><dt>Modo de conexión</dt><dd id="in-mode">—</dd></div>
        </dl>
      </div>
    </div>

    <div class="card in-danger">
      <div class="card-head cf-head">
        <h2 class="card-title in-danger-title">${icon("triangle-alert")} Zona peligrosa</h2>
      </div>
      <p class="in-danger-warn">
        ${icon("triangle-alert")}
        <span>Estas acciones borran ajustes guardados en el teclado y <strong>no se pueden deshacer</strong>.</span>
      </p>
      <div class="in-danger-row">
        <div class="cf-setting-text">
          <span class="control-label cf-title">${icon("rotate-ccw")} Restablecer todas las teclas y macros</span>
          <p class="cf-desc">Devuelve cada tecla a su función original y borra todos los macros guardados. Los ajustes de luz y configuración se conservan.</p>
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="in-reset-keys">${icon("rotate-ccw")}<span>Restablecer teclas y macros</span></button>
      </div>
      <div class="in-danger-row">
        <div class="cf-setting-text">
          <span class="control-label cf-title">${icon("triangle-alert")} Restablecer de fábrica</span>
          <p class="cf-desc">Devuelve el teclado a su estado inicial: luces, teclas, macros y configuración. Se reinicia y tendrás que volver a conectarlo.</p>
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="in-factory">${icon("triangle-alert")}<span>Restablecer de fábrica</span></button>
      </div>
      <p class="in-danger-msg" id="in-reset-msg" role="status" hidden></p>
    </div>

    <div class="card">
      <div class="card-head cf-head">
        <h2 class="card-title">${icon("download")} Drivers y firmware</h2>
      </div>
      <p class="in-note">
        Esta app no flashea ni actualiza el firmware del teclado: solo lee y cambia su configuración. Si necesitas drivers o una actualización oficial de firmware, descárgala desde la página del fabricante.
      </p>
      <div class="row">
        <a class="in-link" href="https://www.eweadn.com/pages/driver-download" target="_blank" rel="noopener noreferrer">
          ${icon("download")}<span>Página de drivers oficial de EWEADN</span>${icon("external-link")}
        </a>
      </div>
    </div>
  </div>
`;

const $ = (sel) => root.querySelector(sel);
const views = {
  empty: $("#in-view-empty"),
  content: $("#in-view-content"),
};
const els = {
  variant: $("#in-variant"),
  demoNote: $("#in-demo-note"),
  statePill: $("#in-state-pill"),
  stateText: $("#in-state-text"),
  refresh: $("#in-refresh"),
  deviceId: $("#in-device-id"),
  firmware: $("#in-firmware"),
  vidpid: $("#in-vidpid"),
  mac: $("#in-mac"),
  battIcon: $("#in-batt-icon"),
  battery: $("#in-battery"),
  batteryFill: $("#in-battery-fill"),
  charging: $("#in-charging"),
  mode: $("#in-mode"),
  resetKeys: $("#in-reset-keys"),
  factory: $("#in-factory"),
  resetMsg: $("#in-reset-msg"),
};

let currentDev = null;
let refreshing = false;
let busy = false;
let factoryDone = false;
let notice = "";

function showView(name) {
  for (const [key, el] of Object.entries(views)) el.hidden = key !== name;
}

function hex4(n) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return "0x" + (Number(n) >>> 0).toString(16).toUpperCase().padStart(4, "0");
}

function paint() {
  const dev = currentDev;
  if (!dev) {
    showView("empty");
    return;
  }
  showView("content");

  const info = dev.info();
  const demo = !!dev.demo;
  const raw = dev.infoData || null;

  els.variant.textContent = info.variant || "V102";
  els.demoNote.hidden = !demo;
  els.statePill.dataset.state = demo ? "demo" : "on";
  els.stateText.textContent = demo ? "Demo" : "Conectado";

  els.deviceId.textContent = hex4(info.drvSN);
  els.firmware.textContent = info.firmware || "—";
  els.vidpid.textContent =
    raw && raw.deviceVID != null && raw.devicePID != null
      ? `${hex4(raw.deviceVID)} / ${hex4(raw.devicePID)}`
      : "—";
  els.mac.textContent = info.mac || "—";

  const battNum = info.battery == null ? NaN : Number(info.battery);
  const batt = Number.isFinite(battNum) ? Math.max(0, Math.min(100, battNum)) : null;
  els.battery.textContent = batt != null ? `${batt} %` : "—";
  els.batteryFill.style.width = `${batt != null ? batt : 0}%`;

  const charging = !!info.charging;
  const full = !!(raw && raw.full);
  els.battIcon.setAttribute("href", `./assets/sprite.svg#i-${charging ? "battery-charging" : "battery"}`);
  els.charging.innerHTML = `${icon(charging ? "battery-charging" : "battery")}<span></span>`;
  els.charging.querySelector("span").textContent = charging ? "Cargando" : full ? "Carga completa" : "Sin cargar";

  els.mode.textContent = info.mode || "—";

  els.refresh.disabled = refreshing || busy || factoryDone;
  els.refresh.classList.toggle("is-busy", refreshing);
  els.resetKeys.disabled = busy || factoryDone;
  els.factory.disabled = busy || factoryDone;
  els.resetMsg.hidden = !notice;
  els.resetMsg.textContent = notice;
}

/* ---------- Eventos ---------- */

$("#in-connect").addEventListener("click", () => document.getElementById("btn-connect")?.click());

els.refresh.addEventListener("click", async () => {
  const dev = currentDev;
  if (!dev || refreshing || busy) return;
  refreshing = true;
  paint();
  try {
    if (dev.demo) {
      await wait(360);
    } else if (typeof dev.refreshInfo === "function") {
      await dev.refreshInfo();
    }
    if (currentDev === dev) {
      toast(dev.demo ? "Datos de demo actualizados (simulados)" : "Datos actualizados");
    }
  } catch (err) {
    toast(err?.message || "No se pudieron actualizar los datos", "error");
  } finally {
    refreshing = false;
    paint();
  }
});

els.resetKeys.addEventListener("click", async () => {
  const dev = currentDev;
  if (!dev || busy) return;
  const ok = await confirmDialog({
    title: "¿Restablecer todas las teclas y macros?",
    text: "Cada tecla volverá a su función original y se borrarán todos los macros. Esta acción no se puede deshacer.",
    confirmText: "Restablecer",
  });
  if (!ok) return;
  busy = true;
  notice = "";
  paint();
  try {
    if (dev.demo) {
      await wait(700);
      toast("Simulado en modo demo: se restablecerían teclas y macros", "info");
    } else {
      await dev.proto.resetAllKeys();
      await wait(500);
      await dev.proto.resetAllMacros();
      toast("Teclas y macros restablecidos");
    }
  } catch (err) {
    toast(err?.message || "No se pudieron restablecer las teclas y macros", "error");
  } finally {
    busy = false;
    paint();
  }
});

els.factory.addEventListener("click", async () => {
  const dev = currentDev;
  if (!dev || busy) return;
  const ok = await confirmDialog({
    title: "¿Restablecer de fábrica?",
    text: "Se borrarán las luces, teclas, macros y ajustes guardados en el teclado. El teclado se reinicia y tendrás que volver a conectarlo. Esta acción no se puede deshacer.",
    confirmText: "Restablecer de fábrica",
  });
  if (!ok) return;
  busy = true;
  notice = "";
  paint();
  try {
    if (dev.demo) {
      await wait(900);
      toast("Simulado en modo demo: el teclado se restablecería y reiniciaría", "info");
    } else {
      await dev.proto.restoreFactory();
      await wait(2000);
      factoryDone = true;
      notice = "El teclado se está reiniciando. Vuelve a conectarlo por cable USB y pulsa «Conectar teclado».";
      toast("Teclado restablecido de fábrica. Vuelve a conectarlo por USB cuando reinicie.");
    }
  } catch (err) {
    toast(err?.message || "No se pudo restablecer de fábrica", "error");
  } finally {
    busy = false;
    paint();
  }
});

/* ---------- Registro en la app ---------- */

function syncWithApp() {
  const dev = app.device || null;
  if (dev !== currentDev) {
    currentDev = dev;
    factoryDone = false;
    notice = "";
    busy = false;
    refreshing = false;
  }
  paint();
}

// app.js no avisa a los módulos al desconectar o salir del demo: resincroniza tras esos clics.
["btn-connect", "btn-demo"].forEach((id) => {
  document.getElementById(id)?.addEventListener("click", () => setTimeout(syncWithApp, 180));
});

MODULES.info = {
  onReady(dev) {
    currentDev = dev;
    factoryDone = false;
    notice = "";
    busy = false;
    refreshing = false;
    paint();
  },
  onShow() {
    syncWithApp();
  },
};
