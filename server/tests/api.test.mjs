import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';

const API_BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000').replace(/\/$/, '');
const createdPostIds = new Set();
const uniqueToken = randomUUID().replace(/-/g, '');

const request = async (path, { method = 'GET', body, rawBody } = {}) => {
  const headers = {};
  let requestBody;

  if (rawBody !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = rawBody;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: requestBody,
    });
  } catch (error) {
    throw new Error('Could not reach the API. Start the server before running this suite.');
  }

  const responseText = await response.text();
  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch (error) {
      data = { unparsedResponse: true };
    }
  }

  return { response, data };
};

const assertApiError = ({ response, data }, status) => {
  assert.equal(response.status, status);
  assert.equal(data.success, false);
  assert.equal(typeof data.message, 'string');
  assert.ok(Object.prototype.hasOwnProperty.call(data, 'details'));
};

const createPost = async (overrides = {}) => {
  const result = await request('/posts', {
    method: 'POST',
    body: {
      title: `Phase 4 test ${uniqueToken}`,
      message: `API test record ${uniqueToken}`,
      creator: 'Phase 4 API suite',
      tags: ['phase4'],
      selectedFile: '',
      ...overrides,
    },
  });

  if (result.data && result.data._id) {
    createdPostIds.add(result.data._id);
  }
  assert.equal(result.response.status, 201);
  return result.data;
};

const query = (params) => new URLSearchParams(params).toString();

