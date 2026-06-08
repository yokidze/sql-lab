# SQL Database Lab (Diploma Project)

Интерактивное fullstack-приложение, в котором можно выполнять SQL-запросы через backend API над SQLite-базой данных, а также импортировать/экспортировать CSV.

## Что реализовано

- SQL-редактор с кнопками запуска и сброса
- Выполнение SQL через Express backend и SQLite
- Отображение результата в `MUI DataGrid`
- Готовые примеры SQL-запросов с копированием в буфер
- Импорт CSV в новую SQLite-таблицу
- Экспорт текущего результата в CSV
- Переключение светлой/тёмной темы с сохранением в `localStorage`
- API для проверки состояния backend, получения таблиц, выполнения запросов и импорта данных

## Технологии

- React 18
- Redux
- Material UI 5 + DataGrid
- Node.js + Express
- SQLite (`better-sqlite3`)
- PapaParse
- react-hot-toast

## Архитектура

Ключевые модули:

- `src/components/Result.jsx` — UI слоя результата + импорт/экспорт
- `src/lib/sqlRuntime.js` — frontend-клиент backend API
- `src/lib/gridUtils.js` — преобразование SQL-результата в формат DataGrid
- `server/index.js` — Express API
- `server/database.js` — SQLite schema, seed, query/import операции
- `server/data/sql_database_lab.sqlite` — локальный файл базы данных, создаётся автоматически

## Безопасность и устойчивость

- Имя таблицы при импорте CSV нормализуется и валидируется (`[A-Za-z_][A-Za-z0-9_]*`)
- Имена колонок CSV нормализуются перед отправкой на backend
- Backend дополнительно валидирует имена таблиц и колонок
- SQL-редактор работает в безопасном read-only режиме: разрешены `SELECT`/`WITH` запросы
- Убран небезопасный прямой SQL `prompt`-поток
- При ошибке SQL UI возвращается к таблице `people`

## Локальный запуск

```bash
npm install
npm run server
```

В отдельном терминале:

```bash
npm start
```

Frontend откроется на `http://localhost:3000`.
Backend API работает на `http://localhost:3001`.
В development frontend обращается к нему напрямую; для другого адреса задайте `REACT_APP_API_URL`.

SQLite-файл создаётся автоматически в `server/data/sql_database_lab.sqlite`.

## Скрипты

```bash
npm start      # frontend dev server
npm run server # backend API + SQLite
npm run build  # production build
npm test       # unit tests (one-shot)
npm run lint   # eslint
```

## API endpoints

```bash
GET  /api/health          # статус backend и путь к SQLite
GET  /api/tables          # список таблиц
GET  /api/tables/:name    # строки выбранной таблицы
GET  /api/tables/:name/schema # структура выбранной таблицы
POST /api/query           # выполнение SELECT/WITH SQL
POST /api/tables/import   # импорт CSV-таблицы в SQLite
```

## Примеры запросов

```sql
SELECT * FROM people;
SELECT first_name, last_name, age FROM people WHERE age > 30 ORDER BY age DESC;
SELECT country, COUNT(*) AS count_per_country FROM people GROUP BY country;
```

## Ограничения текущей версии

- SQL-редактор ограничен read-only запросами для безопасности демонстрационного стенда
- Импорт CSV приводит все столбцы к типу `TEXT`
- Авторизация, роли пользователей и журнал операций пока не реализованы
- Для production-деплоя нужно отдельно настроить хранение SQLite-файла или перейти на PostgreSQL/MySQL

## Статус для дипломной работы

Текущая стадия: **fullstack MVP+, готовый к демонстрации и предзащите**.

Для финальной защиты рекомендуется:

1. Добавить больше unit/integration тестов
2. Добавить роли пользователей и журнал операций
3. Подготовить ER-диаграмму и описание API для пояснительной записки
