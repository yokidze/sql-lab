import Papa from 'papaparse';

const IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

function normalizeIdentifier(value, fallbackPrefix, index = 0) {
  const raw = String(value ?? '').trim().toLowerCase();
  const sanitized = raw.replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  const candidate = sanitized || `${fallbackPrefix}_${index + 1}`;
  return /^\d/.test(candidate) ? `${fallbackPrefix}_${candidate}` : candidate;
}

export function normalizeTableName(tableName) {
  const candidate = String(tableName ?? '').trim().toLowerCase();
  return IDENTIFIER_REGEX.test(candidate) ? candidate : null;
}

export function normalizeCsvRows(rawRows) {
  const nonEmptyRows = rawRows.filter((row) =>
    Object.values(row || {}).some((value) => String(value ?? '').trim() !== '')
  );

  if (!nonEmptyRows.length) {
    return [];
  }

  const sourceColumns = Object.keys(nonEmptyRows[0]);
  const used = new Set();

  const columns = sourceColumns.map((columnName, index) => {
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

  return nonEmptyRows.map((row) => {
    const normalizedRow = {};

    sourceColumns.forEach((columnName, index) => {
      normalizedRow[columns[index]] = row[columnName] ?? '';
    });

    return normalizedRow;
  });
}

export function parseCsvFile(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        if (result.errors.length) {
          reject(new Error(result.errors[0].message));
          return;
        }

        resolve(normalizeCsvRows(result.data));
      },
      error: (error) => reject(error),
    });
  });
}

export function exportRowsToCsv(rows) {
  return Papa.unparse(rows);
}
