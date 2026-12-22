/* ============================================================
   V102 Config — protocol.js
   Protocolo HID del EWEADN V102 ("dakai"), según PROTOCOLO.md.
   Tramas en cable: payload de 64 bytes (sin reportId).
   ============================================================ */

const U8 = (arr, len = 64) => {
  const b = new Uint8Array(len);
  for (let i = 0; i < arr.length && i < len; i++) b[i] = arr[i] & 0xff;
  return b;
};

export const VARIANTS = {
  0x0101: { key: "V102_LOGO", name: "V102 (logo)", kbMaxRow: 19, hasLogo: true, hasKnobSetting: true },
  0x0102: { key: "V102_SMG", name: "V102 (pantalla)", kbMaxRow: 19, hasLogo: false, hasKnobSetting: true },
  0x0103: { key: "V80_87K", name: "V80", kbMaxRow: 20, hasLogo: true, hasKnobSetting: false },
};

/**
 * Elige el reporte de salida para hablar con el teclado:
 * prioriza la colección de configuración (usagePage 0xC0/0xFF00) y devuelve
 * reportId + tamaño (reportCount) para ajustar el payload como hace la app oficial.
 */
export function pickOutputReport(device) {
  let fallback = null;
  try {
    for (const col of device.collections || []) {
      const isVendor = (col.usagePage === 0xc0 && col.usage === 1) || (col.usagePage === 0xff00 && col.usage === 0x0e);
      for (const rep of col.outputReports || []) {
        const info = {
          reportId: rep.reportId === undefined ? 0 : rep.reportId,
          reportCount: rep.items && rep.items[0] ? rep.items[0].reportCount || 0 : 0,
          reportSize: rep.items && rep.items[0] ? rep.items[0].reportSize || 0 : 0,
          usagePage: col.usagePage,
          usage: col.usage,
          vendor: isVendor,
        };
        if (isVendor) return info;
        if (!fallback) fallback = info;
      }
    }
  } catch {
    /* sin colecciones */
  }
  return fallback || { reportId: 0, reportCount: 0, reportSize: 0, usagePage: 0, usage: 0, vendor: false };
}

export function hasVendorCollection(device) {
  try {
    return (device.collections || []).some(
      (c) => (c.usagePage === 0xc0 && c.usage === 1) || (c.usagePage === 0xff00 && c.usage === 0x0e)
    );
  } catch {
    return false;
  }
}

export function parseDeviceInfo(t) {
  if (!t || t.length < 40) return { ok: false, reason: "sin-respuesta" };
  if (t[0] === 0x55 && t[2] === 0x80 && t[3] === 0xff && t[4] === 0xff && t[5] === 0xff) {
    return { ok: false, reason: t[6] === 0 ? "vacio" : "invalido" };
  }
  if (t[0] !== 0x55 || t[2] !== 0x80 || t[3] !== 0x20) return { ok: false, reason: "cabecera" };
  const flags = t[4];
  const plugged = !!(flags & 0x80);
  const full = plugged && !!(flags & 0x40);
  const low = !plugged && !!(flags & 0x20);
  let version = "";
  for (let i = 8; i < 24; i++) {
    const c = t[i];
    if (c === 0) break;
    if (c >= 32 && c <= 126) version += String.fromCharCode(c);
  }
  version = version.trim() || "000000V000E";
  const le16 = (i) => t[i] | (t[i + 1] << 8);
  const drvSN = le16(24);
  const devicePID = le16(26);
  const deviceVID = le16(28);
  const mac = [...t.slice(30, 36)].map((b) => b.toString(16).padStart(2, "0").toUpperCase()).join(":");
  return {
    ok: true,
    battery: full ? 100 : t[5],
    charging: plugged && !full,
    plugged,
    full,
    low,
    curMode: t[6] || 0,
    usbMode: t[1] === 0xaa ? "USB" : "2.4G",
    versionStr: version,
    drvSN,
    drvSNHex: "0x" + drvSN.toString(16).toUpperCase().padStart(4, "0"),
    devicePID,
    deviceVID,
    mac,
  };
}

