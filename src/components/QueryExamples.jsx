import React from 'react';
import { Button, Collapse, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import toast from 'react-hot-toast';
import { useDispatch } from 'react-redux';

import { runSqlQuery, setSql } from '../store/sqlSlice';

const EXAMPLES = [
  {
    title: 'Preview',
    sql: 'SELECT * FROM people LIMIT 10;',
  },
  {
    title: 'Columns',
    sql: 'SELECT name, age, city FROM people;',
  },
  {
    title: 'Filter',
    sql: 'SELECT * FROM people WHERE age >= 18;',
  },
  {
    title: 'Group',
    sql: 'SELECT city, COUNT(*) AS count FROM people GROUP BY city;',
  },
  {
    title: 'CTE',
    sql: 'WITH strong_students AS (SELECT * FROM people WHERE score >= 90) SELECT name, city, score FROM strong_students ORDER BY score DESC;',
  },
];

function QueryExamples() {
  const dispatch = useDispatch();
  const [expanded, setExpanded] = React.useState(false);

  const copySql = async (sql) => {
    try {
      await navigator.clipboard.writeText(sql);
      toast.success('Copied');
    } catch (error) {
      toast.error('Copy failed');
    }
  };

  return (
    <Stack spacing={1.25}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography variant="subtitle1">Examples</Typography>
        <Tooltip title={expanded ? 'Hide' : 'Show'}>
          <IconButton onClick={() => setExpanded((value) => !value)} aria-label="toggle query examples">
            {expanded ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
          </IconButton>
        </Tooltip>
      </Stack>

      <Collapse
        in={expanded}
        timeout="auto"
        unmountOnExit
        sx={{
          minWidth: 0,
          width: '100%',
          '& .MuiCollapse-wrapper': {
            width: '100%',
            minWidth: 0,
          },
          '& .MuiCollapse-wrapperInner': {
            width: '100%',
            minWidth: 0,
          },
        }}
      >
        <Stack spacing={1} sx={{ minWidth: 0, width: '100%' }}>
          {EXAMPLES.map((example) => (
            <Stack
              key={example.sql}
              spacing={1}
              sx={{
                minWidth: 0,
                width: '100%',
                overflow: 'hidden',
                boxSizing: 'border-box',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2.5,
                p: 1.5,
              }}
            >
              <Typography variant="subtitle2">{example.title}</Typography>
              <Typography
                component="pre"
                sx={{
                  display: 'block',
                  m: 0,
                  p: 1,
                  width: '100%',
                  minWidth: 0,
                  boxSizing: 'border-box',
                  borderRadius: 1.5,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  wordBreak: 'break-word',
                  maxWidth: '100%',
                  overflow: 'hidden',
                  backgroundColor: 'action.hover',
                  fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                {example.sql}
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ minWidth: 0, width: '100%' }}>
                <Button
                  size="small"
                  startIcon={<EditRoundedIcon />}
                  onClick={() => dispatch(setSql(example.sql))}
                  sx={{ minWidth: 0 }}
                >
                  Use
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<PlayArrowRoundedIcon />}
                  onClick={() => {
                    dispatch(setSql(example.sql));
                    dispatch(runSqlQuery(example.sql));
                  }}
                  sx={{ minWidth: 0 }}
                >
                  Run
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ContentCopyRoundedIcon />}
                  onClick={() => copySql(example.sql)}
                  sx={{ minWidth: 0 }}
                >
                  Copy
                </Button>
              </Stack>
            </Stack>
          ))}
        </Stack>
      </Collapse>
    </Stack>
  );
}

export default QueryExamples;
