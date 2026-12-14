import 'dotenv/config';
import express, { Application, Request, Response, NextFunction } from 'express';
import cors from "cors";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from './modules/user/user.routes.js';
import opportunityRoutes from './modules/opportunity/opportunity.routes.js';
import notificationRoutes from './modules/notification/notification.routes.js';
import { swaggerSpec } from './docs/swagger.js';

// Initialize background reminder worker
import "./modules/worker/reminder.worker.js";

const app: Application = express();

app.use(cors({}));
app.use(express.json());
app.use(cookieParser());

// Silence Chrome DevTools internal discovery ping
app.get("/.well-known/appspecific/com.chrome.devtools.json", (req: Request, res: Response) => {
  res.status(204).end();
});

// Health check endpoint
app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// Swagger / OpenAPI Documentation
app.get("/api-docs.json", (req: Request, res: Response) => {
  res.status(200).json(swaggerSpec);
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: "Opportunity Tracker API Docs",
}));

// Mount Routes
app.use("/api/v1/", authRoutes);
app.use("/api/v1/", userRoutes);
app.use("/api/v1/opportunities", opportunityRoutes);
app.use("/api/v1/", opportunityRoutes); // Keep backwards compatibility with /api/v1/dashboard, etc.
app.use("/api/v1/", notificationRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

// Global Error Handling Middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error("💥 Error Intercepted:", err.message || err);

  res.status(err.status || 500).json({
    success: false,
    error: err.message || "Internal Server Error"
  });
});

export default app;
