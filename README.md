# GlessGroup — панель руководителя

Статический сайт для https://local.gless.group: сводка, балансы рекламных кабинетов,
ежедневные задачи, фото товаров, ночные проверки и лента коммитов («Работа над системой»). Только HTML, CSS и JavaScript —
без сборки и без зависимостей.

## Запуск на своём компьютере

```bash
cd glessgroup-local
python3 -m http.server
```

Открыть пример: http://localhost:8000/?sample=1, пример с ошибками: http://localhost:8000/?sample=errors.
Без `?sample` страница обращается к настоящему API и просит войти.
Двойной клик по `index.html` не сработает: модули JavaScript загружаются только по HTTP.

## Установка на телефон

Панель ставится на экран телефона и открывается как приложение, без адресной строки.
Пошаговые инструкции с картинками (открываются без входа; на них ведут узкий баннер вверху панели — крестик прячет его на 30 дней — и ссылка в подвале):
https://local.gless.group/install/ios.html и https://local.gless.group/install/android.html

- **iPhone (Safari):** открыть https://local.gless.group → «Поделиться» → «На экран „Домой“» → «Добавить».
  У установленного приложения свои cookie, поэтому в первый раз в нём нужно войти заново.
- **Android (Chrome):** открыть сайт → меню ⋮ → «Установить приложение» (или «Добавить на главный экран»).

**Обновить данные.** Потянуть страницу вниз из самого верха (`js/pull-refresh.js`) или нажать
«Обновить». При возвращении в приложение данные обновляются сами, если с прошлого запроса
прошла минута; открытая панель — раз в 5 минут.

**Обновления.** Переустанавливать ничего не нужно. Файлы сначала берутся из сети (`sw.js`),
поэтому после деплоя новая версия видна при следующем открытии или перезагрузке страницы.
Кэш называется по версии из `version.txt`, старый удаляется. Ответы API service worker не трогает.

**Без связи** открывается последняя успешно загруженная панель с пометкой
«Нет связи — показаны данные на …». Для этого копия данных (фамилии и балансы) лежит
в `localStorage` этого устройства; она удаляется при выходе и когда сессия закончилась.
В режиме примера (`?sample=1`) ничего не сохраняется.

Новый файл в `js/` нужно добавить в список `SHELL` в `sw.js` (это проверяет тест).

## API и вход

Адрес API — `API_BASE` в `js/config.js`. `USE_SAMPLE = false` означает настоящий API;
`?sample=1` и `?sample=errors` включают пример без входа.

| Запрос | Ответ |
|---|---|
| `POST /api/v1/auth/login` `{login, password}` | 200 `{login}` и HttpOnly cookie; 401 `{detail}` |
| `POST /api/v1/auth/logout` | 204 |
| `GET /api/v1/auth/me` | 200 `{login, is_admin}` или 401 |
| `GET /api/v1/dashboard` | 200 с данными или 401 |

Все запросы идут с `credentials: "include"`. На любой 401 страница показывает форму входа
и останавливает автообновление. Пароль в браузере страница не хранит — сохранить его
может только менеджер паролей самого браузера или телефона.

API должен разрешить CORS для `https://local.gless.group` с передачей cookie:
`Access-Control-Allow-Origin: https://local.gless.group` (не `*`) и
`Access-Control-Allow-Credentials: true`.

**Важно:** в ответе есть фамилии сотрудников и балансы. Не открывайте ручку API
без входа по паролю.

## Уведомления

Кнопка «Уведомления» рядом с «Выйти» подписывает это устройство на Web Push (`js/push.js` и
`js/push-panel.js`, показ — в `sw.js`). На iPhone — только из приложения на экране «Домой».
При «Выйти» устройство отписывается.

| Запрос | Ответ |
|---|---|
| `GET /api/v1/push/public-key` | 200 `{key}` или 503 |
| `POST /api/v1/push/subscribe` `{endpoint, keys}` | 204 |
| `POST /api/v1/push/unsubscribe` `{endpoint}` | 204 |
| `POST /api/v1/push/test` | 200 `{sent, failed, removed, errors}`, 409 или 503 |

Содержимое push: `{title, body, url, tag}`.

### Что присылать

Виды уведомлений (названия — в `js/notify-categories.js`): `task_error`, `balance_low`,
`task_missed`, `morning_summary`. Настройки принадлежат учётной записи и общие для всех её устройств.
Подписанный пользователь меняет свои в панели «Уведомления». Администратор (`is_admin`) видит в шапке
ссылку «Настройки уведомлений» на `admin.html`: там настройки всех пользователей и проверочная отправка,
добавление и удаление учёток. Новая учётка создаётся без прав администратора; администратора удалить
с сайта нельзя.

