import { RedisConnection, Worker } from "bullmq";
import { redis } from "../../../lib/redis";
import { prisma } from "../../../lib/prisma";
import { sendInstagramDM } from "../../services/sendInstagramDM";

console.log("[WORKER] Instagram DM worker started");

export const instagramDmWorker = new Worker(
  "instagramDmQueue",
  async (job) => {
    const {
      automationId,
      instagramAccountId,
      postId,
      commenterIgId,
      message,
    } = job.data;

    console.log("[WORKER] Job recieved", {
      jobId: job.id,
      automationId,
      commenterIgId,
      instagramAccountId,
    });

    try {
      const alreadySent = await prisma.dMLog.findFirst({
        where: {
          automationId,
          postId,
          commenterIgId,
          status: "SENT",
        },
      });

      if (alreadySent) {
        console.log("[WORKER] DM already sent, skipping", {
          automationId,
          commenterIgId,
        });
        return;
      }

      const igAccount = await prisma.instagramAccount.findUnique({
        where: { id: instagramAccountId },
      });

      if (!igAccount) {
        throw new Error("Instagram Account not found!");
      }

      await sendInstagramDM({
        pageId: igAccount.igUserId,
        pageAccessToken: igAccount.accessToken,
        recipientId: commenterIgId,
        message,
      });

      await prisma.dMLog.create({
        data: {
          automationId,
          instagramAccountId,
          postId,
          commenterIgId,
          messageText: message,
          status: "SENT",
          attempt: 1
        },
      });

      console.log("[WORKER] DM sent successfully!", {
        automationId,
        commenterIgId,
      });
    } catch (error: any) {
      console.error("[WORKER] Instagram DM failed!", {
        jobId: job.id,
        error: error?.message,
      });
      
      // Log Failure
      await prisma.dMLog.create({
        data: {
          automationId,
          instagramAccountId,
          postId,
          commenterIgId,
          messageText: message,
          status: "FAILED",
          attempt: 1,
          error: error?.message ?? "Unknown error",
        },
      });

      throw error;
    }
  },
  {
    connection: redis
  }
);