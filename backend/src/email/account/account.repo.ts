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
        isActive: true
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

  /**
   * Mark SES custom domain as verified after AWS confirms
   */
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
  }
}
