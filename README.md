# SQL Database Lab

`SQL Database Lab` - учебное fullstack web-приложение для безопасного выполнения SQL-запросов к локальной SQLite базе данных. Проект соответствует дипломной документации, где основной функциональный ориентир - SQL-лаборатория на `React`, `Redux Toolkit`, `Material UI`, `Express`, `better-sqlite3` и `PapaParse`.

## Назначение

Приложение позволяет:

- запускать frontend и backend локально;
- просматривать список SQLite таблиц;
- открывать схему выбранной таблицы;
- выполнять только безопасные `SELECT` и `WITH` запросы;
- видеть результат в табличном виде через `MUI DataGrid`;
- получать понятную диагностику SQL-ошибок;
- просматривать историю выполненных запросов;
- импортировать CSV в новую SQLite таблицу;
- экспортировать текущий результат в CSV.

## Технологии

- `React 18`
- `Redux Toolkit`
- `Material UI` + `MUI DataGrid`
- `Node.js`
- `Express`
- `better-sqlite3`
- `SQLite`
- `PapaParse`
- `supertest`

## Архитектура

### Backend

- `server/app.js` - Express API
- `server/index.js` - запуск backend сервера
- `server/database.js` - инициализация SQLite, seed, import и query logic
- `server/sqlSafety.js` - проверка read-only SQL режима
- `server/data/sql_database_lab.sqlite` - локальная SQLite база

### Frontend

- `src/components/TableList.jsx` - список таблиц
- `src/components/SchemaPanel.jsx` - схема выбранной таблицы
- `src/components/SQLEditor.jsx` - SQL-редактор
- `src/components/QueryExamples.jsx` - готовые SQL-примеры
- `src/components/ResultTable.jsx` - вывод результата через `DataGrid`
- `src/components/DiagnosticsPanel.jsx` - ошибки и состояние backend
- `src/components/QueryHistory.jsx` - история запросов
- `src/components/CsvImportExport.jsx` - CSV import/export
- `src/store/sqlSlice.js` - глобальное состояние SQL-лаборатории
- `src/lib/api.js` - frontend клиент для REST API
- `src/lib/csv.js` - CSV parsing и normalization

## База данных

При первом запуске автоматически создаётся файл:

- `server/data/sql_database_lab.sqlite`

В базе автоматически создаётся таблица `people` со столбцами:

- `id`
- `name`
- `age`
- `city`
- `group_name`
- `specialty`
- `score`

Таблица заполняется 24 демонстрационными строками для учебных SQL-запросов.

## Backend API

### `GET /api/health`

Возвращает:

```json
{ "status": "ok" }
```

### `GET /api/tables`

Возвращает:

```json
{ "tables": ["people"] }
```

### `GET /api/tables/:table/schema`

Возвращает:

```json
{
  "table": "people",
  "columns": [
    { "name": "id", "type": "INTEGER" }
  ]
}
```

### `GET /api/tables/:table`

Возвращает preview строк выбранной таблицы.

### `POST /api/query`

Принимает:

```json
{ "sql": "SELECT * FROM people LIMIT 10;" }
```

Возвращает:

```json
{
  "rows": [],
  "columns": ["id", "name", "age", "city", "group_name", "specialty", "score"]
}
```

При ошибке:

```json
{ "error": "Разрешены только SELECT и WITH запросы." }
```

### `POST /api/import`

Принимает имя таблицы и массив JSON-строк, созданных из CSV на frontend.

## Безопасный read-only режим

На backend реализована функция `isReadOnlySql(sql)`, которая:

- обрезает пробелы и одну завершающую `;`;
- разрешает только запросы, начинающиеся с `SELECT` или `WITH`;
- запрещает несколько SQL statement;
- запрещает `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `PRAGMA`, `ATTACH`, `DETACH`, `VACUUM`;
- использует `better-sqlite3.prepare(...)`;
- проверяет `statement.reader`, чтобы запрос действительно возвращал строки;
- возвращает пользователю понятную SQL-диагностику.

## Примеры SQL-запросов

```sql
SELECT * FROM people LIMIT 10;
SELECT name, age, city FROM people;
SELECT * FROM people WHERE age >= 18;
SELECT city, COUNT(*) AS count FROM people GROUP BY city;
SELECT * FROM people ORDER BY age DESC;
```

## CSV import / export

### Импорт

- пользователь выбирает CSV-файл;
- `PapaParse` разбирает его на frontend;
- названия колонок нормализуются в безопасные SQL identifiers;
- backend создаёт новую SQLite таблицу;
- после импорта список таблиц автоматически обновляется.

### Экспорт

- текущий результат SQL-запроса можно скачать как CSV;
- используется `PapaParse.unparse(...)`.

## Установка и запуск

У проекта используется `npm`, потому что в репозитории есть `package-lock.json`.

### Установка

```bash
npm install
```

### Запуск backend

```bash
npm run server
```

Backend стартует на `http://localhost:3001`.

### Запуск frontend

```bash
npm start
```

Frontend стартует на `http://localhost:3000`.

### Одновременный запуск

```bash
npm run dev
```

## Команды проверки

```bash
npm run lint
npm test
npm run build
```

## Тесты

В проекте покрыты:

- `isReadOnlySql` для `SELECT`, `WITH`, запрета `DROP`, `DELETE` и multiple statements;
- `GET /api/health`;
- `POST /api/query` для корректного `SELECT`;
- нормализация CSV-данных;
- Redux state для `sqlSlice`;
- передача строк в `DataGrid`.

## Примечания

- если в `server/data/sql_database_lab.sqlite` осталась старая версия таблицы `people`, backend автоматически пересоберёт её под новую схему;
- production build собирается через `npm run build`;
- в development frontend обращается к backend по `http://localhost:3001`, либо по `REACT_APP_API_URL`, если переменная задана.
