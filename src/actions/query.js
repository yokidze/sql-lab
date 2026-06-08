export const setQuery = (queryText) => ({
  type: 'SET_QUERY',
  payload: queryText,
});

export const resetQuery = () => ({
  type: 'RESET_QUERY',
});
