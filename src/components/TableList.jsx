import React from 'react';
import { Alert, Chip, InputAdornment, List, ListItemButton, ListItemText, Stack, TextField, Typography } from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StorageRoundedIcon from '@mui/icons-material/StorageRounded';
import { useDispatch, useSelector } from 'react-redux';

import { selectTable } from '../store/sqlSlice';

function TableList() {
  const dispatch = useDispatch();
  const { selectedTable, tableDetails, tables } = useSelector((state) => state.sql);
  const [query, setQuery] = React.useState('');

  const normalizedDetails = (Array.isArray(tableDetails) ? tableDetails : [])
    .map((detail) => ({
      name: typeof detail?.name === 'string' ? detail.name : '',
      rowCount: Number.isFinite(detail?.rowCount) ? detail.rowCount : 0,
      columns: Array.isArray(detail?.columns) ? detail.columns : [],
    }))
    .filter((detail) => detail.name);

  const fallbackDetails =
    normalizedDetails.length > 0
      ? normalizedDetails
      : (Array.isArray(tables) ? tables : []).map((table) => ({
          name: table,
          rowCount: 0,
          columns: [],
        }));

  const filteredDetails = fallbackDetails.filter((detail) => detail.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} alignItems="center">
        <StorageRoundedIcon fontSize="small" />
        <Typography variant="h6">Tables</Typography>
      </Stack>

      <TextField
        size="small"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search"
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchRoundedIcon fontSize="small" />
            </InputAdornment>
          ),
        }}
      />

      {filteredDetails.length ? (
        <List disablePadding>
          {filteredDetails.map((table) => (
            <ListItemButton
              key={table.name}
              selected={table.name === selectedTable}
              onClick={() => dispatch(selectTable(table.name))}
              sx={{ borderRadius: 3, mb: 0.75, alignItems: 'flex-start' }}
            >
              <ListItemText
                primary={table.name}
                secondary={
                  <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.75 }}>
                    <Chip size="small" label={`${table.rowCount} rows`} variant="outlined" />
                    <Chip size="small" label={`${table.columns.length} cols`} variant="outlined" />
                  </Stack>
                }
              />
            </ListItemButton>
          ))}
        </List>
      ) : (
        <Alert severity="info" variant="outlined">
          No matches.
        </Alert>
      )}
    </Stack>
  );
}

export default TableList;
