import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { DataGrid } from '@mui/x-data-grid';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import DownloadIcon from '@mui/icons-material/Download';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import HistoryIcon from '@mui/icons-material/History';
import RefreshIcon from '@mui/icons-material/Refresh';
import StorageIcon from '@mui/icons-material/Storage';
import TableChartIcon from '@mui/icons-material/TableChart';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import toast, { Toaster } from 'react-hot-toast';
import Papa from 'papaparse';
import { buildGridState } from '../lib/gridUtils';
import {
  buildImportedRows,
  createBaseTables,
  DEFAULT_TABLE_NAME,
  listTables,
  normalizeTableName,
  replaceTableFromRows,
  runQuery,
  selectAllRows,
} from '../lib/sqlRuntime';

const TAB_RESULT = 'result';
const TAB_HISTORY = 'history';
const TAB_ERRORS = 'errors';

const getStatusColor = (status) => {
  if (status === 'running') {
    return 'warning';
  }
  if (status === 'success') {
    return 'success';
  }
  if (status === 'error') {
    return 'error';
  }
  return 'default';
};

const getStatusLabel = (status) => {
  if (status === 'running') {
    return 'Выполняется';
  }
  if (status === 'success') {
    return 'Готово';
  }
  if (status === 'error') {
    return 'Ошибка';
  }
  return 'Ожидание';
};

