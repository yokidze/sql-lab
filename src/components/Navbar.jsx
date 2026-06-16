import React from 'react';
import { AppBar, Box, IconButton, Toolbar, Tooltip, Typography } from '@mui/material';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';

function Navbar({ mode, onToggleColorMode }) {
  const isDark = mode === 'dark';

  return (
    <AppBar position="sticky" color="transparent" elevation={0}>
      <Toolbar sx={{ minHeight: 72, px: { xs: 2, md: 4 } }}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h6">SQL Database Lab</Typography>
        </Box>

        <Tooltip title={isDark ? 'Light mode' : 'Dark mode'}>
          <IconButton
            color="inherit"
            onClick={onToggleColorMode}
            aria-label="toggle color mode"
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              width: 42,
              height: 42,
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
