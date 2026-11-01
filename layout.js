import { WALLPAPERS } from "./wallpapers.js";
import { COLOR_SCHEMES } from "./preferences.js";
export const COLUMNS = 12;
export const CATALOG = {
  clock: {
    title: "Uhr & Begrüßung",
    description: "Analoge Uhr, Datum und dein Name.",
    w: 4,
    h: 3,
  },
  search: {
    title: "Websuche",
    description: "Deine Suchmaschine, direkt erreichbar.",
    w: 8,
    h: 1,
  },
  links: {
    title: "Schnellzugriffe",
    description: "Deine Links, nach Gruppen sortiert.",
    w: 8,
    h: 2,
  },
  calendar: {
    title: "Kalender",
    description: "Monatsübersicht mit markiertem Heute.",
    w: 4,
    h: 3,
  },
  tasks: {
    title: "Aufgaben",
    description: "Deine nächsten Schritte abhaken.",
    w: 4,
    h: 3,
  },
  notes: { title: "Notiz", description: "Ideen lokal festhalten.", w: 4, h: 3 },
  focus: {
    title: "Fokus-Timer",
    description: "Eine konzentrierte Pause vom Tab-Chaos.",
    w: 4,
    h: 2,
  },
  weather: {
    title: "Wetter",
    description: "Optional: echtes Wetter von Open-Meteo.",
    w: 4,
    h: 3,
  },
  worldclock: {
    title: "Weltuhr",
    description: "Eine zweite Zeitzone im Blick.",
    w: 4,
    h: 2,
  },
  calculator: {
    title: "Rechner",
    description: "Rechnen, ohne die Seite zu verlassen.",
    w: 4,
    h: 3,
  },
  countdown: {
    title: "Countdown",
    description: "Zeit bis zu deinem nächsten Termin.",
    w: 4,
    h: 2,
  },
  inspiration: {
    title: "Tagesimpuls",
    description: "Ein zufälliger motivierender Gedanke.",
    w: 4,
    h: 2,
  },
};
export const DEFAULT_LAYOUT = [
  { type: "clock", x: 0, y: 0, w: 4, h: 3 },
  { type: "search", x: 4, y: 0, w: 8, h: 1 },
  { type: "links", x: 4, y: 1, w: 8, h: 3 },
  { type: "calendar", x: 0, y: 3, w: 4, h: 3 },
  { type: "tasks", x: 4, y: 4, w: 4, h: 4 },
  { type: "notes", x: 8, y: 4, w: 4, h: 4 },
  { type: "focus", x: 0, y: 6, w: 4, h: 2 },
];
export function upgradeDefaultLayout(layout){
 const legacy=DEFAULT_LAYOUT.map(item=>item.type==='links'?{...item,h:2}:['tasks','notes'].includes(item.type)?{...item,y:3,h:3}:{...item});
 const unchanged=layout.length===legacy.length&&legacy.every(old=>layout.some(item=>['type','x','y','w','h'].every(key=>item[key]===old[key])));
 return unchanged?structuredClone(DEFAULT_LAYOUT):layout;
}
export const DEFAULT_DASHBOARD = {
  layout: DEFAULT_LAYOUT,
  wallpaper: "aurora",
  customBackground: "",
  opacity: 76,
  name: "",
  focusMinutes: 25,
  focus: null,
  timezone: "Europe/Berlin",
  countdown: null,
  weather: null,
  language: "de",
  colorScheme: "blue",
};
export const intersects = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function validateLayout(layout) {
  if (!Array.isArray(layout) || layout.length > Object.keys(CATALOG).length)
    throw new Error("Ungültiges Widget-Raster.");
  const types = new Set();
  const clean = layout.map((item) => {
    if (
      !item ||
      !Object.hasOwn(CATALOG, item.type) ||
      types.has(item.type) ||
      ![item.x, item.y, item.w, item.h].every(Number.isInteger) ||
      item.x < 0 ||
      item.y < 0 ||
      item.y > 60 ||
      item.w < 3 ||
      item.w > 12 ||
      item.x + item.w > 12 ||
      item.h < CATALOG[item.type].h ||
      item.h > 8
    )
      throw new Error("Ungültige Widget-Position oder Größe.");
    types.add(item.type);
    return { type: item.type, x: item.x, y: item.y, w: item.w, h: item.h };
  });
  for (let i = 0; i < clean.length; i++)
    for (let j = i + 1; j < clean.length; j++)
      if (intersects(clean[i], clean[j]))
        throw new Error("Widgets dürfen sich nicht überlappen.");
  return clean;
}
export function moveWidget(layout, type, x, y, size = null) {
  const clean = validateLayout(layout),
    item = clean.find((item) => item.type === type);
  if (!item) throw new Error("Widget nicht gefunden.");
  const next = { ...item, ...(size ?? {}), x, y };
  return validateLayout(
    clean.map((item) => (item.type === type ? next : item)),
  );
}
// Keep the edited card anchored and let neighbours make room below it.
export function arrangeWidget(layout, type, x, y, size = null) {
  const clean = validateLayout(layout);
  const original = clean.find((item) => item.type === type);
  if (!original) throw new Error("Widget nicht gefunden.");
  const edited = validateLayout([{ ...original, ...(size ?? {}), x, y }])[0];
  const rest = clean
    .filter((item) => item.type !== type)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const collisions = rest.filter((item) => intersects(edited, item));
  // A direct swap makes rearranging equally sized neighbours intuitive.
  if (!size && collisions.length === 1) {
    const other = collisions[0];
    if (
      other.x === x &&
      other.y === y &&
      other.w === edited.w &&
      other.h === edited.h
    ) {
      const swapped = clean.map((item) =>
        item.type === type
          ? edited
          : item.type === other.type
            ? { ...item, x: original.x, y: original.y }
            : item,
      );
      try {
        return validateLayout(swapped);
      } catch {
        /* Larger neighbours may occupy the old spot. */
      }
    }
  }
  const placed = [edited];
  for (const item of rest) {
    const next = { ...item };
    while (placed.some((other) => intersects(next, other))) {
      next.y++;
      if (next.y > 60) throw new Error("Nicht genug Platz im Raster.");
    }
    placed.push(next);
  }
  return validateLayout(
    clean.map((item) => placed.find((next) => next.type === item.type)),
  );
}
export function reorderWidget(layout, type, targetType, after = false) {
  const clean = validateLayout(layout).sort((a, b) => a.y - b.y || a.x - b.x);
  const item = clean.find((item) => item.type === type);
  if (!item || !clean.some((item) => item.type === targetType))
    throw new Error("Widget nicht gefunden.");
  if (type === targetType) return clean;
  const others = clean.filter((item) => item.type !== type);
  others.splice(
    others.findIndex((item) => item.type === targetType) + (after ? 1 : 0),
    0,
    item,
  );
  let x = 0,
    y = 0,
    bottom = 0;
  return validateLayout(
    others.map((item) => {
      if (x + item.w > 12) {
        x = 0;
        y = bottom;
      }
      const next = { ...item, x, y };
      x += item.w;
      bottom = Math.max(bottom, y + item.h);
      return next;
    }),
  );
}
export function toggleWidget(layout, type, enabled) {
  const clean = validateLayout(layout);
  if (!Object.hasOwn(CATALOG, type)) throw new Error("Unbekanntes Widget.");
  if (!enabled) return clean.filter((item) => item.type !== type);
  if (clean.some((item) => item.type === type)) return clean;
  const { w, h } = CATALOG[type];
  for (let y = 0; y <= 60; y++)
    for (let x = 0; x <= 12 - w; x++) {
      const next = { type, x, y, w, h };
      if (!clean.some((item) => intersects(next, item)))
        return [...clean, next];
    }
  throw new Error("Das Raster ist voll. Entferne zunächst ein Widget.");
}
function validCountdownDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute] = match.map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1] &&
    hour < 24 && minute < 60;
}

