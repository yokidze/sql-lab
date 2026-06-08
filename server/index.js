const path = require('path');

const cors = require('cors');
const express = require('express');

const {
  DB_PATH,
  getTableSchema,
  initializeDatabase,
  isValidIdentifier,
  listTables,
  replaceTableFromRows,
  runReadOnlyQuery,
  selectAllRows,
} = require('./database');

const PORT = Number(process.env.PORT || 3001);
const app = express();

initializeDatabase();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    database: DB_PATH,
  });
});

app.get('/api/tables', (req, res) => {
  res.json({
    tables: listTables(),
  });
});

app.get('/api/tables/:tableName', (req, res) => {
  try {
    const { tableName } = req.params;

    if (!isValidIdentifier(tableName)) {
      return res.status(400).json({ error: 'Некорректное имя таблицы.' });
    }

    return res.json({
      tableName,
      rows: selectAllRows(tableName),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.get('/api/tables/:tableName/schema', (req, res) => {
  try {
    const { tableName } = req.params;

    if (!isValidIdentifier(tableName)) {
      return res.status(400).json({ error: 'Некорректное имя таблицы.' });
    }

    return res.json({
      tableName,
      columns: getTableSchema(tableName),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/query', (req, res) => {
  try {
    const queryText = String(req.body.queryText || '');

    if (!queryText.trim()) {
      return res.json({
        tableName: 'people',
        rows: selectAllRows('people'),
        isMutation: false,
      });
    }

    return res.json(runReadOnlyQuery(queryText));
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/tables/import', (req, res) => {
  try {
    const tableName = String(req.body.tableName || '').trim().toLowerCase();
    const importedTable = req.body.importedTable;

    if (!isValidIdentifier(tableName)) {
      return res.status(400).json({ error: 'Некорректное имя таблицы.' });
    }

    if (!importedTable || !Array.isArray(importedTable.columns) || !Array.isArray(importedTable.rows)) {
      return res.status(400).json({ error: 'Некорректные данные импортируемой таблицы.' });
    }

    return res.json({
      tableName,
      rows: replaceTableFromRows(tableName, importedTable),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

const buildPath = path.join(__dirname, '..', 'build');
app.use(express.static(buildPath));

app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(buildPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`SQL Database Lab API is running at http://localhost:${PORT}`);
  console.log(`SQLite database: ${DB_PATH}`);
});
