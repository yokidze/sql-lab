import reducer, { DEFAULT_SQL, resetSql, runSqlQuery, setSql } from './sqlSlice';

describe('sqlSlice reducer', () => {
  it('returns initial state', () => {
    const state = reducer(undefined, { type: '@@INIT' });

    expect(state.sql).toBe(DEFAULT_SQL);
    expect(state.runId).toBe(0);
    expect(state.history).toEqual([]);
  });

  it('stores query text', () => {
    const state = reducer(undefined, setSql('SELECT name FROM people;'));
    expect(state.sql).toBe('SELECT name FROM people;');
  });

  it('resets query text to the default example', () => {
    const previousState = {
      ...reducer(undefined, { type: '@@INIT' }),
      sql: 'SELECT city FROM people;',
      error: 'boom',
    };
    const state = reducer(previousState, resetSql());

    expect(state.sql).toBe(DEFAULT_SQL);
    expect(state.error).toBeNull();
  });

  it('increments runId on query start', () => {
    const state = reducer(undefined, runSqlQuery.pending('request-id', 'SELECT * FROM people;'));
    expect(state.runId).toBe(1);
    expect(state.status).toBe('running');
  });
});
