import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../middlewares/asyncHandler.js";
import { notificationController } from "./notification.controller.js";

const router = Router();

// Check SMTP health / status (public or authenticated)
router.get('/email/verify', asyncHandler(notificationController.verifySmtp));

// Send a test email
router.post('/email/test', authenticate, asyncHandler(notificationController.sendTestEmail));

// List notifications for the authenticated user
router.get('/notifications', authenticate, asyncHandler(notificationController.getUserNotifications));

// Retry a specific notification
router.post('/notifications/:id/retry', authenticate, asyncHandler(notificationController.retryNotification));

export default router;