export function validateDashboard(
  value,
  widgets = { tasks: true, notes: true },
) {
  const data = value === undefined ? structuredClone(DEFAULT_DASHBOARD) : value;
  if (
    !data ||
    !["de", "en"].includes(data.language ?? "de") ||
    !Object.hasOwn(COLOR_SCHEMES, data.colorScheme ?? "blue") ||
    ![
      "aurora",
      "mountains",
      "clean",
      "custom",
      ...Object.keys(WALLPAPERS),
    ].includes(data.wallpaper) ||
    typeof data.customBackground !== "string" ||
    data.customBackground.length > 1500000 ||
    (data.customBackground &&
      !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
        data.customBackground,
      )) ||
    !Number.isInteger(data.opacity) ||
    data.opacity < 0 ||
    data.opacity > 100 ||
    typeof data.name !== "string" ||
    data.name.length > 40 ||
    !Number.isInteger(data.focusMinutes) ||
    data.focusMinutes < 1 ||
    data.focusMinutes > 180 ||
    typeof data.timezone !== "string"
  )
    throw new Error("Ungültige Dashboard-Einstellungen.");
  try {
    new Intl.DateTimeFormat("de-DE", { timeZone: data.timezone });
  } catch {
    throw new Error("Ungültige Zeitzone.");
  }
  const focus = data.focus;
  if (
    focus !== null &&
    (!focus ||
      !["running", "paused"].includes(focus.mode) ||
      !Number.isFinite(focus.endAt) ||
      !Number.isInteger(focus.remaining) ||
      focus.remaining < 0 ||
      focus.remaining > 10800)
  )
    throw new Error("Ungültiger Timer.");
  const countdown = data.countdown;
  if (
    countdown !== null &&
    (!countdown ||
      typeof countdown.title !== "string" ||
      !countdown.title.trim() ||
      countdown.title.length > 80 ||
      typeof countdown.date !== "string" ||
      !validCountdownDate(countdown.date) ||
      !Number.isFinite(Date.parse(countdown.date)))
  )
    throw new Error("Ungültiger Countdown.");
  const weather = data.weather;
  if (
    weather !== null &&
    (!weather ||
      typeof weather.name !== "string" ||
      weather.name.length > 120 ||
      !Number.isFinite(weather.latitude) ||
      Math.abs(weather.latitude) > 90 ||
      !Number.isFinite(weather.longitude) ||
      Math.abs(weather.longitude) > 180)
  )
    throw new Error("Ungültiger Wetterort.");
  if (
    weather?.current &&
    (!Number.isFinite(weather.current.temperature) ||
      weather.current.temperature < -100 ||
      weather.current.temperature > 70 ||
      !Number.isFinite(weather.current.humidity) ||
      weather.current.humidity < 0 ||
      weather.current.humidity > 100 ||
      !Number.isFinite(weather.current.fetchedAt) ||
      weather.current.fetchedAt < 0)
  )
    throw new Error("Ungültige Wetterdaten.");
  let layout = validateLayout(data.layout);
  for (const type of ["tasks", "notes"])
    layout = toggleWidget(layout, type, widgets[type]);
  return {
    language: data.language ?? "de",
    colorScheme: data.colorScheme ?? "blue",
    layout,
    wallpaper: data.wallpaper,
    customBackground: data.customBackground,
    opacity: data.opacity,
    name: data.name,
    focusMinutes: data.focusMinutes,
    focus:
      focus === null
        ? null
        : { mode: focus.mode, endAt: focus.endAt, remaining: focus.remaining },
    timezone: data.timezone,
    countdown:
      countdown === null
        ? null
        : { title: countdown.title.trim(), date: countdown.date },
    weather:
      weather === null
        ? null
        : {
            name: weather.name,
            latitude: weather.latitude,
            longitude: weather.longitude,
            current: weather.current
              ? {
                  temperature: weather.current.temperature,
                  humidity: weather.current.humidity,
                  fetchedAt: weather.current.fetchedAt,
                }
              : null,
          },
  };
}
