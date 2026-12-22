/* ============================================================
   V102 Config — diagnostico.js
   Pestaña de diagnóstico: probar WebHID con filtro abierto,
   con el filtro oficial y por ID; inspeccionar colecciones HID
   y probar el protocolo del V102 (getDeviceInfo).
   ============================================================ */

import { createV102, parseDeviceInfo, VARIANTS, pickOutputReport } from "./protocol.js";

const { toast, MODULES } = window.V102;

const hex = (n, pad = 4) => "0x" + (Number(n) || 0).toString(16).toUpperCase().padStart(pad, "0");
const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");

const OFFICIAL_FILTERS = [
  { usagePage: 0xc0, usage: 1 },
  { usagePage: 0xff00, usage: 0x0e },
];
const VIDPID_FILTERS = [{ vendorId: 0x05ac, productId: 0x024f }];

const panel = () => document.getElementById("panel-diagnostico");

/* ---------- Estado del módulo ---------- */
const state = {
  lastFound: [], // dispositivos obtenidos con requestDevice/getDevices
  logs: [],
};

function log(line) {
  const t = new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  state.logs.unshift(`${t} · ${line}`);
  state.logs = state.logs.slice(0, 40);
  renderLog();
}

function reportInfo(r) {
  const it = r && r.items && r.items[0] ? r.items[0] : null;
  const bits = it ? `${it.reportSize || 0}b×${it.reportCount || 0}` : "";
  return `id ${r && r.reportId !== undefined ? r.reportId : 0}${bits ? " · " + bits : ""}`;
}

function collectionSummary(device) {
  const cols = [];
  for (const c of device.collections || []) {
    const parts = [];
    const n = (arr) => (Array.isArray(arr) ? arr.length : 0);
    if (n(c.inputReports)) parts.push(`${n(c.inputReports)} in (${c.inputReports.map(reportInfo).join("; ")})`);
    if (n(c.outputReports)) parts.push(`${n(c.outputReports)} out (${c.outputReports.map(reportInfo).join("; ")})`);
    if (n(c.featureReports)) parts.push(`${n(c.featureReports)} feat (${c.featureReports.map(reportInfo).join("; ")})`);
    cols.push({ usagePage: c.usagePage, usage: c.usage, details: parts.join(", ") || "—" });
  }
  return cols;
}

function matchesOfficial(device) {
  return collectionSummary(device).some(
    (c) => (c.usagePage === 0xc0 && c.usage === 1) || (c.usagePage === 0xff00 && c.usage === 0x0e)
  );
}

