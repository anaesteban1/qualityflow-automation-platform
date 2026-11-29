import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { authRouter } from './routes/auth.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'qualityflow-api', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);

app.use((_request, response) => response.status(404).json({ error: 'Recurso no encontrado' }));
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  if (error instanceof ZodError) {
    response.status(400).json({ error: 'Datos inválidos', details: error.issues });
    return;
  }
  console.error(error);
  response.status(500).json({ error: 'Error interno del servidor' });
});
