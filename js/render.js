// Построение DOM по разделам. Данные из API вставляются только как текст (textContent).
import * as f from "./format.js";

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  // Строки добавляются текстовыми узлами, разметка в них не выполняется.
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== ""));
  return node;
}

const noData = () => el("p", "no-data", "Нет данных");

function icon(symbol) {
  const node = el("span", "icon", symbol);
  node.setAttribute("aria-hidden", "true");
  return node;
}

function badge(state) {
  return el("span", `badge ${state.level}`, icon(state.icon), state.text);
}

function renderSummary(root, data) {
  root.replaceChildren(...f.summaryLine(data).map((item) =>
    el("span", `summary-item ${item.level}`, item.text)));
}

function renderBalances(root, balances) {
  if (!balances || !balances.length) return root.replaceChildren(noData());
  const cards = balances.map((b) => {
    const state = f.balanceStatus(b.status);
    return el("article", state.level === "warn" ? "card balance warn" : "card balance",
      el("h3", "card-title", b.title),
      el("p", "balance-amount", f.formatRub(b.amount)),
      el("p", "muted", f.formatSpend(b.daily_spend, b.days_left)),
      el("p", "muted", f.formatDayChange(b.day_change)),
      el("p", "balance-foot", badge(state),
        el("span", "muted", `проверено ${f.formatDateTime(b.checked_at)}`)));
  });
  root.replaceChildren(el("div", "cards", ...cards));
}

function renderTasks(root, tasks, generatedAt) {
  if (!tasks || !tasks.length) return root.replaceChildren(noData());
  const rows = f.sortTasks(tasks).map((task) => {
    const state = f.taskStatus(task);
    return el("li", `task ${state.level}`,
      el("span", "task-icon", icon(state.icon), el("span", "sr-only", `${state.text}: `)),
      el("div", "task-body",
        el("div", "task-head",
          el("span", "task-name", task.task_name),
          el("span", "task-time", f.taskRunLine(task, generatedAt))),
        task.details ? el("div", "task-details", f.detailsText(task.details)) : null,
        task.error_message ? el("div", "task-error", task.error_message) : null,
        task.overdue ? el("div", "task-overdue", `⚠️ ${f.overdueText(task)}`) : null));
  });
  root.replaceChildren(el("ul", "card tasks", ...rows));
}

// Полоска доли от максимума; скринридеру она не нужна, число стоит рядом текстом.
function barTrack(value, max) {
  const bar = el("span", "bar");
  bar.style.width = `${f.barPercent(value, max)}%`;
  const track = el("span", "bar-track", bar);
  track.setAttribute("aria-hidden", "true");
  return track;
}

function renderPreviousWeek(prev) {
  const people = f.sortPeople(prev.people, "photos");
  const max = Math.max(0, ...people.map((p) => p.photos));
  // Пробелы между частями строки — чтобы читалось «Иванов 164», а не слитно.
  const rows = people.map((p) => el("li", f.isUnknownPerson(p.person) ? "prev-row unknown" : "prev-row",
    el("span", "prev-name", p.person), " ",
    barTrack(p.photos, max), " ",
    el("span", "prev-value", f.formatNumber(p.photos))));
  const list = el("ul", "prev-list", ...rows);
  // Safari без явной роли не считает списком ul без маркеров.
  list.setAttribute("role", "list");

  return el("div", "card prev-week",
    el("div", "prev-head",
      el("h3", "prev-title", "Прошлая неделя ",
        el("span", "muted", f.shortPeriodLabel(prev.label))),
      el("p", "prev-total", `${f.formatNumber(prev.total)} фото`)),
    list);
}

function stat(label, value) {
  return el("div", "stat",
    el("p", "muted", label),
    el("p", "stat-value", f.formatNumber(value)));
}

function renderCurrentWeek(week) {
  const people = f.sortPeople(week.people, "week_photos");
  const max = Math.max(0, ...people.map((p) => p.week_photos));
  const headers = ["Сотрудник", "За неделю", "Номеров", "Сегодня", "Последняя загрузка"];

  // Роли заданы явно: на телефоне CSS меняет display, и без них часть браузеров теряет таблицу.
  const withRole = (node, role) => {
    node.setAttribute("role", role);
    return node;
  };
  // Подпись вместо скрытой шапки, только для узкого экрана. Скринридер берёт название из шапки.
  const label = (text) => {
    const node = el("span", "cell-label", text);
    node.setAttribute("aria-hidden", "true");
    return node;
  };
  const cell = (className, ...children) => withRole(el("td", className, ...children), "cell");

  const rows = people.map((p) => {
    const unknown = f.isUnknownPerson(p.person);
    const name = withRole(el("th", unknown ? "muted" : "", p.person), "rowheader");
    name.scope = "row";
    return withRole(el("tr", unknown ? "unknown" : "",
      name,
      cell("week", el("div", "bar-cell", barTrack(p.week_photos, max), el("span", "bar-value", f.formatNumber(p.week_photos)))),
      cell("num", label("номеров "), f.formatNumber(p.week_numbers)),
      cell(p.today_photos ? "num" : "num muted", label("сегодня "), f.formatToday(p.today_photos)),
      cell("num muted", label("последняя "), f.formatDateTime(p.last_upload))), "row");
  });

  const head = el("tr", "", ...headers.map((title, i) => {
    const th = withRole(el("th", i >= 2 ? "num" : "", title), "columnheader");
    th.scope = "col";
    return th;
  }));
  const table = withRole(el("table", "photo-table",
    withRole(el("thead", "", withRole(head, "row")), "rowgroup"),
    withRole(el("tbody", "", ...rows), "rowgroup")), "table");

  const wrap = el("div", "table-wrap", table);
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", "Фото за текущую неделю по сотрудникам");

  return el("div", "card",
    el("div", "stats",
      stat(`Фото с субботы ${f.formatDate(week.since)}`, week.total_photos),
      stat("Номеров разобрано", week.total_numbers),
      stat("Фото сегодня", week.today_photos)),
    wrap);
}

