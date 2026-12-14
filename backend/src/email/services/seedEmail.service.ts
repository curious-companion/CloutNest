import Anthropic from '@anthropic-ai/sdk';
import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { google } from 'googleapis';
import dayjs from 'dayjs';
import { prisma } from '../../lib/prisma';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

interface EmailMessage {
  messageId: string;
  from: string;
  subject: string;
  text: string;
  html: string;
  date: Date;
  folder: string; // 'inbox' or 'spam'
}

/**
 * Monitor seed email inboxes for new emails
 * This runs every 5-10 minutes via BullMQ
 */
export class SeedEmailService {

  /**
   * Check all active seed emails for new messages
   */
  async checkAllSeedInboxes() {
    const seedEmails = await prisma.seedEmail.findMany({
      where: { isActive: true }
    });

    for (const seed of seedEmails) {
      try {
        await this.checkSeedInbox(seed);
      } catch (error) {
        console.error(`Error checking seed ${seed.email}:`, error);
      }
    }
  }

  /**
   * Check a single seed email inbox
   */
  async checkSeedInbox(seed: any) {
    if (seed.provider === 'GMAIL' && seed.accessToken) {
      await this.checkGmailInbox(seed);
    } else if (seed.imapHost && seed.password) {
      await this.checkImapInbox(seed);
    }
  }

  /**
   * Check Gmail inbox using OAuth
   */
  async checkGmailInbox(seed: any) {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GMAIL_CLIENT_ID,
      process.env.GMAIL_CLIENT_SECRET,
      process.env.GMAIL_REDIRECT_URI
    );

    oauth2Client.setCredentials({
      access_token: seed.accessToken,
      refresh_token: seed.refreshToken,
    });

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

    // Check inbox
    await this.processGmailFolder(gmail, seed, 'INBOX');

