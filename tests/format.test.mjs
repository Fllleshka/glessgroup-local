// Тесты чистых функций из js/format.js.
import test from "node:test";
import assert from "node:assert/strict";
import * as f from "../js/format.js";

const task = (extra) => ({
  schedule_time: "01:00", started_at: "2026-12-24T01:00:02", status: "ok", overdue: false, ...extra,
});

test("parseLocal", () => {
  assert.deepEqual(f.parseLocal("2026-12-24T15:30:07.123"),
    { year: "2026", month: "12", day: "24", hour: "15", minute: "30", second: "07" });
  assert.equal(f.parseLocal("2026-12-24T15:30").second, "00");
  assert.equal(f.parseLocal(null), null);
  assert.equal(f.parseLocal("вчера"), null);
});

test("formatTime", () => {
  assert.equal(f.formatTime("2026-12-24T01:00:02"), "01:00");
  assert.equal(f.formatTime("2026-12-24T01:00:02", true), "01:00:02");
  assert.equal(f.formatTime(null), "—");
});

test("formatDate", () => {
  assert.equal(f.formatDate("2026-12-24T23:59:59"), "24.12");
  assert.equal(f.formatDate(""), "—");
});

test("formatDateTime", () => {
  assert.equal(f.formatDateTime("2026-12-23T15:42:00"), "23.12 15:42");
  assert.equal(f.formatDateTime(null), "—");
});

test("formatDataTime", () => {
  assert.equal(f.formatDataTime("2026-12-24T15:30:00"), "Данные на 24.12 15:30 (Омск)");
});

test("formatNumber", () => {
  assert.equal(f.formatNumber(39205), "39\u00a0205");
  assert.equal(f.formatNumber(2.5), "2,5");
});

test("formatSigned", () => {
  assert.equal(f.formatSigned(5000), "+5\u00a0000");
  assert.equal(f.formatSigned(-1100), "\u22121\u00a0100");
  assert.equal(f.formatSigned(0), "0");
});

test("formatRub", () => {
  assert.equal(f.formatRub(15420), "15\u00a0420\u00a0₽");
});

test("plural", () => {
  const forms = ["день", "дня", "дней"];
  assert.deepEqual([1, 2, 5, 11, 14, 21, 104].map((n) => f.plural(n, forms)),
    ["день", "дня", "дней", "дней", "дней", "день", "дня"]);
});

test("formatSpend", () => {
  assert.equal(f.formatSpend(1050, 14), "расход ~1\u00a0050\u00a0₽/день · хватит на 14\u00a0дн.");
  assert.equal(f.formatSpend(null, null), "");
});

test("formatDayChange", () => {
  assert.equal(f.formatDayChange(-1100), "\u22121\u00a0100\u00a0₽ за сутки");
  assert.equal(f.formatDayChange(300), "+300\u00a0₽ за сутки");
  assert.equal(f.formatDayChange(null), "");
});

test("balanceStatus", () => {
  assert.deepEqual(f.balanceStatus("ok"), { level: "ok", icon: "✓", text: "В норме" });
  assert.deepEqual(f.balanceStatus("low"), { level: "warn", icon: "⚠️", text: "Мало денег" });
  assert.deepEqual(f.balanceStatus("unknown"),
    { level: "muted", icon: "?", text: "Мало истории для прогноза" });
});

test("formatHoursAgo", () => {
  assert.equal(f.formatHoursAgo(2.5), "обновлён 2,5\u00a0ч назад");
  assert.equal(f.formatHoursAgo(2), "обновлён 2\u00a0ч назад");
  assert.equal(f.formatHoursAgo(null), "");
});

test("checkStatus", () => {
  assert.deepEqual(["ok", "stale", "missing", "error", "?"].map((s) => f.checkStatus(s).text),
    ["Свежий", "Не обновлялся", "Нет файла", "Нет доступа", "Неизвестно"]);
});

test("latestCheckedAt", () => {
  assert.equal(f.latestCheckedAt([
    { checked_at: "2026-12-23T02:00:02" }, { checked_at: "2026-12-24T02:00:02" },
  ]), "2026-12-24T02:00:02");
});

test("detailsText", () => {
  assert.equal(f.detailsText("В наличии: 12440 | Под заказ: 26850"),
    "В наличии:\u00a012\u00a0440 · Под заказ:\u00a026\u00a0850");
  assert.equal(f.detailsText(null), "");
});

