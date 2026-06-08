import React from 'react';
import { Button, Collapse, Container, Divider, Grid, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import SQLEditor from './SQLEditor';
import SQLQueries from './SQLQueries';
import Result from './Result';

function Main() {
  const [showQueries, setShowQueries] = React.useState(false);

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3.5 } }}>
      <Stack spacing={2.25}>
        <Stack spacing={0.5} sx={{ px: { xs: 0.5, md: 0 } }}>
          <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 0 }}>
            Backend Workspace
          </Typography>
          <Typography variant="h4">SQL Database Lab</Typography>
          <Typography variant="body2" color="text.secondary">
            Управляйте SQLite-таблицами, запускайте SELECT-запросы и сохраняйте импорт CSV.
          </Typography>
        </Stack>

        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 2, md: 2.5 },
                borderColor: (theme) => alpha(theme.palette.divider, 0.78),
                backgroundColor: 'background.paper',
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 1 }}
              >
                <Typography variant="subtitle2" color="text.secondary">
                  Редактор
                </Typography>
                <Button variant="text" size="small" onClick={() => setShowQueries((prev) => !prev)}>
                  {showQueries ? 'Скрыть готовые запросы' : 'Показать готовые запросы'}
                </Button>
              </Stack>

              <SQLEditor />

              <Collapse in={showQueries} unmountOnExit>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                  Готовые запросы
                </Typography>
                <SQLQueries />
              </Collapse>
            </Paper>
          </Grid>

          <Grid item xs={12}>
            <Paper
              variant="outlined"
              sx={{
                p: { xs: 1.5, md: 2 },
                borderColor: (theme) => alpha(theme.palette.divider, 0.78),
                backgroundColor: 'background.paper',
              }}
            >
              <Result />
            </Paper>
          </Grid>
        </Grid>
      </Stack>
    </Container>
  );
}

export default Main;
