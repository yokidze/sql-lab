import React from 'react';
import { Alert, Box, Chip, Stack, Typography } from '@mui/material';
import SchemaRoundedIcon from '@mui/icons-material/SchemaRounded';
import { useSelector } from 'react-redux';

function SchemaPanel() {
  const { schema, selectedTable, selectedTableRowCount } = useSelector((state) => state.sql);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} alignItems="center">
        <SchemaRoundedIcon fontSize="small" />
        <Typography variant="h6">Schema</Typography>
      </Stack>

      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <Chip label={selectedTable || 'No table'} color="primary" />
        <Chip label={`${selectedTableRowCount} rows`} variant="outlined" />
        <Chip label={`${schema.length} cols`} variant="outlined" />
      </Stack>

      {schema.length ? (
        <Stack spacing={1}>
          {schema.map((column) => (
            <Box
              key={column.name}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 3,
                px: 1.5,
                py: 1,
              }}
            >
              <Typography variant="subtitle2">{column.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {column.type}
              </Typography>
            </Box>
          ))}
        </Stack>
      ) : (
        <Alert severity="info" variant="outlined">
          Select a table.
        </Alert>
      )}
    </Stack>
  );
}

export default SchemaPanel;
