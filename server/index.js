
import 'dotenv/config';
import express from 'express';
import bodyParser from 'body-parser';
import mongoose from 'mongoose';
import cors from 'cors';

import { createHttpError, errorHandler } from './middleware/errorHandler.js';
import postRoutes from './routes/posts.js';

const app = express();

app.use(bodyParser.json({ limit: '5mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '5mb', parameterLimit: 1000 }));
app.use(cors());

app.get('/api/health', (req, res, next) => {
  const readyState = mongoose.connection.readyState;
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const databaseStatus = states[readyState] || 'unknown';

  if (readyState !== 1) {
    return next(createHttpError(503, 'Database is not connected.', {
      server: 'up',
      database: { status: databaseStatus, readyState },
    }));
  }

  return res.status(200).json({
    success: true,
    data: {
      server: 'up',
      database: { status: databaseStatus, readyState },
    },
  });
});

app.use('/posts', postRoutes);

app.use((req, res, next) => next(createHttpError(404, 'Route not found.')));
app.use(errorHandler);

const { CONNECTION_URL } = process.env;
const PORT = process.env.PORT || 5000;

if (!CONNECTION_URL) {
  throw new Error('CONNECTION_URL must be set in the environment.');
}

mongoose.connect(CONNECTION_URL, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => app.listen(PORT, () => console.log(`Server Running on Port: http://localhost:${PORT}`)))
  .catch((error) => {
    console.error(`MongoDB connection failed (${error.name || 'Error'}).`);
    process.exitCode = 1;
  });

mongoose.set('useFindAndModify', false);