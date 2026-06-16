import React from 'react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';

import ResultTable from './ResultTable';

jest.mock('@mui/x-data-grid', () => ({
  DataGrid: ({ rows }) => <div data-testid="data-grid">{rows.length} rows</div>,
}));

function renderWithStore(preloadedState) {
  const store = configureStore({
    reducer: {
      sql: (state = preloadedState.sql) => state,
    },
  });

  return render(
    <Provider store={store}>
      <ResultTable />
    </Provider>
  );
}

describe('ResultTable', () => {
  it('passes rows to DataGrid', () => {
    renderWithStore({
      sql: {
        columns: ['id', 'name'],
        rows: [
          { id: 1, name: 'Ada' },
          { id: 2, name: 'Grace' },
        ],
        status: 'ready',
      },
    });

    expect(screen.getByTestId('data-grid').textContent).toBe('2 rows');
  });
});
