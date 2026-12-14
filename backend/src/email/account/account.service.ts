import { gmailConnect } from "../integration/gmail/gmail.client";
import { accountRepo } from "./account.repo";
import { sesClient } from "../integration/ses/ses.client";

export const accountService = {
    startGmailConnect(userId: string, redirectTo?: string) {
        return gmailConnect.getAuthUrl(userId, redirectTo);
    },

    async finishGmailConnect(code: string, userId: string) {
        if (!code) {
            throw new Error("Missing OAuth Code");
        }

        const gmailData = await gmailConnect.exchangeCode(code);

        return accountRepo.createGmailAccount({
            userId,
            email: gmailData.email,
            accessToken: gmailData.accessToken,
            refreshToken: gmailData.refreshToken,
            expiryDate: gmailData.expiryDate
        })
    },

    async getAllAccounts(userId: string) {
        return accountRepo.getAllAccounts(userId);
    },

    async deleteAccount(id: string, userId: string) {
        return accountRepo.deleteAccount(id, userId);
    },

    async getSenderAvailability(userId: string) {
        const accounts = await accountRepo.getActiveEmailAccounts(userId);

        return {
            hasSender: accounts.length > 0,
            accounts
        }
    },

    async validateAccount(accountId: string, userId: string) {
        const account = await accountRepo.getAccountById(accountId, userId);

        if (!account) {
            throw new Error("Account not found");
        }

        // For Gmail accounts, try to get a valid token (will auto-refresh if expired)
        if (account.provider === "GMAIL") {
            const { gmailConnect } = await import("../integration/gmail/gmail.client");
            try {
                await gmailConnect.getValidAccessToken(accountId);
                return {
                    isValid: true,
                    isExpired: false,
                    message: "Account is valid",
                    account
                }
            } catch (err: any) {
                return {
                    isValid: false,
                    isExpired: true,
                    message: err.message || "Gmail authorization has expired. Please reconnect your account.",
                    account
                }
            }
        }

        // For SES accounts, just check basic fields
        return {
            isValid: account.isActive && account.isVerified,
            isExpired: false,
            message: account.isActive ? "Account is valid" : "Account is not active",
            account
        }
    }
}


export const addSesCustomDomain = async (
    userId: string,
    domain: string
) => {
    const { verificationToken, dkimTokens } = await sesClient.createDomainIdentity(domain);

    await accountRepo.createSesDomainAccount({
        userId,
        domain
    })

    return {
        TXT: {
            name: `_amazonses.${domain}`,
            value: verificationToken
        },
        DKIM: dkimTokens.map((token) => ({
            name: `${token}._domainkey.${domain}`,
            value: `${token}.dkim.amazonses.com`
        }))
    }
}