const API_BASE_URL =
  process.env.REACT_APP_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || 'Ошибка обращения к backend API.');
  }

  return payload;
}

function normalizeTables(tables) {
  if (!Array.isArray(tables)) {
    return [];
  }

  return tables
    .map((table) => {
      if (typeof table === 'string') {
        return table;
      }

      if (table && typeof table.name === 'string') {
        return table.name;
      }

      return null;
    })
    .filter(Boolean);
}

function normalizeTableDetails(details) {
  if (!Array.isArray(details)) {
    return [];
  }

  return details
    .map((detail) => {
      if (!detail || typeof detail.name !== 'string') {
        return null;
      }

      return {
        name: detail.name,
        rowCount: Number.isFinite(detail.rowCount) ? detail.rowCount : 0,
        columns: Array.isArray(detail.columns) ? detail.columns : [],
      };
    })
    .filter(Boolean);
}

export function getHealth() {
  return request('/api/health');
}

export async function getTables() {
  const payload = await request('/api/tables');
  return {
    ...payload,
    tables: normalizeTables(payload.tables),
    details: normalizeTableDetails(payload.details),
  };
}

export function getTableSchema(tableName) {
  return request(`/api/tables/${tableName}/schema`);
}

export function getTableRows(tableName) {
  return request(`/api/tables/${tableName}`);
}

export function executeQuery(sql) {
  return request('/api/query', {
    method: 'POST',
    body: JSON.stringify({ sql }),
  });
}

export function importTable(tableName, rows) {
  return request('/api/import', {
    method: 'POST',
    body: JSON.stringify({ tableName, rows }),
  });
}
