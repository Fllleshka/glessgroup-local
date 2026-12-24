// Загрузка данных панели: из примера или из API.
import { API_BASE, USE_SAMPLE } from "./config.js";

const TIMEOUT_MS = 20000;

function sampleUrl() {
  const name = new URLSearchParams(window.location.search).get("sample");
  return name === "errors" ? "data/sample-errors.json" : "data/sample.json";
}

// Возвращает объект ответа или бросает Error с понятным русским текстом.
export async function loadDashboard() {
  const url = USE_SAMPLE ? sampleUrl() : `${API_BASE}/api/v1/dashboard`;
  const options = { cache: "no-store" };
  if (!USE_SAMPLE) options.credentials = "include";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (response.status === 401 || response.status === 403) {
      throw new Error("Нет доступа: требуется вход.");
    }
    if (!response.ok) {
      throw new Error(`Сервер ответил ошибкой ${response.status}.`);
    }
    const data = await response.json();
    if (!data || typeof data.generated_at !== "string") {
      throw new Error("Сервер прислал данные в неожиданном формате.");
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("Сервер не ответил вовремя.");
    if (error instanceof SyntaxError) throw new Error("Сервер прислал повреждённые данные.");
    if (error instanceof TypeError) throw new Error("Нет связи с сервером.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