function deviceCard(device, idx) {
  const cols = collectionSummary(device);
  const official = matchesOfficial(device);
  const el = document.createElement("article");
  el.className = "dg-device";
  el.dataset.idx = String(idx);

  const head = document.createElement("div");
  head.className = "dg-device-head";
  const title = document.createElement("strong");
  title.textContent = device.productName || "(sin nombre)";
  head.appendChild(title);
  const badge = document.createElement("span");
  badge.className = "pill";
  badge.dataset.state = official ? "on" : "off";
  badge.innerHTML = `<span class="dot"></span><span>${official ? "Coincide con filtro oficial" : "No coincide con el filtro oficial"}</span>`;
  head.appendChild(badge);
  el.appendChild(head);

  const meta = document.createElement("div");
  meta.className = "dg-meta mono";
  meta.textContent = `VID ${hex(device.vendorId)} · PID ${hex(device.productId)} · ${device.manufacturerName || "fabricante —"}${device.serialNumber ? " · SN " + device.serialNumber : ""}`;
  el.appendChild(meta);

  if (cols.length) {
    const list = document.createElement("ul");
    list.className = "dg-cols mono";
    for (const c of cols) {
      const li = document.createElement("li");
      li.textContent = `usagePage ${hex(c.usagePage)} · usage ${hex(c.usage)} · ${c.details}`;
      list.appendChild(li);
    }
    el.appendChild(list);
  } else {
    const p = document.createElement("p");
    p.className = "dg-meta";
    p.textContent = "Sin colecciones HID visibles para esta página.";
    el.appendChild(p);
  }

  const actions = document.createElement("div");
  actions.className = "row";
  const probeBtn = document.createElement("button");
  probeBtn.type = "button";
  probeBtn.className = "btn btn-sm";
  probeBtn.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-activity"></use></svg><span>Probar protocolo V102</span>`;
  const out = document.createElement("pre");
  out.className = "dg-out mono";
  out.hidden = true;
  probeBtn.addEventListener("click", async () => {
    probeBtn.disabled = true;
    out.hidden = false;
    out.textContent = "Probando…";
    try {
      const res = await probeRaw(device);
      out.textContent = res.text;
      log(`Prueba de protocolo en ${device.productName || "dispositivo"}: ${res.ok ? "responde como V102" : "sin respuesta V102"}`);
    } catch (err) {
      out.textContent = "Error: " + (err?.message || err);
      log(`Error probando protocolo: ${err?.message || err}`);
    } finally {
      probeBtn.disabled = false;
    }
  });
  actions.appendChild(probeBtn);
  const featBtn = document.createElement("button");
  featBtn.type = "button";
  featBtn.className = "btn btn-sm btn-ghost";
  featBtn.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-plug"></use></svg><span>Probar con feature report</span>`;
  featBtn.addEventListener("click", async () => {
    featBtn.disabled = true;
    out.hidden = false;
    out.textContent = "Probando feature report…";
    try {
      const res = await probeFeature(device);
      out.textContent = res.text;
      log(`Feature report en ${device.productName || "dispositivo"}: ${res.ok ? "responde como V102" : "sin respuesta"}`);
    } catch (err) {
      out.textContent = "Error: " + (err?.message || err);
      log(`Error con feature report: ${err?.message || err}`);
    } finally {
      featBtn.disabled = false;
    }
  });
  actions.appendChild(featBtn);

  const sniffBtn = document.createElement("button");
  sniffBtn.type = "button";
  sniffBtn.className = "btn btn-sm btn-ghost";
  sniffBtn.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-activity"></use></svg><span>Escuchar reportes (15 s)</span>`;
  sniffBtn.addEventListener("click", async () => {
    sniffBtn.disabled = true;
    out.hidden = false;
    const wasOpen = device.opened;
    try {
      if (!wasOpen) await device.open();
      const rows = [];
      const t0 = performance.now();
      const onInput = (e) => {
        const d = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
        rows.push(`${((performance.now() - t0) / 1000).toFixed(2).padStart(5)}s  id ${e.reportId}  ${d.length}B  ${toHex(d)}`);
        out.textContent = rows.slice(-40).join("\n");
      };
      device.addEventListener("inputreport", onInput);
      out.textContent = "Escuchando 15 s… haz cambios en el teclado (cambiar efecto, brillo, girar la perilla).";
      log(`Escuchando reportes de ${device.productName || "dispositivo"} (15 s)…`);
      await new Promise((r) => setTimeout(r, 15000));
      device.removeEventListener("inputreport", onInput);
      if (!wasOpen) await device.close().catch(() => {});
      state.sniff = rows;
      if (!rows.length) out.textContent = "No llegó ningún reporte en 15 s. Prueba cambiar el efecto/brillo en el teclado mientras escucha.";
      else out.textContent = `${rows.length} reporte(s):\n` + rows.slice(-60).join("\n");
      log(`Escucha terminada: ${rows.length} reporte(s)`);
    } catch (err) {
      out.textContent = "Error escuchando: " + (err?.message || err);
      log("Error escuchando: " + (err?.message || err));
      if (!wasOpen) await device.close().catch(() => {});
    } finally {
      sniffBtn.disabled = false;
    }
  });
  actions.appendChild(sniffBtn);

  const sweepBtn = document.createElement("button");
  sweepBtn.type = "button";
  sweepBtn.className = "btn btn-sm btn-ghost";
  sweepBtn.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-wand-sparkles"></use></svg><span>Sondeo automático</span>`;
  let sweepStop = false;
  const sweepLabel = sweepBtn.querySelector("span");
  sweepBtn.addEventListener("click", async () => {
    if (sweepBtn.dataset.running === "1") {
      sweepStop = true;
      return;
    }
    sweepStop = false;
    sweepBtn.dataset.running = "1";
    sweepBtn.classList.add("btn-primary");
    if (sweepLabel) sweepLabel.textContent = "Detener sondeo";
    out.hidden = false;
    const wasOpen = device.opened;
    const outRep = pickOutputReport(device);
    const frameLen = outRep.reportCount > 0 && outRep.reportCount <= 64 ? outRep.reportCount : 64;
    const results = [];
    try {
      if (!wasOpen) await device.open();
      let consecutiveTimeouts = 0;
      const tryFrame = async (bytes, label) => {
        if (sweepStop) return "skip";
        const frame = new Uint8Array(frameLen);
        frame.set(bytes.slice(0, frameLen));
        let got = null;
        const onIn = (e) => {
          if (!got) got = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
        };
        device.addEventListener("inputreport", onIn);
        let sendStatus = "ok";
        try {
          const r = await Promise.race([
            device.sendReport(outRep.reportId, frame).then(() => "ok"),
            new Promise((res) => setTimeout(() => res("timeout"), 300)),
          ]);
          sendStatus = r;
        } catch (err) {
          sendStatus = "error:" + (err?.name || err);
        }
        if (sendStatus === "ok") consecutiveTimeouts = 0;
        else consecutiveTimeouts++;
        const t0 = performance.now();
        while (!got && performance.now() - t0 < 140) {
          await new Promise((r) => setTimeout(r, 10));
        }
        device.removeEventListener("inputreport", onIn);
        if (got) {
          results.push({ sent: toHex(frame), resp: toHex(got), label });
          log(`¡Respuesta! ${label || "trama"} → ${toHex(frame).slice(0, 47)}  ⇒  ${toHex(got)}`);
        }
        return sendStatus;
      };

      out.textContent = "Sondeo: 0/256…";
      let stopReason = "";
      for (let b = 0; b < 256 && !sweepStop; b++) {
        const st = await tryFrame([b], `primer byte 0x${b.toString(16).toUpperCase().padStart(2, "0")}`);
        if (b % 16 === 15) out.textContent = `Sondeo: ${b + 1}/256… respuestas: ${results.length}`;
        if (consecutiveTimeouts >= 6) {
          stopReason = `El dispositivo dejó de aceptar envíos en la trama 0x${b.toString(16).toUpperCase().padStart(2, "0")} (${st}). Puede haberse desconectado o cambiado de modo.`;
          break;
        }
      }
      if (stopReason) log(stopReason);
      if (!sweepStop && !stopReason) {
        const extras = [
          [0x55, 0xaa, 0x80],
          [0xaa, 0x55, 0x80],
          [0x01, 0x0d],
          [0x01, 0x0d, 0x00, 0x00, 0x00, 0x00, 0x00],
          [0x88, 0x00],
          [0x88, 0x01],
          [0x88, 0x80],
          [0xfe, 0x00],
          [0xff, 0x00],
          [0xff, 0xff],
          [0xf0, 0x00],
          [0x00, 0x01],
          [0x00, 0x02],
          [0x01, 0x01],
        ];
        for (const ex of extras) {
          if (sweepStop) break;
          await tryFrame(ex, "extra");
        }
      }
      state.sweep = results;
      const head = stopReason
        ? `Sondeo detenido: ${stopReason}\n`
        : sweepStop
          ? "Sondeo detenido por ti.\n"
          : "Sondeo terminado.\n";
      out.textContent =
        head +
        (results.length
          ? `${results.length} respuesta(s):\n` + results.map((r) => `ENV ${r.sent}\nREC ${r.resp}`).join("\n")
          : "Ninguna trama obtuvo respuesta.");
      log(`Sondeo: ${results.length} respuesta(s)${stopReason ? " · " + stopReason : ""}`);
    } catch (err) {
      out.textContent = "Error en el sondeo: " + (err?.message || err);
      log("Error en sondeo: " + (err?.message || err));
    } finally {
      if (!wasOpen) await device.close().catch(() => {});
      sweepBtn.dataset.running = "0";
      sweepBtn.classList.remove("btn-primary");
      if (sweepLabel) sweepLabel.textContent = "Sondeo automático";
      sweepBtn.disabled = false;
    }
  });
  actions.appendChild(sweepBtn);
  el.appendChild(actions);

  // Sondeo dirigido por rango (para localizar la trama exacta que corta el dispositivo)
  const rangeRow = document.createElement("div");
  rangeRow.className = "row dg-raw";
  const fromIn = document.createElement("input");
  fromIn.type = "text";
  fromIn.className = "dg-input mono dg-range";
  fromIn.value = "40";
  fromIn.placeholder = "desde (hex)";
  fromIn.setAttribute("aria-label", "Byte inicial en hexadecimal");
  const toIn = document.createElement("input");
  toIn.type = "text";
  toIn.className = "dg-input mono dg-range";
  toIn.value = "47";
  toIn.placeholder = "hasta (hex)";
  toIn.setAttribute("aria-label", "Byte final en hexadecimal");
  const rangeBtn = document.createElement("button");
  rangeBtn.type = "button";
  rangeBtn.className = "btn btn-sm btn-ghost";
  rangeBtn.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-zap"></use></svg><span>Sondeo dirigido (rango)</span>`;
  rangeBtn.addEventListener("click", async () => {
    const from = parseInt(fromIn.value.trim(), 16);
    const to = parseInt(toIn.value.trim(), 16);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to > 255 || to < from) {
      out.hidden = false;
      out.textContent = "Rango inválido: usa valores hex de 00 a FF (desde ≤ hasta).";
      return;
    }
    rangeBtn.disabled = true;
    out.hidden = false;
    const wasOpen = device.opened;
    const outRep = pickOutputReport(device);
    const frameLen = outRep.reportCount > 0 && outRep.reportCount <= 64 ? outRep.reportCount : 64;
    const lines = [];
    try {
      if (!wasOpen) await device.open();
      let failedAt = null;
      for (let b = from; b <= to; b++) {
        const frame = new Uint8Array(frameLen);
        frame[0] = b;
        let got = null;
        const onIn = (e) => {
          if (!got) got = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
        };
        device.addEventListener("inputreport", onIn);
        let status = "ok";
        try {
          status = await Promise.race([
            device.sendReport(outRep.reportId, frame).then(() => "ok"),
            new Promise((res) => setTimeout(() => res("timeout"), 300)),
          ]);
        } catch (err) {
          status = "error:" + (err?.name || err);
        }
        const t0 = performance.now();
        while (!got && performance.now() - t0 < 200) await new Promise((r) => setTimeout(r, 10));
        device.removeEventListener("inputreport", onIn);
        const hexB = "0x" + b.toString(16).toUpperCase().padStart(2, "0");
        if (got) {
          lines.push(`${hexB}: RESPUESTA ${toHex(got)}`);
          log(`Sondeo dirigido: ${hexB} respondió ${toHex(got)}`);
        } else if (status !== "ok") {
          lines.push(`${hexB}: ${status} (el dispositivo dejó de aceptar envíos aquí)`);
          log(`Sondeo dirigido: ${hexB} → ${status}`);
          failedAt = b;
          break;
        } else {
          lines.push(`${hexB}: ok (sin respuesta)`);
        }
      }
      out.textContent = lines.join("\n") + (failedAt != null ? `\n\nSe cortó en 0x${failedAt.toString(16).toUpperCase().padStart(2, "0")}.` : "");
      state.range = lines;
    } catch (err) {
      out.textContent = "Error: " + (err?.message || err);
      log("Error en sondeo dirigido: " + (err?.message || err));
    } finally {
      if (!wasOpen) await device.close().catch(() => {});
      rangeBtn.disabled = false;
    }
  });
  rangeRow.appendChild(fromIn);
  rangeRow.appendChild(toIn);
  rangeRow.appendChild(rangeBtn);
  el.appendChild(rangeRow);

  // Envío crudo de una trama hex al reporte de salida del dispositivo
  const rawRow = document.createElement("div");
  rawRow.className = "row dg-raw";
  const rawInput = document.createElement("input");
  rawInput.type = "text";
  rawInput.className = "dg-input mono";
  rawInput.placeholder = "Trama hex (ej. 88 00 00 …)";
  rawInput.setAttribute("aria-label", "Trama hexadecimal a enviar");
  const rawBtn = document.createElement("button");
  rawBtn.type = "button";
  rawBtn.className = "btn btn-sm btn-ghost";
  rawBtn.innerHTML = `<svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-upload"></use></svg><span>Enviar trama</span>`;
  rawBtn.addEventListener("click", async () => {
    const hexStr = rawInput.value.trim();
    if (!hexStr) return;
    const bytes = hexStr.split(/[\s,]+/).filter(Boolean).map((h) => parseInt(h, 16)).filter((n) => Number.isFinite(n));
    if (!bytes.length) return;
    const wasOpen = device.opened;
    out.hidden = false;
    try {
      if (!wasOpen) await device.open();
      const outRep = pickOutputReport(device);
      const frameLen = outRep.reportCount > 0 && outRep.reportCount <= 64 ? outRep.reportCount : 64;
      const frame = new Uint8Array(frameLen);
      frame.set(bytes.slice(0, frameLen));
      await device.sendReport(outRep.reportId, frame);
      out.textContent = `Enviado (${frameLen}B, reportId ${outRep.reportId}): ${toHex(frame)}`;
      log(`Trama enviada (${frameLen}B, id ${outRep.reportId}): ${toHex(frame)}`);
      if (!wasOpen) await device.close().catch(() => {});
    } catch (err) {
      out.textContent = "Error al enviar: " + (err?.message || err);
      log("Error al enviar trama: " + (err?.message || err));
      if (!wasOpen) await device.close().catch(() => {});
    }
  });
  rawRow.appendChild(rawInput);
  rawRow.appendChild(rawBtn);
  el.appendChild(rawRow);
  el.appendChild(out);
  return el;
}

