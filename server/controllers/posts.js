import PostMessage from '../models/postMessage.js';
import { createHttpError } from '../middleware/errorHandler.js';

const MAX_TITLE_LENGTH = 120;
const MAX_MESSAGE_LENGTH = 5000;
const MAX_CREATOR_LENGTH = 100;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MAX_SELECTED_FILE_LENGTH = 4 * 1024 * 1024;
const DEFAULT_PAGE_SIZE = 6;
const MAX_PAGE_SIZE = 50;
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const SORT_OPTIONS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  mostLiked: { likeCount: -1, createdAt: -1, _id: -1 },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseQueryText = (value, field, maxLength) => {
  if (value === undefined) {
    return '';
  }
  if (typeof value !== 'string') {
    throw createHttpError(400, `Query parameter "${field}" must be a string.`);
  }

  const text = value.trim();
  if (text.length > maxLength) {
    throw createHttpError(400, `Query parameter "${field}" must be ${maxLength} characters or fewer.`);
  }
  return text;
};

const parsePositiveInteger = (value, field, defaultValue, maxValue) => {
  if (value === undefined || value === '') {
    return defaultValue;
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw createHttpError(400, `Query parameter "${field}" must be a positive integer.`);
  }

  const parsedValue = Number(value);
  if (!Number.isSafeInteger(parsedValue) || parsedValue < 1 || parsedValue > maxValue) {
    throw createHttpError(400, `Query parameter "${field}" must be between 1 and ${maxValue}.`);
  }
  return parsedValue;
};

const addFieldError = (errors, field, message) => {
  errors.push({ field, message });
};

const normalizePostInput = (body) => {
  const errors = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createHttpError(400, 'Request body must be a JSON object.');
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const creator = body.creator === undefined ? '' : body.creator;
  const selectedFile = body.selectedFile === undefined || body.selectedFile === null
    ? ''
    : body.selectedFile;

  if (!title) {
    addFieldError(errors, 'title', 'Title is required.');
  } else if (title.length > MAX_TITLE_LENGTH) {
    addFieldError(errors, 'title', `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`);
  }

  if (!message) {
    addFieldError(errors, 'message', 'Message is required.');
  } else if (message.length > MAX_MESSAGE_LENGTH) {
    addFieldError(errors, 'message', `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
  }

  let normalizedCreator = '';
  if (typeof creator !== 'string') {
    addFieldError(errors, 'creator', 'Creator must be a string.');
  } else {
    normalizedCreator = creator.trim();
    if (normalizedCreator.length > MAX_CREATOR_LENGTH) {
      addFieldError(errors, 'creator', `Creator must be ${MAX_CREATOR_LENGTH} characters or fewer.`);
    }
  }

  if (typeof selectedFile !== 'string') {
    addFieldError(errors, 'selectedFile', 'Image data must be a string.');
  } else if (selectedFile.length > MAX_SELECTED_FILE_LENGTH) {
    addFieldError(errors, 'selectedFile', 'Image data must be 4 MB or smaller.');
  }

  let inputTags = body.tags;
  if (inputTags === undefined || inputTags === null || inputTags === '') {
    inputTags = [];
  } else if (typeof inputTags === 'string') {
    inputTags = inputTags.split(',');
  }

  if (!Array.isArray(inputTags) || inputTags.some((tag) => typeof tag !== 'string')) {
    addFieldError(errors, 'tags', 'Tags must be a comma-separated string or an array of strings.');
    inputTags = [];
  }

  const tags = [...new Set(inputTags
    .map((tag) => tag.trim().replace(/^#+/, ''))
    .filter(Boolean))];

  if (tags.length > MAX_TAGS) {
    addFieldError(errors, 'tags', `No more than ${MAX_TAGS} tags are allowed.`);
  }
  if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    addFieldError(errors, 'tags', `Each tag must be ${MAX_TAG_LENGTH} characters or fewer.`);
  }

  if (errors.length) {
    throw createHttpError(400, 'Post validation failed.', errors);
  }

  return {
    title,
    message,
    creator: normalizedCreator,
    tags,
    selectedFile,
  };
};

const validatePostId = (id) => {
  if (!OBJECT_ID_PATTERN.test(id)) {
    throw createHttpError(400, 'Invalid post ID.', {
      field: 'id',
      message: 'ID must be a 24-character hexadecimal MongoDB ObjectId.',
    });
  }
};

export const getPosts = async (req, res) => {
  const search = parseQueryText(req.query.search, 'search', 100);
  const tag = parseQueryText(req.query.tag, 'tag', MAX_TAG_LENGTH).replace(/^#+/, '');
  const sort = req.query.sort === undefined || req.query.sort === '' ? 'newest' : req.query.sort;
  const page = parsePositiveInteger(req.query.page, 'page', 1, 1000000);
  const limit = parsePositiveInteger(req.query.limit, 'limit', DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);

  if (typeof sort !== 'string' || !Object.prototype.hasOwnProperty.call(SORT_OPTIONS, sort)) {
    throw createHttpError(400, 'Query parameter "sort" must be newest, oldest, or mostLiked.');
  }

  const conditions = [];
  if (search) {
    const searchPattern = new RegExp(escapeRegex(search), 'i');
    conditions.push({
      $or: [
        { title: searchPattern },
        { message: searchPattern },
        { creator: searchPattern },
      ],
    });
  }
  if (tag) {
    conditions.push({
      tags: { $regex: `^#?${escapeRegex(tag)}$`, $options: 'i' },
    });
  }

  const query = conditions.length > 1 ? { $and: conditions } : conditions[0] || {};
  const totalPosts = await PostMessage.countDocuments(query);
  const totalPages = Math.ceil(totalPosts / limit);
  const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages);
  const posts = await PostMessage.find(query)
    .sort(SORT_OPTIONS[sort])
    .skip((currentPage - 1) * limit)
    .limit(limit);

  return res.status(200).json({
    posts,
    currentPage,
    totalPages,
    totalPosts,
  });
};

export const getPost = async (req, res) => {
  const { id } = req.params;
  validatePostId(id);

  const post = await PostMessage.findById(id);
  if (!post) {
    throw createHttpError(404, 'Post not found.');
  }

  return res.status(200).json(post);
};

export const createPost = async (req, res) => {
  const postData = normalizePostInput(req.body);
  const newPostMessage = new PostMessage(postData);
  await newPostMessage.save();

  return res.status(201).json(newPostMessage);
};

export const updatePost = async (req, res) => {
  const { id } = req.params;
  validatePostId(id);
  const postData = normalizePostInput(req.body);

  const updatedPost = await PostMessage.findByIdAndUpdate(
    id,
    postData,
    { new: true, runValidators: true },
  );
  if (!updatedPost) {
    throw createHttpError(404, 'Post not found.');
  }

  return res.status(200).json(updatedPost);
};

export const deletePost = async (req, res) => {
  const { id } = req.params;
  validatePostId(id);

  const deletedPost = await PostMessage.findByIdAndRemove(id);
  if (!deletedPost) {
    throw createHttpError(404, 'Post not found.');
  }

  return res.status(200).json({ message: 'Post deleted successfully.' });
};

export const likePost = async (req, res) => {
  const { id } = req.params;
  validatePostId(id);

  const updatedPost = await PostMessage.findByIdAndUpdate(
    id,
    { $inc: { likeCount: 1 } },
    { new: true },
  );
  if (!updatedPost) {
    throw createHttpError(404, 'Post not found.');
  }

  return res.status(200).json(updatedPost);
};
