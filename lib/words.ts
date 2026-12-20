import type { Locale } from "./i18n";
const rows = `notFound|Бет табылмады|Страница не найдена|Page not found
ai|AI провайдері|Провайдер AI|AI provider
smtp|SMTP бапталмаған|Почтовый сервер не настроен|Email service is not configured
resetFilters|Сүзгілерді тазалау|Сбросить фильтры|Clear filters
brandRules|Стиль, атау, түстер, қаріптер және хэштегтер|Правила стиля, названия, цвета, шрифты и хэштеги|Style, naming, colours, fonts and hashtags
system|Жүйе баптаулары|Системные настройки|System settings
size|Файл өлшемінің шегі|Максимальный размер файла|Maximum file size
expiry|Токеннің мерзімі аяқталады|Истекает срок токена|Token expires soon
home|Басты бет|Главная|Overview
posts|Жарияланымдар|Публикации|Posts
create|Жарияланым жасау|Создать публикацию|Create post
calendar|Контент күнтізбесі|Контент-календарь|Calendar
task|Тапсырмалар|Задания|Tasks
library|Медиатека|Медиатека|Media
campaign|Науқандар|Кампании|Campaigns
analytics|Талдау|Аналитика|Analytics
reports|Есептер|Отчёты|Reports
template|Үлгілер|Шаблоны|Templates
brand|Брендбук|Брендбук|Brand guidelines
accounts|Әлеуметтік желілер|Социальные сети|Social accounts
notifications|Хабарламалар|Уведомления|Notifications
admin|Әкімшілік|Администрирование|Administration
settings|Баптаулар|Настройки|Settings
profile|Профиль|Профиль|Profile
login|Кіру|Войти|Sign in
password|Құпиясөз|Пароль|Password
forgot|Құпиясөзді қалпына келтіру|Восстановить пароль|Recover password
reset|Жаңа құпиясөз|Новый пароль|New password
verify|Поштаны растау|Подтвердить почту|Verify email
sent|Поштаңызды тексеріңіз|Проверьте почту|Check your email
logout|Шығу|Выйти|Sign out
sign|Университет қызметкерлеріне кіру|Вход для сотрудников университета|University staff sign-in
intro|Жаңалықтарды дайындаңыз, әріптестермен келісіңіз және әлеуметтік желілерде жариялаңыз.|Готовьте новости, согласовывайте материалы с коллегами и публикуйте их в социальных сетях.|Prepare stories, review with colleagues and publish across social networks.
search|Іздеу|Поиск|Search
users|Қызметкерлер|Сотрудники|Staff
departments|Бөлімшелер|Подразделения|Departments
roles|Рөлдер|Роли|Roles
workflow|Келісу реті|Маршрут согласования|Approval order
audit|Әрекеттер журналы|Журнал действий|Activity log
queue|Кезек|Очередь|Delivery queue
category|Санат|Категория|Category
title|Атауы|Заголовок|Title
body|Мәтін|Текст|Text
save|Сақтау|Сохранить|Save
saved|Сақталды|Сохранено|Saved
edit|Өзгерту|Редактировать|Edit
remove|Жою|Удалить|Delete
confirm|Әрекетті растайсыз ба?|Подтвердить действие?|Confirm action?
all|Барлығы|Все|All
empty|Деректер жоқ|Пока нет данных|No data yet
error|Әрекет орындалмады. Деректерді тексеріңіз.|Операция не выполнена. Проверьте данные.|Operation failed. Check the form.
forbidden|Рұқсат жоқ|Доступ запрещён|Access denied
missingFields|Міндетті өрістерді тексеріңіз|Проверьте обязательные поля, текст и выбранные сети|Check required fields, text and networks
stale|Материал өзгерді. Бетті жаңартыңыз.|Материал изменился. Обновите страницу.|Post changed. Reload the page.
needComment|Пікір қалдырыңыз|Укажите причину|Enter a reason
DRAFT|Жоба|Черновик|Draft
REVIEW|Тексеруде|На согласовании|In review
CHANGES|Түзету қажет|На доработке|Changes needed
APPROVED|Мақұлданды|Согласовано|Approved
REJECTED|Қабылданбады|Отклонено|Rejected
SCHEDULED|Жоспарланды|Запланировано|Scheduled
WAITING|Қосылуды күтуде|Ожидает подключения|Waiting for connection
PUBLISHING|Жариялануда|Публикуется|Publishing
PUBLISHED|Жарияланды|Опубликовано|Published
PARTIAL|Ішінара жарияланды|Частично опубликовано|Partially published
FAILED|Қате|Ошибка публикации|Failed
CANCELLED|Бас тартылды|Отменено|Cancelled
ARCHIVED|Мұрағат|Архив|Archived
MOCK|Сынақ · жарияланбады|Тест · без отправки|Test · not sent
ADMIN|Бас SMM әкімшісі|Главный SMM-администратор|SMM administrator
SUPER_ADMIN|Суперәкімші|Суперадминистратор|Super administrator
AUTHOR|Автор|Автор|Author
MANAGER|SMM менеджері|SMM-менеджер|SMM manager
HEAD|Бөлімше басшысы|Руководитель подразделения|Department head
ANALYST|Талдаушы|Аналитик|Analyst
submit|Келісуге жіберу|На согласование|Submit for review
approve|Мақұлдау|Согласовать|Approve
reject|Қабылдамау|Отклонить|Reject
return|Түзетуге жіберу|На доработку|Request changes
comment|Пікір|Комментарий|Comment
assign|Тағайындау|Назначить|Assign
schedule|Жоспарлау|Запланировать|Schedule
publish|Қазір жариялау|Опубликовать сейчас|Publish now
archive|Мұрағатқа|В архив|Archive
cancel|Бас тарту|Отменить|Cancel
retry|Қайталау|Повторить|Retry
versions|Нұсқалар тарихы|История версий|Version history
compare|Салыстыру|Сравнить|Compare
language|Тіл|Язык|Language
translations|Аудармалар|Переводы|Translations
variants|Желілерге арналған нұсқалар|Версии для соцсетей|Network versions
topic|Тақырып|Тема|Topic
goal|Мақсат|Цель|Objective
audience|Аудитория|Аудитория|Audience
tags|Хэштегтер|Хэштеги|Hashtags
mentions|Атап өту|Упоминания|Mentions
link|Сілтеме|Ссылка|Link
location|Орын|Место|Location
event|Іс-шара|Событие|Event
zone|Уақыт белдеуі|Часовой пояс|Time zone
assignee|Жауапты|Ответственный|Assignee
reviewer|Келісуші|Согласующий|Reviewer
note|Ішкі пікір|Внутренний комментарий|Internal note
details|Толығырақ|Подробности|Details
preview|Алдын ала қарау|Предпросмотр|Preview
news|Жаңалықтар|Новости|News
education|Білім|Образование|Education
science|Ғылым|Наука|Science
student|Студенттік өмір|Студенческая жизнь|Student life
international|Халықаралық байланыстар|Международное сотрудничество|International
achievement|Жетістіктер|Достижения|Achievements
announcement|Хабарландыру|Объявление|Announcement
admission|Қабылдау|Поступление|Admissions
sport|Спорт|Спорт|Sports
culture|Мәдениет|Культура|Culture
interview|Сұхбат|Интервью|Interview
greetings|Құттықтау|Поздравление|Greetings
urgent|Шұғыл ақпарат|Срочная информация|Urgent
other|Басқа|Другое|Other
status|Күйі|Статус|Status
new|Жаңа|Новое|New
active|Жұмыста|В работе|In progress
done|Аяқталды|Выполнено|Done
overdue|Мерзімі өтті|Просрочено|Overdue
deadline|Мерзім|Срок|Due date
priority|Басымдық|Приоритет|Priority
high|Жоғары|Высокий|High
low|Төмен|Низкий|Low
normal|Орташа|Средний|Normal
month|Ай|Месяц|Month
week|Апта|Неделя|Week
day|Күн|День|Day
list|Тізім|Список|List
conflict|Осы уақытта басқа жарияланым бар. Жалғастыру керек пе?|На это время уже назначена публикация. Продолжить?|Another post is scheduled at this time. Continue?
from|Басталуы|Начало|From
to|Аяқталуы|Конец|To
recent|Соңғы жарияланымдар|Последние публикации|Recent posts
upcoming|Жоспарда|Ближайшие публикации|Upcoming posts
read|Оқылды деп белгілеу|Отметить прочитанными|Mark all read
views|Қаралымдар|Просмотры|Views
reach|Қамту|Охват|Reach
likes|Ұнатулар|Лайки|Likes
comments|Пікірлер|Комментарии|Comments
shares|Бөлісулер|Репосты|Shares
clicks|Басулар|Клики|Clicks
saves|Сақтаулар|Сохранения|Saves
followers|Жазылушылар өсімі|Прирост подписчиков|Follower growth
engagement|Белсенділік|Вовлечённость|Engagement
account|Аккаунт|Аккаунт|Account
mock|Сынақ режимі|Тестовый режим|Test mode
disconnect|Ажырату|Отключить|Disconnect
check|Тексеру|Проверить|Check
live|Қосу|Подключить|Connect
CONNECTED|Қосылған|Подключено|Connected
EXPIRED|Мерзімі аяқталды|Срок истёк|Expired
name|Аты-жөні|Имя|Name
kind|Түрі|Тип|Type
block|Бұғаттау|Блокировать|Block
enable|Қалпына келтіру|Разблокировать|Enable
filters|Сүзгілер|Фильтры|Filters
menu|Мәзір|Меню|Menu
theme|Тақырыпты өзгерту|Сменить тему|Toggle theme
next|Келесі|Далее|Next
back|Артқа|Назад|Back
metrics|Желіден алынған статистика|Статистика из соцсетей|Network statistics
invalid|Пошта немесе құпиясөз қате|Проверьте email и пароль|Check your email and password
review|Тексеруде|На проверке|Review
cancelled|Бас тартылды|Отменено|Cancelled
delete|Жою|Удалить|Delete
demo|Демонстрациялық деректер|Демонстрационные данные|Demo data`;
const dictionary = new Map(
  rows.split("\n").map((row) => {
    const [id, ...values] = row.split("|");
    return [id, values];
  }),
);
export const translate = (language: Locale) => (id: string) =>
  dictionary.get(id)?.[{ kk: 0, ru: 1, en: 2 }[language]] ?? id;

