import React, { useEffect, useState } from 'react';
import {
  Grid,
  CircularProgress,
  TextField,
  MenuItem,
  Button,
  Typography,
  Paper,
} from '@material-ui/core';
import { useDispatch, useSelector } from 'react-redux';

import Post from './Post/Post';
import useStyles from './styles';
import { getPosts } from '../../actions/posts';

const PAGE_SIZE = 6;

const Posts = ({ setCurrentId }) => {
  const {
    posts,
    currentPage,
    totalPages,
    totalPosts,
    isLoading,
    error,
  } = useSelector((state) => state.posts);
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const dispatch = useDispatch();
  const classes = useStyles();
  const hasActiveFilters = Boolean(search.trim() || tag.trim() || sort !== 'newest');

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(getPosts({
        search: search.trim(),
        tag: tag.trim(),
        sort,
        page,
        limit: PAGE_SIZE,
      }));
    }, 300);

    return () => clearTimeout(timer);
  }, [dispatch, search, tag, sort, page]);

  const resetFilters = () => {
    setSearch('');
    setTag('');
    setSort('newest');
    setPage(1);
  };

  const retry = () => dispatch(getPosts({
    search: search.trim(),
    tag: tag.trim(),
    sort,
    page,
    limit: PAGE_SIZE,
  }));

  return (
    <>
      <Paper className={classes.filterPanel}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={5}>
            <TextField
              label="Search memories"
              variant="outlined"
              size="small"
              fullWidth
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField
              label="Filter by tag"
              variant="outlined"
              size="small"
              fullWidth
              value={tag}
              onChange={(event) => {
                setTag(event.target.value);
                setPage(1);
              }}
            />
          </Grid>
          <Grid item xs={12} sm={2}>
            <TextField
              select
              label="Sort by"
              variant="outlined"
              size="small"
              fullWidth
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <MenuItem value="newest">Newest</MenuItem>
              <MenuItem value="oldest">Oldest</MenuItem>
              <MenuItem value="mostLiked">Most liked</MenuItem>
            </TextField>
          </Grid>
          <Grid item xs={12} sm={2}>
            <Button
              variant="outlined"
              fullWidth
              onClick={resetFilters}
              disabled={!search && !tag && sort === 'newest'}
            >
              Reset filters
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {error && (
        <Paper className={classes.errorBanner} role="alert">
          <Typography>{error}</Typography>
          <Button size="small" onClick={retry}>Retry</Button>
        </Paper>
      )}

      {isLoading ? (
        <div className={classes.loadingState}>
          <CircularProgress />
        </div>
      ) : posts.length ? (
        <Grid className={classes.container} container alignItems="stretch" spacing={3}>
          {posts.map((post) => (
            <Grid key={post._id} item xs={12} sm={6} md={6}>
              <Post post={post} setCurrentId={setCurrentId} />
            </Grid>
          ))}
        </Grid>
      ) : error ? null : (
        <Paper className={classes.emptyState}>
          <Typography variant="h6">
            {hasActiveFilters ? 'No matching memories' : 'No memories yet — create your first one!'}
          </Typography>
        </Paper>
      )}

      {!isLoading && totalPosts > 0 && (
        <div className={classes.pagination}>
          <Button
            variant="outlined"
            disabled={currentPage <= 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </Button>
          <Typography aria-live="polite">
            Page {currentPage} of {totalPages}
          </Typography>
          <Button
            variant="outlined"
            disabled={currentPage >= totalPages}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </>
  );
};

export default Posts;
