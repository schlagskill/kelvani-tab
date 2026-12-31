export function parseWeather(data, now = Date.now()) {
  const current = data?.current;
  if (
    !current ||
    !Number.isFinite(current.temperature_2m) ||
    current.temperature_2m < -100 ||
    current.temperature_2m > 70 ||
    !Number.isFinite(current.relative_humidity_2m) ||
    current.relative_humidity_2m < 0 ||
    current.relative_humidity_2m > 100
  )
    throw new Error("Keine gültigen Wetterdaten.");
  return {
    temperature: current.temperature_2m,
    humidity: current.relative_humidity_2m,
    fetchedAt: now,
  };
}

export function citySearchUrl(city, locale) {
  const name = city.trim();
  if (!name) throw new Error("Bitte gib eine Stadt ein.");
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({
    name,
    count: 5,
    language: locale.split("-")[0],
    format: "json",
  });
  return url;
}

export function cityResults(data) {
  if (!Array.isArray(data?.results)) return [];
  const cities = [];
  for (const item of data.results) {
    if (typeof item?.name !== "string" || !item.name.trim()) continue;
    const { latitude, longitude } = item;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180) continue;
    const parts = [item.name, item.admin1, item.country]
      .filter(part => typeof part === "string" && part.trim())
      .map(part => part.trim());
    const name = [...new Set(parts)].join(", ").slice(0, 120).trimEnd();
    cities.push({ name, latitude, longitude });
  }
  return cities;
}

export function weatherErrorMessage(error) {
  if (error?.name === "TimeoutError")
    return "Die Anfrage hat zu lange gedauert. Bitte versuche es erneut.";
  return error.message;
}

export async function fetchWeatherJson(url, signal, unavailable, request = fetch) {
  try {
    const response = await request(url, { signal });
    if (!response.ok) throw new Error(unavailable);
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw new Error(unavailable, { cause: error });
    throw error;
  }
}
