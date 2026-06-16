import { configureStore } from '@reduxjs/toolkit';

import sqlReducer from './sqlSlice';

const store = configureStore({
  reducer: {
    sql: sqlReducer,
  },
});

export default store;
