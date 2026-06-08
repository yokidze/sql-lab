const fs = require('fs');
const path = require('path');

const Database = require('better-sqlite3');
const Papa = require('papaparse');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'sql_database_lab.sqlite');
const PEOPLE_CSV_PATH = path.join(__dirname, '..', 'public', 'people_data.csv');

const IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FROM_TABLE_REGEX = /\bFROM\s+([A-Za-z_][A-Za-z0-9_]*)\b/i;

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

function isValidIdentifier(identifier) {
  return IDENTIFIER_REGEX.test(identifier);
}

function quoteIdentifier(identifier) {
  if (!isValidIdentifier(identifier)) {
    throw new Error(`Invalid SQL identifier: ${identifier}`);
  }

  return `"${identifier}"`;
}

function resolveFromTable(queryText, fallbackTable = 'result') {
  const match = queryText.match(FROM_TABLE_REGEX);
  if (!match) {
    return fallbackTable;
  }

  const tableName = match[1].toLowerCase();
  return isValidIdentifier(tableName) ? tableName : fallbackTable;
}

function isReadOnlyQuery(queryText) {
  const trimmedQuery = queryText.trim().replace(/;+\s*$/, '');
  return /^(SELECT|WITH)\b/i.test(trimmedQuery) && !/;\s*\S/.test(trimmedQuery);
}

function createSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS people (
      id INTEGER PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      age INTEGER NOT NULL,
      country TEXT NOT NULL
    );
  `);
}

function loadPeopleSeedRows() {
  const csv = fs.readFileSync(PEOPLE_CSV_PATH, 'utf8');
  const parsed = Papa.parse(csv, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length) {
    throw new Error(`Failed to parse people seed CSV: ${parsed.errors[0].message}`);
  }

  return parsed.data.map((row) => ({
    id: Number(row.id),
    first_name: row.first_name,
    last_name: row.last_name,
    age: Number(row.age),
    country: row.country,
  }));
}

function seedBaseTables() {
  const peopleCount = db.prepare('SELECT COUNT(*) AS count FROM people').get().count;
  if (!peopleCount) {
    const insertPerson = db.prepare(`
      INSERT INTO people (id, first_name, last_name, age, country)
      VALUES (@id, @first_name, @last_name, @age, @country)
    `);
    const insertPeople = db.transaction((rows) => rows.forEach((row) => insertPerson.run(row)));
    insertPeople(loadPeopleSeedRows());
  }
}

function initializeDatabase() {
  createSchema();
  seedBaseTables();
}

function listTables() {
  const tables = db
    .prepare(
      `SELECT name
       FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name`
    )
    .all();

  return tables.map(({ name }) => ({
    name,
    rowCount: db.prepare(`SELECT COUNT(*) AS count FROM ${quoteIdentifier(name)}`).get().count,
  }));
}

function getTableSchema(tableName) {
  if (!isValidIdentifier(tableName)) {
    throw new Error('Invalid table name');
  }

  return db.prepare(`PRAGMA table_info(${quoteIdentifier(tableName)})`).all().map((column) => ({
    name: column.name,
    type: column.type || 'TEXT',
    required: Boolean(column.notnull),
    primaryKey: Boolean(column.pk),
  }));
}

function selectAllRows(tableName = 'people') {
  return db.prepare(`SELECT * FROM ${quoteIdentifier(tableName)}`).all();
}

function runReadOnlyQuery(queryText) {
  if (!isReadOnlyQuery(queryText)) {
    throw new Error('Backend работает в безопасном режиме: разрешены только SELECT/WITH запросы.');
  }

  const statement = db.prepare(queryText.trim().replace(/;+\s*$/, ''));
  if (!statement.reader) {
    throw new Error('Запрос не возвращает строки. Разрешены только операции чтения данных.');
  }

  const rows = statement.all();

  return {
    rows,
    tableName: resolveFromTable(queryText),
    isMutation: false,
  };
}

function replaceTableFromRows(tableName, importedTable) {
  if (!isValidIdentifier(tableName)) {
    throw new Error('Invalid table name');
  }

  const columns = importedTable.columns || [];
  const rows = importedTable.rows || [];

  if (!columns.length || columns.some((column) => !isValidIdentifier(column))) {
    throw new Error('Invalid imported columns');
  }

  const quotedTable = quoteIdentifier(tableName);
  const quotedColumns = columns.map(quoteIdentifier);
  const schema = quotedColumns.map((column) => `${column} TEXT`).join(', ');
  const placeholders = columns.map((column) => `@${column}`).join(', ');

  const replaceTable = db.transaction(() => {
    db.exec(`DROP TABLE IF EXISTS ${quotedTable}`);
    db.exec(`CREATE TABLE ${quotedTable} (${schema})`);

    if (!rows.length) {
      return;
    }

    const insert = db.prepare(`
      INSERT INTO ${quotedTable} (${quotedColumns.join(', ')})
      VALUES (${placeholders})
    `);
    rows.forEach((row) => insert.run(row));
  });

  replaceTable();
  return selectAllRows(tableName);
}

module.exports = {
  DB_PATH,
  getTableSchema,
  initializeDatabase,
  isValidIdentifier,
  listTables,
  replaceTableFromRows,
  runReadOnlyQuery,
  selectAllRows,
};
