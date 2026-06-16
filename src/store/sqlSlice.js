import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { executeQuery, getHealth, getTableRows, getTableSchema, getTables, importTable } from '../lib/api';

export const DEFAULT_SQL = 'SELECT * FROM people LIMIT 10;';
const DEFAULT_TABLE = 'people';

function buildHistoryEntry({ sql, status, rowCount, error, table }) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sql,
    status,
    rowCount,
    error: error || null,
    table,
    time: new Date().toLocaleString('ru-RU'),
  };
}

export const initializeLab = createAsyncThunk('sql/initializeLab', async () => {
  await getHealth();
  const [{ tables, details }, schemaPayload, rowsPayload] = await Promise.all([
    getTables(),
    getTableSchema(DEFAULT_TABLE),
    getTableRows(DEFAULT_TABLE),
  ]);

  return {
    tables,
    tableDetails: details,
    selectedTable: DEFAULT_TABLE,
    schema: schemaPayload.columns,
    rows: rowsPayload.rows,
    selectedTableRowCount: rowsPayload.rowCount,
    columns: rowsPayload.rows.length ? Object.keys(rowsPayload.rows[0]) : schemaPayload.columns.map((column) => column.name),
  };
});

export const selectTable = createAsyncThunk('sql/selectTable', async (tableName) => {
  const [schemaPayload, rowsPayload] = await Promise.all([getTableSchema(tableName), getTableRows(tableName)]);

  return {
    tableName,
    schema: schemaPayload.columns,
    rows: rowsPayload.rows,
    selectedTableRowCount: rowsPayload.rowCount,
    columns: rowsPayload.rows.length ? Object.keys(rowsPayload.rows[0]) : schemaPayload.columns.map((column) => column.name),
  };
});

export const runSqlQuery = createAsyncThunk('sql/runSqlQuery', async (sql) => {
  const payload = await executeQuery(sql);
  return {
    sql,
    rows: payload.rows,
    columns: payload.columns,
    resultMeta: {
      rowCount: payload.rowCount,
      executedAt: payload.executedAt,
      durationMs: payload.durationMs,
    },
  };
});

export const importCsvTable = createAsyncThunk('sql/importCsvTable', async ({ tableName, rows }) => {
  const payload = await importTable(tableName, rows);
  const { tables, details } = await getTables();

  return {
    tables,
    tableDetails: details,
    tableName: payload.table,
    rows: payload.rows,
    selectedTableRowCount: payload.rowCount,
    columns: payload.columns,
  };
});

const initialState = {
  sql: DEFAULT_SQL,
  runId: 0,
  status: 'idle',
  tables: [],
  tableDetails: [],
  selectedTable: DEFAULT_TABLE,
  selectedTableRowCount: 0,
  schema: [],
  rows: [],
  columns: [],
  resultMeta: null,
  history: [],
  error: null,
  serverReady: false,
};

const sqlSlice = createSlice({
  name: 'sql',
  initialState,
  reducers: {
    setSql(state, action) {
      state.sql = action.payload;
    },
    resetSql(state) {
      state.sql = DEFAULT_SQL;
      state.error = null;
    },
    clearError(state) {
      state.error = null;
    },
    clearHistory(state) {
      state.history = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(initializeLab.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(initializeLab.fulfilled, (state, action) => {
        state.status = 'ready';
        state.serverReady = true;
        state.tables = action.payload.tables;
        state.tableDetails = action.payload.tableDetails;
        state.selectedTable = action.payload.selectedTable;
        state.selectedTableRowCount = action.payload.selectedTableRowCount;
        state.schema = action.payload.schema;
        state.rows = action.payload.rows;
        state.columns = action.payload.columns;
        state.resultMeta = null;
      })
      .addCase(initializeLab.rejected, (state, action) => {
        state.status = 'error';
        state.serverReady = false;
        state.error = action.error.message || 'Не удалось инициализировать SQL Database Lab.';
      })
      .addCase(selectTable.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(selectTable.fulfilled, (state, action) => {
        state.status = 'ready';
        state.selectedTable = action.payload.tableName;
        state.selectedTableRowCount = action.payload.selectedTableRowCount;
        state.schema = action.payload.schema;
        state.rows = action.payload.rows;
        state.columns = action.payload.columns;
        state.resultMeta = null;
      })
      .addCase(selectTable.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.error.message || 'Не удалось загрузить таблицу.';
      })
      .addCase(runSqlQuery.pending, (state) => {
        state.status = 'running';
        state.error = null;
        state.runId += 1;
      })
      .addCase(runSqlQuery.fulfilled, (state, action) => {
        state.status = 'ready';
        state.rows = action.payload.rows;
        state.columns = action.payload.columns;
        state.resultMeta = action.payload.resultMeta;
        state.history.unshift(
          buildHistoryEntry({
            sql: action.payload.sql,
            status: 'success',
            rowCount: action.payload.rows.length,
            table: state.selectedTable,
          })
        );
      })
      .addCase(runSqlQuery.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.error.message || 'Ошибка выполнения SQL-запроса.';
        state.history.unshift(
          buildHistoryEntry({
            sql: state.sql,
            status: 'error',
            rowCount: 0,
            error: state.error,
            table: state.selectedTable,
          })
        );
      })
      .addCase(importCsvTable.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(importCsvTable.fulfilled, (state, action) => {
        state.status = 'ready';
        state.tables = action.payload.tables;
        state.tableDetails = action.payload.tableDetails;
        state.selectedTable = action.payload.tableName;
        state.selectedTableRowCount = action.payload.selectedTableRowCount;
        state.rows = action.payload.rows;
        state.columns = action.payload.columns;
        state.schema = action.payload.columns.map((column) => ({
          name: column,
          type: 'TEXT',
        }));
        state.resultMeta = null;
      })
      .addCase(importCsvTable.rejected, (state, action) => {
        state.status = 'error';
        state.error = action.error.message || 'Не удалось импортировать CSV.';
      });
  },
});

export const { clearError, clearHistory, resetSql, setSql } = sqlSlice.actions;
export default sqlSlice.reducer;
