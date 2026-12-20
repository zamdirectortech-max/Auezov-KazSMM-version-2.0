import type { Locale } from "./i18n";

const words = {
  faculty:["Факультет","Факультет","Faculty"],
  school:["Жоғары мектеп","Высшая школа","Higher school"],
  chair:["Кафедра","Кафедра","Chair"],
  department:["Департамент","Департамент","Department"],
  office:["Басқарма","Управление","Office"],
  center:["Орталық","Центр","Centre"],
  institute:["Институт","Институт","Institute"],
  administration:["Әкімшілік бөлімше","Административное подразделение","Administrative unit"],
  university:["Университет","Университет","University"],
  unitName:["Бөлімше атауы","Название подразделения","Department name"],
  kind:["Бөлімше түрі","Тип подразделения","Unit type"],
  grant:["Бұғаттан шығару","Разблокировать","Unblock"],
  createUser:["Қызметкер қосу","Добавить сотрудника","Add staff member"],
  role:["Рөл","Роль","Role"],
  current:["Қазіргі құпиясөз","Текущий пароль","Current password"],
  verified:["Пошта расталды","Почта подтверждена","Email verified"],
  activeUser:["Белсенді","Активен","Active"],
  blocked:["Бұғатталған","Заблокирован","Blocked"],
  roleSUPER_ADMIN:["Жүйені, қызметкерлерді, бөлімшелерді және келісу тәртібін басқару.","Управляет системой, сотрудниками, подразделениями и порядком согласования.","Manages staff, departments, system settings and approval order."],
  roleADMIN:["Барлық бөлімшелердің жарияланымдарын бекіту және желілерді басқару.","Согласует материалы всех подразделений и управляет подключениями.","Approves posts across departments and manages social accounts."],
  roleHEAD:["Өз бөлімшесінің материалдарын келісу және жауапты адамды тағайындау.","Согласует материалы своего подразделения и назначает ответственного.","Reviews department submissions and assigns staff."],
  roleMANAGER:["Жарияланымдарды өңдеу, тексеру және жоспарлау.","Редактирует, проверяет и планирует публикации.","Edits, reviews and schedules posts."],
  roleAUTHOR:["Өз материалдарын дайындау және тексеруге жіберу.","Готовит свои материалы и отправляет их на проверку.","Drafts and submits own content for review."],
  roleANALYST:["Талдау және есептерді жүктеу.","Анализирует результаты и экспортирует отчёты.","Analyses results and exports reports."],
  "user.create":["Қызметкер қосылды","Добавлен сотрудник","Staff member added"],
  "user.update":["Қызметкер өзгертілді","Изменён профиль сотрудника","Staff updated"],
  "department.create":["Бөлімше қосылды","Создано подразделение","Department created"],
  "password.changed":["Құпиясөз өзгертілді","Пароль изменён","Password changed"],
  "login.failed":["Кіру сәтсіз аяқталды","Неудачная попытка входа","Sign-in failed"],
  emptyLog:["Жазба жоқ","Записей нет","No entries"],
  email:["Электрондық пошта","Электронная почта","Email"],
};
export function staffWords(locale:Locale, translate:(key:string)=>string) {
  const dictionary: Record<string,string[]> = words;
  return (key:string)=>dictionary[key]?.[{kk:0,ru:1,en:2}[locale]] ?? translate(key);
}
