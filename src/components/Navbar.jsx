import React from 'react';
import { AppBar, Box, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';

function Navbar({ mode, onToggleColorMode }) {
  const isDark = mode === 'dark';

  return (
    <AppBar position="sticky">
      <Toolbar sx={{ minHeight: 64, px: { xs: 2, md: 3 } }}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="subtitle2" color="text.secondary">
            Diploma Project
          </Typography>
          <Typography variant="h6">SQL Database Lab</Typography>
        </Box>

        <Tooltip title={isDark ? 'Светлая тема' : 'Тёмная тема'}>
          <IconButton
            color="inherit"
            onClick={onToggleColorMode}
            aria-label="toggle color mode"
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              width: 38,
              height: 38,
            }}
          >
            {isDark ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}

export default Navbar;
