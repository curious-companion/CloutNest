import { prisma } from "../../lib/prisma"

/* -------------------- TYPES -------------------- */

interface CreateGmailAccountInput {
  userId: string
  email: string
  accessToken: string
  refreshToken: string
  expiryDate: Date | null
}

interface CreateSesDomainAccountInput {
  userId: string
  domain: string
  fromName?: string
}

/* -------------------- REPO -------------------- */

export const accountRepo = {
  /*Existing Email account */

  async getActiveEmailAccounts(userId: string) {
    return prisma.emailAccount.findMany({
      where: {
        userId,
        isActive: true,
      },
      select: {
        id: true,
        provider: true,
        senderType: true,
        fromEmail: true
      }
    })
  },

  /**
   * Create Gmail OAuth email account
   */
  
  async createGmailAccount({
    userId,
    email,
    accessToken,
    refreshToken,
    expiryDate
  }: CreateGmailAccountInput) {
    const existing = await prisma.emailAccount.findFirst({
      where: { userId, fromEmail: email, provider: "GMAIL" }
    });

    if (existing) {
      return prisma.emailAccount.update({
        where: { id: existing.id },
        data: {
          accessToken,
          refreshToken,
          tokenExpiresAt: expiryDate,
          isActive: true,
          isVerified: true,
        }
      });
    }

    return prisma.emailAccount.create({
      data: {
        userId,
        provider: "GMAIL",
        senderType: "GMAIL_OAUTH",

        fromEmail: email,

        accessToken,
        refreshToken,
        tokenExpiresAt: expiryDate,

        isVerified: true,
        isActive: true,

        dailyLimit: 50,
        warmUpLimit: 50
      }
    })
  },

  /**
   * Create SES Custom Domain email account (UNVERIFIED)
   * Sending must be blocked until verification succeeds
   */
  async createSesDomainAccount({
    userId,
    domain,
    fromName
  }: CreateSesDomainAccountInput) {
    return prisma.emailAccount.create({
      data: {
        userId,
        provider: "SES",
        senderType: "SES_CUSTOM_DOMAIN",

        fromEmail: `noreply@${domain}`,
        fromName: fromName ?? domain,

        isVerified: false,
        isActive: false, // 🚨 Block sending until verified

        // Safe warm-up defaults
        dailyLimit: 50,
        warmUpLimit: 10
      }
    })
  },

  async getAllAccounts(userId: string) {
    return prisma.emailAccount.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        provider: true,
        senderType: true,
        fromEmail: true,
        fromName: true,
        isVerified: true,
        isActive: true,
        dailyLimit: true,
        warmUpLimit: true,
        createdAt: true,
        emailDomain: { select: { domain: true, verified: true } },
      },
    });
  },

  async deleteAccount(id: string, userId: string) {
    return prisma.emailAccount.deleteMany({
      where: { id, userId },
    });
  },

  async markSesDomainVerified(userId: string, domain: string) {
    return prisma.emailAccount.updateMany({
      where: {
        userId,
        provider: "SES",
        senderType: "SES_CUSTOM_DOMAIN",
        fromEmail: {
          endsWith: `@${domain}`
        }
      },
      data: {
        isVerified: true,
        isActive: true
      }
    })
  },

  async getAccountById(accountId: string, userId: string) {
    return prisma.emailAccount.findFirst({
      where: { id: accountId, userId }
    })
  }
}