function Result() {
  const queryRequest = useSelector((state) => state.query);
  const queryText = queryRequest.text;

  const [resultRows, setResultRows] = useState([]);
  const [columns, setColumns] = useState([{ field: 'id', headerName: 'ID', width: 80 }]);
  const [currentTableName, setCurrentTableName] = useState(DEFAULT_TABLE_NAME);
  const [tables, setTables] = useState([]);
  const [activeTab, setActiveTab] = useState(TAB_RESULT);
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [queryHistory, setQueryHistory] = useState([]);

  const [isImportDialogOpen, setImportDialogOpen] = useState(false);
  const [pendingImportedTable, setPendingImportedTable] = useState(null);
  const [tableNameInput, setTableNameInput] = useState('');

  const fileInputRef = useRef(null);

  const applyGridState = (rowsArray) => {
    const gridState = buildGridState(rowsArray);
    setResultRows(gridState.rows);
    setColumns(gridState.columns);
  };

  const refreshTables = async () => {
    const nextTables = await listTables();
    setTables(nextTables);
  };

  const loadTable = async (tableName) => {
    try {
      setStatus('running');
      setErrorMessage('');
      const rows = tableName === DEFAULT_TABLE_NAME ? await createBaseTables() : await selectAllRows(tableName);
      applyGridState(rows);
      setCurrentTableName(tableName);
      setActiveTab(TAB_RESULT);
      setStatus('success');
    } catch (error) {
      console.error('Table load failed:', error);
      setStatus('error');
      setErrorMessage(error.message);
      setActiveTab(TAB_ERRORS);
      toast.error('Не удалось загрузить таблицу', { position: 'bottom-center' });
    }
  };

  useEffect(() => {
    let isMounted = true;

    async function initializeWorkspace() {
      try {
        setStatus('running');
        const [nextTables, initialRows] = await Promise.all([listTables(), createBaseTables()]);
        if (!isMounted) {
          return;
        }

        setTables(nextTables);
        applyGridState(initialRows);
        setCurrentTableName(DEFAULT_TABLE_NAME);
        setStatus('success');
        toast.success('Backend и SQLite база готовы', { position: 'bottom-center' });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        console.error('Workspace initialization failed:', error);
        setStatus('error');
        setErrorMessage(error.message);
        setActiveTab(TAB_ERRORS);
        toast.error('Не удалось подключиться к backend API', { position: 'bottom-center' });
      }
    }

    initializeWorkspace();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function executeQuery() {
      try {
        setStatus('running');
        setErrorMessage('');

        if (!queryText || !queryText.trim()) {
          const rows = await selectAllRows(DEFAULT_TABLE_NAME);
          if (!isMounted) {
            return;
          }

          applyGridState(rows);
          setCurrentTableName(DEFAULT_TABLE_NAME);
          setStatus('success');
          setActiveTab(TAB_RESULT);
          return;
        }

        const startedAt = new Date();
        const queryResult = await runQuery(queryText);
        if (!isMounted) {
          return;
        }

        applyGridState(queryResult.rows);
        setCurrentTableName(queryResult.tableName);
        setStatus('success');
        setActiveTab(TAB_RESULT);
        setQueryHistory((history) => [
          {
            id: `${startedAt.getTime()}-${history.length}`,
            query: queryText.trim(),
            rows: queryResult.rows.length,
            tableName: queryResult.tableName,
            time: startedAt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            status: 'success',
          },
          ...history,
        ]);
        toast.success('Запрос выполнен через backend API', { position: 'bottom-center' });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        console.error('SQL execution failed:', error);
        setStatus('error');
        setErrorMessage(error.message);
        setActiveTab(TAB_ERRORS);
        setQueryHistory((history) => [
          {
            id: `${Date.now()}-${history.length}`,
            query: queryText.trim(),
            rows: 0,
            tableName: 'unknown',
            time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            status: 'error',
          },
          ...history,
        ]);
        toast.error(`Ошибка в SQL: ${error.message}`, { position: 'bottom-center' });
      }
    }

    executeQuery();

    return () => {
      isMounted = false;
    };
  }, [queryRequest.runId, queryText]);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const closeImportDialog = () => {
    setImportDialogOpen(false);
    setPendingImportedTable(null);
    setTableNameInput('');
  };

  const handleConfirmImport = async () => {
    if (!pendingImportedTable) {
      closeImportDialog();
      return;
    }

    const normalizedTableName = normalizeTableName(tableNameInput);
    if (!normalizedTableName) {
      setStatus('error');
      setErrorMessage('Имя таблицы должно содержать только латиницу, цифры и underscore.');
      setActiveTab(TAB_ERRORS);
      return;
    }

    try {
      setStatus('running');
      setErrorMessage('');
      const importedRows = await replaceTableFromRows(normalizedTableName, pendingImportedTable);
      applyGridState(importedRows);
      setCurrentTableName(normalizedTableName);
      await refreshTables();
      closeImportDialog();
      setActiveTab(TAB_RESULT);
      setStatus('success');
      toast.success(`Таблица ${normalizedTableName} сохранена в SQLite`, {
        position: 'bottom-center',
      });
    } catch (error) {
      console.error('Table import failed:', error);
      setStatus('error');
      setErrorMessage(error.message);
      setActiveTab(TAB_ERRORS);
      toast.error('Не удалось импортировать таблицу', { position: 'bottom-center' });
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const importedTable = buildImportedRows(results.data);
        if (!importedTable) {
          setStatus('error');
          setErrorMessage('CSV пуст или повреждён.');
          setActiveTab(TAB_ERRORS);
          return;
        }

        const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        const suggestedTableName = normalizeTableName(fileNameWithoutExt) || 'table';

        setPendingImportedTable(importedTable);
        setTableNameInput(suggestedTableName);
        setImportDialogOpen(true);
      },
      error: (error) => {
        console.error('CSV parse failed:', error);
        setStatus('error');
        setErrorMessage(error.message);
        setActiveTab(TAB_ERRORS);
      },
    });

    event.target.value = '';
  };

  const handleExportClick = () => {
    if (!resultRows.length) {
      setStatus('error');
      setErrorMessage('Таблица пуста, экспортировать нечего.');
      setActiveTab(TAB_ERRORS);
      return;
    }

    const csvString = Papa.unparse(resultRows);
    const blob = new Blob([csvString], { type: 'text/csv;charset=UTF-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${currentTableName || 'table'}_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Таблица ${currentTableName} экспортирована`, {
      position: 'bottom-center',
    });
  };

  return (
    <Stack spacing={1.5} sx={{ width: '100%' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.25}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' } }}
      >
        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
          <StorageIcon fontSize="small" />
          <Typography variant="h6">{currentTableName}</Typography>
          <Chip label={`${resultRows.length} rows`} size="small" variant="outlined" />
          <Chip
            label={getStatusLabel(status)}
            size="small"
            color={getStatusColor(status)}
            icon={status === 'running' ? <CircularProgress size={12} color="inherit" /> : undefined}
            variant={status === 'idle' ? 'outlined' : 'filled'}
          />
        </Stack>

        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          <Tooltip title="Обновить список таблиц">
            <IconButton
              aria-label="refresh tables"
              onClick={() => refreshTables().catch((error) => setErrorMessage(error.message))}
              sx={{ border: '1px solid', borderColor: 'divider' }}
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button startIcon={<UploadFileIcon />} variant="contained" color="secondary" onClick={handleImportClick}>
            Импорт
          </Button>
          <Button startIcon={<DownloadIcon />} variant="outlined" onClick={handleExportClick}>
            Экспорт
          </Button>
        </Stack>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '260px minmax(0, 1fr)' },
          gap: 1.5,
          minHeight: 620,
        }}
      >
        <Box
          sx={{
            border: '1px solid',
            borderColor: (theme) => alpha(theme.palette.divider, 0.78),
            borderRadius: 2,
            p: 1,
            backgroundColor: (theme) => alpha(theme.palette.background.paper, theme.palette.mode === 'dark' ? 0.38 : 0.56),
            backdropFilter: 'blur(18px)',
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1, py: 0.75 }}>
            <TableChartIcon fontSize="small" />
            <Typography variant="subtitle2">Таблицы SQLite</Typography>
          </Stack>
          <Divider sx={{ my: 0.75 }} />
          {tables.length ? (
            <List disablePadding>
              {tables.map((table) => (
                <ListItemButton
                  key={table.name}
                  selected={table.name === currentTableName}
                  onClick={() => loadTable(table.name)}
                  sx={{
                    borderRadius: 1,
                    mb: 0.5,
                    '&.Mui-selected': {
                      backgroundColor: (theme) => alpha(theme.palette.secondary.main, 0.16),
                    },
                  }}
                >
                  <ListItemText
                    primary={table.name}
                    secondary={`${table.rowCount} строк`}
                    primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                  />
                </ListItemButton>
              ))}
            </List>
          ) : (
            <Alert severity="info" variant="outlined">
              Таблицы пока не загружены.
            </Alert>
          )}
        </Box>

        <Box sx={{ minWidth: 0 }}>
          <Tabs
            value={activeTab}
            onChange={(event, nextTab) => setActiveTab(nextTab)}
            sx={{
              minHeight: 42,
              mb: 1,
              '& .MuiTab-root': { minHeight: 42 },
            }}
          >
            <Tab value={TAB_RESULT} icon={<TableChartIcon fontSize="small" />} iconPosition="start" label="Результат" />
            <Tab value={TAB_HISTORY} icon={<HistoryIcon fontSize="small" />} iconPosition="start" label="История" />
            <Tab value={TAB_ERRORS} icon={<ErrorOutlineIcon fontSize="small" />} iconPosition="start" label="Диагностика" />
          </Tabs>

          {activeTab === TAB_RESULT && (
            <Box sx={{ height: 560, width: '100%' }}>
              {resultRows.length ? (
                <DataGrid
                  rows={resultRows}
                  columns={columns}
                  getRowId={(row) => row.id}
                  disableSelectionOnClick
                  pageSize={10}
                  rowsPerPageOptions={[10, 25, 50]}
                  sx={{
                    '& .MuiDataGrid-cell:focus, & .MuiDataGrid-columnHeader:focus': {
                      outline: 'none',
                    },
                    '& .MuiDataGrid-row:hover': {
                      backgroundColor: 'action.hover',
                    },
                  }}
                />
              ) : (
                <Stack
                  spacing={1}
                  alignItems="center"
                  justifyContent="center"
                  sx={{
                    height: '100%',
                    border: '1px dashed',
                    borderColor: 'divider',
                    borderRadius: 2,
                    color: 'text.secondary',
                  }}
                >
                  <CloudDoneIcon />
                  <Typography variant="subtitle2">Нет строк для отображения</Typography>
                  <Typography variant="body2">Запустите SELECT-запрос или выберите другую таблицу.</Typography>
                </Stack>
              )}
            </Box>
          )}

          {activeTab === TAB_HISTORY && (
            <Stack spacing={1}>
              {queryHistory.length ? (
                queryHistory.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 1.25,
                      backgroundColor: (theme) => alpha(theme.palette.background.paper, 0.4),
                    }}
                  >
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between">
                      <Typography variant="caption" color="text.secondary">
                        {item.time} · {item.tableName} · {item.rows} строк
                      </Typography>
                      <Chip
                        size="small"
                        color={item.status === 'success' ? 'success' : 'error'}
                        label={item.status === 'success' ? 'Успешно' : 'Ошибка'}
                      />
                    </Stack>
                    <Typography
                      variant="body2"
                      component="pre"
                      sx={{
                        mt: 0.75,
                        whiteSpace: 'pre-wrap',
                        fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
                        marginBottom: 0,
                      }}
                    >
                      {item.query}
                    </Typography>
                  </Box>
                ))
              ) : (
                <Alert severity="info" variant="outlined">
                  История появится после первого выполненного SQL-запроса.
                </Alert>
              )}
            </Stack>
          )}

          {activeTab === TAB_ERRORS && (
            <Alert
              severity={status === 'error' ? 'error' : 'success'}
              variant="outlined"
              icon={status === 'error' ? <ErrorOutlineIcon /> : <CloudDoneIcon />}
            >
              {status === 'error'
                ? errorMessage || 'Произошла ошибка.'
                : 'Ошибок нет. Backend API и SQLite доступны.'}
            </Alert>
          )}
        </Box>
      </Box>

      <input
        type="file"
        accept=".csv"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      <Dialog open={isImportDialogOpen} onClose={closeImportDialog} fullWidth maxWidth="sm">
        <DialogTitle>Импорт новой таблицы</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Имя таблицы"
            fullWidth
            value={tableNameInput}
            onChange={(event) => setTableNameInput(event.target.value)}
            helperText="Только латиница, цифры и underscore"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeImportDialog}>Отмена</Button>
          <Button variant="contained" onClick={handleConfirmImport}>
            Импортировать
          </Button>
        </DialogActions>
      </Dialog>

      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            borderRadius: '8px',
            border: '1px solid #dbe0ea',
            fontFamily: '"Space Grotesk", "Manrope", "Segoe UI", sans-serif',
          },
        }}
      />
    </Stack>
  );
}

export default Result;
