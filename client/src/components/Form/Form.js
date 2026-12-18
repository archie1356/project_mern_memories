import React, { useState, useEffect, useRef } from 'react';
import {
  TextField,
  Button,
  Typography,
  Paper,
  CircularProgress,
} from '@material-ui/core';
import { useDispatch, useSelector } from 'react-redux';
import FileBase from 'react-file-base64';

import useStyles from './styles';
import { createPost, updatePost } from '../../actions/posts';
import { CLEAR_ERROR } from '../../constants/actionTypes';

const MAX_TITLE_LENGTH = 120;
const MAX_MESSAGE_LENGTH = 5000;
const MAX_CREATOR_LENGTH = 100;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MAX_IMAGE_LENGTH = 4 * 1024 * 1024;
const EMPTY_POST = {
  creator: '',
  title: '',
  message: '',
  tags: '',
  selectedFile: '',
};

const getTags = (tags) => tags
  .split(',')
  .map((tag) => tag.trim().replace(/^#+/, ''))
  .filter(Boolean)
  .filter((tag, index, normalizedTags) => normalizedTags.indexOf(tag) === index);

const Form = ({ currentId, setCurrentId }) => {
  const [postData, setPostData] = useState(EMPTY_POST);
  const [errors, setErrors] = useState({});
  const [imageWarning, setImageWarning] = useState('');
  const [imageError, setImageError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const post = useSelector((state) => (
    currentId ? state.posts.posts.find((message) => message._id === currentId) : null
  ));
  const previousPostId = useRef(null);
  const dispatch = useDispatch();
  const classes = useStyles();

  useEffect(() => {
    if (post && post._id !== previousPostId.current) {
      previousPostId.current = post._id;
      setPostData({
        ...post,
        creator: typeof post.creator === 'string' ? post.creator : '',
        title: typeof post.title === 'string' ? post.title : '',
        message: typeof post.message === 'string' ? post.message : '',
        tags: Array.isArray(post.tags) ? post.tags.join(', ') : '',
        selectedFile: typeof post.selectedFile === 'string' ? post.selectedFile : '',
      });
      setErrors({});
      setImageError('');
      setImageWarning('');
    }
    if (!currentId) {
      previousPostId.current = null;
    }
  }, [post, currentId]);

  const clear = () => {
    setCurrentId(0);
    setPostData(EMPTY_POST);
    setErrors({});
    setImageError('');
    setImageWarning('');
    dispatch({ type: CLEAR_ERROR });
  };

  const updateField = (field, value) => {
    setPostData({ ...postData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' });
    }
  };

  const handleFileSelect = (base64) => {
    if (typeof base64 !== 'string') {
      setImageError('The selected file could not be read.');
      setImageWarning('');
      return;
    }
    if (base64.length > MAX_IMAGE_LENGTH) {
      setImageError('Image data must be 4 MiB or smaller.');
      setImageWarning('');
      return;
    }

    setImageError('');
    setImageWarning(base64.length >= MAX_IMAGE_LENGTH * 0.8
      ? 'Image is approaching the 4 MiB limit.'
      : '');
    updateField('selectedFile', base64);
  };

  const validate = () => {
    const nextErrors = {};
    const tags = getTags(postData.tags);

    if (!postData.title.trim()) {
      nextErrors.title = 'Title is required.';
    } else if (postData.title.trim().length > MAX_TITLE_LENGTH) {
      nextErrors.title = `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`;
    }

    if (!postData.message.trim()) {
      nextErrors.message = 'Message is required.';
    } else if (postData.message.trim().length > MAX_MESSAGE_LENGTH) {
      nextErrors.message = `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
    }

    if (postData.creator.trim().length > MAX_CREATOR_LENGTH) {
      nextErrors.creator = `Creator must be ${MAX_CREATOR_LENGTH} characters or fewer.`;
    }
    if (tags.length > MAX_TAGS) {
      nextErrors.tags = `No more than ${MAX_TAGS} tags are allowed.`;
    } else if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
      nextErrors.tags = `Each tag must be ${MAX_TAG_LENGTH} characters or fewer.`;
    }
    if (imageError) {
      nextErrors.selectedFile = imageError;
    }

    setErrors(nextErrors);
    return { nextErrors, tags };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    const { nextErrors, tags } = validate();
    if (Object.keys(nextErrors).length) {
      return;
    }

    const postPayload = {
      ...postData,
      creator: postData.creator.trim(),
      title: postData.title.trim(),
      message: postData.message.trim(),
      tags,
    };

    setIsSubmitting(true);
    try {
      const savedPost = currentId
        ? await dispatch(updatePost(currentId, postPayload))
        : await dispatch(createPost(postPayload));
      if (savedPost) {
        clear();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Paper className={classes.paper}>
      <form autoComplete="off" noValidate className={`${classes.root} ${classes.form}`} onSubmit={handleSubmit}>
        <Typography variant="h6">
          {currentId ? `Editing "${post ? post.title : 'memory'}"` : 'Creating a Memory'}
        </Typography>
        <TextField
          name="creator"
          variant="outlined"
          label="Creator"
          fullWidth
          disabled={isSubmitting}
          value={postData.creator}
          error={Boolean(errors.creator)}
          helperText={errors.creator}
          onChange={(e) => updateField('creator', e.target.value)}
        />
        <TextField
          name="title"
          variant="outlined"
          label="Title"
          fullWidth
          disabled={isSubmitting}
          value={postData.title}
          error={Boolean(errors.title)}
          helperText={errors.title}
          onChange={(e) => updateField('title', e.target.value)}
        />
        <TextField
          name="message"
          variant="outlined"
          label="Message"
          fullWidth
          multiline
          rows={4}
          disabled={isSubmitting}
          value={postData.message}
          error={Boolean(errors.message)}
          helperText={errors.message}
          onChange={(e) => updateField('message', e.target.value)}
        />
        <TextField
          name="tags"
          variant="outlined"
          label="Tags (comma separated)"
          fullWidth
          disabled={isSubmitting}
          value={postData.tags}
          error={Boolean(errors.tags)}
          helperText={errors.tags || 'Up to 10 tags; each can be 30 characters.'}
          onChange={(e) => updateField('tags', e.target.value)}
        />
        <div className={classes.fileInput}>
          <FileBase
            type="file"
            multiple={false}
            disabled={isSubmitting}
            onDone={({ base64 }) => handleFileSelect(base64)}
          />
          {imageWarning && <Typography className={classes.imageWarning}>{imageWarning}</Typography>}
          {errors.selectedFile && <Typography color="error">{errors.selectedFile}</Typography>}
        </div>
        <Button
          className={classes.buttonSubmit}
          variant="contained"
          color="primary"
          size="large"
          type="submit"
          fullWidth
          disabled={isSubmitting}
        >
          {isSubmitting ? <><CircularProgress size={18} />&nbsp; Saving...</> : 'Submit'}
        </Button>
        <Button
          variant="contained"
          color="secondary"
          size="small"
          type="button"
          onClick={clear}
          fullWidth
          disabled={isSubmitting}
        >
          Clear
        </Button>
      </form>
    </Paper>
  );
};

export default Form;
