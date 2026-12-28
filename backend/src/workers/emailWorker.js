import "dotenv/config";
import { Worker } from "bullmq";
import {
  sendInvitationEmail,
  verifyEmailTransport
} from "../services/mailService.js";

const connection = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT || 6379),
};

await verifyEmailTransport();

const worker = new Worker(
  "emails",
  async job => {
    if (job.name !== "send-invitation") {
      throw new Error(`Unknown email job: ${job.name}`);
    }

    const { email, token, organizationName } = job.data;

    await sendInvitationEmail(email, token, organizationName);

    return { sentTo: email };
  },
  { connection }
);

worker.on("completed", job => {
  console.log(`Email job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
  console.error(`Email job ${job?.id} failed:`, error.message);
});

console.log("Email worker is running");