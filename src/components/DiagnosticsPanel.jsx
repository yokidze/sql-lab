import React from 'react';
import { Alert, Chip, Stack, Typography } from '@mui/material';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import { useSelector } from 'react-redux';

function DiagnosticsPanel() {
  const { error, resultMeta, runId, serverReady, status } = useSelector((state) => state.sql);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} alignItems="center">
        <MonitorHeartRoundedIcon fontSize="small" />
        <Typography variant="h6">Status</Typography>
      </Stack>

      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <Chip label={`#${runId}`} variant="outlined" />
        <Chip label={status} color={status === 'error' ? 'error' : 'primary'} variant="outlined" />
        <Chip label={serverReady ? 'Online' : 'Offline'} color={serverReady ? 'success' : 'warning'} />
      </Stack>

      {resultMeta && (
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          <Chip label={`${resultMeta.rowCount} rows`} variant="outlined" />
          <Chip label={`${resultMeta.durationMs} ms`} variant="outlined" />
          <Chip label={new Date(resultMeta.executedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} variant="outlined" />
        </Stack>
      )}

      {error ? (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      ) : (
        <Alert severity="success" variant="outlined">
          Read-only mode active.
        </Alert>
      )}
    </Stack>
  );
}

export default DiagnosticsPanel;
