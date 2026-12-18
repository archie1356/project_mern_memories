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

import * as api from '../api/index.js';

const getErrorMessage = (error) => {
  const response = error.response && error.response.data;
  if (response && response.success === false && response.message) {
    const details = response.details;
    const detailMessages = Array.isArray(details)
      ? details.map((detail) => detail.message).filter(Boolean)
      : details && details.message
        ? [details.message]
        : [];
    return [response.message, ...detailMessages].join(' ');
  }

  if (response && response.message) {
    return response.message;
  }
  if (!error.response) {
    return 'Unable to reach the API. Check that the server is running.';
  }
  return error.message || 'The request failed.';
};

export const getPosts = (params) => async (dispatch, getState) => {
  const filters = { ...getState().posts.filters, ...params };
  dispatch({ type: FETCH_START, payload: filters });

  try {
    const { data } = await api.fetchPosts(filters);
    dispatch({ type: FETCH_ALL, payload: data, meta: filters });
    return data;
  } catch (error) {
    dispatch({ type: FETCH_ERROR, payload: getErrorMessage(error) });
    return null;
  }
};

export const createPost = (post) => async (dispatch, getState) => {
  dispatch({ type: CLEAR_ERROR });
  try {
    const { data } = await api.createPost(post);
    dispatch({ type: CREATE, payload: data });
    await dispatch(getPosts(getState().posts.filters));
    return data;
  } catch (error) {
    dispatch({ type: SET_ERROR, payload: getErrorMessage(error) });
    return null;
  }
};

export const updatePost = (id, post) => async (dispatch, getState) => {
  dispatch({ type: CLEAR_ERROR });
  try {
    const { data } = await api.updatePost(id, post);
    dispatch({ type: UPDATE, payload: data });
    await dispatch(getPosts(getState().posts.filters));
    return data;
  } catch (error) {
    dispatch({ type: SET_ERROR, payload: getErrorMessage(error) });
    return null;
  }
};

export const likePost = (id) => async (dispatch, getState) => {
  dispatch({ type: CLEAR_ERROR });
  try {
    const { data } = await api.likePost(id);
    dispatch({ type: LIKE, payload: data });
    await dispatch(getPosts(getState().posts.filters));
    return data;
  } catch (error) {
    dispatch({ type: SET_ERROR, payload: getErrorMessage(error) });
    return null;
  }
};

export const deletePost = (id) => async (dispatch, getState) => {
  dispatch({ type: CLEAR_ERROR });
  try {
    await api.deletePost(id);
    dispatch({ type: DELETE, payload: id });
    await dispatch(getPosts(getState().posts.filters));
    return true;
  } catch (error) {
    dispatch({ type: SET_ERROR, payload: getErrorMessage(error) });
    return false;
  }
};
