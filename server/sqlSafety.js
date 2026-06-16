const FORBIDDEN_KEYWORDS = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|PRAGMA|ATTACH|DETACH|VACUUM|REINDEX|ANALYZE|REPLACE)\b/i;

function trimTrailingSemicolon(sql) {
  return sql.trim().replace(/;\s*$/, '');
}

function countTopLevelSemicolons(sql) {
  let count = 0;
  let singleQuote = false;
  let doubleQuote = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const nextChar = sql[index + 1];

    if (char === "'" && !doubleQuote) {
      if (singleQuote && nextChar === "'") {
        index += 1;
        continue;
      }
      singleQuote = !singleQuote;
      continue;
    }

    if (char === '"' && !singleQuote) {
      if (doubleQuote && nextChar === '"') {
        index += 1;
        continue;
      }
      doubleQuote = !doubleQuote;
      continue;
    }

    if (!singleQuote && !doubleQuote && char === ';') {
      count += 1;
    }
  }

  return count;
}

function isReadOnlySql(sql) {
  const rawSql = String(sql ?? '');
  const trimmedSql = rawSql.trim();

  if (!trimmedSql) {
    return {
      ok: false,
      reason: 'Введите SQL-запрос.',
    };
  }

  if (!/^(SELECT|WITH)\b/i.test(trimmedSql)) {
    return {
      ok: false,
      reason: 'Разрешены только SELECT и WITH запросы.',
    };
  }

  const semicolonCount = countTopLevelSemicolons(trimmedSql);
  if (semicolonCount > 1 || (semicolonCount === 1 && !/;\s*$/.test(trimmedSql))) {
    return {
      ok: false,
      reason: 'Разрешён только один SQL statement и только одна завершающая точка с запятой.',
    };
  }

  const normalizedSql = trimTrailingSemicolon(trimmedSql);
  if (FORBIDDEN_KEYWORDS.test(normalizedSql)) {
    return {
      ok: false,
      reason: 'Обнаружена запрещённая SQL-команда. Используйте только read-only запросы.',
    };
  }

  return {
    ok: true,
    normalizedSql,
  };
}

module.exports = {
  isReadOnlySql,
  trimTrailingSemicolon,
};