/** Alternativa: envía 55 AA 80 con sendFeatureReport y lee receiveFeatureReport. */
async function probeFeature(device) {
  const wasOpen = device.opened;
  if (!wasOpen) await device.open();
  const out = pickOutputReport(device);
  const reportId = out.reportId;
  const frameLen = out.reportCount > 0 && out.reportCount <= 64 ? out.reportCount : 64;
  const frame = new Uint8Array(frameLen);
  frame[0] = 0x55;
  frame[1] = 0xaa;
  frame[2] = 0x80;
  let text = "";
  try {
    await device.sendFeatureReport(reportId, frame);
    const resp = await device.receiveFeatureReport(reportId);
    const bytes = new Uint8Array(resp.buffer, resp.byteOffset, resp.byteLength);
    const parsed = parseDeviceInfo(bytes);
    text = `Feature report (id ${reportId}, ${frameLen} bytes):\n${toHex(bytes.slice(0, Math.min(40, bytes.length)))}\n${parsed.ok ? "→ Responde como V102" : "→ No corresponde a getDeviceInfo"}`;
    if (!wasOpen) await device.close().catch(() => {});
    return { ok: parsed.ok, text };
  } catch (err) {
    text = `Feature report falló: ${err?.message || err}`;
    if (!wasOpen) await device.close().catch(() => {});
    return { ok: false, text };
  }
}

