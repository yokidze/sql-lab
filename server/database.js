const fs = require('fs');
const path = require('path');

const Database = require('better-sqlite3');

const { isReadOnlySql } = require('./sqlSafety');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'sql_database_lab.sqlite');
const IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const PEOPLE_SEED = [
  { id: 1, name: 'Aruzhan Sapar', age: 18, city: 'Almaty', group_name: 'CS-101', specialty: 'Software Engineering', score: 91 },
  { id: 2, name: 'Timur Nurgali', age: 19, city: 'Astana', group_name: 'CS-101', specialty: 'Software Engineering', score: 84 },
  { id: 3, name: 'Madina Serik', age: 20, city: 'Shymkent', group_name: 'IS-201', specialty: 'Information Systems', score: 88 },
  { id: 4, name: 'Dias Bekzat', age: 18, city: 'Karaganda', group_name: 'DB-110', specialty: 'Database Administration', score: 79 },
  { id: 5, name: 'Amina Tulegen', age: 21, city: 'Almaty', group_name: 'CS-102', specialty: 'Software Engineering', score: 95 },
  { id: 6, name: 'Miras Kairat', age: 20, city: 'Taraz', group_name: 'IS-201', specialty: 'Information Systems', score: 73 },
  { id: 7, name: 'Dana Ospan', age: 19, city: 'Astana', group_name: 'DB-110', specialty: 'Database Administration', score: 87 },
  { id: 8, name: 'Nursultan Aman', age: 22, city: 'Aktobe', group_name: 'CS-103', specialty: 'Software Engineering', score: 90 },
  { id: 9, name: 'Aigerim Zhan', age: 18, city: 'Almaty', group_name: 'UX-120', specialty: 'UI UX Design', score: 82 },
  { id: 10, name: 'Sanzhar Rakym', age: 20, city: 'Semey', group_name: 'CS-102', specialty: 'Software Engineering', score: 77 },
  { id: 11, name: 'Kamila Iskak', age: 21, city: 'Kostanay', group_name: 'DB-110', specialty: 'Database Administration', score: 89 },
  { id: 12, name: 'Adil Bek', age: 19, city: 'Astana', group_name: 'NET-130', specialty: 'Computer Networks', score: 80 },
  { id: 13, name: 'Ayaulym Nur', age: 20, city: 'Pavlodar', group_name: 'IS-202', specialty: 'Information Systems', score: 93 },
  { id: 14, name: 'Yernar Alibek', age: 22, city: 'Almaty', group_name: 'NET-130', specialty: 'Computer Networks', score: 76 },
  { id: 15, name: 'Tomiris Kassen', age: 18, city: 'Kokshetau', group_name: 'CS-103', specialty: 'Software Engineering', score: 85 },
  { id: 16, name: 'Olzhas Rysbek', age: 21, city: 'Atyrau', group_name: 'DB-111', specialty: 'Database Administration', score: 92 },
  { id: 17, name: 'Asel Kuat', age: 19, city: 'Shymkent', group_name: 'UX-120', specialty: 'UI UX Design', score: 81 },
  { id: 18, name: 'Alikhan Dauren', age: 20, city: 'Almaty', group_name: 'IS-202', specialty: 'Information Systems', score: 86 },
  { id: 19, name: 'Zere Moldir', age: 18, city: 'Aktau', group_name: 'CS-101', specialty: 'Software Engineering', score: 94 },
  { id: 20, name: 'Ruslan Omar', age: 22, city: 'Karaganda', group_name: 'NET-130', specialty: 'Computer Networks', score: 78 },
  { id: 21, name: 'Aibek Nurpeis', age: 20, city: 'Astana', group_name: 'DB-111', specialty: 'Database Administration', score: 83 },
  { id: 22, name: 'Sabina Yelik', age: 19, city: 'Almaty', group_name: 'IS-201', specialty: 'Information Systems', score: 90 },
  { id: 23, name: 'Madi Talgat', age: 21, city: 'Turkistan', group_name: 'CS-102', specialty: 'Software Engineering', score: 74 },
  { id: 24, name: 'Aruzhan Abdi', age: 18, city: 'Astana', group_name: 'UX-121', specialty: 'UI UX Design', score: 88 },
];

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

function isValidIdentifier(identifier) {
  return IDENTIFIER_REGEX.test(String(identifier ?? ''));
}

function quoteIdentifier(identifier) {
  if (!isValidIdentifier(identifier)) {
    throw new Error('Некорректное имя таблицы или колонки.');
  }

  return `"${identifier}"`;
}

function normalizeIdentifier(value, fallbackPrefix, index = 0) {
  const raw = String(value ?? '').trim().toLowerCase();
  const cleaned = raw.replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  const base = cleaned || `${fallbackPrefix}_${index + 1}`;
  return /^\d/.test(base) ? `${fallbackPrefix}_${base}` : base;
}

function normalizeColumns(sourceColumns) {
  const used = new Set();

  return sourceColumns.map((columnName, index) => {
    const baseName = normalizeIdentifier(columnName, 'column', index);
    let candidate = baseName;
    let suffix = 1;

    while (used.has(candidate)) {
      candidate = `${baseName}_${suffix}`;
      suffix += 1;
    }

    used.add(candidate);
    return candidate;
  });
}

function createSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      city TEXT NOT NULL,
      group_name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      score INTEGER NOT NULL
    );
  `);
}

function ensurePeopleSchema() {
  const currentColumns = db.prepare(`PRAGMA table_info("people")`).all().map((column) => column.name);
  const expectedColumns = ['id', 'name', 'age', 'city', 'group_name', 'specialty', 'score'];

  if (currentColumns.length === expectedColumns.length && currentColumns.every((column, index) => column === expectedColumns[index])) {
    return;
  }

  db.exec('DROP TABLE IF EXISTS "people"');
  createSchema();
}

function seedPeopleTable() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM people').get().count;
  if (count > 0) {
    return;
  }

  const insert = db.prepare(`
    INSERT INTO people (id, name, age, city, group_name, specialty, score)
    VALUES (@id, @name, @age, @city, @group_name, @specialty, @score)
  `);

  const transaction = db.transaction((rows) => {
    rows.forEach((row) => insert.run(row));
  });

  transaction(PEOPLE_SEED);
}

function initializeDatabase() {
  createSchema();
  ensurePeopleSchema();
  seedPeopleTable();
}

function listTables() {
  return db
    .prepare(
      `SELECT name
       FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name`
    )
    .all()
    .map((row) => row.name);
}

function getTableRowCount(tableName) {
  if (!isValidIdentifier(tableName)) {
    throw new Error('Некорректное имя таблицы.');
  }

  return db.prepare(`SELECT COUNT(*) AS count FROM ${quoteIdentifier(tableName)}`).get().count;
}

function listTableDetails() {
  return listTables().map((tableName) => ({
    name: tableName,
    rowCount: getTableRowCount(tableName),
    columns: getTableSchema(tableName).map((column) => column.name),
  }));
}

function getTableSchema(tableName) {
  if (!isValidIdentifier(tableName)) {
    throw new Error('Некорректное имя таблицы.');
  }

  return db.prepare(`PRAGMA table_info(${quoteIdentifier(tableName)})`).all().map((column) => ({
    name: column.name,
    type: column.type || 'TEXT',
  }));
}

function getTableRows(tableName, limit = 100) {
  if (!isValidIdentifier(tableName)) {
    throw new Error('Некорректное имя таблицы.');
  }

  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 100;
  return {
    rows: db.prepare(`SELECT * FROM ${quoteIdentifier(tableName)} LIMIT ${safeLimit}`).all(),
    rowCount: getTableRowCount(tableName),
  };
}

function executeReadOnlyQuery(sql) {
  const safetyResult = isReadOnlySql(sql);
  if (!safetyResult.ok) {
    throw new Error(safetyResult.reason);
  }

  let statement;
  try {
    statement = db.prepare(safetyResult.normalizedSql);
  } catch (error) {
    throw new Error(`SQL ошибка: ${error.message}`);
  }

  if (!statement.reader) {
    throw new Error('Запрос не возвращает строки. Разрешены только операции чтения.');
  }

  try {
    const startedAt = Date.now();
    const rows = statement.all();
    const columns = statement.columns().map((column) => column.name);
    return {
      rows,
      columns,
      rowCount: rows.length,
      executedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  } catch (error) {
    throw new Error(`SQL ошибка: ${error.message}`);
  }
}

function buildImportedTable(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Для импорта нужен непустой набор CSV или JSON строк.');
  }

  const rawColumns = Object.keys(rows[0]);
  if (!rawColumns.length) {
    throw new Error('CSV не содержит колонок.');
  }

  const normalizedColumns = normalizeColumns(rawColumns);
  const normalizedRows = rows.map((row) => {
    const normalizedRow = {};
    rawColumns.forEach((columnName, index) => {
      normalizedRow[normalizedColumns[index]] = row[columnName] == null ? '' : String(row[columnName]);
    });
    return normalizedRow;
  });

  return {
    columns: normalizedColumns,
    rows: normalizedRows,
  };
}

function importRowsAsTable(tableName, rows) {
  if (!isValidIdentifier(tableName)) {
    throw new Error('Некорректное имя таблицы.');
  }

  const imported = buildImportedTable(rows);
  const quotedTable = quoteIdentifier(tableName);
  const quotedColumns = imported.columns.map(quoteIdentifier);
  const createColumnsSql = quotedColumns.map((column) => `${column} TEXT`).join(', ');
  const placeholders = imported.columns.map((column) => `@${column}`).join(', ');

  const transaction = db.transaction(() => {
    db.exec(`DROP TABLE IF EXISTS ${quotedTable}`);
    db.exec(`CREATE TABLE ${quotedTable} (${createColumnsSql})`);

    if (!imported.rows.length) {
      return;
    }

    const insert = db.prepare(`
      INSERT INTO ${quotedTable} (${quotedColumns.join(', ')})
      VALUES (${placeholders})
    `);

    imported.rows.forEach((row) => insert.run(row));
  });

  transaction();

  return {
    table: tableName,
    columns: imported.columns,
    rows: getTableRows(tableName).rows,
    rowCount: getTableRowCount(tableName),
  };
}

module.exports = {
  DB_PATH,
  buildImportedTable,
  db,
  executeReadOnlyQuery,
  getTableRowCount,
  getTableRows,
  getTableSchema,
  importRowsAsTable,
  initializeDatabase,
  isValidIdentifier,
  listTables,
  listTableDetails,
};
