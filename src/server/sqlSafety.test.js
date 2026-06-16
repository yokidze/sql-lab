const { isReadOnlySql } = require('../../server/sqlSafety');

describe('isReadOnlySql', () => {
  it('allows SELECT statements', () => {
    expect(isReadOnlySql('SELECT * FROM people LIMIT 10;')).toEqual({
      ok: true,
      normalizedSql: 'SELECT * FROM people LIMIT 10',
    });
  });

  it('allows WITH statements', () => {
    const result = isReadOnlySql('WITH adults AS (SELECT * FROM people WHERE age >= 18) SELECT * FROM adults;');
    expect(result.ok).toBe(true);
  });

  it('blocks DROP statements', () => {
    expect(isReadOnlySql('DROP TABLE people;')).toEqual({
      ok: false,
      reason: 'Разрешены только SELECT и WITH запросы.',
    });
  });

  it('blocks DELETE statements', () => {
    expect(isReadOnlySql('DELETE FROM people;').ok).toBe(false);
  });

  it('blocks multiple statements', () => {
    expect(isReadOnlySql('SELECT * FROM people; SELECT * FROM people;')).toEqual({
      ok: false,
      reason: 'Разрешён только один SQL statement и только одна завершающая точка с запятой.',
    });
  });
});