/** Envía 55 AA 80 y muestra la respuesta cruda + parseada. */
async function probeRaw(device) {
  const wasOpen = device.opened;
  if (!wasOpen) await device.open();
  const out = pickOutputReport(device);
  const reportId = out.reportId;
  const frameLen = out.reportCount > 0 && out.reportCount <= 64 ? out.reportCount : 64;
  const frame = new Uint8Array(frameLen);
  frame[0] = 0x55;
  frame[1] = 0xaa;
  frame[2] = 0x80;

  const resp = await new Promise((resolve) => {
    let done = false;
    const onInput = (e) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      device.removeEventListener("inputreport", onInput);
      resolve(new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength));
    };
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      device.removeEventListener("inputreport", onInput);
      resolve(null);
    }, 900);
    device.addEventListener("inputreport", onInput);
    device.sendReport(reportId, frame).catch(() => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      device.removeEventListener("inputreport", onInput);
      resolve(null);
    });
  });

  if (!wasOpen) {
    try {
      await device.close();
    } catch {
      /* ignorar */
    }
  }

  if (!resp) {
    return {
      ok: false,
      text: `Sin respuesta a la trama 55 AA 80 (reportId ${reportId}, tamaño ${frameLen}, colección ${hex(out.usagePage)}:${hex(out.usage)}).`,
    };
  }
  const len = Math.min(resp.length, 40);
  const head = toHex(resp.slice(0, len));
  const parsed = parseDeviceInfo(resp);
  if (!parsed.ok) {
    return { ok: false, text: `Respuesta cruda (${resp.length} bytes, reportId ${reportId}):\n${head}\nNo corresponde a getDeviceInfo del V102 (motivo: ${parsed.reason}).` };
  }
  const variant = VARIANTS[parsed.drvSN];
  const lines = [
    `Respuesta cruda (${resp.length} bytes, reportId ${reportId}):`,
    head,
    "",
    "Interpretación:",
    `  Variante: ${variant ? variant.name + " (" + variant.key + ")" : "desconocida"}`,
    `  drvSN: ${parsed.drvSNHex} (${parsed.drvSN})`,
    `  Firmware: ${parsed.versionStr}`,
    `  Modo: ${parsed.usbMode} (curMode ${parsed.curMode})`,
    `  Batería: ${parsed.battery}%${parsed.charging ? " (cargando)" : ""}${parsed.full ? " (llena)" : ""}`,
    `  VID/PID: ${hex(parsed.deviceVID)} / ${hex(parsed.devicePID)}`,
    `  MAC: ${parsed.mac}`,
  ];
  return { ok: true, text: lines.join("\n") };
}

