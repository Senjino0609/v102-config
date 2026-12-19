/* ============================================================
   V102 Config — device.js
   Capa de dispositivo: demo + V102 real por WebHID.
   Mapeo de luces según PROTOCOLO.md (§6).
   ============================================================ */

import { createV102, VARIANTS } from "./protocol.js";

/** Efectos: id de la UI → valor de protocolo (0..7) o null (color fijo / apagado). */
export const EFFECTS = [
  { id: "wave", name: "Ola", proto: 4 },
  { id: "rainbow", name: "Arcoíris", proto: 1 },
  { id: "breath", name: "Respiración", proto: 0 },
  { id: "run", name: "Marquesina", proto: 2 },
  { id: "ripple", name: "Onda expansiva", proto: 5 },
  { id: "tide", name: "Marea", proto: 3 },
  { id: "tricolor", name: "Tricolor", proto: 6 },
  { id: "collision", name: "Colisión", proto: 7 },
  { id: "solid", name: "Color fijo", proto: null },
  { id: "off", name: "Apagado", proto: null },
];

const MODE_TO_EFFECT = { 0: "breath", 1: "rainbow", 2: "run", 3: "tide", 4: "wave", 5: "ripple", 6: "tricolor", 7: "collision" };

/** Colores sólidos del teclado (valores 16..24). */
export const COLORS = [
  { id: "red", name: "Rojo", hex: "#FF0000", val: 16 },
  { id: "orange", name: "Naranja", hex: "#FFA500", val: 17 },
  { id: "yellow", name: "Amarillo", hex: "#FFCC00", val: 18 },
  { id: "green", name: "Verde", hex: "#00FF00", val: 19 },
  { id: "cyan", name: "Cian", hex: "#00FFFF", val: 20 },
  { id: "blue", name: "Azul", hex: "#0000FF", val: 21 },
  { id: "purple", name: "Morado", hex: "#CC00FF", val: 22 },
  { id: "white", name: "Blanco", hex: "#FFFFFF", val: 23 },
  { id: "mixed", name: "Multicolor", hex: "#7C3AED", val: 24 },
];

/** Colores de respiración / ola (nibble 0..7). */
export const FX_COLORS = [
  { val: 0, name: "Automático", hex: null },
  { val: 1, name: "Rojo", hex: "#FF0000" },
  { val: 2, name: "Verde", hex: "#00FF00" },
  { val: 3, name: "Azul", hex: "#0000FF" },
  { val: 4, name: "Amarillo", hex: "#FFFF00" },
  { val: 5, name: "Cian", hex: "#00FFFF" },
  { val: 6, name: "Morado", hex: "#FF00FF" },
  { val: 7, name: "Blanco", hex: "#FFFFFF" },
];

/** Luz del logo / tira (byte 19): clave del selector → valor. */
export const LOGO_VALUES = { sync: 0, red: 1, green: 2, blue: 3, yellow: 4, cyan: 5, purple: 6, white: 7, off: 9 };
const LOGO_KEYS = Object.fromEntries(Object.entries(LOGO_VALUES).map(([k, v]) => [v, k]));

