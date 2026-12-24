import importlib.util
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

import pytest

# deploy/ — не пакет, а папка скриптов: модуль загружаем по пути
spec = importlib.util.spec_from_file_location("notify_pipeline",
                                              Path(__file__).resolve().parent.parent / "notify_pipeline.py")
notify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(notify)

MOMENT = datetime(2026, 12, 24, 18, 20)
SUBJECT = "Дашборд: фото товаров выше задач"
RUN_URL = "https://github.com/Fllleshka/glessgroup-local/actions/runs/1"
BASE = {"COMMIT_SHA": "efc2cae0123456789", "RUN_URL": RUN_URL}
GREEN = {**BASE, "TEST_RESULT": "success", "TEST_SUMMARY": "14 passed, 0 failed", "TEST_SECONDS": "7",
         "CHECK_RESULT": "success", "PSLINT_RESULT": "success", "DEPLOY_RESULT": "success",
         "DEPLOY_OUTCOME": "ok", "DEPLOY_SECONDS": "12"}


def test_duration():
    assert [notify.duration(v) for v in (72, "48", "12.6", "", None, "x")] == ["1 мин 12 с", "48 с", "12 с", "", "", ""]


def test_short():
    assert notify.short("а" * 60) == "а" * 60
    assert notify.short("а" * 61) == "а" * 59 + "…"


def test_test_counts():
    assert notify.test_counts("14 passed, 0 failed") == "14 пройдено"
    assert notify.test_counts("12 passed, 2 failed") == "12 пройдено, 2 упало"
    assert notify.test_counts("") == ""
    assert notify.test_counts(None) == ""


def test_message_success():
    assert notify.pipeline_message(GREEN, "1.42", SUBJECT, MOMENT) == (
        "✅ 🌐 local.gless.group: деплой выполнен\n"
        "Версия 1.42 · efc2cae\n"
        "Дашборд: фото товаров выше задач\n"
        "🧪 Тесты — 14 пройдено (7 с)\n"
        "🔎 Проверка файлов — без замечаний\n"
        "🧩 Проверка PowerShell — без замечаний\n"
        "🚀 Деплой — сайт ответил (12 с)\n"
        "24.12.2026 18:20")


def test_message_no_site():
    env = {**GREEN, "DEPLOY_OUTCOME": "no_site", "DEPLOY_DETAIL": "Сайт в IIS ещё не создан — файлы обновлены"}

    lines = notify.pipeline_message(env, "1.3", SUBJECT, MOMENT).splitlines()

    assert lines[0] == "✅ 🌐 local.gless.group: файлы обновлены"
    assert lines[-2] == "🚀 Деплой — ⚠️ Сайт в IIS ещё не создан — файлы обновлены"


@pytest.mark.parametrize("outcome, detail, line", [
    ("rollback", "", "🚀 Деплой — ❌ новая версия не ответила, откат на 4be4300"),
    ("rollback_failed", "", "🚀 Деплой — ❌ сайт не отвечает и после отката на 4be4300"),
    ("error", "git fetch завершился с кодом 128", "🚀 Деплой — ❌ git fetch завершился с кодом 128"),
    ("", "", "🚀 Деплой — ❌ подробности по ссылке"),
])
def test_message_deploy_errors(outcome, detail, line):
    env = {**GREEN, "DEPLOY_RESULT": "failure", "DEPLOY_OUTCOME": outcome, "DEPLOY_DETAIL": detail,
           "DEPLOY_PREVIOUS": "4be4300abcdef"}

    lines = notify.pipeline_message(env, None, SUBJECT, MOMENT).splitlines()

    assert lines[0] == "❌ 🌐 local.gless.group: деплой НЕ выполнен"
    assert line in lines
    assert lines[-2] == RUN_URL


