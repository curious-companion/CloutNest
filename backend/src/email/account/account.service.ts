import { gmailConnect } from "../integration/gmail/gmail.client";
import { accountRepo } from "./account.repo";
import { sesClient } from "../integration/ses/ses.client";

export const accountService = {
    startGmailConnect(userId: string) {
        return gmailConnect.getAuthUrl(userId);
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

    async getSenderAvailability(userId: string) {
        const accounts = await accountRepo.getActiveEmailAccounts(userId);
        
        return {
            hasSender: accounts.length > 0,
            accounts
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