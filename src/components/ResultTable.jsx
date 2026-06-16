import React from 'react';
import { Alert, Chip, Stack, Typography } from '@mui/material';
import TableViewRoundedIcon from '@mui/icons-material/TableViewRounded';
import { DataGrid } from '@mui/x-data-grid';
import { useSelector } from 'react-redux';

import { buildGridColumns, buildGridRows } from '../lib/gridUtils';

function ResultTable() {
  const { columns, rows, selectedTable, resultMeta, status } = useSelector((state) => state.sql);
  const gridRows = buildGridRows(rows);
  const gridColumns = buildGridColumns(columns, rows);

  return (
    <Stack spacing={1.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <TableViewRoundedIcon fontSize="small" />
          <Typography variant="h6">Results</Typography>
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Chip label={selectedTable || 'No table'} variant="outlined" />
          <Chip label={`${gridRows.length} rows`} color="primary" />
          <Chip label={`${gridColumns.length} cols`} variant="outlined" />
          {resultMeta && <Chip label={`${resultMeta.durationMs} ms`} variant="outlined" />}
        </Stack>
      </Stack>

      {gridRows.length ? (
        <div style={{ height: 560, width: '100%' }}>
          <DataGrid
            rows={gridRows}
            columns={gridColumns}
            getRowId={(row) => row.__rowId}
            disableSelectionOnClick
            pageSizeOptions={[10, 25, 50]}
            initialState={{
              pagination: {
                paginationModel: {
                  pageSize: 10,
                  page: 0,
                },
              },
            }}
          />
        </div>
      ) : (
        <Alert severity={status === 'error' ? 'warning' : 'info'} variant="outlined">
          No data yet.
        </Alert>
      )}
    </Stack>
  );
}

export default ResultTable;
