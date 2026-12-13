import { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.js';
import { sendEmail, verifyEmailConnection } from '../worker/email.service.js';

export const notificationController = {
    /**
     * Verifies whether SMTP connection settings are working
     */
    verifySmtp: async (req: Request, res: Response) => {
        const result = await verifyEmailConnection();
        return res.status(result.success ? 200 : 500).json({
            success: result.success,
            message: result.message,
        });
    },

    /**
     * Dispatches an instant test email to the user or specified address
     */
    sendTestEmail: async (req: Request, res: Response) => {
        let recipient = req.body?.to;

        if (!recipient && req.user?.userId) {
            const user = await prisma.user.findUnique({
                where: { id: req.user.userId },
                select: { email: true },
            });
            recipient = user?.email;
        }

        if (!recipient) {
            return res.status(400).json({
                success: false,
                message: 'No recipient email specified in request body and no user email found.',
            });
        }

        const customMessage = req.body?.message || 'Manual test triggered from Opportunity Tracker API.';
        const result = await sendEmail(recipient, 'TEST', {
            message: customMessage,
            timestamp: new Date().toISOString(),
        });

        return res.status(200).json({
            success: true,
            message: `Test email dispatched to ${recipient}`,
            data: result,
        });
    },

    /**
     * Lists recent notifications for the logged-in user
     */
    getUserNotifications: async (req: Request, res: Response) => {
        const userId = req.user?.userId as string;
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
        const skip = (page - 1) * limit;

        const [notifications, total] = await Promise.all([
            prisma.notification.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
                skip,
                take: limit,
            }),
            prisma.notification.count({ where: { userId } }),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                notifications,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            },
        });
    },

    /**
     * Retries sending a previously failed notification
     */
    retryNotification: async (req: Request, res: Response) => {
        const userId = req.user?.userId as string;
        const notificationId = String(req.params.id);

        const notification = await prisma.notification.findFirst({
            where: { id: notificationId, userId },
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found.',
            });
        }

        try {
            const payload = notification.payload as any;
            const result = await sendEmail(
                notification.recipient,
                notification.eventType as any,
                payload
            );

            const updated = await prisma.notification.update({
                where: { id: notification.id },
                data: {
                    status: 'SENT',
                    sentAt: new Date(),
                    attempts: { increment: 1 },
                    lastError: null,
                },
            });

            return res.status(200).json({
                success: true,
                message: 'Notification resent successfully.',
                data: { notification: updated, emailResult: result },
            });
        } catch (error: any) {
            await prisma.notification.update({
                where: { id: notification.id },
                data: {
                    status: 'FAILED',
                    attempts: { increment: 1 },
                    lastError: error?.message || String(error),
                },
            });

            return res.status(500).json({
                success: false,
                message: `Failed to resend notification: ${error?.message || error}`,
            });
        }
    },
};
