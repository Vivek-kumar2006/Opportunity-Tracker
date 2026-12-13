import 'dotenv/config';
import { verifyEmailConnection, sendEmail, sendDeadlineReminderEmail } from './src/modules/worker/email.service.js';

async function main() {
    console.log('--- Testing Mail Sending Integration ---');
    console.log('Host:', process.env.EMAIL_HOST);
    console.log('Port:', process.env.EMAIL_PORT);
    console.log('User:', process.env.EMAIL_USER);
    console.log('From:', process.env.EMAIL_FROM);
    console.log('');

    // 1. Verify SMTP Connection
    console.log('1. Verifying SMTP connection...');
    const verification = await verifyEmailConnection();
    console.log('SMTP Status:', verification);

    if (!verification.success) {
        console.error('SMTP Connection failed:', verification.message);
        process.exit(1);
    }

    const testRecipient = process.env.EMAIL_USER || 'recipient@example.com';

    // 2. Send Test Email
    console.log('\n2. Sending Test Email to:', testRecipient);
    const testResult = await sendEmail(testRecipient, 'TEST', {
        message: 'This is a test to verify that the Opportunity Tracker mail integration is fully operational.',
        timestamp: new Date().toISOString(),
    });
    console.log('Test Email Result:', testResult);

    // 3. Send Deadline Reminder Email
    console.log('\n3. Sending Deadline Reminder Email to:', testRecipient);
    const reminderResult = await sendDeadlineReminderEmail(testRecipient, {
        title: 'Google Summer of Code 2027',
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        userName: 'Vivek',
        type: 'INTERNSHIP',
        sourceLink: 'https://summerofcode.withgoogle.com',
    });
    console.log('Reminder Email Result:', reminderResult);

    console.log('\n--- All Email Tests Completed Successfully! ---');
}

main().catch((err) => {
    console.error('Test script encountered an error:', err);
    process.exit(1);
});

