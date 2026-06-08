export const DEFAULT_TABLE_NAME = 'people';

const API_BASE_URL =
  process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');
const IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || 'Backend API request failed');
  }

  return payload;
}

export function isValidIdentifier(identifier) {
  return IDENTIFIER_REGEX.test(identifier);
}

function normalizeIdentifier(value, fallbackPrefix) {
  const rawValue = String(value ?? '').trim();
  const sanitized = rawValue.replace(/[^A-Za-z0-9_]+/g, '_').replace(/^_+/, '');
  const candidate = sanitized || fallbackPrefix;
  return /^\d/.test(candidate) ? `${fallbackPrefix}_${candidate}` : candidate;
}

function makeUniqueIdentifiers(values, prefix) {
  const seen = new Set();
  return values.map((value, index) => {
    const base = normalizeIdentifier(value, `${prefix}_${index + 1}`).toLowerCase();
    let unique = base;
    let suffix = 1;

    while (seen.has(unique)) {
      unique = `${base}_${suffix}`;
      suffix += 1;
    }

    seen.add(unique);
    return unique;
  });
}

export async function createBaseTables() {
  return selectAllRows(DEFAULT_TABLE_NAME);
}

export async function selectAllRows(tableName = DEFAULT_TABLE_NAME) {
  const payload = await apiRequest(`/api/tables/${tableName}`);
  return payload.rows;
}

export async function listTables() {
  const payload = await apiRequest('/api/tables');
  return payload.tables;
}

export async function getTableSchema(tableName = DEFAULT_TABLE_NAME) {
  const payload = await apiRequest(`/api/tables/${tableName}/schema`);
  return payload.columns;
}

export async function runQuery(queryText) {
  return apiRequest('/api/query', {
    method: 'POST',
    body: JSON.stringify({ queryText }),
  });
}

export function buildImportedRows(rawRows) {
  const nonEmptyRows = rawRows.filter((row) =>
    Object.values(row).some((value) => String(value ?? '').trim() !== '')
  );

  if (!nonEmptyRows.length) {
    return null;
  }

  const sourceColumns = Object.keys(nonEmptyRows[0]);
  const normalizedColumns = makeUniqueIdentifiers(sourceColumns, 'column');

  const rows = nonEmptyRows.map((rawRow) => {
    const row = {};
    sourceColumns.forEach((sourceColumn, index) => {
      row[normalizedColumns[index]] = rawRow[sourceColumn] ?? '';
    });
    return row;
  });

  return {
    columns: normalizedColumns,
    rows,
  };
}

export function normalizeTableName(rawTableName) {
  if (typeof rawTableName !== 'string') {
    return null;
  }

  const candidate = rawTableName.trim().toLowerCase();
  return isValidIdentifier(candidate) ? candidate : null;
}

export async function replaceTableFromRows(tableName, importedTable) {
  const payload = await apiRequest('/api/tables/import', {
    method: 'POST',
    body: JSON.stringify({ tableName, importedTable }),
  });

  return payload.rows;
}
