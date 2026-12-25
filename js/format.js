// Чистые функции форматирования: без DOM и без объекта Date.
// Время из API — омское, без часового пояса, поэтому разбираем строку по частям.

export const UNKNOWN_PERSON = "Неопределено";

const NBSP = "\u00a0";
const MINUS = "\u2212";
const DASH = "—";
const numberFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/;

// "2026-12-24T15:30:00" -> {year, month, day, hour, minute, second} (строки) или null.
export function parseLocal(value) {
  const match = typeof value === "string" ? DATETIME_RE.exec(value) : null;
  if (!match) return null;
  const [, year, month, day, hour, minute, second = "00"] = match;
  return { year, month, day, hour, minute, second };
}

export function formatTime(value, withSeconds = false) {
  const t = parseLocal(value);
  if (!t) return DASH;
  return withSeconds ? `${t.hour}:${t.minute}:${t.second}` : `${t.hour}:${t.minute}`;
}

export function formatDate(value) {
  const t = parseLocal(value);
  return t ? `${t.day}.${t.month}` : DASH;
}

export function formatDateTime(value) {
  return parseLocal(value) ? `${formatDate(value)} ${formatTime(value)}` : DASH;
}

export function formatDataTime(generatedAt) {
  return `Данные на ${formatDateTime(generatedAt)} (Омск)`;
}

export function formatNumber(value) {
  return numberFormat.format(value);
}

// "+1 100", "−1 100", "0"
export function formatSigned(value) {
  if (value > 0) return `+${formatNumber(value)}`;
  if (value < 0) return `${MINUS}${formatNumber(-value)}`;
  return "0";
}

export function formatRub(value) {
  return `${formatNumber(value)}${NBSP}₽`;
}

// Выбор формы слова: plural(2, ["задача", "задачи", "задач"]).
export function plural(count, forms) {
  const n = Math.abs(count) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
}

export function formatSpend(dailySpend, daysLeft) {
  const parts = [];
  if (dailySpend != null) parts.push(`расход ~${formatRub(dailySpend)}/день`);
  if (daysLeft != null) parts.push(`хватит на ${formatNumber(daysLeft)}${NBSP}дн.`);
  return parts.join(" · ");
}

export function formatDayChange(change) {
  if (change == null) return "";
  const sign = formatSigned(change);
  return `${sign}${NBSP}₽ за сутки`;
}

export function balanceStatus(status) {
  if (status === "ok") return { level: "ok", icon: "✓", text: "В норме" };
  if (status === "low") return { level: "warn", icon: "⚠️", text: "Мало денег" };
  return { level: "muted", icon: "?", text: "Мало истории для прогноза" };
}

export function formatHoursAgo(hours) {
  return hours == null ? "" : `обновлён ${formatNumber(hours)}${NBSP}ч назад`;
}

export function checkStatus(status) {
  switch (status) {
    case "ok": return { level: "ok", icon: "✅", text: "Свежий" };
    case "stale": return { level: "warn", icon: "⚠️", text: "Не обновлялся" };
    case "missing": return { level: "bad", icon: "❌", text: "Нет файла" };
    case "error": return { level: "bad", icon: "❌", text: "Нет доступа" };
    default: return { level: "muted", icon: "?", text: "Неизвестно" };
  }
}

// Самое позднее время проверки (ISO-строки одного вида сравниваются как текст).
export function latestCheckedAt(checks) {
  return checks.reduce((max, c) => (c.checked_at > max ? c.checked_at : max), "");
}

// Отдельно стоящее целое от 4 цифр. Части дат, времени, версий, дробей и имён файлов
// не подходят: рядом с ними буква, цифра или разделитель, за которым идёт ещё что-то.
// Точка или запятая в конце фразы разбиению не мешает.
const BIG_INTEGER_RE = /(?<![\p{L}\p{N}_.,:\-/])\d{4,}(?![\p{L}\p{N}_]|[.,:\-/][\p{L}\p{N}_])/gu;

// "39205" -> "39 205" (неразрывный пробел, как у Intl ru-RU).
function groupThousands(text) {
  return text.replace(BIG_INTEGER_RE, (digits) => digits.replace(/\B(?=(\d{3})+$)/g, NBSP));
}

export function detailsText(details) {
  if (!details) return "";
  const line = details.split("|").map((part) => part.trim()).filter(Boolean).join(" · ");
  // «метка: число» не должна разрываться переносом строки.
  return groupThousands(line).replace(/: (?=[\d+\u2212])/g, `:${NBSP}`);
}

// Сначала задачи со временем «ЧЧ:ММ» по возрастанию, затем остальные.
export function sortTasks(tasks) {
  const isTime = (s) => /^\d{2}:\d{2}$/.test(s);
  return [...tasks].sort((a, b) => {
    const byKind = Number(!isTime(a.schedule_time)) - Number(!isTime(b.schedule_time));
    if (byKind) return byKind;
    if (a.schedule_time === b.schedule_time) return 0;
    return a.schedule_time < b.schedule_time ? -1 : 1;
  });
}

export function taskStatus(task) {
  if (task.status !== "ok") return { level: "bad", icon: "❌", text: "Ошибка" };
  if (task.overdue) return { level: "warn", icon: "⚠️", text: "Не запускалась" };
  return { level: "ok", icon: "✅", text: "Выполнена" };
}

