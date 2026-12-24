# GlessGroup — панель руководителя

Статический сайт для https://local.gless.group: сводка, балансы рекламных кабинетов,
ежедневные задачи, фото товаров и ночные проверки. Только HTML, CSS и JavaScript —
без сборки и без зависимостей.

## Запуск на своём компьютере

```bash
cd glessgroup-local
python3 -m http.server
```

Открыть http://localhost:8000. Пример с ошибками: http://localhost:8000/?sample=errors.
Двойной клик по `index.html` не сработает: модули JavaScript загружаются только по HTTP.

## Переключение на настоящий API

В `js/config.js` поставить `USE_SAMPLE = false` и проверить `API_BASE`.
Страница делает один запрос `GET {API_BASE}/api/v1/dashboard` с `credentials: "include"`.

API должен разрешить CORS для `https://local.gless.group` с передачей cookie:
`Access-Control-Allow-Origin: https://local.gless.group` (не `*`) и
`Access-Control-Allow-Credentials: true`.

**Важно:** в ответе есть фамилии сотрудников и балансы. Не открывайте ручку API
без входа по паролю.

## Время

Все даты из API — омское время без часового пояса. Страница показывает их как есть
и не пересчитывает в пояс телефона или компьютера.

## Тесты

Нужен Node.js (проверено на 22).

```bash
node --test tests/
```

## Выкладка

Скопировать папку в папку сайта IIS. Для работы нужны `index.html`, `css/`, `js/`,
`icons/`, а пока `USE_SAMPLE = true` — ещё и `data/`. Папки `tests/`, `.git/` и файлы
`package.json`, `README.md`, `.gitignore` на сайте не нужны.
