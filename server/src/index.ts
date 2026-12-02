import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import authRouter from './routes/auth.routes';
import patientRouter from './routes/patient.routes';
import sessionRouter from './routes/session.routes';
import appointmentRouter from './routes/appointment.routes';
import quickNoteRouter from './routes/quick-note.routes';
import patientFileRouter from './routes/patient-file.routes';
import dashboardRouter from './routes/dashboard.routes';
import userRouter from './routes/user.routes';
import notificationRouter from './routes/notification.routes';
import { securityHeaders, apiRateLimiter } from './middlewares/security.middleware';
import { notFoundHandler, globalErrorHandler } from './middlewares/error.middleware';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 1. Security headers & disable fingerprinting
app.disable('x-powered-by');
app.use(securityHeaders);

// 2. CORS configuration supporting credentials (cookies)
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// 3. Parsers
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

// 4. Global API rate limiting (skip during tests)
if (process.env.NODE_ENV !== 'test') {
  app.use('/api', apiRateLimiter);
}

// 5. Health route
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// 6. Routes (login rate limiting is applied inside auth.routes.ts)
app.use('/api/auth', authRouter);
app.use('/api/patients', patientRouter);
app.use('/api/sessions', sessionRouter);
app.use('/api/appointments', appointmentRouter);
app.use('/api/quick-notes', quickNoteRouter);
app.use('/api/files', patientFileRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/users', userRouter);
app.use('/api/notifications', notificationRouter);

// 7. Global error handling middleware (always keep for catching errors)
app.use(globalErrorHandler);

// Start server if executed directly
if (require.main === module) {
  // Undefined routes 404 (only when server runs standalone, to allow ad-hoc test endpoints)
  app.use(notFoundHandler);
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

export default app;