export function parseKeyboardConfig(t) {
  if (!t || t.length < 21) return null;
  if (t[0] !== 0x55 || t[2] !== 0x81 || t[3] !== 0x11) return null;
  if (t[4] === 0xff && t[5] === 0xff) return null;
  const cfg1 = t[4];
  const cfg2 = t[5];
  const spdBrt = [...t.slice(9, 18)];
  return {
    sleepEn: cfg1 & 1,
    sleepTmr: (cfg1 >> 1) & 7,
    lightingOnOff: (cfg1 >> 4) & 1,
    idleTime: (cfg1 >> 5) & 3,
    wkSet: (cfg1 >> 7) & 1,
    osType: cfg2 & 3,
    fnFree: (cfg2 >> 2) & 1,
    usbLightingSet: t[6],
    prfLightingSet: t[7],
    bleLightingSet: t[8],
    spdBrt,
    breatheMonoWaveOption: t[18],
    logoColorType: t[19],
    wkmode: t[20],
  };
}

export function buildConfigFrame(cfg) {
  const cfg1 =
    (cfg.sleepEn ? 1 : 0) |
    ((cfg.sleepTmr & 7) << 1) |
    ((cfg.lightingOnOff ? 1 : 0) << 4) |
    ((cfg.idleTime & 3) << 5) |
    (cfg.wkSet === 1 ? 0x80 : 0);
  const cfg2 = (cfg.osType & 3) | (cfg.fnFree ? 4 : 0);
  const f = new Uint8Array(64);
  f[0] = 0x55;
  f[1] = 0xaa;
  f[2] = 0x82;
  f[3] = 0x11;
  f[4] = cfg1;
  f[5] = cfg2;
  f[6] = cfg.usbLightingSet & 0xff;
  f[7] = cfg.prfLightingSet & 0xff;
  f[8] = cfg.bleLightingSet & 0xff;
  for (let i = 0; i < 9; i++) f[9 + i] = (cfg.spdBrt && cfg.spdBrt[i]) || 0;
  f[18] = cfg.breatheMonoWaveOption & 0xff;
  f[19] = cfg.logoColorType & 0xff;
  f[20] = cfg.wkmode & 0xff;
  return f;
}

/* ---------- Clase de transporte ---------- */