function renderPhotos(root, photos) {
  if (!photos) return root.replaceChildren(noData());
  root.replaceChildren(
    renderPreviousWeek(photos.prev_week),
    renderCurrentWeek(photos.current_week));
}

function renderChecks(root, checks) {
  if (!checks || !checks.length) return root.replaceChildren(noData());
  const items = checks.map((check) => {
    const state = f.checkStatus(check.status);
    return el("li", `card check ${state.level}`,
      el("p", "check-name", check.check_name),
      el("p", "", badge(state)),
      el("p", "muted", f.formatHoursAgo(check.age_hours)));
  });
  // Возраст файлов посчитан на момент проверки, а не на сейчас — говорим об этом прямо.
  root.replaceChildren(
    el("p", "muted section-note", `Возраст файлов на момент проверки ${f.formatDateTime(f.latestCheckedAt(checks))}`),
    el("ul", "checks", ...items));
}

function commitLine(item) {
  const repo = f.repoBadge(item.repo);
  // Пробелы между частями — чтобы скринридер и копирование не склеивали слова.
  return [
    el("span", "commit-time", f.formatDateTime(item.committed_at)), " ",
    el("span", `repo ${repo.kind}`, repo.label), " ",
    el("span", "commit-subject", item.subject),
  ];
}

function commitRow(item, open) {
  const key = `${item.repo}@${item.sha}`;
  if (!item.body) return el("li", "commit", el("div", "commit-row", ...commitLine(item)));
  const summary = el("summary", "commit-row", ...commitLine(item));
  const details = el("details", "", summary, el("p", "commit-body", item.body));
  details.dataset.key = key;
  details.open = open.has(key);
  return el("li", "commit", details);
}

function renderCommits(root, count, commits, generatedAt) {
  count.textContent = commits ? f.commitsSummary(commits) : "";
  if (!commits) return root.replaceChildren(noData());
  if (!commits.items.length) return root.replaceChildren(el("p", "no-data", "Коммитов пока нет"));

  // Автообновление не должно сворачивать открытое, сбивать прокрутку и фокус.
  const old = root.firstElementChild;
  const scrollTop = old ? old.scrollTop : 0;
  const open = new Set([...root.querySelectorAll("details[open]")].map((d) => d.dataset.key));
  const active = document.activeElement;
  const focusKey = root.contains(active) ? active.closest("details")?.dataset.key : null;
  const focusFeed = active !== null && active === old;

  const days = f.groupByDay(commits.items, generatedAt).map((group) => {
    const list = el("ul", "commit-list", ...group.items.map((item) => commitRow(item, open)));
    list.setAttribute("role", "list");
    return el("div", "commit-day", el("h3", "commit-day-title", group.label), list);
  });
  const feed = el("div", "card commits", ...days);
  feed.tabIndex = 0;
  feed.setAttribute("role", "region");
  feed.setAttribute("aria-label", "Лента коммитов, от новых к старым");
  root.replaceChildren(feed);

  feed.scrollTop = scrollTop;
  if (focusFeed) feed.focus({ preventScroll: true });
  else if (focusKey) {
    [...feed.querySelectorAll("details")].find((d) => d.dataset.key === focusKey)
      ?.firstElementChild.focus({ preventScroll: true });
  }
}

function renderErrors(root, errors) {
  root.hidden = !errors || !errors.length;
  if (root.hidden) return root.replaceChildren();
  root.replaceChildren(
    el("p", "", "Ошибки при сборе данных:"),
    el("ul", "", ...errors.map((text) => el("li", "", text))));
}

// После выхода данные не должны оставаться в странице.
export function clearDashboard() {
  for (const id of ["summary", "balances", "tasks", "photos", "checks", "commits", "commits-count", "errors"]) {
    document.getElementById(id).replaceChildren();
  }
}

export function renderDashboard(data) {
  const byId = (id) => document.getElementById(id);
  byId("data-time").textContent = f.formatDataTime(data.generated_at);
  renderSummary(byId("summary"), data);
  renderBalances(byId("balances"), data.balances);
  renderTasks(byId("tasks"), data.tasks, data.generated_at);
  renderPhotos(byId("photos"), data.photos);
  renderChecks(byId("checks"), data.night_checks);
  renderCommits(byId("commits"), byId("commits-count"), data.commits, data.generated_at);
  renderErrors(byId("errors"), data.errors);
}
