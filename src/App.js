import React from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import useMediaQuery from '@mui/material/useMediaQuery';
import { alpha, createTheme, ThemeProvider } from '@mui/material/styles';
import { Alert, Chip, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import toast, { Toaster } from 'react-hot-toast';

import CsvImportExport from './components/CsvImportExport';
import DiagnosticsPanel from './components/DiagnosticsPanel';
import Navbar from './components/Navbar';
import QueryExamples from './components/QueryExamples';
import QueryHistory from './components/QueryHistory';
import ResultTable from './components/ResultTable';
import SQLEditor from './components/SQLEditor';
import SchemaPanel from './components/SchemaPanel';
import TableList from './components/TableList';
import { clearError, initializeLab } from './store/sqlSlice';

const STORAGE_KEY = 'sql-database-lab-color-mode';

const paletteByMode = {
  light: {
    background: '#f8f4ed',
    paper: '#fffdf8',
    textPrimary: '#1f2a37',
    textSecondary: '#6b7280',
    border: '#ddccb8',
    accent: '#b45309',
    success: '#15803d',
    warning: '#ca8a04',
    danger: '#b91c1c',
  },
  dark: {
    background: '#16110d',
    paper: '#241a15',
    textPrimary: '#f8f2ea',
    textSecondary: '#c7b6a6',
    border: '#5f4a3c',
    accent: '#f59e0b',
    success: '#4ade80',
    warning: '#facc15',
    danger: '#f87171',
  },
};

function App() {
  const dispatch = useDispatch();
  const prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)');
  const { error, rows, schema, selectedTable, serverReady, status, tableDetails } = useSelector((state) => state.sql);
  const [mode, setMode] = React.useState(() => {
    if (typeof window === 'undefined') {
      return 'light';
    }

    const storedMode = window.localStorage.getItem(STORAGE_KEY);
    if (storedMode === 'light' || storedMode === 'dark') {
      return storedMode;
    }

    return prefersDarkMode ? 'dark' : 'light';
  });

  React.useEffect(() => {
    dispatch(initializeLab())
      .unwrap()
      .then(() => toast.success('Lab ready'))
      .catch(() => toast.error('Backend unavailable'));
  }, [dispatch]);

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, mode);
    }
  }, [mode]);

  const theme = React.useMemo(() => {
    const tokens = paletteByMode[mode];

    return createTheme({
      palette: {
        mode,
        primary: { main: tokens.accent },
        secondary: { main: tokens.textPrimary },
        success: { main: tokens.success },
        warning: { main: tokens.warning },
        error: { main: tokens.danger },
        background: {
          default: tokens.background,
          paper: tokens.paper,
        },
        text: {
          primary: tokens.textPrimary,
          secondary: tokens.textSecondary,
        },
        divider: tokens.border,
      },
      shape: {
        borderRadius: 18,
      },
      typography: {
        fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
        h4: {
          fontWeight: 700,
        },
        h6: {
          fontWeight: 700,
        },
        button: {
          textTransform: 'none',
          fontWeight: 600,
        },
      },
      components: {
        MuiCssBaseline: {
          styleOverrides: {
            body: {
              minHeight: '100vh',
              background:
                mode === 'dark'
                  ? 'radial-gradient(circle at top, #433127 0%, #16110d 58%, #0c0908 100%)'
                  : 'radial-gradient(circle at top, #fff7ed 0%, #f8f4ed 58%, #efe3d2 100%)',
            },
          },
        },
        MuiPaper: {
          styleOverrides: {
            root: {
              backgroundImage: 'none',
              backgroundColor: alpha(tokens.paper, mode === 'dark' ? 0.92 : 0.9),
              border: `1px solid ${alpha(tokens.border, 0.7)}`,
              boxShadow: `0 20px 55px ${alpha('#120f0d', mode === 'dark' ? 0.36 : 0.12)}`,
            },
          },
        },
      },
    });
  }, [mode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Navbar mode={mode} onToggleColorMode={() => setMode((current) => (current === 'light' ? 'dark' : 'light'))} />
      <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
            <Stack spacing={1.5}>
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={1.5}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', md: 'center' }}
              >
                <Typography variant="h4">SQL Database Lab</Typography>
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                  <Chip label={selectedTable || 'No table'} color="primary" />
                  <Chip label={`${tableDetails.length} tables`} variant="outlined" />
                  <Chip label={`${schema.length} columns`} variant="outlined" />
                  <Chip label={`${rows.length} rows`} variant="outlined" />
                  <Chip label={serverReady ? 'Online' : 'Offline'} color={serverReady ? 'success' : 'warning'} />
                </Stack>
              </Stack>
              {!serverReady && status === 'error' && (
                <Alert severity="warning" onClose={() => dispatch(clearError())}>
                  Start backend and refresh.
                </Alert>
              )}
              {error && status !== 'error' && (
                <Alert severity="info" onClose={() => dispatch(clearError())}>
                  {error}
                </Alert>
              )}
            </Stack>
          </Paper>

          <Grid container spacing={2}>
            <Grid item xs={12} md={3}>
              <Stack spacing={2}>
                <Paper sx={{ p: 2 }}>
                  <TableList />
                </Paper>
                <Paper sx={{ p: 2 }}>
                  <SchemaPanel />
                </Paper>
              </Stack>
            </Grid>

            <Grid item xs={12} md={9}>
              <Stack spacing={2}>
                <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
                  <SQLEditor />
                </Paper>

                <Paper sx={{ p: { xs: 2, md: 2.5 } }}>
                  <QueryExamples />
                </Paper>

                <Grid container spacing={2}>
                  <Grid item xs={12} lg={8}>
                    <Paper sx={{ p: 2 }}>
                      <ResultTable />
                    </Paper>
                  </Grid>
                  <Grid item xs={12} lg={4}>
                    <Stack spacing={2}>
                      <Paper sx={{ p: 2 }}>
                        <DiagnosticsPanel />
                      </Paper>
                      <Paper sx={{ p: 2 }}>
                        <CsvImportExport />
                      </Paper>
                    </Stack>
                  </Grid>
                </Grid>

                <Grid container spacing={2}>
                  <Grid item xs={12}>
                    <Paper sx={{ p: 2 }}>
                      <QueryHistory />
                    </Paper>
                  </Grid>
                </Grid>
              </Stack>
            </Grid>
          </Grid>
        </Stack>
      </Container>

      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            borderRadius: 14,
            border: '1px solid #ddccb8',
            fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
          },
        }}
      />
    </ThemeProvider>
  );
}

export default App;