// Дату запуска показываем, только если он был не в день формирования данных.
export function taskRunLine(task, generatedAt) {
  const sameDay = formatDate(task.started_at) === formatDate(generatedAt);
  const run = sameDay
    ? formatTime(task.started_at, true)
    : `${formatDate(task.started_at)} ${formatTime(task.started_at, true)}`;
  return `по расписанию ${task.schedule_time} · запуск ${run}`;
}

export function overdueText(task) {
  return `не запускалась с ${formatDateTime(task.started_at)}`;
}

export function tasksSummary(tasks) {
  if (!tasks) return { level: "muted", text: "Задачи: нет данных" };
  if (!tasks.length) return { level: "muted", text: "Задач нет" };
  const failed = tasks.filter((t) => t.status !== "ok").length;
  const overdue = tasks.filter((t) => t.overdue).length;
  if (!failed && !overdue) {
    const n = tasks.length;
    const verb = plural(n, ["выполнена", "выполнены", "выполнены"]);
    return { level: "ok", text: `Все ${n} ${plural(n, ["задача", "задачи", "задач"])} ${verb}` };
  }
  const parts = [];
  if (failed) parts.push(`${failed} ${plural(failed, ["задача", "задачи", "задач"])} с ошибкой`);
  if (overdue) {
    const word = failed ? "" : `${plural(overdue, ["задача", "задачи", "задач"])} `;
    const verb = plural(overdue, ["не запускалась", "не запускались", "не запускались"]);
    parts.push(`${overdue} ${word}${verb}`);
  }
  return { level: failed ? "bad" : "warn", text: parts.join(" · ") };
}

export function balancesSummary(balances) {
  if (!balances || !balances.length) return { level: "muted", text: "Балансы: нет данных" };
  const low = balances.filter((b) => b.status === "low");
  if (low.length) {
    const text = low.map((b) => {
      if (b.days_left == null) return `${b.title}: мало денег`;
      if (b.days_left < 1) return `${b.title}: денег меньше чем на день`;
      return `${b.title}: денег на ${b.days_left} ${plural(b.days_left, ["день", "дня", "дней"])}`;
    }).join(" · ");
    return { level: "warn", text };
  }
  if (balances.every((b) => b.status !== "ok")) {
    return { level: "muted", text: "Балансы: мало истории для прогноза" };
  }
  return { level: "ok", text: "Балансы в норме" };
}

// Добавляется в сводку, только когда с файлами что-то не так.
export function checksSummary(checks) {
  const bad = (checks || []).filter((c) => c.status !== "ok").length;
  if (!bad) return null;
  return { level: "warn", text: `Проблемы с файлами: ${bad}` };
}

export function summaryLine(data) {
  return [
    tasksSummary(data.tasks),
    balancesSummary(data.balances),
    checksSummary(data.night_checks),
  ].filter(Boolean);
}

export function isUnknownPerson(person) {
  return person === UNKNOWN_PERSON;
}

// По убыванию значения key, «Неопределено» всегда в конце.
export function sortPeople(people, key) {
  return [...people].sort((a, b) =>
    Number(isUnknownPerson(a.person)) - Number(isUnknownPerson(b.person)) || b[key] - a[key]);
}

// "13.12–19.12.2026" -> "13.12–19.12"
export function shortPeriodLabel(label) {
  return label.replace(/\.\d{4}(?!\d)/g, "");
}

// Ширина полоски в процентах от максимума.
export function barPercent(value, max) {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.min(100, Math.round((value / max) * 100));
}

export function formatToday(count) {
  return count > 0 ? `+${formatNumber(count)}` : "0";
}

// --- Коммиты («Работа над системой») ---

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const COMMIT_FORMS = ["коммит", "коммита", "коммитов"];
const REPOS = {
  "glessgroupfastapi": { label: "API", kind: "api" },
  "glessgroup-local": { label: "Сайт", kind: "site" },
};

export function commitsCountText(count) {
  return `${formatNumber(count)} ${plural(count, COMMIT_FORMS)}`;
}

export function commitsSummary({ week, month }) {
  return `За 7 дней: ${commitsCountText(week)} · за 30 дней: ${formatNumber(month)}`;
}

export function repoBadge(repo) {
  return REPOS[repo] || { label: String(repo), kind: "other" };
}

// Предыдущий календарный день для частей из parseLocal, результат "ГГГГ-ММ-ДД".
function previousDate({ year, month, day }) {
  let y = Number(year);
  let m = Number(month);
  let d = Number(day) - 1;
  if (d === 0) {
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    d = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// «Сегодня», «Вчера», «22 декабря» (с годом, если он не тот, что у данных).
export function dayLabel(value, generatedAt) {
  const t = parseLocal(value);
  if (!t) return "Без даты";
  const now = parseLocal(generatedAt);
  const date = `${t.year}-${t.month}-${t.day}`;
  if (now && date === `${now.year}-${now.month}-${now.day}`) return "Сегодня";
  if (now && date === previousDate(now)) return "Вчера";
  const text = `${Number(t.day)} ${MONTHS[Number(t.month) - 1]}`;
  return now && t.year === now.year ? text : `${text} ${t.year}`;
}

// Соседние коммиты одного дня — в одну группу; порядок из API не меняется.
export function groupByDay(items, generatedAt) {
  const groups = [];
  for (const item of items) {
    const label = dayLabel(item.committed_at, generatedAt);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}
