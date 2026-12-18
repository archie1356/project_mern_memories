import axios from 'axios';

const apiBaseUrl = process.env.REACT_APP_API_URL
  || (process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : '');
const url = `${apiBaseUrl.replace(/\/$/, '')}/posts`;

export const fetchPosts = (params) => axios.get(url, { params });
export const createPost = (newPost) => axios.post(url, newPost);
export const likePost = (id) => axios.patch(`${url}/${id}/likePost`);
export const updatePost = (id, updatedPost) => axios.patch(`${url}/${id}`, updatedPost);
export const deletePost = (id) => axios.delete(`${url}/${id}`);
