# HTTP API

Интерактивная спецификация доступна на http://localhost:8100/docs, JSON на /openapi.json. Все пути ниже относительно /api/v1. Для клиента браузера установите credentials: include. Origin должен соответствовать FRONTEND_URL.

- POST /auth/login принимает email и password. GET /auth/me возвращает пользователя. POST /auth/refresh обновляет cookies. POST /auth/logout завершает сессию.
- GET /identity возвращает users и departments. POST /identity/users, PATCH /identity/users/{id}, POST /identity/departments и GET /identity/audit доступны владельцу.
- GET /studio возвращает posts, records, versions и events в пределах доступных подразделений.
- POST /studio/posts принимает action, department, для нового черновика data, для изменения id и revision из последнего ответа. Для submit заполните body и variants. Для return и reject нужен comment. Для schedule передайте due с UTC-смещением. Отсутствие due означает отправку сейчас после согласования. Для retry укажите platform. Устаревшая версия возвращает 409.
- POST /studio/records сохраняет task, campaign, template, category, brand, workflow. POST /studio/read отмечает прочитанными собственные события.
- GET и POST /media/assets работают с метаданными и содержимым multipart. GET /media/assets/{id}/file проверяет доступ перед чтением.
- POST /assistant создаёт предложение, PUT /assistant/config меняет настройки. POST /assistant/xlsx формирует файл отчёта.
- GET /connections?department=ID возвращает безопасные сведения о подключениях. POST /connections меняет состояние. GET /connections/oauth/{platform} запускает авторизацию.

Пример создания черновика в тестовом подразделении

~~~json
{"action":"save","department":"media","data":{"title":"Ғылыми форум","body":"Студенттер ғылыми жобаларын ұсынады.","variants":{"instagram":"","telegram":""},"translations":{"ru":"Студенты представляют научные проекты."}}}
~~~
