import { Opportunity } from "../../../generated/prisma/client.js";
import { reminderQueue } from "../queues/reminder.queue.js";

/**
 * Calculates delay and schedules a 5-day deadline reminder job in BullMQ
 * @param opportunity The opportunity record
 * @returns The jobId if scheduled, or null if the deadline has already passed
 */
export async function scheduleReminder(opportunity: Opportunity): Promise<string | null> {
    const deadlineTime = new Date(opportunity.deadline).getTime();
    const now = Date.now();

    // If deadline has already passed, no reminder should be scheduled
    if (deadlineTime <= now) {
        console.warn(`[ReminderService] Opportunity ${opportunity.id} deadline (${opportunity.deadline}) is in the past. Skipping reminder.`);
        return null;
    }

    // 5 days in milliseconds = 5 * 24 * 60 * 60 * 1000
    const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
    const reminderTime = deadlineTime - FIVE_DAYS_MS;

    // Calculate delay in milliseconds
    let delay = reminderTime - now;

    // If the 5-day mark has already passed (i.e. deadline is within 5 days from now),
    // trigger reminder immediately so the user does not miss it
    if (delay < 0) {
        delay = 0;
    }

    const jobId = `reminder:${opportunity.id}`;

    // Cancel existing job with the same id if already present (e.g. on deadline update)
    try {
        const existingJob = await reminderQueue.getJob(jobId);
        if (existingJob) {
            await existingJob.remove();
        }
    } catch (err) {
        // Safe to ignore if job does not exist
    }

    await reminderQueue.add(
        'deadline-alert',
        {
            opportunityId: opportunity.id,
            userId: opportunity.userId,
            title: opportunity.title,
            deadline: opportunity.deadline,
        },
        {
            jobId,
            delay,
            priority: 1,
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 5000,
            },
            removeOnComplete: true,
            removeOnFail: false,
        }
    );

    console.log(`[ReminderService] Scheduled reminder job "${jobId}" with delay: ${delay}ms (${Math.round(delay / 1000 / 60)} minutes)`);
    return jobId;
}

/**
 * Cancels a scheduled reminder job from BullMQ
 * @param jobId The BullMQ job ID
 * @returns true if cancelled, false otherwise
 */
export async function cancelReminder(jobId?: string | null): Promise<boolean> {
    if (!jobId) {
        return false;
    }

    try {
        const job = await reminderQueue.getJob(jobId);
        if (job) {
            await job.remove();
            console.log(`[ReminderService] Cancelled reminder job: ${jobId}`);
            return true;
        }
        return false;
    } catch (error) {
        console.error(`[ReminderService] Failed to cancel reminder job ${jobId}:`, error);
        return false;
    }
}
