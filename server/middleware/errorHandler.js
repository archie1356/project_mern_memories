export const createHttpError = (statusCode, message, details = null) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.details = details;
  return error;
};

export const asyncHandler = (handler) => (req, res, next) => (
  Promise.resolve()
    .then(() => handler(req, res, next))
    .catch(next)
);

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || 'Internal server error';
  let details = error.details || null;

  if (error.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload exceeds the 5 MB limit.';
    details = null;
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body contains invalid JSON.';
    details = null;
  } else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Post validation failed.';
    details = Object.keys(error.errors).map((field) => ({
      field,
      message: error.errors[field].message,
    }));
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Request contains an invalid value.';
    details = { field: error.path };
  } else if (error.code === 11000) {
    statusCode = 409;
    message = 'A post with this value already exists.';
    details = { fields: Object.keys(error.keyValue || {}) };
  }

  if (statusCode < 400 || statusCode > 599) {
    statusCode = 500;
  }

  if (statusCode >= 500) {
    message = statusCode === 503 ? message : 'Internal server error';
    details = statusCode === 503 ? details : null;
    console.error(`API request failed (${error.name || 'Error'}).`);
  }

  return res.status(statusCode).json({
    success: false,
    message,
    details,
  });
};