test("detailsText: разряды тысяч", () => {
  const cases = [
    ["Создано: 0 · Изменено: 85 · Без изменений: 39205 · Пропало: 0",
      "Создано:\u00a00 · Изменено:\u00a085 · Без изменений:\u00a039\u00a0205 · Пропало:\u00a00"],
    ["Создано: 236 · Удалено: 0 · Не найдено: 13816 · Ошибок: 0",
      "Создано:\u00a0236 · Удалено:\u00a00 · Не найдено:\u00a013\u00a0816 · Ошибок:\u00a00"],
    ["999 | 1000 | 1234567", "999 · 1\u00a0000 · 1\u00a0234\u00a0567"],
    ["12440", "12\u00a0440"],
    ["Всего 12440, новых 1000.", "Всего 12\u00a0440, новых 1\u00a0000."],
    ["Сумма 15000₽ (12000%)", "Сумма 15\u00a0000₽ (12\u00a0000%)"],
  ];
  for (const [input, expected] of cases) assert.equal(f.detailsText(input), expected, input);
});

test("detailsText: даты, версии, дроби и имена файлов не меняются", () => {
  const same = [
    "24.12 01:00", "22.12 01:30", "24.12.2026", "2026-12-24", "2026-12-24T01:00:02", "2026/12/24",
    "13.12–19.12.2026", "Версия 2.3.135", "Версия 1.2.3456", "2,5 и 0.8", "1234,5 и 1234.5",
    "0,12345", "tovar_out_new.xml", "2gis.xml", "price_2026.xml", "2026.xml", "id12345", "12345шт",
    "39\u202f205", "39\u00a0205", "39 205", "Готово 88%",
  ];
  for (const text of same) assert.equal(f.detailsText(text), text, text);
});

test("detailsText: метка и число не разрываются", () => {
  assert.equal(f.detailsText("Без изменений: 39205 | Нет в графике: 0"),
    "Без изменений:\u00a039\u00a0205 · Нет в графике:\u00a00");
  assert.equal(f.detailsText("Разница: +5 | Остаток: \u22123"),
    "Разница:\u00a0+5 · Остаток:\u00a0\u22123");
  assert.equal(f.detailsText("Статус: готово"), "Статус: готово");
});

test("sortTasks", () => {
  const input = [{ schedule_time: "вручную" }, { schedule_time: "11:00" }, { schedule_time: "00:30" }];
  assert.deepEqual(f.sortTasks(input).map((t) => t.schedule_time), ["00:30", "11:00", "вручную"]);
  assert.equal(input[0].schedule_time, "вручную");
});

test("taskStatus", () => {
  assert.equal(f.taskStatus(task()).text, "Выполнена");
  assert.equal(f.taskStatus(task({ overdue: true })).text, "Не запускалась");
  assert.equal(f.taskStatus(task({ status: "error", overdue: true })).text, "Ошибка");
});

test("taskRunLine", () => {
  assert.equal(f.taskRunLine(task(), "2026-12-24T15:30:00"),
    "по расписанию 01:00 · запуск 01:00:02");
  assert.equal(f.taskRunLine(task({ started_at: "2026-12-22T01:00:02" }), "2026-12-24T15:30:00"),
    "по расписанию 01:00 · запуск 22.12 01:00:02");
});

test("overdueText", () => {
  assert.equal(f.overdueText(task({ started_at: "2026-12-22T01:00:02" })),
    "не запускалась с 22.12 01:00");
});

test("tasksSummary", () => {
  assert.equal(f.tasksSummary(Array(11).fill(task())).text, "Все 11 задач выполнены");
  assert.equal(f.tasksSummary([task()]).text, "Все 1 задача выполнена");
  const bad = task({ status: "error" });
  assert.deepEqual(f.tasksSummary([bad, bad, task({ overdue: true })]),
    { level: "bad", text: "2 задачи с ошибкой · 1 не запускалась" });
  assert.deepEqual(f.tasksSummary([task({ overdue: true })]),
    { level: "warn", text: "1 задача не запускалась" });
  assert.equal(f.tasksSummary(null).text, "Задачи: нет данных");
  assert.equal(f.tasksSummary([]).text, "Задач нет");
});

