import React from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import UploadRoundedIcon from '@mui/icons-material/UploadRounded';
import toast from 'react-hot-toast';
import { useDispatch, useSelector } from 'react-redux';

import { exportRowsToCsv, normalizeTableName, parseCsvFile } from '../lib/csv';
import { importCsvTable } from '../store/sqlSlice';

function CsvImportExport() {
  const dispatch = useDispatch();
  const { rows, selectedTable } = useSelector((state) => state.sql);
  const [tableName, setTableName] = React.useState('imported_data');
  const [selectedFileName, setSelectedFileName] = React.useState('');
  const inputRef = React.useRef(null);

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setSelectedFileName(file.name);

    try {
      const parsedRows = await parseCsvFile(file);
      if (!parsedRows.length) {
        toast.error('Empty CSV.');
        return;
      }

      const suggestedTableName = normalizeTableName(tableName) || normalizeTableName(file.name.replace(/\.[^.]+$/, ''));
      if (!suggestedTableName) {
        toast.error('Use letters, numbers, and _.');
        return;
      }

      setTableName(suggestedTableName);
      await dispatch(importCsvTable({ tableName: suggestedTableName, rows: parsedRows })).unwrap();
      toast.success(`Imported: ${suggestedTableName}`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      event.target.value = '';
    }
  };

  const handleExport = () => {
    if (!rows.length) {
      toast.error('Nothing to export.');
      return;
    }

    const blob = new Blob([exportRowsToCsv(rows)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `${selectedTable || 'result'}_export.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('CSV exported');
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="h6">CSV</Typography>
      <TextField
        label="Table name"
        value={tableName}
        onChange={(event) => setTableName(event.target.value)}
        helperText="Letters, numbers, _"
      />
      {selectedFileName && (
        <Typography variant="body2" color="text.secondary">
          {selectedFileName}
        </Typography>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button variant="contained" startIcon={<UploadRoundedIcon />} onClick={() => inputRef.current?.click()}>
          Import
        </Button>
        <Button variant="outlined" startIcon={<DownloadRoundedIcon />} onClick={handleExport}>
          Export
        </Button>
      </Stack>
      <Alert severity="info" variant="outlined">
        Import adds a new table.
      </Alert>
      <input ref={inputRef} type="file" accept=".csv" hidden onChange={handleImport} />
    </Stack>
  );
}

export default CsvImportExport;
