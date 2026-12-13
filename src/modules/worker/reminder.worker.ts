import 'dotenv/config';
import { Worker, Job } from "bullmq";
import { prisma } from "../../lib/prisma.js";
import { sendEmail } from "./email.service.js";
import { redisConnectionOptions } from "../../lib/redis.js";

export interface ReminderJobPayload {
    userId: string;
    opportunityId: string;
    title: string;
    deadline: string | Date;
}

export const reminderWorker = new Worker(
    'reminders',
    async (job: Job<ReminderJobPayload>) => {
        const { userId, opportunityId, title, deadline } = job.data;
        console.log(`[Worker] Processing deadline alert job ${job.id} for opportunity: "${title}" (user: ${userId})`);

        // 1. Fetch user recipient details
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, name: true, email: true },
        });

        if (!user || !user.email) {
            const err = new Error(`User ${userId} not found or missing email address`);
            console.error(`[Worker] ❌ ${err.message}`);
            throw err;
        }

        // 2. Fetch current opportunity status
        const opportunity = await prisma.opportunity.findUnique({
            where: { id: opportunityId },
        });

        if (!opportunity) {
            console.log(`[Worker] ℹ️ Opportunity ${opportunityId} no longer exists. Skipping alert.`);
            return { skipped: true, reason: 'Opportunity no longer exists' };
        }

        // If the user already applied, or opportunity was reviewed/selected/rejected, skip reminder
        if (opportunity.status !== 'NOT_APPLIED') {
            console.log(`[Worker] ℹ️ Opportunity status is "${opportunity.status}". Skipping deadline alert.`);
            return { skipped: true, reason: `Status is ${opportunity.status}` };
        }

        // 3. Create or register notification log in database
        const notification = await prisma.notification.create({
            data: {
                userId,
                channel: 'EMAIL',
                recipient: user.email,
                eventType: 'DEADLINE_REMINDER',
                payload: {
                    title: opportunity.title,
                    deadline: opportunity.deadline.toISOString(),
                    opportunityId: opportunity.id,
                    type: opportunity.type,
                    sourceLink: opportunity.sourceLink,
                },
                priority: 1,
                status: 'PENDING',
                attempts: job.attemptsMade + 1,
                maxAttempts: job.opts.attempts || 3,
            },
        });

        // 4. Dispatch the actual email
        try {
            const emailResult = await sendEmail(user.email, 'DEADLINE_REMINDER', {
                title: opportunity.title,
                deadline: opportunity.deadline,
                userName: user.name,
                opportunityId: opportunity.id,
                type: opportunity.type,
                sourceLink: opportunity.sourceLink,
            });

            // 5. Mark notification as successfully SENT
            await prisma.notification.update({
                where: { id: notification.id },
                data: {
                    status: 'SENT',
                    sentAt: new Date(),
                    attempts: job.attemptsMade + 1,
                },
            });

            console.log(`[Worker] ✅ Deadline reminder sent successfully to ${user.email} (MessageId: ${emailResult.messageId})`);
            return {
                success: true,
                notificationId: notification.id,
                messageId: emailResult.messageId,
                previewUrl: emailResult.previewUrl,
            };
        } catch (error: any) {
            console.error(`[Worker] ❌ Failed sending email for notification ${notification.id}:`, error?.message || error);

            const isFinalAttempt = (job.attemptsMade + 1) >= (job.opts.attempts || 3);
            await prisma.notification.update({
                where: { id: notification.id },
                data: {
                    status: isFinalAttempt ? 'FAILED' : 'QUEUED',
                    attempts: job.attemptsMade + 1,
                    lastError: error?.message || String(error),
                },
            });

            throw error; // Re-throw to trigger BullMQ retry backoff
        }
    },
    {
        connection: redisConnectionOptions,
        concurrency: 5,
    }
);

// Worker Lifecycle & Error Handling
reminderWorker.on('completed', (job) => {
    console.log(`[Worker] 🎉 Job ${job.id} completed successfully`);
});

reminderWorker.on('failed', async (job, err) => {
    console.error(`[Worker] ⚠️ Job ${job?.id} failed: ${err.message}`);
});

reminderWorker.on('error', (err) => {
    console.error('[Worker] Redis/Worker internal error:', err.message);
});

// Graceful shutdown helpers
export async function closeReminderWorker(): Promise<void> {
    console.log('[Worker] Closing reminder worker...');
    await reminderWorker.close();
}

process.on('SIGTERM', async () => {
    await closeReminderWorker();
});

process.on('SIGINT', async () => {
    await closeReminderWorker();
});
