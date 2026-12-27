// Запросы: данные панели (из примера или из API) и вход.
import { API_BASE, USE_SAMPLE } from "./config.js";
import { isSampleMode } from "./session.js";

const TIMEOUT_MS = 20000;

export const SAMPLE = isSampleMode(window.location.search, USE_SAMPLE);

// Ошибка с понятным русским текстом. status и detail есть, только если сервер ответил ошибкой,
// network — только если ответа не было вовсе.
export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

function sampleUrl() {
  const name = new URLSearchParams(window.location.search).get("sample");
  return name === "errors" ? "data/sample-errors.json" : "data/sample.json";
}

function noResponse(message) {
  return Object.assign(new ApiError(message), { network: true });
}

async function request(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: "no-store", ...options, signal: controller.signal });
    if (!response.ok) {
      let detail;
      try {
        detail = (await response.json()).detail;
      } catch {
        // Тело ошибки не обязательно JSON.
      }
      const message = response.status === 401 || response.status === 403
        ? "Нет доступа: требуется вход."
        : `Сервер ответил ошибкой ${response.status}.`;
      throw new ApiError(message, response.status, detail);
    }
    return response.status === 204 ? null : await response.json();
  } catch (error) {
    if (error.name === "AbortError") throw noResponse("Сервер не ответил вовремя.");
    if (error instanceof SyntaxError) throw new ApiError("Сервер прислал повреждённые данные.");
    if (error instanceof TypeError) throw noResponse("Нет связи с сервером.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const api = (path, options) =>
  request(`${API_BASE}/api/v1/${path}`, { credentials: "include", ...options });

// Возвращает объект ответа или бросает ApiError.
export async function loadDashboard() {
  const data = SAMPLE ? await request(sampleUrl()) : await api("dashboard");
  if (!data || typeof data.generated_at !== "string") {
    throw new ApiError("Сервер прислал данные в неожиданном формате.");
  }
  return data;
}

export function login(name, password) {
  return api("auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: name, password }),
  });
}

export function logout() {
  return api("auth/logout", { method: "POST", headers: { "Content-Type": "application/json" } });
}

export function loadMe() {
  return api("auth/me");
}

const postJson = (path, body) => api(path, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: body && JSON.stringify(body),
});

export const loadPushKey = () => api("push/public-key");
export const subscribePush = (subscription) => postJson("push/subscribe", subscription);
export const unsubscribePush = (endpoint) => postJson("push/unsubscribe", { endpoint });
export const sendTestPush = () => postJson("push/test");

const putJson = (path, body) => api(path, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const userPath = (name) => `admin/users/${encodeURIComponent(name)}`;

export const loadPreferences = () => api("push/preferences");
export const savePreferences = (change) => putJson("push/preferences", change);
// Только для администратора: остальным сервер отвечает 403.
export const loadUsers = () => api("admin/users");
export const createUser = (name, password) => postJson("admin/users", { login: name, password });
export const deleteUser = (name) => api(userPath(name), { method: "DELETE" });
export const saveUserPreferences = (name, change) => putJson(`${userPath(name)}/preferences`, change);
export const sendUserTest = (name) => postJson(`${userPath(name)}/test`);
