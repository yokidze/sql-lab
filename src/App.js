import React from 'react';
import CssBaseline from '@mui/material/CssBaseline';
import useMediaQuery from '@mui/material/useMediaQuery';
import { alpha, createTheme, ThemeProvider } from '@mui/material/styles';
import Main from './components/Main';
import Navbar from './components/Navbar';

const STORAGE_KEY = 'sql-editor-color-mode';

const paletteByMode = {
  light: {
    background: '#f6f8fb',
    paper: '#ffffff',
    textPrimary: '#111827',
    textSecondary: '#637083',
    border: '#d8e0ea',
    accent: '#1473e6',
    success: '#0f9f6e',
    warning: '#b7791f',
    danger: '#d92d20',
  },
  dark: {
    background: '#080b10',
    paper: '#121821',
    textPrimary: '#f4f7fb',
    textSecondary: '#9aa7b8',
    border: '#2d3748',
    accent: '#64d2ff',
    success: '#36d399',
    warning: '#f6c453',
    danger: '#ff6b6b',
  },
};

function App() {
  const prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)');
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
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, mode);
    }
  }, [mode]);

  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const storedMode = window.localStorage.getItem(STORAGE_KEY);
    if (!storedMode) {
      setMode(prefersDarkMode ? 'dark' : 'light');
    }
  }, [prefersDarkMode]);

  const theme = React.useMemo(() => {
    const tokens = paletteByMode[mode];

    return createTheme({
      palette: {
        mode,
        primary: { main: tokens.textPrimary },
        secondary: { main: tokens.accent },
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
        borderRadius: 8,
      },
      typography: {
        fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
        h4: {
          fontWeight: 600,
          letterSpacing: 0,
        },
        h6: {
          fontWeight: 600,
          letterSpacing: 0,
        },
        subtitle2: {
          fontWeight: 600,
          letterSpacing: 0,
        },
        button: {
          textTransform: 'none',
          fontWeight: 500,
          letterSpacing: 0,
        },
      },
      components: {
        MuiCssBaseline: {
          styleOverrides: {
            body: {
              minHeight: '100vh',
              background:
                mode === 'dark'
                  ? 'linear-gradient(135deg, #080b10 0%, #111827 48%, #0b1320 100%)'
                  : 'linear-gradient(135deg, #f6f8fb 0%, #eaf2fb 52%, #f8fbff 100%)',
            },
            '*': {
              scrollbarWidth: 'thin',
              scrollbarColor: `${alpha(tokens.textSecondary, 0.45)} transparent`,
            },
          },
        },
        MuiAppBar: {
          styleOverrides: {
            root: {
              backgroundColor: alpha(tokens.paper, mode === 'dark' ? 0.55 : 0.62),
              borderBottom: `1px solid ${alpha(tokens.border, 0.7)}`,
              backdropFilter: 'blur(22px) saturate(170%)',
              WebkitBackdropFilter: 'blur(22px) saturate(170%)',
              color: tokens.textPrimary,
              boxShadow: `0 18px 45px ${alpha('#000000', mode === 'dark' ? 0.28 : 0.08)}`,
            },
          },
        },
        MuiPaper: {
          styleOverrides: {
            root: {
              backgroundImage: 'none',
              backgroundColor: alpha(tokens.paper, mode === 'dark' ? 0.55 : 0.66),
              borderColor: alpha(tokens.border, 0.74),
              backdropFilter: 'blur(26px) saturate(180%)',
              WebkitBackdropFilter: 'blur(26px) saturate(180%)',
              boxShadow: `inset 0 1px 0 ${alpha('#ffffff', mode === 'dark' ? 0.08 : 0.65)}, 0 22px 70px ${alpha(
                '#223047',
                mode === 'dark' ? 0.18 : 0.11
              )}`,
            },
          },
        },
        MuiButton: {
          styleOverrides: {
            root: {
              borderRadius: 8,
              minHeight: 40,
              paddingInline: 14,
            },
            contained: {
              boxShadow: 'none',
            },
          },
        },
        MuiOutlinedInput: {
          styleOverrides: {
            root: {
              backgroundColor: alpha(tokens.paper, mode === 'dark' ? 0.34 : 0.64),
              backdropFilter: 'blur(14px)',
              '& fieldset': {
                borderColor: alpha(tokens.border, 0.8),
              },
            },
          },
        },
        MuiDataGrid: {
          styleOverrides: {
            root: {
              border: `1px solid ${alpha(tokens.border, 0.82)}`,
              borderRadius: 8,
              backgroundColor: alpha(tokens.paper, mode === 'dark' ? 0.42 : 0.6),
              backdropFilter: 'blur(18px)',
            },
            columnHeaders: {
              borderBottom: `1px solid ${alpha(tokens.border, 0.85)}`,
              backgroundColor: alpha(tokens.textPrimary, mode === 'dark' ? 0.08 : 0.035),
            },
            cell: {
              borderBottom: `1px solid ${alpha(tokens.border, 0.7)}`,
            },
            footerContainer: {
              borderTop: `1px solid ${alpha(tokens.border, 0.85)}`,
            },
          },
        },
      },
    });
  }, [mode]);

  const toggleColorMode = () => {
    setMode((previousMode) => (previousMode === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Navbar mode={mode} onToggleColorMode={toggleColorMode} />
      <Main />
    </ThemeProvider>
  );
}

export default App;
