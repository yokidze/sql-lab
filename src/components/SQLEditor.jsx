import React from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import { useDispatch, useSelector } from 'react-redux';

import { resetSql, runSqlQuery, setSql } from '../store/sqlSlice';

function SQLEditor() {
  const dispatch = useDispatch();
  const { sql, status } = useSelector((state) => state.sql);

  const handleSubmit = (event) => {
    event.preventDefault();
    dispatch(runSqlQuery(sql));
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack spacing={1.5}>
        <Typography variant="h6">SQL</Typography>

        <Alert severity="info" variant="outlined">
          Only SELECT and WITH.
        </Alert>

        <TextField
          value={sql}
          onChange={(event) => dispatch(setSql(event.target.value))}
          multiline
          minRows={9}
          fullWidth
          placeholder="SELECT * FROM people LIMIT 10;"
          InputProps={{
            sx: {
              fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
              fontSize: 14,
              lineHeight: 1.6,
            },
          }}
        />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="flex-end">
          <Button variant="outlined" startIcon={<RestartAltRoundedIcon />} onClick={() => dispatch(resetSql())}>
            Reset
          </Button>
          <Button type="submit" variant="contained" startIcon={<PlayArrowRoundedIcon />} disabled={status === 'running'}>
            {status === 'running' ? 'Running...' : 'Run'}
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}

export default SQLEditor;