test("balancesSummary", () => {
  const b = (extra) => ({ title: "Авито", status: "ok", days_left: 14, ...extra });
  assert.equal(f.balancesSummary([b(), b({ status: "unknown" })]).text, "Балансы в норме");
  assert.equal(f.balancesSummary([b({ status: "low", days_left: 2 })]).text, "Авито: денег на 2 дня");
  assert.equal(f.balancesSummary([b({ status: "low", days_left: 0 })]).text,
    "Авито: денег меньше чем на день");
  assert.equal(f.balancesSummary([b({ status: "low", days_left: null })]).text, "Авито: мало денег");
  assert.equal(f.balancesSummary([b({ status: "unknown" })]).text,
    "Балансы: мало истории для прогноза");
  assert.equal(f.balancesSummary(null).text, "Балансы: нет данных");
});

test("checksSummary", () => {
  assert.equal(f.checksSummary([{ status: "ok" }]), null);
  assert.equal(f.checksSummary(null), null);
  assert.equal(f.checksSummary([{ status: "stale" }, { status: "ok" }]).text, "Проблемы с файлами: 1");
});

test("summaryLine", () => {
  assert.deepEqual(f.summaryLine({ tasks: [task()], balances: null, night_checks: null })
    .map((i) => i.text), ["Все 1 задача выполнена", "Балансы: нет данных"]);
});

test("isUnknownPerson", () => {
  assert.equal(f.isUnknownPerson("Неопределено"), true);
  assert.equal(f.isUnknownPerson("Иванов"), false);
});

test("sortPeople", () => {
  const people = [{ person: "Неопределено", photos: 99 }, { person: "А", photos: 1 }, { person: "Б", photos: 5 }];
  assert.deepEqual(f.sortPeople(people, "photos").map((p) => p.person), ["Б", "А", "Неопределено"]);
});

test("shortPeriodLabel", () => {
  assert.equal(f.shortPeriodLabel("13.12–19.12.2026"), "13.12–19.12");
  assert.equal(f.shortPeriodLabel("27.12.2026–02.01.2027"), "27.12–02.01");
});

test("barPercent", () => {
  assert.equal(f.barPercent(48, 96), 50);
  assert.equal(f.barPercent(0, 96), 0);
  assert.equal(f.barPercent(5, 0), 0);
});

test("formatToday", () => {
  assert.equal(f.formatToday(18), "+18");
  assert.equal(f.formatToday(0), "0");
});

test("commitsCountText и commitsSummary", () => {
  assert.deepEqual([0, 1, 2, 5, 11, 21, 64].map(f.commitsCountText), [
    "0 коммитов", "1 коммит", "2 коммита", "5 коммитов", "11 коммитов", "21 коммит", "64 коммита",
  ]);
  assert.equal(f.commitsSummary({ week: 18, month: 64 }), "За 7 дней: 18 коммитов · за 30 дней: 64");
});

test("repoBadge", () => {
  assert.equal(f.repoBadge("glessgroupfastapi").label, "API");
  assert.equal(f.repoBadge("glessgroup-local").label, "Сайт");
  assert.deepEqual(f.repoBadge("other"), { label: "other", kind: "other" });
});

test("dayLabel", () => {
  const now = "2026-12-24T15:30:00";
  assert.equal(f.dayLabel("2026-12-24T00:00:00", now), "Сегодня");
  assert.equal(f.dayLabel("2026-12-23T23:59:59", now), "Вчера");
  assert.equal(f.dayLabel("2026-12-22T10:00:00", now), "22 декабря");
  assert.equal(f.dayLabel("2025-12-24T10:00:00", now), "24 декабря 2025");
  assert.equal(f.dayLabel("2026-11-30T10:00:00", "2026-12-01T09:00:00"), "Вчера");
  assert.equal(f.dayLabel("2026-12-31T10:00:00", "2027-01-01T09:00:00"), "Вчера");
  assert.equal(f.dayLabel("2028-02-29T10:00:00", "2028-03-01T09:00:00"), "Вчера");
  assert.equal(f.dayLabel("2027-02-28T10:00:00", "2027-03-01T09:00:00"), "Вчера");
  assert.equal(f.dayLabel(null, now), "Без даты");
});

test("groupByDay", () => {
  const at = (committed_at) => ({ committed_at });
  const groups = f.groupByDay(
    [at("2026-12-24T12:00:00"), at("2026-12-24T09:00:00"), at("2026-12-20T09:00:00")],
    "2026-12-24T15:30:00");
  assert.deepEqual(groups.map((g) => [g.label, g.items.length]), [["Сегодня", 2], ["20 декабря", 1]]);
  assert.deepEqual(f.groupByDay([], "2026-12-24T15:30:00"), []);
});
