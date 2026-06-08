import React from 'react';
import { useDispatch } from 'react-redux';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import TerminalIcon from '@mui/icons-material/Terminal';
import { resetQuery, setQuery } from '../actions/query';

function SQLEditor() {
  const dispatch = useDispatch();
  const [queryText, setQueryText] = React.useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    dispatch(setQuery(queryText));
  };

  const handleReset = () => {
    setQueryText('');
    dispatch(resetQuery());
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack spacing={1.5}>
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} alignItems="center">
            <TerminalIcon fontSize="small" />
            <Typography variant="subtitle1">SQL-редактор</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Введите SQL-запрос вручную и нажмите кнопку выполнения.
          </Typography>
        </Stack>

        <Alert severity="info" variant="outlined">
          Разрешены только `SELECT` и `WITH` запросы. Пример: `SELECT * FROM people WHERE age &gt; 30;`
        </Alert>

        <TextField
          name="query"
          fullWidth
          multiline
          minRows={8}
          value={queryText}
          onChange={(event) => setQueryText(event.target.value)}
          placeholder="SELECT * FROM people;"
          variant="outlined"
          InputProps={{
            sx: {
              fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
              fontSize: 14,
              lineHeight: 1.5,
            },
          }}
        />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="flex-end">
          <Button type="button" startIcon={<RestartAltIcon />} variant="outlined" color="secondary" onClick={handleReset}>
            Сбросить
          </Button>
          <Button type="submit" startIcon={<PlayCircleIcon />} variant="contained" color="secondary">
            Выполнить запрос
          </Button>
        </Stack>
      </Stack>
    </form>
  );
}

export default SQLEditor;