/* ---------- Vistas ---------- */

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function render() {
  const root = panel();
  if (!root) return;
  root.innerHTML = "";

  const supported = "hid" in navigator;
  const secure = window.isSecureContext;

  /* Aviso de estado del navegador */
  const infoCard = el("div", "card");
  infoCard.innerHTML = `
    <div class="card-head">
      <h2 class="card-title"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-activity"></use></svg> Diagnóstico de conexión HID</h2>
    </div>
    <div class="dg-status">
      <span class="pill" data-state="${supported ? "on" : "off"}"><span class="dot"></span><span>WebHID ${supported ? "disponible" : "no disponible"}</span></span>
      <span class="pill" data-state="${secure ? "on" : "off"}"><span class="dot"></span><span>Contexto seguro ${secure ? "sí" : "no (usa HTTPS o localhost)"}</span></span>
      <span class="pill" data-state="off"><span class="dot"></span><span>${navigator.userAgent.includes("Edg/") ? "Microsoft Edge" : navigator.userAgent.includes("Chrome/") ? "Google Chrome" : "Navegador"}</span></span>
    </div>
    <p class="card-hint dg-note">Usa cable USB-C y desconecta el receptor 2.4G.</p>
  `;
  root.appendChild(infoCard);

  /* Botones de búsqueda */
  const searchCard = el("div", "card");
  searchCard.innerHTML = `
    <div class="card-head">
      <h2 class="card-title"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-list-checks"></use></svg> Buscar dispositivos</h2>
    </div>
    <div class="row dg-actions">
      <button type="button" class="btn btn-primary" id="dg-all"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-usb"></use></svg> Probar sin filtro (todos los HID)</button>
      <button type="button" class="btn" id="dg-official"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-plug"></use></svg> Filtro oficial (usage 0xC0/0xFF00)</button>
      <button type="button" class="btn" id="dg-vidpid"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-command"></use></svg> Filtro por ID (05AC:024F)</button>
      <button type="button" class="btn btn-ghost" id="dg-granted"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-refresh-cw"></use></svg> Ya autorizados</button>
      <button type="button" class="btn btn-ghost" id="dg-auto042"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-zap"></use></svg> Auto-prueba 0x42</button>
    </div>
    <p class="card-hint dg-note" id="dg-search-note">Sin pruebas todavía.</p>
  `;
  root.appendChild(searchCard);

  /* Resultados */
  const resCard = el("div", "card");
  resCard.id = "dg-results-card";
  const resHead = el("div", "card-head", `<h2 class="card-title"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-monitor"></use></svg> Dispositivos encontrados</h2>`);
  resCard.appendChild(resHead);
  const results = el("div", "dg-results");
  results.id = "dg-results";
  resCard.appendChild(results);
  root.appendChild(resCard);

  /* Registro */
  const logCard = el("div", "card");
  logCard.innerHTML = `
    <div class="card-head">
      <h2 class="card-title"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-file-text"></use></svg> Registro</h2>
      <div class="row">
        <button type="button" class="btn btn-sm btn-ghost" id="dg-copy"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-copy"></use></svg> Copiar informe</button>
      </div>
    </div>
    <pre class="dg-log mono" id="dg-log" aria-live="polite"></pre>
  `;
  root.appendChild(logCard);

  /* Eventos */
  const note = document.getElementById("dg-search-note");
  const resultsEl = document.getElementById("dg-results");

  function showResults(list, label, emptyMsg) {
    resultsEl.innerHTML = "";
    state.lastFound = list;
    if (!list.length) {
      resultsEl.innerHTML = `<div class="empty-state"><svg viewBox="0 0 24 24"><use href="./assets/sprite.svg#i-circle-help"></use></svg><div><strong>${emptyMsg}</strong></div></div>`;
      note.textContent = `${label}: 0 dispositivos.`;
      log(`${label}: 0 dispositivos`);
      return;
    }
    note.textContent = `${label}: ${list.length} dispositivo(s) encontrado(s).`;
    list.forEach((d, i) => resultsEl.appendChild(deviceCard(d, i)));
    log(`${label}: ${list.length} dispositivo(s): ${list.map((d) => d.productName || "sin nombre").join(", ")}`);
  }

  function describeError(err) {
    if (!err) return "error desconocido";
    if (err.name === "NotFoundError") return "no hay dispositivos que coincidan con el filtro";
    if (err.name === "SecurityError") return "el navegador exigió un clic directo en el botón";
    return err.message || String(err);
  }

  document.getElementById("dg-all").addEventListener("click", async () => {
    try {
      const list = await navigator.hid.requestDevice({ filters: [] });
      showResults(list, "Sin filtro (todos los HID)", "El diálogo no mostró dispositivos compatibles");
    } catch (err) {
      note.textContent = "Sin filtro: " + describeError(err);
      log("Sin filtro: " + describeError(err));
      showResults([], "Sin filtro (todos los HID)", describeError(err));
    }
  });

  document.getElementById("dg-official").addEventListener("click", async () => {
    try {
      const list = await navigator.hid.requestDevice({ filters: OFFICIAL_FILTERS });
      showResults(list, "Filtro oficial (usagePage 0xC0/1 y 0xFF00/0x0E)", "Ningún dispositivo coincide con el filtro oficial");
    } catch (err) {
      note.textContent = "Filtro oficial: " + describeError(err);
      log("Filtro oficial: " + describeError(err));
      showResults([], "Filtro oficial", describeError(err));
    }
  });

  document.getElementById("dg-vidpid").addEventListener("click", async () => {
    try {
      const list = await navigator.hid.requestDevice({ filters: VIDPID_FILTERS });
      showResults(list, "Filtro por ID (vid 0x05AC · pid 0x024F)", "Ningún dispositivo con ese VID/PID");
    } catch (err) {
      note.textContent = "Filtro por ID: " + describeError(err);
      log("Filtro por ID: " + describeError(err));
      showResults([], "Filtro por ID", describeError(err));
    }
  });

  async function refreshGranted(silent = false) {
    try {
      const list = await navigator.hid.getDevices();
      if (!list.length) {
        if (!silent) {
          showResults([], "Ya autorizados", "No hay HID autorizados previamente para esta página");
        }
        return;
      }
      showResults(list, "Ya autorizados (getDevices)", "Sin dispositivos autorizados");
    } catch (err) {
      log("getDevices: " + describeError(err));
    }
  }
  document.getElementById("dg-granted").addEventListener("click", () => refreshGranted(false));

  document.getElementById("dg-copy").addEventListener("click", async () => {
    const text = buildReport();
    try {
      await navigator.clipboard.writeText(text);
      toast("Informe copiado al portapapeles");
    } catch {
      toast("No se pudo copiar; selecciona el texto del registro", "error");
    }
  });

  /* ---- Auto-prueba 0x42: en todos los HID autorizados ---- */
  document.getElementById("dg-auto042").addEventListener("click", async () => {
    const btn = document.getElementById("dg-auto042");
    btn.disabled = true;
    const outLines = [];
    const say = (line) => {
      outLines.push(line);
      log(line);
    };
    try {
      const granted = await navigator.hid.getDevices();
      const targets = granted.filter((d) => (d.collections || []).some((c) => (c.outputReports || []).length > 0));
      if (!targets.length) {
        say("Auto-prueba 0x42: no hay dispositivos con reporte de salida autorizados. Pulsa antes «Probar sin filtro» y elige el teclado.");
        return;
      }
      say(`Auto-prueba 0x42: ${targets.length} dispositivo(s) con salida.`);
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const dev of targets) {
        const id = `4C4A:${(dev.productId || 0).toString(16).toUpperCase().padStart(4, "0")}`;
        const label = `${dev.productName || "sin nombre"} (${id})`;
        say(`— ${label}`);
        const outRep = pickOutputReport(dev);
        const frameLen = outRep.reportCount > 0 && outRep.reportCount <= 64 ? outRep.reportCount : 64;
        const sendAndWatch = async (d) => {
          const frame = new Uint8Array(frameLen);
          frame[0] = 0x42;
          let disconnected = false;
          let t0 = performance.now();
          const onDisc = (e) => {
            if (e.device === d) disconnected = true;
          };
          navigator.hid.addEventListener("disconnect", onDisc);
          let sendErr = null;
          try {
            await Promise.race([d.sendReport(outRep.reportId, frame), sleep(500)]);
          } catch (err) {
            sendErr = err?.name || String(err);
          }
          const w0 = performance.now();
          while (!disconnected && performance.now() - w0 < 2500) await sleep(50);
          navigator.hid.removeEventListener("disconnect", onDisc);
          return { disconnected, ms: Math.round(performance.now() - t0), sendErr };
        };

        // 1er envío
        try {
          if (!dev.opened) await dev.open();
        } catch (err) {
          say(`  no se pudo abrir: ${err?.name || err}`);
          continue;
        }
        const r1 = await sendAndWatch(dev);
        if (r1.sendErr) say(`  1er envío: error de envío (${r1.sendErr})`);
        say(r1.disconnected ? `  1er envío 0x42 → DESCONECTADO a los ${r1.ms} ms` : `  1er envío 0x42 → siguió conectado (${r1.ms} ms)`);

        // Si 0x42 solo no desconectó, probar la secuencia 0x40 → 0x47 (como el sondeo dirigido)
        if (!r1.disconnected) {
          const seq = [];
          let cutAt = null;
          for (let b = 0x40; b <= 0x47; b++) {
            const fr = new Uint8Array(frameLen);
            fr[0] = b;
            let gone = false;
            const onD = (e) => {
              if (e.device === dev) gone = true;
            };
            navigator.hid.addEventListener("disconnect", onD);
            let st = "ok";
            try {
              st = await Promise.race([
                dev.sendReport(outRep.reportId, fr).then(() => "ok"),
                sleep(300).then(() => "timeout"),
              ]);
            } catch (err) {
              st = "error:" + (err?.name || err);
            }
            const w = performance.now();
            while (!gone && st === "ok" && performance.now() - w < 250) await sleep(25);
            navigator.hid.removeEventListener("disconnect", onD);
            const hb = "0x" + b.toString(16).toUpperCase().padStart(2, "0");
            if (gone) {
              seq.push(`${hb}: DESCONECTÓ`);
              cutAt = hb;
              break;
            }
            seq.push(`${hb}: ${st === "ok" ? "ok" : st}`);
            if (st !== "ok") {
              cutAt = hb;
              break;
            }
            await sleep(150);
          }
          say(`  secuencia 0x40→0x47: ${seq.join(" · ")}`);
          if (cutAt) say(`  → la secuencia cortó en ${cutAt}`);
          else say("  → la secuencia terminó sin desconectar");
        }

        // Esperar reconexión (mismo u otro VID/PID) hasta 10 s
        let back = null;
        let backMs = null;
        const tw = performance.now();
        while (performance.now() - tw < 10000) {
          await sleep(300);
          const now = await navigator.hid.getDevices();
          const same = now.find((x) => x.vendorId === dev.vendorId && x.productId === dev.productId);
          if (same && same !== dev) {
            back = same;
            backMs = Math.round(performance.now() - tw);
            break;
          }
          if (!r1.disconnected) break;
        }
        if (r1.disconnected) {
          if (back) {
            say(`  reconexión: sí, mismo ID ${id} tras ${backMs} ms`);
            // 2º envío para confirmar que es reproducible
            try {
              if (!back.opened) await back.open();
              const r2 = await sendAndWatch(back);
              say(r2.disconnected ? `  2º envío 0x42 → DESCONECTADO otra vez (${r2.ms} ms) ✓ reproducible` : `  2º envío 0x42 → esta vez no se desconectó (${r2.ms} ms)`);
            } catch (err) {
              say(`  2º envío: error (${err?.name || err})`);
            }
          } else {
            say("  reconexión: no volvió con el mismo ID en 10 s (¿aparece con otro nombre/PID? pulsa «Probar sin filtro»)");
          }
        }
        // deja 1 s entre dispositivos
        await sleep(800);
      }
      state.autoTest = outLines;
      note.textContent = "Auto-prueba 0x42 terminada. Mira el Registro.";
    } catch (err) {
      log("Error en auto-prueba: " + (err?.message || err));
    } finally {
      btn.disabled = false;
    }
  });

  renderLog();
  refreshGranted(true);
}

