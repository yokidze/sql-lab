import { buildImportedRows, normalizeTableName } from './sqlRuntime';

describe('normalizeTableName', () => {
  it('accepts valid SQL identifiers', () => {
    expect(normalizeTableName('people_2026')).toBe('people_2026');
  });

  it('rejects invalid SQL identifiers', () => {
    expect(normalizeTableName('users table')).toBeNull();
    expect(normalizeTableName('1users')).toBeNull();
    expect(normalizeTableName('users;DROP')).toBeNull();
  });
});

describe('buildImportedRows', () => {
  it('normalizes CSV column names to safe identifiers', () => {
    const imported = buildImportedRows([
      {
        'First Name': 'Ada',
        '123age': '31',
        'city-name': 'London',
      },
    ]);

    expect(imported.columns).toEqual(['first_name', 'column_2_123age', 'city_name']);
    expect(imported.rows).toEqual([
      {
        first_name: 'Ada',
        column_2_123age: '31',
        city_name: 'London',
      },
    ]);
  });

  it('returns null for empty CSV payload', () => {
    const imported = buildImportedRows([{ name: '' }, { name: '   ' }]);
    expect(imported).toBeNull();
  });
});
