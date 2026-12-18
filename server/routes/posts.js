import express from 'express';

import { getPosts, getPost, createPost, updatePost, likePost, deletePost } from '../controllers/posts.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

router.get('/', asyncHandler(getPosts));
router.post('/', asyncHandler(createPost));
router.get('/:id', asyncHandler(getPost));
router.patch('/:id', asyncHandler(updatePost));
router.delete('/:id', asyncHandler(deletePost));
router.patch('/:id/likePost', asyncHandler(likePost));

export default router;