const DEFAULT_LIGHT = {
  on: true,
  effect: "wave",
  color: "#00FFFF",
  brightness: 80,
  speed: 3,
  logo: "sync",
  breathColor: 0,
  waveColor: 0,
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Conversión configuración ↔ luz ---------- */

function lightingSetOf(cfg, mode) {
  if (mode === "2.4G") return cfg.prfLightingSet;
  if (mode === "BLE") return cfg.bleLightingSet;
  return cfg.usbLightingSet;
}

function lightingFromConfig(cfg, mode) {
  const set = lightingSetOf(cfg, mode);
  const light = {
    on: !!cfg.lightingOnOff,
    effect: "wave",
    color: "#00FFFF",
    brightness: 80,
    speed: 3,
    logo: LOGO_KEYS[cfg.logoColorType] || "sync",
    breathColor: (cfg.breatheMonoWaveOption >> 4) & 0x0f,
    waveColor: cfg.breatheMonoWaveOption & 0x0f,
  };
  if (set >= 16 && set <= 24) {
    light.effect = "solid";
    const c = COLORS[set - 16] || COLORS[4];
    light.color = c.hex;
    light.brightness = clamp((cfg.spdBrt[0] & 0x0f) || 1, 1, 5) * 20;
  } else if (set >= 0 && set <= 7) {
    light.effect = MODE_TO_EFFECT[set] || "wave";
    const b = cfg.spdBrt[set + 1] || 0;
    light.speed = clamp((b >> 4) & 0x0f, 0, 4) + 1;
    light.brightness = clamp((b & 0x0f) || 1, 1, 5) * 20;
    if (light.effect === "breath" && light.breathColor > 0) {
      light.color = (FX_COLORS[light.breathColor] || {}).hex || light.color;
    } else if (light.effect === "wave" && light.waveColor > 0) {
      light.color = (FX_COLORS[light.waveColor] || {}).hex || light.color;
    }
  }
  return light;
}

function applyLightingToConfig(cfg, light, mode) {
  const out = { ...cfg, spdBrt: [...cfg.spdBrt] };
  const on = light.on && light.effect !== "off";
  out.lightingOnOff = on ? 1 : 0;
  const br = clamp(Math.round(light.brightness / 20), 1, 5);

  let setVal;
  if (light.effect === "solid") {
    const c = COLORS.find((x) => x.hex.toLowerCase() === String(light.color).toLowerCase()) || COLORS[4];
    setVal = c.val;
    out.spdBrt[0] = br;
  } else if (light.effect === "off") {
    setVal = 4; // conserva "ola"; el apagado va por lightingOnOff
  } else {
    const fx = EFFECTS.find((e) => e.id === light.effect) || EFFECTS[0];
    setVal = fx.proto;
    const sp = clamp(light.speed - 1, 0, 4);
    out.spdBrt[fx.proto + 1] = ((sp & 0x0f) << 4) | (br & 0x0f);
  }

  if (mode === "2.4G") out.prfLightingSet = setVal;
  else if (mode === "BLE") out.bleLightingSet = setVal;
  else out.usbLightingSet = setVal;

  const bc = clamp(Number(light.breathColor) || 0, 0, 7);
  const wc = clamp(Number(light.waveColor) || 0, 0, 7);
  out.breatheMonoWaveOption = ((bc & 0x0f) << 4) | (wc & 0x0f);
  out.logoColorType = LOGO_VALUES[light.logo] ?? 0;
  return out;
}

/* ---------- Demo ---------- */

export function createDemoDevice(initial = {}) {
  let light = { ...DEFAULT_LIGHT, ...initial };
  const info = {
    demo: true,
    variant: "V102 (logo)",
    firmware: "v1.02",
    battery: 82,
    charging: false,
    mode: "Cable",
    drvSN: 0x0101,
    mac: "AA:BB:CC:DD:EE:FF",
  };
  return {
    demo: true,
    variant: "V102_LOGO",
    info: () => ({ ...info }),
    async readLighting() {
      await wait(120);
      return { ...light };
    },
    async writeLighting(next) {
      await wait(260);
      light = { ...light, ...next };
      info.battery = Math.max(10, info.battery - 1);
    },
    async resetLighting() {
      await wait(160);
      return { ...light };
    },
    async close() {
      /* nada que cerrar */
    },
  };
}

/* ---------- V102 real (WebHID) ---------- */

export async function createWebHidDevice() {
  if (!("hid" in navigator)) {
    throw new Error("Este navegador no soporta WebHID. Usa Chrome o Edge de escritorio.");
  }
  // Filtro abierto: muestra todos los HID del sistema (el V102 puede no estar en la lista del HUB).
  const devices = await navigator.hid.requestDevice({ filters: [] });
  if (!devices || devices.length === 0) {
    const e = new Error("No elegiste ningún dispositivo");
    e.name = "NotFoundError";
    throw e;
  }
  const device = devices[0];
  if (!device.opened) await device.open();

  const v102 = createV102(device);
  let infoData;
  try {
    infoData = await v102.getDeviceInfo();
  } catch (err) {
    await v102.disconnect().catch(() => {});
    throw new Error(
      "Elegiste un dispositivo que no responde al protocolo del V102. Conecta el teclado por cable, pulsa «Conectar teclado» y elige el V102 (puede aparecer como 2.4G, DKkeyboard o EWEADN KB)."
    );
  }

  const variant = VARIANTS[infoData.drvSN] || null;

  const api = {
    demo: false,
    raw: device,
    proto: v102,
    variant: variant ? variant.key : null,
    variantInfo: variant,
    infoData,
    info() {
      return {
        demo: false,
        variant: variant ? variant.name : `Desconocido (${infoData.drvSNHex})`,
        firmware: infoData.versionStr,
        battery: infoData.battery,
        charging: infoData.charging,
        mode: infoData.usbMode === "USB" ? "Cable" : infoData.usbMode,
        drvSN: infoData.drvSN,
        mac: infoData.mac,
      };
    },
    async refreshInfo() {
      try {
        infoData = await v102.getDeviceInfo();
        api.infoData = infoData;
        api.variantInfo = VARIANTS[infoData.drvSN] || null;
        api.variant = api.variantInfo ? api.variantInfo.key : null;
      } catch {
        /* mantener datos previos */
      }
      return api.info();
    },
    async readLighting() {
      const cfg = await v102.getKeyboardConfig();
      return lightingFromConfig(cfg, infoData.usbMode);
    },
    async writeLighting(light) {
      const cfg = await v102.getKeyboardConfig();
      const next = applyLightingToConfig(cfg, light, infoData.usbMode);
      await v102.setKeyboardConfig(next);
      await wait(200);
      return { ...light };
    },
    async resetLighting() {
      const cfg = await v102.getKeyboardConfig();
      return lightingFromConfig(cfg, infoData.usbMode);
    },
    async close() {
      await v102.disconnect();
    },
  };
  return api;
}