export function createV102(device) {
  const outReport = pickOutputReport(device);
  const reportId = outReport.reportId;
  // La app oficial recorta el payload al tamaño del reporte de salida (reportCount).
  const payloadLen = outReport.reportCount > 0 && outReport.reportCount <= 64 ? outReport.reportCount : 64;
  let waiter = null;
  let chain = Promise.resolve();

  const onInput = (e) => {
    let data;
    try {
      data = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
    } catch {
      data = new Uint8Array(e.data.buffer);
    }
    // Reporte espontáneo de estado (no es respuesta de una orden)
    if (data[2] === 0x81 && data[3] === 0x0f && !waiter) return;
    if (waiter) {
      const w = waiter;
      waiter = null;
      w(data);
    }
  };
  device.addEventListener("inputreport", onInput);

  function waitReport(timeout) {
    return new Promise((resolve) => {
      const t = setTimeout(() => {
        if (waiter === done) waiter = null;
        resolve(null);
      }, timeout);
      function done(data) {
        clearTimeout(t);
        resolve(data);
      }
      waiter = done;
    });
  }

  /** Encola una trama de 64 bytes y espera la respuesta (o null si no llega). */
  function send(bytes, timeout = 900) {
    const src = bytes instanceof Uint8Array ? bytes : U8(bytes);
    const frame = new Uint8Array(payloadLen);
    frame.set(src.slice(0, payloadLen));
    chain = chain.then(
      () =>
        new Promise((resolve) => {
          let settled = false;
          const done = (v) => {
            if (settled) return;
            settled = true;
            resolve(v);
          };
          const w = waitReport(timeout).then(done);
          device.sendReport(reportId, frame).catch((err) => {
            console.warn("sendReport", err);
            waiter = null; // cancelar la espera para no consumir un reporte posterior
            done(null);
          });
          // si la espera resuelve primero, done ya resolvió
          w.catch(() => {});
        })
    );
    return chain;
  }

  async function getDeviceInfo() {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x80;
    for (let i = 0; i < 8; i++) {
      const resp = await send(req, 700);
      const parsed = parseDeviceInfo(resp);
      if (parsed.ok) return parsed;
      await new Promise((r) => setTimeout(r, 60));
    }
    throw new Error("El dispositivo no responde como un V102 (revisa que esté en modo cable).");
  }

  async function getKeyboardConfig() {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x81;
    for (let i = 0; i < 4; i++) {
      const resp = await send(req, 800);
      const cfg = parseKeyboardConfig(resp);
      if (cfg) return cfg;
      await new Promise((r) => setTimeout(r, 60));
    }
    throw new Error("No se pudo leer la configuración del teclado.");
  }

  async function setKeyboardConfig(cfg) {
    await send(buildConfigFrame(cfg), 600);
    return true;
  }

  async function getRow(row) {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x87;
    req[3] = row & 0xff;
    const resp = await send(req, 800);
    if (!resp || resp.length < 25) return null;
    // La app oficial hace .slice(4).slice(1, 21): el byte 4 es marca/eco y los datos son los bytes 5..24
    return [...resp.slice(5, 25)];
  }

  async function setRow(row, kbMaxRow, data20) {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x88;
    req[3] = (kbMaxRow + 1) & 0xff;
    req[4] = row & 0xff;
    for (let i = 0; i < 20; i++) req[5 + i] = (data20[i] || 0) & 0xff;
    const resp = await send(req, 600);
    return resp;
  }

  async function getCustomKeys(report) {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x87;
    req[3] = report === 9 ? 9 : 8;
    const resp = await send(req, 800);
    if (!resp || resp.length < 45) return null;
    return [...resp.slice(5, 45)];
  }

  async function setCustomKeys(report, data40) {
    const req = new Uint8Array(64).fill(0xff);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x88;
    req[3] = 0x25;
    req[4] = report === 9 ? 9 : 8;
    for (let i = 0; i < 40; i++) req[5 + i] = (data40[i] === undefined ? 0xff : data40[i]) & 0xff;
    return send(req, 600);
  }

  /**
   * Escribe un macro. `payload` = [idx, count, flags, accion0..] tal como lo arma
   * la app oficial (ver PROTOCOLO.md §7.3).
   */
  async function setMacro(payload) {
    await new Promise((r) => setTimeout(r, 1000));
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x86;
    req[3] = 0x29;
    for (let i = 0; i < payload.length && 4 + i < 64; i++) req[4 + i] = payload[i] & 0xff;
    return send(req, 600);
  }

  async function resetAllKeys() {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x87;
    req[3] = 0x0a;
    await send(req, 700);
  }
  async function resetAllMacros() {
    const req = new Uint8Array(64);
    req[0] = 0x55;
    req[1] = 0xaa;
    req[2] = 0x87;
    req[3] = 0x0b;
    await send(req, 700);
  }
  async function restoreFactory() {
    const a = new Uint8Array(64);
    a[0] = 0x55;
    a[1] = 0xaa;
    a[2] = 0x84;
    await send(a, 500);
    await new Promise((r) => setTimeout(r, 200));
    const b = new Uint8Array(64);
    b[0] = 0x55;
    b[1] = 0xaa;
    b[2] = 0x83;
    await send(b, 500);
  }

  async function disconnect() {
    device.removeEventListener("inputreport", onInput);
    try {
      if (device.opened) await device.close();
    } catch {
      /* ignorar */
    }
  }

  return {
    device,
    reportId,
    outReport,
    getDeviceInfo,
    getKeyboardConfig,
    setKeyboardConfig,
    getRow,
    setRow,
    getCustomKeys,
    setCustomKeys,
    setMacro,
    resetAllKeys,
    resetAllMacros,
    restoreFactory,
    disconnect,
  };
}
