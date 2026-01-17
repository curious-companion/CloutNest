// src/services/instagramWebhook.service.ts
import axios from "axios";
import { prisma } from "../../lib/prisma";
import { AutomationTriggerType } from "@prisma/client";
import levenshtein from "fast-levenshtein";

function findMatchingKeyword(commentText: string, keywords: string[], threshold=0.8): string | null {
  const words = commentText.toLowerCase().split(/\s+/);
  for (const keyword of keywords) {
    const k = keyword.toLowerCase();

    for(const word of words) {
      const distance = levenshtein(word, k);
      const similarity = 1-distance/Math.max(word.length, k.length);

      if (similarity >= threshold) {
        return keyword;
      }
    }
  }
  return null;
}

function applyTemplate(
  template: string,
  params: { username?: string; comment?: string }
) {
  return template
    .replace(/{username}/g, params.username || "")
    .replace(/{comment}/g, params.comment || "");
}

async function sendPrivateReplyForComment(options: {
  pageId: string;
  pageAccessToken: string;
  commentId: string;
  text: string;
}) {
  const { pageId, pageAccessToken, commentId, text } = options;

  const url = `https://graph.facebook.com/v24.0/${pageId}/messages`;

  await axios.post(
    url,
    {
      recipient: { comment_id: commentId },
      message: { text },
    },
    {
      params: { access_token: pageAccessToken },
    }
  );
}

/**
 * Main handler for IG webhook payload
 * Call this from your route
 */
export async function processInstagramWebhook(body: any) {
  console.log("📥 Incoming IG webhook:", JSON.stringify(body, null, 2));

  const entries = body.entry || [];

  for (const entry of entries) {
    const igOwnerId = String(entry.id); // IG user id for the account receiving the comment
    const changes = entry.changes || [];

    for (const change of changes) {
      if (change.field !== "comments" && change.field !== "instagram_comments") {
        continue;
      }

      const value = change.value || {};
      const commentId: string | undefined = value.id;
      const commentText: string | undefined = value.text;
      const mediaId: string | undefined = value.media?.id;
      const fromUserId: string | undefined = value.from?.id;
      const fromUsername: string | undefined = value.from?.username;

      if (!commentId || !commentText) {
        console.log("Skipping event: missing commentId or text");
        continue;
      }

      // Find the connected InstagramAccount for this IG user
      const igAccount = await prisma.instagramAccount.findFirst({
        where: { igUserId: igOwnerId },
      });

      if (!igAccount) {
        console.log("No instagramAccount found for igUserId:", igOwnerId);
        continue;
      }

      // Find active automations for this account
      const automations = await prisma.automation.findMany({
        where: {
          instagramAccountId: igAccount.id,
          isActive: true,
          OR: [
            { targetPostId: null },          // applies to all posts
            { targetPostId: mediaId || "" }, // applies to specific post
          ],
        },
      });

      if (!automations.length) {
        console.log("No active automations for this IG account");
        continue;
      }

      // Try each automation, stop after first successful DM
      for (const automation of automations) {
        let matchedKeyword: string | null = null;

        if (automation.triggerType === AutomationTriggerType.KEYWORD) {
          matchedKeyword = findMatchingKeyword(commentText, automation.triggerKeywords);
          if (!matchedKeyword) {
            // No keyword match → try next automation
            continue;
          }
        }

        const dmText = applyTemplate(automation.dmTemplate, {
          username: fromUsername,
          comment: commentText,
        });

        try {
          await sendPrivateReplyForComment({
            pageId: igAccount.pageId,
            pageAccessToken: igAccount.accessToken,
            commentId,
            text: dmText,
          });

          await prisma.commentLog.create({
            data: {
              automationId: automation.id,
              igCommentId: commentId,
              commenterIgId: fromUserId || null,
              commenterHandle: fromUsername || null,
              matchedKeyword,
              dmSent: true,
            },
          });

          console.log(
            `✅ DM sent for automation ${automation.id} on comment ${commentId}`
          );

          // Only one DM per comment
          break;
        } catch (err: any) {
          console.error(
            "❌ Failed to send private reply:",
            err.response?.data || err.message
          );

          await prisma.commentLog.create({
            data: {
              automationId: automation.id,
              igCommentId: commentId,
              commenterIgId: fromUserId || null,
              commenterHandle: fromUsername || null,
              matchedKeyword,
              dmSent: false,
              errorMessage: String(
                err.response?.data?.error?.message || err.message
              ),
            },
          });
        }
      }
    }
  }
}
