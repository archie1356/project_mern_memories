import {
  FETCH_ALL,
  FETCH_START,
  FETCH_ERROR,
  SET_ERROR,
  CLEAR_ERROR,
  CREATE,
  UPDATE,
  DELETE,
  LIKE,
} from '../constants/actionTypes';

const initialState = {
  posts: [],
  currentPage: 1,
  totalPages: 0,
  totalPosts: 0,
  isLoading: true,
  error: null,
  filters: {
    search: '',
    tag: '',
    sort: 'newest',
    page: 1,
    limit: 6,
  },
};

export default (state = initialState, action) => {
  switch (action.type) {
    case FETCH_START:
      return {
        ...state,
        isLoading: true,
        error: null,
        filters: action.payload,
      };
    case FETCH_ALL:
      return {
        ...state,
        posts: action.payload.posts,
        currentPage: action.payload.currentPage,
        totalPages: action.payload.totalPages,
        totalPosts: action.payload.totalPosts,
        isLoading: false,
        error: null,
        filters: { ...action.meta, page: action.payload.currentPage },
      };
    case FETCH_ERROR:
    case SET_ERROR:
      return { ...state, isLoading: false, error: action.payload };
    case CLEAR_ERROR:
      return { ...state, error: null };
    case LIKE:
    case UPDATE:
      return {
        ...state,
        posts: state.posts.map((post) => (post._id === action.payload._id ? action.payload : post)),
      };
    case CREATE:
      return {
        ...state,
        posts: [...state.posts, action.payload],
        totalPosts: state.totalPosts + 1,
      };
    case DELETE:
      return {
        ...state,
        posts: state.posts.filter((post) => post._id !== action.payload),
        totalPosts: Math.max(0, state.totalPosts - 1),
      };
    default:
      return state;
  }
};
