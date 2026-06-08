import queryReducer from './query';

describe('query reducer', () => {
  it('returns initial state by default', () => {
    expect(queryReducer(undefined, { type: '@@INIT' })).toEqual({
      text: '',
      runId: 0,
    });
  });

  it('stores query text on SET_QUERY', () => {
    const nextState = queryReducer(undefined, {
      type: 'SET_QUERY',
      payload: 'SELECT * FROM people;',
    });

    expect(nextState).toEqual({
      text: 'SELECT * FROM people;',
      runId: 1,
    });
  });

  it('increments runId when the same query is submitted again', () => {
    const previousState = {
      text: 'SELECT * FROM people;',
      runId: 1,
    };
    const nextState = queryReducer(previousState, {
      type: 'SET_QUERY',
      payload: 'SELECT * FROM people;',
    });

    expect(nextState).toEqual({
      text: 'SELECT * FROM people;',
      runId: 2,
    });
  });

  it('resets query text on RESET_QUERY', () => {
    const nextState = queryReducer({ text: 'SELECT 1;', runId: 4 }, { type: 'RESET_QUERY' });
    expect(nextState).toEqual({
      text: '',
      runId: 5,
    });
  });
});