def test_message_tests_failed():
    env = {**GREEN, "TEST_RESULT": "failure", "TEST_SUMMARY": "12 passed, 2 failed", "DEPLOY_RESULT": "skipped",
           "DEPLOY_OUTCOME": ""}

    assert notify.pipeline_message(env, "1", "Короткое", MOMENT) == (
        "❌ 🌐 local.gless.group: деплой НЕ выполнен\n"
        "efc2cae · Короткое\n"
        "🧪 Тесты — ❌ 12 пройдено, 2 упало (7 с)\n"
        "🔎 Проверка файлов — ✅\n"
        "🧩 Проверка PowerShell — ✅\n"
        "🚀 Деплой — ⏭ не запускался\n"
        f"{RUN_URL}\n"
        "24.12.2026 18:20")


def test_message_check_failed():
    env = {**GREEN, "CHECK_RESULT": "failure", "DEPLOY_RESULT": "skipped", "DEPLOY_OUTCOME": ""}
    lines = notify.pipeline_message(env, None, SUBJECT, MOMENT).splitlines()
    assert "🔎 Проверка файлов — ❌ есть замечания" in lines


def test_message_cancelled():
    env = {**BASE, "TEST_RESULT": "cancelled", "DEPLOY_RESULT": "skipped"}
    lines = notify.pipeline_message(env, None, SUBJECT, MOMENT).splitlines()
    assert lines[0] == "⚪ 🌐 local.gless.group: деплой отменён"
    assert lines[2] == "🧪 Тесты — ⚪"


def test_read_env_and_recipients(tmp_path):
    path = tmp_path / ".env"
    path.write_text('\ufeffTELEGRAMBOTKEY="abc"\n# комментарий\nADMINTELEGRAMID=111\n'
                    "USER_FLEISNER_TELEGRAMID=222\nUSER_KIREEV_TELEGRAMID=333\n", encoding="utf-8")
    config = notify.read_env(path)
    assert config["TELEGRAMBOTKEY"] == "abc"
    assert notify.recipients(config) == ["111", "222"]
    assert notify.recipients({"ADMINTELEGRAMID": "111", "USER_FLEISNER_TELEGRAMID": "111"}) == ["111"]


def test_app_version(tmp_path):
    script = tmp_path / "deploy.ps1"
    assert notify.app_version({"DEPLOY_VERSION": "1.42"}, script) == "1.42"
    assert notify.app_version({}, script) is None
    script.write_text("$VERSION_BASE = '1'\n", encoding="utf-8-sig")
    assert notify.app_version({"DEPLOY_VERSION": ""}, script) == "1"


# Настоящий deploy.ps1 — база версии находится
def test_app_version_real_script():
    assert notify.app_version({}, Path(__file__).resolve().parent.parent / "deploy.ps1") == "1"


# Отправка: обоим получателям через прокси; ошибка одного не мешает другому и не роняет скрипт
def test_main_sends(monkeypatch, tmp_path, capsys):
    env_file = tmp_path / ".env"
    env_file.write_text("TELEGRAMBOTKEY=secret-token\nADMINTELEGRAMID=1111\nUSER_FLEISNER_TELEGRAMID=2222\n"
                        "TELEGRAMPROXY=socks5h://127.0.0.1:7890\n", encoding="utf-8")
    monkeypatch.setattr(notify, "ENV_FILE", env_file)
    monkeypatch.setattr(notify, "commit_subject", lambda: SUBJECT)
    for key in ("TEST_RESULT", "DEPLOY_RESULT"):
        monkeypatch.setenv(key, "success")
    sent = []

    def fake_post(url, json, proxies, timeout):
        sent.append((json["chat_id"], proxies))
        if json["chat_id"] == "1111":
            raise ConnectionError(url)
        return SimpleNamespace(raise_for_status=lambda: None)

    monkeypatch.setattr(notify.requests, "post", fake_post)

    assert notify.main() == 0
    assert [chat for chat, _ in sent] == ["1111", "2222"]
    assert sent[1][1] == {"https": "socks5h://127.0.0.1:7890", "http": "socks5h://127.0.0.1:7890"}
    assert "secret-token" not in capsys.readouterr().out
