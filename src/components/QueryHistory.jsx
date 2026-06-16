import React from 'react';
import { Alert, Button, Divider, Stack, Typography } from '@mui/material';
import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import { useDispatch, useSelector } from 'react-redux';

import { clearHistory, runSqlQuery, setSql } from '../store/sqlSlice';

function QueryHistory() {
  const dispatch = useDispatch();
  const { history } = useSelector((state) => state.sql);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
        <Stack direction="row" spacing={1} alignItems="center">
          <HistoryRoundedIcon fontSize="small" />
          <Typography variant="h6">History</Typography>
        </Stack>
        {history.length > 0 && (
          <Button startIcon={<DeleteSweepRoundedIcon />} onClick={() => dispatch(clearHistory())}>
            Clear
          </Button>
        )}
      </Stack>

      {history.length ? (
        <Stack spacing={1.25}>
          {history.map((entry, index) => (
            <React.Fragment key={entry.id}>
              <Stack spacing={0.85}>
                <Typography variant="caption" color="text.secondary">
                  {entry.time} | {entry.table} | {entry.status === 'success' ? `${entry.rowCount} rows` : 'error'}
                </Typography>
                {entry.error && (
                  <Typography variant="body2" color="error.main">
                    {entry.error}
                  </Typography>
                )}
                <Typography
                  component="pre"
                  sx={{
                    m: 0,
                    p: 1,
                    borderRadius: 2,
                    whiteSpace: 'pre-wrap',
                    backgroundColor: 'action.hover',
                    fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
                    fontSize: 13,
                  }}
                >
                  {entry.sql}
                </Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                  <Button onClick={() => dispatch(setSql(entry.sql))}>
                    Use
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<PlayArrowRoundedIcon />}
                    onClick={() => {
                      dispatch(setSql(entry.sql));
                      dispatch(runSqlQuery(entry.sql));
                    }}
                  >
                    Run
                  </Button>
                </Stack>
              </Stack>
              {index < history.length - 1 && <Divider />}
            </React.Fragment>
          ))}
        </Stack>
      ) : (
        <Alert severity="info" variant="outlined">
          No history yet.
        </Alert>
      )}
    </Stack>
  );
}

export default QueryHistory;
