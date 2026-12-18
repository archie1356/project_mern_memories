import React, { useEffect, useState } from 'react';
import {
  Card,
  CardActions,
  CardContent,
  CardMedia,
  Button,
  Typography,
  CircularProgress,
} from '@material-ui/core/';
import ThumbUpAltIcon from '@material-ui/icons/ThumbUpAlt';
import DeleteIcon from '@material-ui/icons/Delete';
import MoreHorizIcon from '@material-ui/icons/MoreHoriz';
import moment from 'moment';
import { useDispatch } from 'react-redux';

import { likePost, deletePost } from '../../../actions/posts';
import useStyles from './styles';

const FALLBACK_IMAGE = 'https://user-images.githubusercontent.com/194400/49531010-48dad180-f8b1-11e8-8d89-1e61320e1d82.png';

const Post = ({ post, setCurrentId }) => {
  const [imageSource, setImageSource] = useState(post.selectedFile || FALLBACK_IMAGE);
  const [isLiking, setIsLiking] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const dispatch = useDispatch();
  const classes = useStyles();
  const creator = typeof post.creator === 'string' && post.creator.trim()
    ? post.creator.trim()
    : 'Anonymous';
  const timestamp = post.createdAt ? moment(post.createdAt) : null;
  const timestampIsValid = timestamp && timestamp.isValid();
  const readableTimestamp = timestampIsValid ? timestamp.format('MMM D, YYYY') : 'Date unknown';

  useEffect(() => {
    setImageSource(post.selectedFile || FALLBACK_IMAGE);
  }, [post.selectedFile]);

  const handleLike = async () => {
    setIsLiking(true);
    await dispatch(likePost(post._id));
    setIsLiking(false);
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this memory? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(true);
    const deleted = await dispatch(deletePost(post._id));
    if (!deleted) {
      setIsDeleting(false);
    }
  };

  return (
    <Card className={classes.card}>
      <CardMedia
        component="img"
        className={classes.media}
        src={imageSource}
        alt={post.title || 'Memory image'}
        onError={() => {
          if (imageSource !== FALLBACK_IMAGE) {
            setImageSource(FALLBACK_IMAGE);
          }
        }}
      />
      <div className={classes.overlay}>
        <Typography variant="h6">{creator}</Typography>
        <Typography variant="body2">
          <time dateTime={timestampIsValid ? timestamp.toISOString() : undefined}>
            {readableTimestamp}
            {timestampIsValid ? ` (${timestamp.fromNow()})` : ''}
          </time>
        </Typography>
      </div>
      <div className={classes.overlay2}>
        <Button
          style={{ color: 'white' }}
          size="small"
          disabled={isLiking || isDeleting}
          aria-label={`Edit ${post.title || 'memory'}`}
          onClick={() => setCurrentId(post._id)}
        >
          <MoreHorizIcon fontSize="default" />
        </Button>
      </div>
      <div className={classes.details}>
        <Typography variant="body2" color="textSecondary" component="h2">
          {(post.tags || []).map((tag) => `#${tag} `)}
        </Typography>
      </div>
      <Typography className={classes.title} gutterBottom variant="h5" component="h2">
        {post.title}
      </Typography>
      <CardContent>
        <Typography variant="body2" color="textSecondary" component="p">{post.message}</Typography>
      </CardContent>
      <CardActions className={classes.cardActions}>
        <Button
          size="small"
          color="primary"
          disabled={isLiking || isDeleting}
          onClick={handleLike}
        >
          {isLiking ? <CircularProgress size={16} /> : <ThumbUpAltIcon fontSize="small" />}
          &nbsp; Like {post.likeCount}
        </Button>
        <Button
          size="small"
          color="primary"
          disabled={isLiking || isDeleting}
          onClick={handleDelete}
        >
          {isDeleting ? <CircularProgress size={16} /> : <DeleteIcon fontSize="small" />}
          &nbsp; {isDeleting ? 'Deleting...' : 'Delete'}
        </Button>
      </CardActions>
    </Card>
  );
};

export default Post;
