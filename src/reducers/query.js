const initialState = {
  text: '',
  runId: 0,
};

const queryReducer = (state = initialState, action) => {
  switch (action.type) {
    case 'SET_QUERY':
      return {
        text: action.payload,
        runId: state.runId + 1,
      };
    case 'RESET_QUERY':
      return {
        ...initialState,
        runId: state.runId + 1,
      };
    default:
      return state;
  }
};

export default queryReducer;
