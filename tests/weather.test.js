import { translate } from "../i18n.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fetchWeatherJson, weatherErrorMessage, cityResults, citySearchUrl, parseWeather } from "../weather.js";
import { DEFAULT_DASHBOARD, validateDashboard } from "../layout.js";
test("weather validates real provider shape and adds honest fetch timestamp", () =>
  assert.deepEqual(
    parseWeather(
      { current: { temperature_2m: 14.5, relative_humidity_2m: 78 } },
      1000,
    ),
    { temperature: 14.5, humidity: 78, fetchedAt: 1000 },
  ));
test("weather does not fabricate missing, malformed or out-of-range values", () => {
  for (const data of [
    {},
    { current: {} },
    { current: { temperature_2m: "14", relative_humidity_2m: 50 } },
    { current: { temperature_2m: 14, relative_humidity_2m: 110 } },
  ])
    assert.throws(() => parseWeather(data));
});
test("last weather result and its timestamp survive a backup", () => {
  const weather = {
    name: "Test city",
    latitude: 52,
    longitude: 13,
    current: { temperature: 14, humidity: 78, fetchedAt: 1000 },
  };
  assert.deepEqual(
    validateDashboard({ ...DEFAULT_DASHBOARD, weather }).weather,
    weather,
  );
});

test("city search uses the dashboard language and preserves special characters", () => {
  for (const locale of ["de-DE", "en-GB"]) {
    const url = citySearchUrl("  München & Umgebung  ", locale);
    assert.equal(url.searchParams.get("language"), locale.slice(0, 2));
    assert.equal(url.searchParams.get("name"), "München & Umgebung");
  }
});

test("blank city searches fail locally with a translatable message", () => {
  for (const city of ["", "   ", "\t\u00a0"]) {
    assert.throws(() => citySearchUrl(city, "en-GB"), (error) => {
      assert.equal(translate(error.message, "en"), "Please enter a city.");
      assert.equal(error.message, "Bitte gib eine Stadt ein.");
      return true;
    });
  }
});

test("city results skip invalid coordinates and avoid empty or repeated labels", () => {
  const city = { name: "Berlin", latitude: 52.52, longitude: 13.41 };
  assert.deepEqual(cityResults({ results: [
    null, { ...city, latitude: 91 }, { ...city, longitude: null },
    { ...city, name: " " }, city,
    { ...city, admin1: "Berlin", country: "Deutschland" },
  ] }), [city, { ...city, name: "Berlin, Deutschland" }]);
  assert.deepEqual(cityResults({ results: "invalid" }), []);
});

test("weather timeouts are localized without masking other errors", () => {
  const message = weatherErrorMessage(new DOMException("timeout", "TimeoutError"));
  assert.equal(translate(message, "de"), "Die Anfrage hat zu lange gedauert. Bitte versuche es erneut.");
  assert.equal(translate(message, "en"), "The request timed out. Please try again.");
  const retained = message + " Vorhandene Daten behalten ihren angezeigten Zeitstempel.";
  assert.ok(translate(retained, "en").startsWith("The request timed out. Please try again."));
  assert.equal(weatherErrorMessage(new Error("Kein Ort gefunden.")), "Kein Ort gefunden.");
});

test("weather requests localize network and JSON failures but preserve timeouts", async () => {
  const message = "Wetterdienst nicht erreichbar.";
  const run = request => fetchWeatherJson("unused", undefined, message, request);
  for (const request of [
    async () => { throw new TypeError("Failed to fetch"); },
    async () => new Response("<html>"),
    async () => new Response(null, { status: 503 }),
  ]) {
    await assert.rejects(run(request), { message });
  }
  const timeout = new DOMException("timeout", "TimeoutError");
  await assert.rejects(run(async () => { throw timeout; }), error => error === timeout);
  assert.deepEqual(await run(async () => Response.json({ ok: true })), { ok: true });
});
