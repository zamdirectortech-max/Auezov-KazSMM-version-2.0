export const locales = ["kk", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const localeNames: Record<Locale, string> = { kk: "ҚАЗ", ru: "РУС", en: "ENG" };
type Messages = Record<string, string>;

export const messages: Record<Locale, Messages> = {
  en: {},
  ru: {
    "Dashboard": "Главная", "Create Content": "Создать контент", "Media Library": "Медиатека", "Social Accounts": "Социальные аккаунты", "Analytics": "Аналитика", "AI Assistant": "AI-ассистент", "Team": "Команда", "Settings": "Настройки", "Integrations": "Интеграции", "Admin APIs": "API администратора",
    "Create new content": "Создать контент", "Agency workspace": "Рабочее пространство агентства", "Client A / Kazakhstan market": "Клиент A / рынок Казахстана", "Owner": "Владелец",
    "Workflow": "Как это работает", "Platform": "Платформа", "Login": "Войти", "Start free": "Начать бесплатно", "Try for free": "Попробовать бесплатно", "View dashboard": "Открыть демо", "AI-powered social media management": "AI-платформа для управления соцсетями", "Create once. Publish everywhere.": "Создавайте один раз. Публикуйте везде.", "Create content once. Auezov KazSMM adapts it for every social platform and keeps planning, publishing and analytics in one clear workspace.": "Создавайте контент один раз. Auezov KazSMM адаптирует его для каждой социальной платформы и объединяет планирование, публикацию и аналитику в одном кабинете.",
    "Plan": "Планируйте", "Create": "Создавайте", "Publish": "Публикуйте", "Analyze": "Анализируйте", "One operating system for your social media": "Единая система для ваших социальных сетей", "From first idea to measurable result": "От первой идеи до измеримого результата", "Upload": "Загрузка", "AI create": "AI-создание", "Adapt": "Адаптация", "Schedule": "Планирование", "One source": "Один источник", "AI adapts": "AI адаптирует", "Learn faster": "Быстрые выводы", "Text, photos, videos and ideas enter one creation flow.": "Тексты, фото, видео и идеи собраны в едином процессе.", "Platform presets create native captions, scripts, tags and calls to action.": "Пресеты платформ создают подходящие подписи, сценарии, теги и призывы к действию.", "Analytics shows what works and what to improve next.": "Аналитика показывает, что работает и что улучшить дальше.",
    "Today": "Сегодня", "AI command center for your content": "Центр управления вашим контентом", "Review drafts and manage every client workspace from one screen.": "Проверяйте черновики и управляйте всеми клиентскими пространствами с одного экрана.", "Client workspaces": "Клиентские пространства", "Text": "Текст", "Photo": "Фото", "Video": "Видео", "AI Generate": "Создать с AI", "News / Idea": "Новость / идея", "posts": "публикаций", "Scheduled posts": "Запланировано", "Published": "Опубликовано", "Drafts": "Черновики", "AI generations": "AI-генерации", "Connected accounts": "Подключено аккаунтов",
    "Settings · Integrations": "Настройки · Интеграции", "Social platform connections": "Подключения социальных платформ", "Connect multiple accounts, test access and see exact connection states. Tokens and application secrets never appear in this interface.": "Подключайте несколько аккаунтов, проверяйте доступ и смотрите точные статусы. Токены и секреты приложений никогда не отображаются в интерфейсе.",
    "Admin · API Integrations": "Администратор · API-интеграции", "Integration control center": "Центр управления интеграциями", "Configure each provider independently across development, staging and production. No platform is marked connected until a real API check succeeds.": "Настраивайте каждого провайдера отдельно для разработки, staging и production. Платформа не считается подключенной до успешной реальной проверки API.", "API Logs": "Журнал API", "API Health": "Состояние API", "Error Center": "Центр ошибок",
    "API status": "Статус API", "OAuth status": "Статус OAuth", "Last success": "Последний успех", "Errors": "Ошибки", "Not tested": "Не проверено", "Not connected": "Не подключено", "Never": "Никогда", "Connect": "Подключить", "Disconnect": "Отключить", "Test": "Проверить", "Configure": "Настроить", "View logs": "Открыть журнал", "Official documentation": "Официальная документация", "OAuth required": "Требуется OAuth", "OAuth not required": "OAuth не требуется", "configuration · Development": "конфигурация · Разработка", "Client Secret": "Секрет клиента", "API version": "Версия API", "Scopes": "Разрешения", "Stored encrypted · never displayed": "Хранится зашифрованным · не отображается", "Secrets are sent directly to the backend and are never returned by the API.": "Секреты отправляются прямо на backend и никогда не возвращаются API.", "Save securely": "Сохранить безопасно", "Validate credentials": "Проверить credentials",
    "Security, localization and workspace controls": "Безопасность, язык и рабочее пространство", "JWT auth, OAuth providers, audit logs, rate limits and locale preferences belong here.": "Управляйте авторизацией, OAuth, аудитом, лимитами и языком интерфейса.", "Interface language": "Язык интерфейса", "Language changes apply instantly and are saved on this device.": "Язык меняется сразу и сохраняется на этом устройстве.",
    "Welcome back": "С возвращением", "Login to Auezov KazSMM": "Вход в Auezov KazSMM", "Password": "Пароль", "No account?": "Нет аккаунта?", "Register": "Зарегистрироваться", "Create your workspace": "Создайте рабочее пространство", "Name": "Имя", "Create account": "Создать аккаунт", "Already have an account?": "Уже есть аккаунт?"
  },
  kk: {
    "Dashboard": "Басты бет", "Create Content": "Контент жасау", "Media Library": "Медиатека", "Social Accounts": "Әлеуметтік аккаунттар", "Analytics": "Аналитика", "AI Assistant": "AI-көмекші", "Team": "Команда", "Settings": "Баптаулар", "Integrations": "Интеграциялар", "Admin APIs": "Әкімші API",
    "Create new content": "Контент жасау", "Agency workspace": "Агенттік кеңістігі", "Client A / Kazakhstan market": "Клиент A / Қазақстан нарығы", "Owner": "Иесі",
    "Workflow": "Жұмыс барысы", "Platform": "Платформа", "Login": "Кіру", "Start free": "Тегін бастау", "Try for free": "Тегін байқап көру", "View dashboard": "Демоны ашу", "AI-powered social media management": "Әлеуметтік желілерді басқаруға арналған AI-платформа", "Create once. Publish everywhere.": "Бір рет жасаңыз. Барлық жерде жариялаңыз.", "Create content once. Auezov KazSMM adapts it for every social platform and keeps planning, publishing and analytics in one clear workspace.": "Контентті бір рет жасаңыз. Auezov KazSMM оны әр әлеуметтік платформаға бейімдеп, жоспарлау, жариялау және аналитиканы бір кеңістікке біріктіреді.",
    "Plan": "Жоспарлаңыз", "Create": "Жасаңыз", "Publish": "Жариялаңыз", "Analyze": "Талдаңыз", "One operating system for your social media": "Әлеуметтік желілерге арналған бірыңғай жүйе", "From first idea to measurable result": "Алғашқы идеядан өлшенетін нәтижеге дейін", "Upload": "Жүктеу", "AI create": "AI жасау", "Adapt": "Бейімдеу", "Schedule": "Жоспарлау", "One source": "Бір дереккөз", "AI adapts": "AI бейімдейді", "Learn faster": "Жылдам қорытынды", "Text, photos, videos and ideas enter one creation flow.": "Мәтін, фото, видео және идеялар бір үдеріске біріктірілген.", "Platform presets create native captions, scripts, tags and calls to action.": "Платформа пресеттері лайықты мәтін, сценарий, тег және әрекетке шақыру жасайды.", "Analytics shows what works and what to improve next.": "Аналитика ненің жұмыс істейтінін және нені жақсарту керегін көрсетеді.",
    "Today": "Бүгін", "AI command center for your content": "Контентті басқару орталығы", "Review drafts and manage every client workspace from one screen.": "Нобайларды тексеріп, барлық клиент кеңістігін бір экраннан басқарыңыз.", "Client workspaces": "Клиент кеңістіктері", "Text": "Мәтін", "Photo": "Фото", "Video": "Видео", "AI Generate": "AI арқылы жасау", "News / Idea": "Жаңалық / идея", "posts": "жарияланым", "Scheduled posts": "Жоспарланған", "Published": "Жарияланған", "Drafts": "Нобайлар", "AI generations": "AI генерациялар", "Connected accounts": "Қосылған аккаунттар",
    "Settings · Integrations": "Баптаулар · Интеграциялар", "Social platform connections": "Әлеуметтік платформаларды қосу", "Connect multiple accounts, test access and see exact connection states. Tokens and application secrets never appear in this interface.": "Бірнеше аккаунтты қосып, қолжетімділікті тексеріңіз және нақты күйін көріңіз. Токендер мен құпиялар интерфейсте көрсетілмейді.",
    "Admin · API Integrations": "Әкімші · API интеграциялар", "Integration control center": "Интеграцияларды басқару орталығы", "Configure each provider independently across development, staging and production. No platform is marked connected until a real API check succeeds.": "Әр провайдерді әзірлеу, staging және production орталары үшін бөлек баптаңыз. Нақты API тексеруі сәтті өтпейінше платформа қосылған болып саналмайды.", "API Logs": "API журналы", "API Health": "API күйі", "Error Center": "Қателер орталығы",
    "API status": "API күйі", "OAuth status": "OAuth күйі", "Last success": "Соңғы сәтті сұрау", "Errors": "Қателер", "Not tested": "Тексерілмеген", "Not connected": "Қосылмаған", "Never": "Ешқашан", "Connect": "Қосу", "Disconnect": "Ажырату", "Test": "Тексеру", "Configure": "Баптау", "View logs": "Журналды ашу", "Official documentation": "Ресми құжаттама", "OAuth required": "OAuth қажет", "OAuth not required": "OAuth қажет емес", "configuration · Development": "конфигурация · Әзірлеу", "Client Secret": "Клиент құпиясы", "API version": "API нұсқасы", "Scopes": "Рұқсаттар", "Stored encrypted · never displayed": "Шифрланып сақталады · көрсетілмейді", "Secrets are sent directly to the backend and are never returned by the API.": "Құпиялар тікелей backend-ке жіберіледі және API арқылы қайтарылмайды.", "Save securely": "Қауіпсіз сақтау", "Validate credentials": "Деректерді тексеру",
    "Security, localization and workspace controls": "Қауіпсіздік, тіл және жұмыс кеңістігі", "JWT auth, OAuth providers, audit logs, rate limits and locale preferences belong here.": "Авторизацияны, OAuth, аудитті, лимиттерді және интерфейс тілін басқарыңыз.", "Interface language": "Интерфейс тілі", "Language changes apply instantly and are saved on this device.": "Тіл бірден өзгереді және осы құрылғыда сақталады.",
    "Welcome back": "Қайта қош келдіңіз", "Login to Auezov KazSMM": "Auezov KazSMM жүйесіне кіру", "Password": "Құпиясөз", "No account?": "Аккаунт жоқ па?", "Register": "Тіркелу", "Create your workspace": "Жұмыс кеңістігін жасаңыз", "Name": "Аты", "Create account": "Аккаунт жасау", "Already have an account?": "Аккаунтыңыз бар ма?"
  }
};

Object.assign(messages.ru, { "Connected":"Подключено", "Integration coming soon":"Интеграция готовится", "Reconnect":"Переподключить", "Upload":"Загрузить", "Generate":"Сгенерировать", "Choose":"Выбрать", "Month":"Месяц", "Week":"Неделя", "Day":"День", "Generate 30-day content plan":"Создать контент-план на 30 дней", "Upload photo or video":"Загрузить фото или видео", "Generate platform variants":"Создать варианты для платформ", "AI suggestions":"Рекомендации AI", "Search media":"Поиск медиа" });
Object.assign(messages.kk, { "Connected":"Қосылған", "Integration coming soon":"Интеграция дайындалуда", "Reconnect":"Қайта қосу", "Upload":"Жүктеу", "Generate":"Жасау", "Choose":"Таңдау", "Month":"Ай", "Week":"Апта", "Day":"Күн", "Generate 30-day content plan":"30 күндік контент-жоспар жасау", "Upload photo or video":"Фото немесе видео жүктеу", "Generate platform variants":"Платформа нұсқаларын жасау", "AI suggestions":"AI ұсыныстары", "Search media":"Медианы іздеу" });

Object.assign(messages.ru, {
  "Upload photo": "Загрузить фото",
  "One editor for text, images, video and AI adaptation": "Единый редактор для текста, изображений, видео и AI-адаптации",
  "Upload your material, choose the audience, language and style. AI will prepare content for every platform.": "Загрузите материал, выберите аудиторию, язык и стиль. AI подготовит контент для каждой платформы.",
  "Russian": "Русский", "Kazakh": "Казахский", "English": "Английский",
  "Small business": "Малый бизнес", "Agency": "Агентство", "Enterprise": "Крупный бизнес",
  "Professional": "Профессиональный", "Friendly": "Дружелюбный", "Sales": "Продающий", "News": "Новостной", "Educational": "Образовательный", "Luxury": "Премиальный", "Casual": "Неформальный", "Viral": "Вирусный", "Official": "Официальный", "Minimal": "Лаконичный",
  "Write an idea, facts or a draft post...": "Напишите идею, факты или черновик поста...",
  "AI will preserve the facts and prepare a ready-to-use post description.": "AI сохранит факты и подготовит готовое описание поста.",
  "Generate description": "Сгенерировать описание", "AI is generating...": "AI генерирует...",
  "Based on an image, AI can create an Instagram post, Story, TikTok script, Telegram post, advertisement, product description, announcement or promotion.": "На основе изображения AI может создать пост для Instagram, Story, сценарий TikTok, пост для Telegram, рекламный текст, описание продукта, объявление или промоакцию.",
  "Ready post description": "Готовое описание поста", "Copy": "Копировать", "Copied": "Скопировано", "You can edit the text before publishing.": "Текст можно отредактировать перед публикацией.",
  "Could not generate the text.": "Не удалось сгенерировать текст.", "Enter an idea or source text.": "Введите идею или исходный текст.", "The text must not exceed 5000 characters.": "Текст не должен превышать 5000 символов.", "The AI service returned an empty response.": "AI-сервис вернул пустой ответ.", "The AI service did not respond within 60 seconds.": "AI-сервис не ответил за 60 секунд.", "Could not connect to the AI service.": "Не удалось подключиться к AI-сервису."
});

Object.assign(messages.kk, {
  "Upload photo": "Фото жүктеу",
  "One editor for text, images, video and AI adaptation": "Мәтін, сурет, видео және AI бейімдеуге арналған бірыңғай редактор",
  "Upload your material, choose the audience, language and style. AI will prepare content for every platform.": "Материалды жүктеп, аудиторияны, тілді және стильді таңдаңыз. AI әр платформаға арналған контент дайындайды.",
  "Russian": "Орысша", "Kazakh": "Қазақша", "English": "Ағылшынша",
  "Small business": "Шағын бизнес", "Agency": "Агенттік", "Enterprise": "Ірі бизнес",
  "Professional": "Кәсіби", "Friendly": "Достық", "Sales": "Сатылымдық", "News": "Жаңалық", "Educational": "Танымдық", "Luxury": "Премиум", "Casual": "Еркін", "Viral": "Вирустық", "Official": "Ресми", "Minimal": "Ықшам",
  "Write an idea, facts or a draft post...": "Идеяны, деректерді немесе пост нобайын жазыңыз...",
  "AI will preserve the facts and prepare a ready-to-use post description.": "AI деректерді сақтап, жариялауға дайын пост мәтінін әзірлейді.",
  "Generate description": "Сипаттаманы жасау", "AI is generating...": "AI мәтін жасап жатыр...",
  "Based on an image, AI can create an Instagram post, Story, TikTok script, Telegram post, advertisement, product description, announcement or promotion.": "Сурет негізінде AI Instagram жазбасын, Story, TikTok сценарийін, Telegram жазбасын, жарнамалық мәтінді, өнім сипаттамасын, хабарландыруды немесе промоакцияны жасай алады.",
  "Ready post description": "Дайын пост сипаттамасы", "Copy": "Көшіру", "Copied": "Көшірілді", "You can edit the text before publishing.": "Мәтінді жарияламас бұрын өңдеуге болады.",
  "Could not generate the text.": "Мәтінді жасау мүмкін болмады.", "Enter an idea or source text.": "Идеяны немесе бастапқы мәтінді енгізіңіз.", "The text must not exceed 5000 characters.": "Мәтін 5000 таңбадан аспауы керек.", "The AI service returned an empty response.": "AI сервисі бос жауап қайтарды.", "The AI service did not respond within 60 seconds.": "AI сервисі 60 секунд ішінде жауап бермеді.", "Could not connect to the AI service.": "AI сервисіне қосылу мүмкін болмады."
});

Object.assign(messages.ru, {
  "Sign in with Google": "Войти через Google",
  "Continue with Google": "Продолжить с Google",
  "or with email": "или по email"
});

Object.assign(messages.kk, {
  "Sign in with Google": "Google арқылы кіру",
  "Continue with Google": "Google арқылы жалғастыру",
  "or with email": "немесе email арқылы"
});

Object.assign(messages.ru, {
  "Photo editor": "Фоторедактор", "PHOTO EDITOR": "ФОТОРЕДАКТОР", "Edit photo": "Редактировать фото", "Close": "Закрыть", "Photo preview": "Предпросмотр фото",
  "Rotate left": "Повернуть влево", "Rotate right": "Повернуть вправо", "Reset": "Сбросить", "Zoom": "Масштаб", "Brightness": "Яркость", "Contrast": "Контраст",
  "Cancel": "Отмена", "Saving...": "Сохранение...", "Add photo": "Добавить фото", "Choose an image file.": "Выберите файл изображения.", "The image must not exceed 10 MB.": "Размер изображения не должен превышать 10 МБ.", "Could not read the image.": "Не удалось прочитать изображение.",
  "Attached photo": "Прикреплённое фото", "Photo added": "Фото добавлено", "The edited photo will be attached to the post.": "Отредактированное фото будет прикреплено к посту.", "Remove photo": "Удалить фото",
  "Add logo":"Добавить логотип", "Logo":"Логотип", "Crop format":"Формат обрезки", "Original":"Оригинал", "Filter":"Фильтр", "No filter":"Без фильтра", "Warm":"Тёплый", "Cool":"Холодный", "Black and white":"Чёрно-белый", "Text on image":"Текст на изображении", "Enter text...":"Введите текст...", "Saturation":"Насыщенность", "Blur":"Размытие"
});

Object.assign(messages.kk, {
  "Photo editor": "Фоторедактор", "PHOTO EDITOR": "ФОТОРЕДАКТОР", "Edit photo": "Фотоны өңдеу", "Close": "Жабу", "Photo preview": "Фотоны алдын ала көру",
  "Rotate left": "Солға бұру", "Rotate right": "Оңға бұру", "Reset": "Қалпына келтіру", "Zoom": "Масштаб", "Brightness": "Жарықтық", "Contrast": "Контраст",
  "Cancel": "Бас тарту", "Saving...": "Сақталуда...", "Add photo": "Фото қосу", "Choose an image file.": "Сурет файлын таңдаңыз.", "The image must not exceed 10 MB.": "Сурет көлемі 10 МБ-тан аспауы керек.", "Could not read the image.": "Суретті оқу мүмкін болмады.",
  "Attached photo": "Тіркелген фото", "Photo added": "Фото қосылды", "The edited photo will be attached to the post.": "Өңделген фото постқа тіркеледі.", "Remove photo": "Фотоны жою",
  "Add logo":"Логотип қосу", "Logo":"Логотип", "Crop format":"Қию форматы", "Original":"Түпнұсқа", "Filter":"Сүзгі", "No filter":"Сүзгісіз", "Warm":"Жылы", "Cool":"Салқын", "Black and white":"Ақ-қара", "Text on image":"Суреттегі мәтін", "Enter text...":"Мәтінді енгізіңіз...", "Saturation":"Қанықтық", "Blur":"Бұлыңғырлық"
});
