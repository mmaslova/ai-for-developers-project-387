# Календарь звонков

[![hexlet-check](https://github.com/mmaslova/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/mmaslova/ai-for-developers-project-387/actions)

Разработайте совместно с ИИ сервис для бронирования календаря

Учебный проект Хекслета: <https://ru.hexlet.io/programs/ai-for-developers>
Как это должно работать: <https://files.hexlet.app/a/2ipc5m>

## Источники первого проекта

- Приложение перенесено из проекта [ai-for-developers-project-386][project-386].
- Исходная спецификация: [issue #23][spec-23] (предыдущая версия — [issue #20][spec-20]) и
  [описание Хекслета](https://files.hexlet.app/a/2ipc5m).
- Карта решений: [issue #11][decision-map].
- Принятые решения, ADR и словарь перенесены в репозиторий:
  [docs/design/accepted-decisions.md](docs/design/accepted-decisions.md), [docs/adr/](docs/adr/) и
  [GLOSSARY.md](GLOSSARY.md). Исходные копии: [accepted-decisions.md][source-decisions],
  [docs/adr/][source-adr] и [GLOSSARY.md][source-glossary].

## Стек

- Go
- `net/http` (стандартная библиотека)
- TypeSpec (`api/typespec/main.tsp`) — источник контракта API
- `@typespec/openapi3` и `@typespec/http-client-js` — генерация OpenAPI и TypeScript SDK
- `oapi-codegen` (генерация HTTP-сервера и моделей из OpenAPI)
- React + TypeScript + Vite + Tailwind CSS (frontend)

## Установка

<!-- Опишите установку: клонирование, зависимости, переменные окружения -->

```bash
git clone https://github.com/mmaslova/ai-for-developers-project-387.git
cd ai-for-developers-project-387
go mod download
mise run frontend-install
mise run contract:install
```

`mise run frontend-install` устанавливает зависимости frontend и собирает сгенерированный TypeScript SDK.
`mise run contract:install` устанавливает зависимости TypeSpec-компилятора.

## Использование

### Запуск backend-каркаса

```bash
go run ./cmd/server
```

По умолчанию сервер слушает `:8080` (можно переопределить через `PORT`).

Проверка:

```bash
curl http://localhost:8080/health
```

### Контракт API и генерация

Контракт API описан в `api/typespec/main.tsp`. Вся цепочка генерируется одной командой:

```bash
mise run contract:generate
```

Она выполняет `npm --prefix api/typespec run compile` (TypeSpec → OpenAPI и TypeScript SDK)
и `go generate ./internal/api/...` (OpenAPI → Go-типы и серверный интерфейс).

Сгенерированные файлы коммитятся в репозиторий и не редактируются вручную:

- `api/openapi.yaml` — OpenAPI-спецификация;
- `frontend/api-sdk/` — TypeScript SDK (`src/`, `package.json`, `tsconfig.json`), который компилируется
  в `frontend/api-sdk/dist` командой `npm --prefix frontend run build:sdk`;
- `internal/api/gen.go` — Go-интерфейс сервера и модели.

`mise run contract:check` (входит в `mise run check`) перегенерирует артефакты и проверяет, что они
совпадают с закоммиченными. `mise run contract:install` устанавливает зависимости TypeSpec.

### Запуск frontend

```bash
mise run frontend-install
npm --prefix frontend run dev
```

Vite проксирует `/api` на `http://localhost:8080` и убирает префикс `/api`. Страница `/book`
загружает типы встреч через сгенерированный SDK (`GET /api/meeting-types` → backend `GET /meeting-types`).
Сборка SDK после изменения контракта: `npm --prefix frontend run build:sdk`.

### Сквозной браузерный сценарий (Playwright)

```bash
mise run e2e:install
mise run e2e
```

`mise run e2e` запускает Playwright-сценарий на реально запущенном приложении: Playwright сам поднимает
backend (`go run ./cmd/server` на `:8080`) и Vite dev server на `:5173`. Сценарий проверяет создание типа
встречи владельцем, запись гостя на свободный слот с необязательной темой встречи и её отображение в
подтверждении и на `/owner`, конфликт второго гостя при занятом слоте и его запись на другой слот без темы
(карточка без темы отображается как раньше). `mise run e2e` входит в `mise run check`; в CI браузер Chromium
устанавливается отдельным шагом.

### Короткий сценарий: от создания типа встречи до появления записи в списке владельца

1. **Владелец создает тип встречи.** В приложении (владелец один, задан заранее) он добавляет тип встречи,
   указывая идентификатор, название, описание и длительность.
2. **Гость выбирает тип встречи.** Гость заходит без регистрации, выбирает нужный тип и открывает календарь
   на ближайшие 14 календарных дней (окно сдвигается со временем; начало — сегодняшний или завтрашний день;
   часы работы владельца — 09:00–18:00 по Москве).
3. **Гость бронирует свободный слот.** Слот длится столько, сколько указано в выбранном типе встречи
   (шаг доступных стартов фиксируется в спецификации). Гость выбирает доступное время старта, при желании
   указывает необязательную тему встречи и записывается на звонок.
4. **Система фиксирует запись.** Одно и то же время нельзя занять дважды, даже разными типами встреч:
   пересечения интервалов (включая частичные) запрещены, а следующая встреча может начинаться в момент
   окончания предыдущей. Эти правила действуют и при двух одновременных запросах.
5. **Запись появляется у владельца.** Владелец видит новую бронь в общем списке предстоящих встреч всех типов
   (с типом встречи, временем и данными гостя; если гость указал тему встречи, она тоже отображается).

### Деплой (Docker и Railway)

`Dockerfile` собирает единый образ: Go-сервер отдаёт API и собранный frontend на порту из переменной
`PORT` (по умолчанию `8080`). Локальная сборка и запуск:

```bash
docker build -t calendar .
docker run --rm -p 8080:8080 -e PORT=8080 calendar
```

Проверка: `curl http://localhost:8080/health` вернёт `{"status":"ok"}`, а `http://localhost:8080/`
откроет приложение. API доступно и по корневым путям (`/meeting-types`), и по префиксу `/api`
(`/api/meeting-types`), который использует frontend.

При пуше в `main` workflow `.github/workflows/docker-image.yml` собирает тот же образ и публикует его
в GHCR как `ghcr.io/mmaslova/ai-for-developers-project-387:<sha>` и `:latest`. Сервис Railway `calendar` в проекте
`ai-for-developers-project-387` развёрнут из этого образа; `railway.json` задаёт healthcheck `/health`.
Публичная ссылка: <https://calendar-production-69be4d50.up.railway.app>. Данные хранятся в памяти
процесса, поэтому перезапуск контейнера на Railway сбрасывает встречи и брони.

### Релизы

Релизы готовятся автоматически через `release-please` (`.github/workflows/release-please.yml`,
`release-please-config.json`, `.release-please-manifest.json`) по Conventional Commits при пуше в `main`.
Workflow создаёт release PR с обновлённой версией в `version.txt` и `CHANGELOG.md`; после его merge создаётся GitHub Release.
Чтобы workflow мог открывать PR, в настройках репозитория должно быть разрешено создание PR через
`GITHUB_TOKEN` (Settings → Actions → General → Workflow permissions).

### Агент OpenCode в GitHub Actions

Каждое задание ставит Node 24 через `actions/setup-node`, закреплённый `@opencode/cli@2.5.1` и глобальные скиллы
`mattpocock/skills` в `~/.agents/skills`, затем запускает модель `opencode/deepseek-v4.1-flash` командой
`opencode run --standalone --auto --archived --format json`. `opencode.yml` работает только для владельца
репозитория.

| Воркфлоу | Событие | Назначение | Где смотреть результат |
| --- | --- | --- | --- |
| `opencode.yml` | `issue_comment`, `pull_request_review_comment` с командой `/oc` или `/opencode` | Отвечает на комментарий, правит ветку PR или создаёт новый PR | Комментарий в issue/PR, вкладка Actions |
| `opencode-triage.yml` | `issues` (`opened`) | Разбирает новое issue доверенного автора по скиллу `triage`: категория, следующий шаг, вопросы и связанные issue | Комментарий в issue, вкладка Actions |
| `opencode-review.yml` | `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`) | Проверяет diff и CI по критериям из `REVIEW.md`, публикует ревью без правки кода | Комментарий в PR, вкладка Actions |
| `opencode-audit.yml` | `schedule` (`17 9 * * 1`) и `workflow_dispatch` | Ищет TODO, FIXME и HACK и проверяет данные приложения по `APP_URL` | Issue аудита #13, summary и лог запуска, вкладка Actions |

`opencode-triage.yml` запускается на `issues` (`opened`) только для доверенных авторов
(`author_association`: `OWNER`, `MEMBER`, `COLLABORATOR`, кроме ботов). Issue с меткой `ready-for-agent` —
тикеты, подготовленные скиллами, — пропускаются. В запросе `opencode run` явно указан скилл `triage`;
задание ограничено 10 минутами, шаг запуска — 7 минутами, команда — 360 секундами. Общая группа
`concurrency: opencode-triage` с `cancel-in-progress: false` допускает не более одного одновременного
разбора, остальные запуски ждут в очереди. Результат публикуется комментарием через `GITHUB_TOKEN`.

`opencode-review.yml` запускает модель не более трёх раз на один PR: перед установкой OpenCode
отдельный шаг учитывает прошлые запуски этого workflow для PR, в которых реально вызывалась модель
(пропущенные и отменённые запуски не считаются), и пропускает ревью при достижении предела, выводя
причину, head SHA и ссылку на лог в summary. Права задания ограничены чтением кода, Actions,
checks и statuses и записью комментариев в issues и PR.

`opencode-audit.yml` запускается по расписанию `17 9 * * 1` (каждый понедельник в 09:17 UTC) и вручную
через `workflow_dispatch`. Job ограничен 15 минутами (установка OpenCode и skills — по 2 минуты, сбор отчёта — 2 минуты,
запуск OpenCode — 7 минут), права ограничены `contents: read`, `issues: write`, `pull-requests: write`,
а `concurrency: opencode-audit` с `cancel-in-progress: false` не допускает параллельных запусков. Адрес приложения
берётся из переменной репозитория `APP_URL` (Settings → Secrets and variables → Actions → Variables): шаг
`Collect app report` запрашивает `GET $APP_URL/health` и `GET $APP_URL/meeting-types`, сохраняет отчёт в
`$RUNNER_TEMP/app-report.md`, выводит его в лог шага и в summary запуска. Агент проверяет TODO/FIXME/HACK в коде
и данные приложения, затем записывает результат, включая отсутствие находок, в переиспользуемый issue-журнал
[#13](https://github.com/mmaslova/ai-for-developers-project-387/issues/13) и возвращает краткий отчёт в summary.
Пример успешного ручного прогона:
[50841581900](https://github.com/mmaslova/ai-for-developers-project-387/actions/runs/50841581900).

Для работы нужны секреты `OPENCODE_API_KEY` и `AGENT_GITHUB_TOKEN`. Комментарии и issue публикуются через
`GITHUB_TOKEN`, а ветки и PR отправляются токеном `AGENT_GITHUB_TOKEN`; коммиты подписываются как `opencode-agent`.

### Выводы о работе GitHub-агента

- Агент хорошо работает в рамках явной постановки. Триаж issue
  [#4](https://github.com/mmaslova/ai-for-developers-project-387/issues/4) сам предложил `needs-info`,
  потому что в обращении был только заголовок. После уточнений агент корректно прошёл цепочку
  `to-spec` → `to-tickets` → `implement-spec` → PR.
- Авторевью нашло реальный дефект. В PR [#11](https://github.com/mmaslova/ai-for-developers-project-387/pull/11)
  ревьюер обнаружил, что E2E-тест выбирает день без доступных слотов (проявляется вечером по Москве,
  когда у сегодняшнего дня слотов уже нет), и после исправления подтвердил, что дефектов не осталось.
- Лимит авторевью потребовал отдельной проверки: нужно было считать только реальные вызовы модели,
  а не все запуски workflow, и явно показывать отказ с причиной, head SHA и ссылкой на лог.
- В настройках пришлось увеличить тайм-аут, т.к. агент не успевал обработать запрос.

### Ограничения

- Данные хранятся в памяти процесса: перезапуск приложения сбрасывает записи.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml`
— не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой,
поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.

[project-386]: https://github.com/mmaslova/ai-for-developers-project-386
[spec-23]: https://github.com/mmaslova/ai-for-developers-project-386/issues/23
[spec-20]: https://github.com/mmaslova/ai-for-developers-project-386/issues/20
[decision-map]: https://github.com/mmaslova/ai-for-developers-project-386/issues/11
[source-decisions]: https://github.com/mmaslova/ai-for-developers-project-386/blob/main/docs/design/accepted-decisions.md
[source-adr]: https://github.com/mmaslova/ai-for-developers-project-386/tree/main/docs/adr
[source-glossary]: https://github.com/mmaslova/ai-for-developers-project-386/blob/main/GLOSSARY.md
