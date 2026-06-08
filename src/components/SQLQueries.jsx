import React from 'react';
import {
  Box,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import toast from 'react-hot-toast';

const SAMPLE_QUERIES = [
  {
    title: 'Показать всех людей',
    query: 'SELECT * FROM people;',
  },
  {
    title: 'Люди старше 30 лет (по убыванию возраста)',
    query: 'SELECT first_name, last_name, age FROM people WHERE age > 30 ORDER BY age DESC;',
  },
  {
    title: 'Количество людей по странам',
    query:
      'SELECT country, COUNT(*) AS count_per_country FROM people GROUP BY country ORDER BY count_per_country DESC;',
  },
  {
    title: 'Средний возраст по странам (только > 40)',
    query: 'SELECT country, AVG(age) AS avg_age FROM people GROUP BY country HAVING AVG(age) > 40;',
  },
];

function SQLQueries() {
  const copyToClipboard = async (sql) => {
    try {
      await navigator.clipboard.writeText(sql);
      toast.success('Запрос скопирован', { position: 'bottom-center' });
    } catch (error) {
      console.error('Copy failed:', error);
      toast.error('Не удалось скопировать запрос', { position: 'bottom-center' });
    }
  };

  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        Нажмите на иконку справа, чтобы скопировать запрос.
      </Typography>

      <List disablePadding sx={{ mt: 1 }}>
        {SAMPLE_QUERIES.map((item, index) => (
          <React.Fragment key={item.query}>
            <ListItem
              disableGutters
              secondaryAction={
                <IconButton
                  onClick={() => copyToClipboard(item.query)}
                  size="small"
                  aria-label="copy query"
                  edge="end"
                  sx={{ border: '1px solid', borderColor: 'divider' }}
                >
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
              }
              sx={{ py: 1.1 }}
            >
              <ListItemText
                primary={
                  <Stack spacing={0.5}>
                    <Typography variant="caption" color="text.secondary">
                      Запрос {index + 1} • {item.title}
                    </Typography>
                    <Typography
                      variant="body2"
                      component="pre"
                      sx={{
                        whiteSpace: 'pre-wrap',
                        fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
                        margin: 0,
                        pr: 6,
                      }}
                    >
                      {item.query}
                    </Typography>
                  </Stack>
                }
              />
            </ListItem>
            {index < SAMPLE_QUERIES.length - 1 && <Divider />}
          </React.Fragment>
        ))}
      </List>
    </Box>
  );
}

export default SQLQueries;
