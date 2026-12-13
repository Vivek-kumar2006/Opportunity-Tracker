import { Queue } from "bullmq";
import { redisConnectionOptions } from "../../lib/redis.js";

export const reminderQueue = new Queue('reminders', {
    connection: redisConnectionOptions,
});