function renderLog() {
  const logEl = document.getElementById("dg-log");
  if (logEl) logEl.textContent = state.logs.length ? state.logs.join("\n") : "—";
}

function buildReport() {
  const lines = [
    "— V102 Config · informe de diagnóstico —",
    `Fecha: ${new Date().toISOString()}`,
    `Navegador: ${navigator.userAgent}`,
    `WebHID: ${"hid" in navigator ? "sí" : "no"} · Contexto seguro: ${window.isSecureContext ? "sí" : "no"}`,
    `URL: ${location.href}`,
    "",
  ];
  for (const d of state.lastFound) {
    lines.push(
      `Dispositivo: ${d.productName || "(sin nombre)"} · VID ${hex(d.vendorId)} PID ${hex(d.productId)} · coincide con filtro oficial: ${matchesOfficial(d) ? "sí" : "no"}`
    );
    for (const c of collectionSummary(d)) lines.push(`   usagePage ${hex(c.usagePage)} usage ${hex(c.usage)} (${c.details})`);
  }
  if (state.autoTest && state.autoTest.length) {
    lines.push("", "Auto-prueba 0x42:", ...state.autoTest);
  }
  if (state.range && state.range.length) {
    lines.push("", "Sondeo dirigido:", ...state.range);
  }
  if (state.sweep && state.sweep.length) {
    lines.push("", `Sondeo automático · respuestas (${state.sweep.length}):`);
    for (const r of state.sweep) lines.push(`ENV ${r.sent}`, `REC ${r.resp}`);
  }
  if (state.sniff && state.sniff.length) {
    lines.push("", `Reportes capturados (${state.sniff.length}):`, ...state.sniff.slice(-80));
  }
  lines.push("", "Registro:", ...state.logs);
  return lines.join("\n");
}

/* ---------- Registro en la app ---------- */
if ("hid" in navigator) {
  try {
    navigator.hid.addEventListener("connect", (e) => log(`HID conectado: ${e.device.productName || "dispositivo"} (${hex(e.device.vendorId)}:${hex(e.device.productId)})`));
    navigator.hid.addEventListener("disconnect", (e) => log(`HID desconectado: ${e.device.productName || "dispositivo"}`));
  } catch {
    /* ignorar */
  }
}

MODULES.diagnostico = {
  onReady() {
    render();
  },
  onShow() {
    if (!panel().children.length) render();
    else renderLog();
  },
};
