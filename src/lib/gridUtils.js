export function buildGridState(rowsArray) {
  const rowsWithId = rowsArray.map((row, index) => ({
    ...row,
    id: row.id ?? index + 1,
  }));

  if (!rowsWithId.length) {
    return {
      rows: rowsWithId,
      columns: [{ field: 'id', headerName: 'ID', width: 80 }],
    };
  }

  const dynamicColumns = Object.keys(rowsWithId[0])
    .filter((key) => key !== 'id')
    .map((key) => ({
      field: key,
      headerName: key.charAt(0).toUpperCase() + key.slice(1),
      flex: 1,
      minWidth: 140,
    }));

  return {
    rows: rowsWithId,
    columns: [{ field: 'id', headerName: 'ID', width: 80 }, ...dynamicColumns],
  };
}
