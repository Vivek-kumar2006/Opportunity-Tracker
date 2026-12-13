import { prisma } from '../../lib/prisma.js';
import { redis } from '../../lib/redis.js';
import { CreateOpportunityInput } from './opportunity.schema.js';
import { ApiError } from '../../utils/ApiError.js';
import { OPPORTUNITY_STATUS } from '../../../generated/prisma/enums.js';
import { cancelReminder, scheduleReminder } from './reminder.services.js';
import { sendOpportunityCreatedEmail } from '../worker/email.service.js';

export async function CreateOpportunity(userId: string, data: CreateOpportunityInput) {
    let opportunity = await prisma.opportunity.create({
        data: { userId, ...data },
    });

    // Schedule 5-day deadline reminder alert
    const jobId = await scheduleReminder(opportunity);

    if (jobId) {
        opportunity = await prisma.opportunity.update({
            where: { id: opportunity.id },
            data: { reminderJobId: jobId },
        });
    }

    // Send confirmation email asynchronously (non-blocking)
    prisma.user
        .findUnique({ where: { id: userId }, select: { email: true, name: true } })
        .then((user) => {
            if (user?.email) {
                return sendOpportunityCreatedEmail(user.email, {
                    title: opportunity.title,
                    deadline: opportunity.deadline,
                    userName: user.name,
                    type: opportunity.type,
                    sourceLink: opportunity.sourceLink,
                });
            }
        })
        .catch((err: unknown) => {
            const message = err instanceof Error ? err.message : String(err);
            console.error('[OpportunityService] Failed to send opportunity created email:', message);
        });

    // Invalidate dashboard cache
    try {
        await redis.del(`dashboard:upcoming:${userId}`);
    } catch (err) {
        console.warn('[Cache] Could not invalidate dashboard cache:', err);
    }

    return opportunity;
}

export async function UpadteOpportunity(id: string, userId: string, data: Partial<CreateOpportunityInput>) {
    const existing = await prisma.opportunity.findFirst({ where: { id, userId } });

    if (!existing) {
        throw new ApiError(404, "Opportunity requested to update is not found..");
    }

    // If deadline is changing, cancel the previous reminder
    if (data.deadline && existing.reminderJobId) {
        await cancelReminder(existing.reminderJobId);
    }

    const updated = await prisma.opportunity.update({
        where: { id },
        data: data,
    });

    // If deadline was updated, schedule the new reminder job
    if (data.deadline) {
        const jobId = await scheduleReminder(updated);
        await prisma.opportunity.update({
            where: { id },
            data: { reminderJobId: jobId },
        });
    }

    // Invalidate dashboard cache
    await redis.del(`dashboard:upcoming:${userId}`);
    return updated;
}

export async function UpadteStatus(id: string, userId: string, status: OPPORTUNITY_STATUS) {
    const existing = await prisma.opportunity.findFirst({ where: { id, userId } });

    if (!existing) {
        throw new ApiError(404, "Opportunity requested to update is not found..");
    }

    const updated = await prisma.opportunity.update({
        where: { id },
        data: { status },
    });

    // If opportunity is no longer NOT_APPLIED, cancel any remaining scheduled reminder
    if (status !== "NOT_APPLIED" && existing.reminderJobId) {
        await cancelReminder(existing.reminderJobId);
        await prisma.opportunity.update({
            where: { id },
            data: { reminderJobId: null },
        });
    }

    // Invalidate dashboard cache
    await redis.del(`dashboard:upcoming:${userId}`);
    return updated;
}

export async function getUpcomingDashboard(userId: string) {
    const cacheKey = `dashboard:upcoming:${userId}`;

    try {
        const cached = await redis.get(cacheKey);
        if (cached) {
            return JSON.parse(cached);
        }
    } catch (err) {
        console.warn('[Cache] Could not read from Redis cache:', err);
    }

    const opportunities = await prisma.opportunity.findMany({
        where: { userId, deadline: { gte: new Date() } },
        orderBy: { deadline: 'asc' },
    });

    const stats = await prisma.opportunity.groupBy({
        by: ['status'],
        where: { userId },
        _count: true,
    });

    const dashboard = { opportunities, stats };

    try {
        await redis.set(cacheKey, JSON.stringify(dashboard), 'EX', 60);
    } catch (err) {
        console.warn('[Cache] Could not save to Redis cache:', err);
    }

    return dashboard;
}

// Export clean names as aliases for backwards compatibility
export const UpdateOpportunity = UpadteOpportunity;
export const UpdateStatus = UpadteStatus;
