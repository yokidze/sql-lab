import { normalizeCsvRows, normalizeTableName } from './csv';

describe('normalizeTableName', () => {
  it('accepts valid SQL identifiers', () => {
    expect(normalizeTableName('people_2026')).toBe('people_2026');
  });

  it('rejects invalid SQL identifiers', () => {
    expect(normalizeTableName('users table')).toBeNull();
    expect(normalizeTableName('1users')).toBeNull();
  });
});

describe('normalizeCsvRows', () => {
  it('normalizes CSV column names', () => {
    expect(
      normalizeCsvRows([
        {
          'First Name': 'Ada',
          '123age': '31',
          City: 'London',
        },
      ])
    ).toEqual([
      {
        first_name: 'Ada',
        column_123age: '31',
        city: 'London',
      },
    ]);
  });

  it('drops empty rows', () => {
    expect(normalizeCsvRows([{ name: '' }, { name: '   ' }])).toEqual([]);
  });
});
