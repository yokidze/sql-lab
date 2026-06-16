function prettifyColumnName(columnName) {
  return columnName
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function buildGridColumns(columns, rows) {
  const sourceColumns = columns?.length ? columns : Object.keys(rows[0] || {});

  return sourceColumns.map((columnName, index) => ({
    field: columnName,
    headerName: prettifyColumnName(columnName),
    minWidth: index === 0 ? 120 : 150,
    flex: 1,
  }));
}

export function buildGridRows(rows) {
  return rows.map((row, index) => ({
    __rowId: row.id ?? `${index}-${Object.values(row).join('|')}`,
    ...row,
  }));
}
