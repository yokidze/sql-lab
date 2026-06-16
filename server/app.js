const cors = require('cors');
const express = require('express');

const {
  DB_PATH,
  executeReadOnlyQuery,
  getTableRows,
  getTableSchema,
  importRowsAsTable,
  initializeDatabase,
  isValidIdentifier,
  listTables,
  listTableDetails,
} = require('./database');

initializeDatabase();

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
  });
});

app.get('/api/tables', (req, res) => {
  res.json({
    tables: listTables(),
    details: listTableDetails(),
  });
});

app.get('/api/tables/:table/schema', (req, res) => {
  try {
    const { table } = req.params;

    if (!isValidIdentifier(table)) {
      return res.status(400).json({ error: 'Некорректное имя таблицы.' });
    }

    return res.json({
      table,
      columns: getTableSchema(table),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/tables/:table', (req, res) => {
  try {
    const { table } = req.params;

    if (!isValidIdentifier(table)) {
      return res.status(400).json({ error: 'Некорректное имя таблицы.' });
    }

    return res.json({
      table,
      ...getTableRows(table),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/query', (req, res) => {
  try {
    const sql = String(req.body.sql ?? '');
    const result = executeReadOnlyQuery(sql);

    return res.json(result);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/import', (req, res) => {
  try {
    const tableName = String(req.body.tableName ?? '').trim().toLowerCase();
    const rows = req.body.rows;

    if (!tableName) {
      return res.status(400).json({ error: 'Укажите имя таблицы для импорта.' });
    }

    const result = importRowsAsTable(tableName, rows);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.locals.databasePath = DB_PATH;

module.exports = app;