test('Memories API integration suite', async (t) => {
  try {
    const startupHealth = await request('/api/health');
    assert.equal(startupHealth.response.status, 200, 'API health check must pass before tests run.');
    assert.equal(startupHealth.data.data.database.status, 'connected');

    await t.test('health and paginated baseline', async () => {
      const health = startupHealth;
      assert.equal(health.response.status, 200);
      assert.equal(health.data.success, true);
      assert.equal(health.data.data.database.status, 'connected');
      assert.equal(health.data.data.database.readyState, 1);

      const baseline = await request('/posts');
      assert.equal(baseline.response.status, 200);
      assert.deepEqual(Object.keys(baseline.data).sort(), [
        'currentPage',
        'posts',
        'totalPages',
        'totalPosts',
      ]);
      assert.equal(baseline.data.currentPage, 1);
      assert.equal(baseline.data.totalPages, Math.ceil(baseline.data.totalPosts / 6));
      assert.ok(baseline.data.posts.length <= 6);

      const empty = await request(`/posts?${query({ search: `no-match-${uniqueToken}` })}`);
      assert.equal(empty.response.status, 200);
      assert.deepEqual(empty.data.posts, []);
      assert.equal(empty.data.currentPage, 1);
      assert.equal(empty.data.totalPages, 0);
      assert.equal(empty.data.totalPosts, 0);
    });

    await t.test('create, read, update, like, delete lifecycle', async () => {
      const created = await createPost({ title: `Lifecycle ${uniqueToken}` });
      assert.ok(created._id);

      const read = await request(`/posts/${created._id}`);
      assert.equal(read.response.status, 200);
      assert.equal(read.data.title, created.title);

      const updated = await request(`/posts/${created._id}`, {
        method: 'PATCH',
        body: {
          title: `Updated lifecycle ${uniqueToken}`,
          message: 'Updated by API integration test',
          creator: 'Phase 4 API suite',
          tags: ['updated'],
          selectedFile: '',
        },
      });
      assert.equal(updated.response.status, 200);
      assert.equal(updated.data.title, `Updated lifecycle ${uniqueToken}`);

      const liked = await request(`/posts/${created._id}/likePost`, { method: 'PATCH' });
      assert.equal(liked.response.status, 200);
      assert.equal(liked.data.likeCount, 1);

      const deleted = await request(`/posts/${created._id}`, { method: 'DELETE' });
      assert.equal(deleted.response.status, 200);
      const missing = await request(`/posts/${created._id}`);
      assertApiError(missing, 404);
    });

    await t.test('required title and message validation', async () => {
      const missingTitle = await request('/posts', {
        method: 'POST',
        body: { message: 'Message without a title' },
      });
      assertApiError(missingTitle, 400);

      const missingMessage = await request('/posts', {
        method: 'POST',
        body: { title: 'Title without a message' },
      });
      assertApiError(missingMessage, 400);
    });

    await t.test('tag element, count, and length validation', async () => {
      const invalidElement = await request('/posts', {
        method: 'POST',
        body: { title: 'Invalid tag', message: 'Bad tag type', tags: [1] },
      });
      assertApiError(invalidElement, 400);

      const tooManyTags = await request('/posts', {
        method: 'POST',
        body: {
          title: 'Too many tags',
          message: 'More than ten tags',
          tags: Array.from({ length: 11 }, (_, index) => `tag${index}`),
        },
      });
      assertApiError(tooManyTags, 400);

      const longTag = await request('/posts', {
        method: 'POST',
        body: { title: 'Long tag', message: 'Tag exceeds limit', tags: ['t'.repeat(31)] },
      });
      assertApiError(longTag, 400);
    });

    await t.test('image and request body size limits', async () => {
      const oversizedImage = await request('/posts', {
        method: 'POST',
        body: {
          title: 'Oversized image',
          message: 'Image field exceeds four MiB',
          selectedFile: 'x'.repeat((4 * 1024 * 1024) + 1),
        },
      });
      assertApiError(oversizedImage, 400);

      const oversizedBody = JSON.stringify({
        title: 'Oversized request',
        message: 'JSON body exceeds five MiB',
        selectedFile: 'x'.repeat((5 * 1024 * 1024) + 128),
      });
      const tooLarge = await request('/posts', {
        method: 'POST',
        rawBody: oversizedBody,
      });
      assertApiError(tooLarge, 413);
    });

    await t.test('malformed IDs return 400 across read and mutation routes', async () => {
      const malformedId = 'not-a-valid-id';
      const validPostBody = {
        title: 'ID test',
        message: 'Malformed ID',
        tags: [],
      };
      const cases = [
        request(`/posts/${malformedId}`),
        request(`/posts/${malformedId}`, { method: 'PATCH', body: validPostBody }),
        request(`/posts/${malformedId}/likePost`, { method: 'PATCH' }),
        request(`/posts/${malformedId}`, { method: 'DELETE' }),
      ];

      (await Promise.all(cases)).forEach((result) => assertApiError(result, 400));
    });

    await t.test('valid but nonexistent IDs return 404 across read and mutation routes', async () => {
      const missingId = randomBytes(12).toString('hex');
      const validPostBody = {
        title: 'Missing post',
        message: 'Valid ObjectId with no record',
        tags: [],
      };
      const cases = [
        request(`/posts/${missingId}`),
        request(`/posts/${missingId}`, { method: 'PATCH', body: validPostBody }),
        request(`/posts/${missingId}/likePost`, { method: 'PATCH' }),
        request(`/posts/${missingId}`, { method: 'DELETE' }),
      ];

      (await Promise.all(cases)).forEach((result) => assertApiError(result, 404));
    });

    await t.test('case-insensitive search matches title, message, and creator', async () => {
      const titleToken = `TitleNeedle${uniqueToken}`;
      const messageToken = `MessageNeedle${uniqueToken}`;
      const creatorToken = `CreatorNeedle${uniqueToken}`;
      const titlePost = await createPost({ title: titleToken });
      const messagePost = await createPost({ message: messageToken });
      const creatorPost = await createPost({ creator: creatorToken });

      for (const [fieldToken, expectedId] of [
        [titleToken, titlePost._id],
        [messageToken, messagePost._id],
        [creatorToken, creatorPost._id],
      ]) {
        const result = await request(`/posts?${query({ search: fieldToken.toUpperCase() })}`);
        assert.equal(result.response.status, 200);
        assert.equal(result.data.totalPosts, 1);
        assert.equal(result.data.posts[0]._id, expectedId);
      }
    });

    await t.test('regex metacharacters are searched literally and safely', async () => {
      const specialPrefix = `R${uniqueToken.slice(0, 8)}`;
      const fixture = await createPost({
        title: `${specialPrefix}[${specialPrefix}(${specialPrefix}.*${specialPrefix}$`,
        message: 'Regex metacharacter fixture',
      });

      for (const character of ['[', '(', '.*', '$']) {
        const search = `${specialPrefix}${character}`;
        const result = await request(`/posts?${query({ search })}`);
        assert.equal(result.response.status, 200);
        assert.equal(result.data.totalPosts, 1);
        assert.equal(result.data.posts[0]._id, fixture._id);
      }
    });

    await t.test('tag filter accepts leading hash and mixed case; combines with search', async () => {
      const token = `TagSearch${uniqueToken}`;
      const fixture = await createPost({
        title: `Title ${token}`,
        tags: ['MiXeDTag'],
      });
      const tagResult = await request(`/posts?${query({ tag: '#mIxEdTaG' })}`);
      assert.equal(tagResult.response.status, 200);
      assert.ok(tagResult.data.posts.some((post) => post._id === fixture._id));

      const combined = await request(`/posts?${query({ search: token.toUpperCase(), tag: 'mixedtag' })}`);
      assert.equal(combined.response.status, 200);
      assert.equal(combined.data.totalPosts, 1);
      assert.equal(combined.data.posts[0]._id, fixture._id);
    });

    await t.test('newest, oldest, and most-liked sorts work; invalid sort returns 400', async () => {
      const sortToken = `SortNeedle${uniqueToken}`;
      const fixtures = [];
      for (let index = 0; index < 3; index += 1) {
        fixtures.push(await createPost({
          title: `${sortToken} ${index}`,
          message: 'Sort fixture',
        }));
      }

      const newest = await request(`/posts?${query({ search: sortToken, sort: 'newest' })}`);
      const oldest = await request(`/posts?${query({ search: sortToken, sort: 'oldest' })}`);
      assert.equal(newest.data.posts[0]._id, fixtures[2]._id);
      assert.equal(oldest.data.posts[0]._id, fixtures[0]._id);

      await request(`/posts/${fixtures[1]._id}/likePost`, { method: 'PATCH' });
      await request(`/posts/${fixtures[1]._id}/likePost`, { method: 'PATCH' });
      await request(`/posts/${fixtures[2]._id}/likePost`, { method: 'PATCH' });
      const mostLiked = await request(`/posts?${query({ search: sortToken, sort: 'mostLiked' })}`);
      assert.equal(mostLiked.data.posts[0]._id, fixtures[1]._id);
      assert.equal(mostLiked.data.posts[0].likeCount, 2);

      const invalidSort = await request('/posts?sort=invalid');
      assertApiError(invalidSort, 400);
    });

    await t.test('pagination defaults, later pages, and out-of-range clamping', async () => {
      const pageToken = `PageNeedle${uniqueToken}`;
      for (let index = 0; index < 7; index += 1) {
        await createPost({ title: `${pageToken} ${index}` });
      }

      const firstPage = await request(`/posts?${query({ search: pageToken })}`);
      assert.equal(firstPage.data.posts.length, 6);
      assert.equal(firstPage.data.currentPage, 1);
      assert.equal(firstPage.data.totalPages, 2);
      assert.equal(firstPage.data.totalPosts, 7);

      const secondPage = await request(`/posts?${query({ search: pageToken, page: '2' })}`);
      assert.equal(secondPage.data.posts.length, 1);
      assert.equal(secondPage.data.currentPage, 2);

      const outOfRange = await request(`/posts?${query({ search: pageToken, page: '999' })}`);
      assert.equal(outOfRange.data.currentPage, 2);
      assert.equal(outOfRange.data.posts.length, 1);
    });

    await t.test('invalid page and limit parameters return 400', async () => {
      for (const page of ['0', '-1', 'abc']) {
        assertApiError(await request(`/posts?${query({ page })}`), 400);
      }
      for (const limit of ['0', '-5', '100']) {
        assertApiError(await request(`/posts?${query({ limit })}`), 400);
      }
    });
  } finally {
    const cleanupFailures = [];
    for (const id of createdPostIds) {
      try {
        const { response } = await request(`/posts/${id}`, { method: 'DELETE' });
        if (response.status !== 200 && response.status !== 404) {
          cleanupFailures.push('A test record could not be deleted.');
        }
      } catch (error) {
        cleanupFailures.push('The API was unavailable during test record cleanup.');
      }
    }
    assert.deepEqual(cleanupFailures, []);
  }
});
