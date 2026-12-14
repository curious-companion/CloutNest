import { SendEmailCommand } from "@aws-sdk/client-sesv2";
import { gmail_v1 } from "googleapis";
import { ses } from "../../lib/ses";
import { gmailConnect } from "../integration/gmail/gmail.client";
import { prisma } from "../../lib/prisma";
import dayjs from "dayjs";

export interface SendEmailInput {
  provider: "SES" | "GMAIL";
  emailAccountId: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  html: string;
  // Appended as List-Unsubscribe header
  unsubscribeUrl?: string;
}

export async function sendEmail(input: SendEmailInput) {
  // Check daily rate limit before sending
  await checkAndIncrementRateLimit(input.emailAccountId, input.provider);

  if (input.provider === "SES") return sendViaSES(input);
  return sendViaGmail(input);
}

/**
 * Check if account has exceeded daily sending limit
 * Gmail: 500/day (free) or 2000/day (workspace)
 * SES: Custom warmup schedule
 */
async function checkAndIncrementRateLimit(accountId: string, provider: "SES" | "GMAIL") {
  const account = await prisma.emailAccount.findUnique({
    where: { id: accountId },
    select: { dailyLimit: true }
  });

  if (!account) {
    throw new Error("Email account not found");
  }

  const today = dayjs().startOf('day').toDate();

  // Get or create today's usage record
  const usage = await prisma.emailAccountDailyUsage.upsert({
    where: {
      emailAccountId_date: {
        emailAccountId: accountId,
        date: today
      }
    },
    create: {
      emailAccountId: accountId,
      date: today,
      sentCount: 0,
      bounceCount: 0
    },
    update: {}
  });

  // Check if daily limit exceeded
  if (usage.sentCount >= account.dailyLimit) {
    throw new Error(
      `Daily sending limit reached (${account.dailyLimit}/${account.dailyLimit}). ` +
      `Limit resets at midnight UTC.`
    );
  }

  // Increment sent count
  await prisma.emailAccountDailyUsage.update({
    where: { id: usage.id },
    data: { sentCount: { increment: 1 } }
  });

  console.log(
    `[Email] Rate limit check passed: ${usage.sentCount + 1}/${account.dailyLimit} ` +
    `(${provider}, account: ${accountId})`
  );
}

async function sendViaSES(input: SendEmailInput) {
  const { from, fromName, to, subject, html, unsubscribeUrl } = input;

  const additionalHeaders: { Name: string; Value: string }[] = [];
  if (unsubscribeUrl) {
    additionalHeaders.push({ Name: "List-Unsubscribe", Value: `<${unsubscribeUrl}>` });
    additionalHeaders.push({ Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" });
  }

  try {
    await ses.send(
      new SendEmailCommand({
        FromEmailAddress: fromName ? `${fromName} <${from}>` : from,
        Destination: { ToAddresses: [to] },
        Content: {
          Simple: {
            Subject: { Data: subject, Charset: "UTF-8" },
            Body: { Html: { Data: html, Charset: "UTF-8" } },
            ...(additionalHeaders.length ? { Headers: additionalHeaders } : {}),
          },
        },
      })
    );
  } catch (error: any) {
    // Handle SES-specific errors
    if (error.name === "AccountSuspendedException") {
      throw new Error("AWS SES account is suspended. Check AWS console.");
    }
    if (error.name === "MailFromDomainNotVerifiedException") {
      throw new Error("Sender domain not verified in AWS SES.");
    }
    throw error;
  }
}

async function sendViaGmail(input: SendEmailInput) {
  const { emailAccountId, from, fromName, to, subject, html, unsubscribeUrl } = input;

  try {
    // Get valid access token (auto-refreshes if expired)
    const accessToken = await gmailConnect.getValidAccessToken(emailAccountId);

    const gmail = new gmail_v1.Gmail({
      auth: accessToken
    });

    const headerLines = [
      `From: ${fromName ? `${fromName} <${from}>` : from}`,
      `To: ${to}`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/html; charset=UTF-8`,
    ];
    if (unsubscribeUrl) {
      headerLines.push(`List-Unsubscribe: <${unsubscribeUrl}>`);
      headerLines.push(`List-Unsubscribe-Post: List-Unsubscribe=One-Click`);
    }

    const raw = Buffer.from(headerLines.join("\r\n") + "\r\n\r\n" + html).toString("base64url");

    await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
  } catch (error: any) {
    // Handle Gmail-specific errors
    if (error.code === 429 || error.message?.includes("quotaExceeded")) {
      throw new Error("Gmail daily sending quota exceeded (500 emails/day for free Gmail)");
    }
    if (error.code === 401 || error.message?.includes("invalid_grant")) {
      throw new Error("Gmail authorization expired. Please reconnect your Gmail account.");
    }
    throw error;
  }
}