| Запрос | Ответ |
|---|---|
| `GET /api/v1/push/preferences` | 200 — четыре булевых поля |
| `PUT /api/v1/push/preferences` (можно часть полей) | 200 — все четыре поля |
| `GET /api/v1/admin/users` | 200 `[{login, is_admin, devices, preferences}]` или 403 |
| `POST /api/v1/admin/users` `{login, password}` | 201 — новый пользователь, 409 или 422 |
| `DELETE /api/v1/admin/users/{login}` | 200 `{login, devices_removed}`, 404 или 409 |
| `PUT /api/v1/admin/users/{login}/preferences` | 200 — этот пользователь, или 404 |
| `POST /api/v1/admin/users/{login}/test` | 200 `{sent, failed, removed, errors}`, 409 или 503 |

CORS на API должен разрешать методы `PUT` и `DELETE`.

## Время

Все даты из API — омское время без часового пояса. Страница показывает их как есть
и не пересчитывает в пояс телефона или компьютера.

## Тесты

Нужен Node.js (проверено на 22).

```bash
node --test tests/
```

## Выкладка

Сайт IIS раздаёт файлы прямо из рабочей копии git на сервере (`E:\glessgroup-local`).
Служебные папки и файлы закрыты в `web.config`. Обновляет копию пайплайн при push в `main`.
Внизу страницы — версия `1.<число коммитов>`: деплой пишет её в `version.txt`.

## Пайплайн

`.github/workflows/deploy.yml`, запускается при push в `main` и вручную
(Actions → Deploy → Run workflow).

| Job | Где | Что делает |
|---|---|---|
| Тесты | GitHub (Ubuntu) | `node --test tests/` |
| Проверка файлов | GitHub (Ubuntu) | `node --check` для JavaScript, разбор `data/*.json` и `web.config`, `pytest deploy/tests` |
| Проверка PowerShell | GitHub (Ubuntu) | PSScriptAnalyzer для `deploy/` |
| Обновление сайта на IIS | сервер, раннер `glesslocal` | `deploy/deploy.ps1`: переход на коммит, `version.txt`, проверка сайта, при неудаче откат |
| Уведомление в Telegram | сервер, раннер `glesslocal` | `deploy/notify_pipeline.py`, запускается всегда |

Деплой начинается только после трёх зелёных проверок. Пока сайта `glesslocal` в IIS нет,
деплой просто обновляет файлы и пишет об этом в уведомлении.

После успешного обновления `deploy.ps1` записывает коммиты этого репозитория для блока «Работа над системой» (`python -m deploy.record_commits` из `E:\glessgroupfastapi`, параметр `-ApiApp`); ошибка записи даёт только предупреждение и деплой не ломает.

## Первая настройка сервера

Выполняется один раз, в PowerShell от имени администратора.

### 1. Клонировать репозиторий

```powershell
git clone https://github.com/Fllleshka/glessgroup-local.git E:\glessgroup-local
```

Деплой делает `git fetch` от имени службы раннера. Если репозиторий приватный, этой учётной записи
понадобится свой доступ на чтение (например, deploy key); с публичным репозиторием ничего настраивать не нужно.

### 2. Второй self-hosted раннер

Раннер glessapi привязан к своему репозиторию, поэтому для этого нужен отдельный,
в своей папке. На GitHub: репозиторий glessgroup-local → Settings → Actions → Runners →
New runner → Windows. Там показаны версия для скачивания и токен.

```powershell
New-Item -ItemType Directory -Path C:\actions-runner-glesslocal
Set-Location C:\actions-runner-glesslocal
# Команды скачивания и распаковки — со страницы New runner (та же версия, что показывает GitHub)
```

Сначала посмотрите, под какой учётной записью работает уже установленный раннер:

```powershell
Get-CimInstance Win32_Service -Filter "Name like 'actions.runner%'" | Select-Object Name, StartName
```

Затем настройте новый:

```powershell
.\config.cmd --url https://github.com/Fllleshka/glessgroup-local --token <TOKEN из Settings → Actions → Runners → New runner> --labels glesslocal --name SPEED-DEMON-II-glesslocal --runasservice
```

`config.cmd` спросит учётную запись службы — укажите ту же, что в `StartName`
(по умолчанию `NT AUTHORITY\NETWORK SERVICE`).

### 3. Права для учётной записи раннера

Подставьте учётную запись из `StartName`, если она другая:

```powershell
icacls E:\glessgroup-local /grant "NT AUTHORITY\NETWORK SERVICE:(OI)(CI)M" /T
# Папку клонировал другой пользователь — без этого git откажется с ошибкой "dubious ownership"
git config --system --add safe.directory E:/glessgroup-local
```

Той же учётной записи нужно:

- читать `E:\glessgroupfastapi\.env` и запускать `E:\glessgroupfastapi\.venv` (уведомление в Telegram);
- читать настройки IIS: когда сайт появится, деплой проверяет его через `Get-Website`,
  а для этого обычно нужны права администратора.

Если раннер glessapi работает под администратором или `LocalSystem`, используйте ту же запись —
тогда отдельно ничего выдавать не нужно, кроме `safe.directory`.

### 4. Сайт в IIS

Отдельный шаг (домен и HTTPS): сайт `glesslocal` с корнем `E:\glessgroup-local`
и привязкой `local.gless.group`.
