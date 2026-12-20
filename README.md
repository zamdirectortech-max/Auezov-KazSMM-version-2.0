# Auezov-KazSMM-version-2.0

Внутренняя редакция Auezov University. Сотрудники создают материалы на казахском, русском и английском, готовят варианты для площадок, согласовывают, планируют отправку и смотрят результаты. Система работает без платёжных планов.

## Возможности и структура

- app, components и lib — Next.js 15, React 19, TypeScript, Tailwind и локализация интерфейса. Основной язык — казахский. Кабинет открывается на /dashboard, управление на /admin.
- backend/app/api — маршруты FastAPI. identity.py и api/auth.py отвечают за подразделения, шесть ролей и серверные сессии. Пароли хранятся как bcrypt от SHA-256. При входе прежний scrypt-хеш обновляется.
- backend/app/editorial.py, studio_models.py — согласование, задания, кампании, версии, брендбук и уведомления. SQLAlchemy и Alembic поддерживают SQLite и PostgreSQL.
- backend/app/delivery.py, services и worker.py — очередь на базе SQL, отдельные задания и результаты по каждой площадке. Redis входит в Compose как резервный сервис.
- backend/app/api/assistant.py и media.py — модели AI, экспорт Excel, файлы, Pillow и FFmpeg. Доступны локальная папка и S3.
- tests и backend/tests — тесты формул, интерфейса, API и сценариев.

## Запуск в Windows

Понадобятся Node.js 24, pnpm 10, Python 3.12 и браузер. На подготовленном компьютере в каталоге проекта выполните одну команду.

~~~powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-qadam.ps1
~~~

На чистой машине перед первым запуском установите зависимости.

~~~powershell
pnpm install --frozen-lockfile
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
~~~

Скрипт создаёт backend/.env с ключами, применяет миграции, запускает API, worker и Next.js. Сайт http://localhost:3100, API http://localhost:8100/docs. База по умолчанию backend/auezov_kazsmm.db. Локальные настройки находятся в backend/.env, для Next.js задайте NEXT_PUBLIC_API_URL=http://localhost:8100 в .env.local. Не копируйте пустой DATABASE_URL. Для ручного запуска из backend используйте python -m app.migrate, python -m uvicorn app.main:app --port 8100 --no-access-log и в отдельном терминале python -m app.worker. Установите FRONTEND_URL=http://localhost:3100. Для production-сборки клиента выполните pnpm build и pnpm start -p 3100 при остановленном dev-сервере.

## Первый вход

Публичная регистрация отключена. Действующий владелец создаёт сотрудников в админ-панели. Для новой закрытой инсталляции сначала создайте владельца на изолированном стенде через API /auth/register с ALLOW_REGISTRATION=1 при пустом ADMIN_EMAILS. Затем отключите регистрацию, добавьте подтверждённый адрес в ADMIN_EMAILS и перезапустите API. Проверьте почту и права до открытия доступа извне.

На отдельной пустой базе разработки выполните из backend команду python -m app.seed. Она создаёт демонстрационные подразделения, материалы, задачи и пользователей с адресами superadmin, smm.admin, head, manager, author, analyst на домене @auezov.edu.kz. Новые пароли выводятся однократно в локальный терминал, либо задаются переменной SEED_PASSWORD. Для демонстрации выберите подразделение Медиа · Demo. У него Instagram и Telegram подключены в режиме MOCK. Другие площадки без ключей переходят в WAITING.

## Docker

~~~shell
python setup_env.py
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
~~~

API применяет миграции при запуске. Для демонстрации на отдельном стенде используйте docker compose exec api python -m app.seed. Настройка PostgreSQL, MinIO, HTTPS, резервные копии, восстановление и диагностика описаны в [инструкции развёртывания](docs/DEPLOYMENT.md).

## Внешние сервисы

AI_PROVIDER=mock выводит помеченный пример на основе введённых данных. Для подключения выберите модель в /admin/ai и задайте ключ. Для нестандартных URL настройте AI_ALLOWED_URLS на сервере. Настройки медиа, FFmpeg, ключей и AI описаны в [MEDIA_AI](docs/MEDIA_AI.md).

Для Meta нужны META_APP_ID и META_APP_SECRET, для Google — GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET, для TikTok — TIKTOK_CLIENT_KEY и TIKTOK_CLIENT_SECRET, для LinkedIn — LINKEDIN_CLIENT_ID и LINKEDIN_CLIENT_SECRET. Токен бота Telegram и канал вводятся в форме подключения. Требования к аккаунтам и callback, ограничения TikTok, YouTube, Instagram, Facebook и LinkedIn перечислены в [SOCIAL_INTEGRATIONS](docs/SOCIAL_INTEGRATIONS.md). Откройте карточку и проверьте результат каждой отправки. Внешние метрики ограничены доступными счётчиками Instagram и YouTube. Экспорт PDF выполняется из печати браузера.

## Проверки

~~~powershell
pnpm typecheck
pnpm lint
node --test tests/metrics.test.mjs
node --test tests/site.test.mjs
Set-Location backend
$env:DATABASE_URL='sqlite+aiosqlite:///:memory:'
..\.venv\Scripts\python -m unittest discover -s tests
~~~

Тест site.test.mjs ожидает запущенный сайт. Для сценария в Chrome освободите порты 3100 и 8100, соберите фронтенд с NEXT_PUBLIC_API_URL=http://localhost:8100, установите Playwright командой npm install --prefix .tools playwright, затем из корня проекта выполните следующие команды. Тест запускает временные сервисы, загружает PNG и выполняет согласование с тестовыми отправками.

~~~powershell
$env:NODE_PATH=(Resolve-Path .tools/node_modules).Path
$env:CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
.\.venv\Scripts\python.exe tests/run-e2e.py
~~~

При ошибках входа проверьте адрес FRONTEND_URL и доступность API. Если отправка задержалась, проверьте backend/worker.log и настройки выбранной сети. Секреты, загруженные файлы и базы исключены из Git.

[Для редакции](docs/USER_GUIDE.md) · [Архитектура](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Безопасность](docs/SECURITY.md)