    // Check spam
    await this.processGmailFolder(gmail, seed, 'SPAM');
  }

  async processGmailFolder(gmail: any, seed: any, folder: string) {
    try {
      // Get unread messages from last 7 days
      const response = await gmail.users.messages.list({
        userId: 'me',
        labelIds: [folder],
        q: 'is:unread newer_than:7d',
      });

      const messages = response.data.messages || [];

      for (const message of messages) {
        await this.processGmailMessage(gmail, seed, message.id, folder);
      }
    } catch (error) {
      console.error(`Error processing Gmail ${folder}:`, error);
    }
  }

  async processGmailMessage(gmail: any, seed: any, messageId: string, folder: string) {
    try {
      const msg = await gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full',
      });

      const headers = msg.data.payload.headers;
      const from = headers.find((h: any) => h.name === 'From')?.value || '';
      const subject = headers.find((h: any) => h.name === 'Subject')?.value || '';
      const messageIdHeader = headers.find((h: any) => h.name === 'Message-ID')?.value || messageId;

      // Get email body
      let body = '';
      if (msg.data.payload.body.data) {
        body = Buffer.from(msg.data.payload.body.data, 'base64').toString();
      } else if (msg.data.payload.parts) {
        const textPart = msg.data.payload.parts.find((p: any) => p.mimeType === 'text/plain');
        if (textPart?.body?.data) {
          body = Buffer.from(textPart.body.data, 'base64').toString();
        }
      }

      // Check if already processed
      const existing = await prisma.seedEmailLog.findFirst({
        where: { messageId: messageIdHeader }
      });

      if (existing) return;

      // Extract user email (who sent this)
      const fromEmail = this.extractEmail(from);

      // Find user by email
      const user = await prisma.user.findFirst({
        where: { email: fromEmail }
      });

      // Log the email
      const log = await prisma.seedEmailLog.create({
        data: {
          seedEmailId: seed.id,
          userId: user?.id || 'unknown',
          messageId: messageIdHeader,
          subject,
          from: fromEmail,
          landedIn: folder.toLowerCase(),
          receivedAt: new Date(),
        }
      });

      // Process based on folder
      if (folder === 'SPAM') {
        await this.markAsNotSpam(gmail, messageId, seed, log.id);
      }

      // Generate and send reply
      await this.generateAndSendReply(gmail, seed, msg, body, log.id);

      // Mark as read
      await gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['UNREAD'],
        },
      });

    } catch (error) {
      console.error('Error processing Gmail message:', error);
    }
  }

  /**
   * Mark email as not spam
   */
  async markAsNotSpam(gmail: any, messageId: string, seed: any, logId: string) {
    try {
      await gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['SPAM'],
          addLabelIds: ['INBOX'],
        },
      });

      await prisma.seedEmailLog.update({
        where: { id: logId },
        data: { markedNotSpamAt: new Date() }
      });

      console.log(`Marked as not spam: ${seed.email}`);
    } catch (error) {
      console.error('Error marking as not spam:', error);
    }
  }

  /**
   * Generate AI reply using Claude
   */
  async generateReply(subject: string, body: string): Promise<string> {
    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 150,
        messages: [{
          role: 'user',
          content: `You received this email:
Subject: ${subject}
Body: ${body.substring(0, 500)}

Write a brief, natural reply (1-2 sentences) as if you're a real person who:
1. Acknowledges receiving the email
2. Shows mild interest
3. Keeps it casual and friendly
4. Doesn't sound automated

Reply:`
        }]
      });

      const reply = response.content[0].type === 'text' ? response.content[0].text : '';
      return reply.trim();
    } catch (error) {
      console.error('Error generating AI reply:', error);
      // Fallback replies
      const fallbacks = [
        "Thanks for reaching out! Got your email.",
        "Interesting content, appreciate you sharing this.",
        "Thanks, got it! Will take a look.",
        "Appreciate you sending this over, thanks!",
        "Got your email, thanks for reaching out!",
      ];
      return fallbacks[Math.floor(Math.random() * fallbacks.length)];
    }
  }

  /**
   * Send reply to email
   */
  async generateAndSendReply(gmail: any, seed: any, originalMsg: any, body: string, logId: string) {
    try {
      const headers = originalMsg.data.payload.headers;
      const subject = headers.find((h: any) => h.name === 'Subject')?.value || '';
      const messageId = headers.find((h: any) => h.name === 'Message-ID')?.value || '';
      const from = headers.find((h: any) => h.name === 'From')?.value || '';

      // Generate AI reply
      const replyText = await this.generateReply(subject, body);

      // Add random delay (2-24 hours) to simulate human behavior
      const delayHours = Math.random() * 22 + 2; // 2-24 hours
      const shouldDelayReply = Math.random() > 0.3; // 70% chance to delay

      if (shouldDelayReply) {
        // Schedule reply for later
        console.log(`Reply scheduled for ${delayHours.toFixed(1)} hours: ${seed.email}`);
        // TODO: Add to BullMQ delayed job
        return;
      }

      // Create reply email
      const rawMessage = [
        `From: ${seed.email}`,
        `To: ${from}`,
        `Subject: Re: ${subject}`,
        `In-Reply-To: ${messageId}`,
        `References: ${messageId}`,
        '',
        replyText,
      ].join('\n');

      const encodedMessage = Buffer.from(rawMessage)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      await gmail.users.messages.send({
        userId: 'me',
        requestBody: {
          raw: encodedMessage,
        },
      });

      await prisma.seedEmailLog.update({
        where: { id: logId },
        data: {
          repliedAt: new Date(),
          replyText,
        }
      });

      console.log(`Replied to: ${from} from ${seed.email}`);
    } catch (error) {
      console.error('Error sending reply:', error);
      await prisma.seedEmailLog.update({
        where: { id: logId },
        data: { error: (error as Error).message }
      });
    }
  }

  /**
   * Check IMAP inbox (for Outlook, Yahoo, etc.)
   */
  async checkImapInbox(seed: any) {
    return new Promise<void>((resolve, reject) => {
      const imap = new Imap({
        user: seed.email,
        password: seed.password,
        host: seed.imapHost,
        port: seed.imapPort,
        tls: true,
        tlsOptions: { rejectUnauthorized: false }
      });

      imap.once('ready', async () => {
        try {
          await this.processImapFolder(imap, seed, 'INBOX');
          await this.processImapFolder(imap, seed, 'Junk'); // Outlook spam folder
          await this.processImapFolder(imap, seed, 'Spam'); // Yahoo spam folder
          imap.end();
          resolve();
        } catch (error) {
          reject(error);
        }
      });

      imap.once('error', reject);
      imap.connect();
    });
  }

  async processImapFolder(imap: any, seed: any, folder: string): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.openBox(folder, false, async (err: any, box: any) => {
        if (err) return resolve(); // Folder doesn't exist, skip

        // Search for unread emails from last 7 days
        const searchDate = new Date();
        searchDate.setDate(searchDate.getDate() - 7);

        imap.search(['UNSEEN', ['SINCE', searchDate]], async (err: any, results: any) => {
          if (err || !results || results.length === 0) {
            return resolve();
          }

          const fetch = imap.fetch(results, { bodies: '' });

          fetch.on('message', (msg: any) => {
            msg.on('body', async (stream: any) => {
              const parsed = await simpleParser(stream);
              await this.processImapMessage(seed, parsed, folder);
            });
          });

          fetch.once('end', () => resolve());
          fetch.once('error', reject);
        });
      });
    });
  }

  async processImapMessage(seed: any, parsed: any, folder: string) {
    try {
      const messageId = parsed.messageId || parsed.headers.get('message-id');
      const from = parsed.from?.text || '';
      const subject = parsed.subject || '';
      const body = parsed.text || '';

      // Check if already processed
      const existing = await prisma.seedEmailLog.findFirst({
        where: { messageId }
      });

      if (existing) return;

      const fromEmail = this.extractEmail(from);
      const user = await prisma.user.findFirst({
        where: { email: fromEmail }
      });

      // Log the email
      await prisma.seedEmailLog.create({
        data: {
          seedEmailId: seed.id,
          userId: user?.id || 'unknown',
          messageId,
          subject,
          from: fromEmail,
          landedIn: folder.toLowerCase(),
          receivedAt: new Date(),
        }
      });

      // For IMAP, we can't easily mark as not spam or reply
      // This would require sending via SMTP which is more complex
      console.log(`Logged IMAP email: ${seed.email} - ${subject}`);

    } catch (error) {
      console.error('Error processing IMAP message:', error);
    }
  }

  /**
   * Extract email address from "Name <email@domain.com>" format
   */
  extractEmail(text: string): string {
    const match = text.match(/<(.+?)>/);
    return match ? match[1] : text;
  }

  /**
   * Get seed email statistics
   */
  async getSeedStats() {
    const seeds = await prisma.seedEmail.findMany({
      include: {
        logs: {
          where: {
            receivedAt: {
              gte: dayjs().subtract(30, 'days').toDate()
            }
          }
        }
      }
    });

    const stats = seeds.map(seed => ({
      email: seed.email,
      provider: seed.provider,
      totalReceived: seed.logs.length,
      markedNotSpam: seed.logs.filter(l => l.markedNotSpamAt).length,
      replied: seed.logs.filter(l => l.repliedAt).length,
      effectiveness: seed.logs.length > 0
        ? (seed.logs.filter(l => l.repliedAt).length / seed.logs.length) * 100
        : 0
    }));

    return stats;
  }
}

export const seedEmailService = new SeedEmailService();
