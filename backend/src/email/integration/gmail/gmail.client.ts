import { prisma } from './../../../lib/prisma';
import { gmail_v1 } from "googleapis";
import { OAuth2Client } from "google-auth-library";

function createOAuth2Client() {
    return new OAuth2Client(
        process.env.GMAIL_CLIENT_ID,
        process.env.GMAIL_CLIENT_SECRET,
        process.env.GMAIL_REDIRECT_URI, 
    );
}

export const gmailConnect = {
    getAuthUrl(userId: string, redirectTo?: string) {
        const oauth2Client = createOAuth2Client();
        const state = redirectTo
            ? Buffer.from(JSON.stringify({ userId, redirectTo })).toString("base64")
            : userId;
        const url = oauth2Client.generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            scope: [
                "https://www.googleapis.com/auth/gmail.send",
                "https://www.googleapis.com/auth/gmail.readonly"
            ],
            state
        })
        return url;
    },

    

    async exchangeCode(code: string) {
        const oauth2Client = createOAuth2Client();
        const { tokens } = await oauth2Client.getToken(code);
        oauth2Client.setCredentials(tokens);

        const gmail = new gmail_v1.Gmail({ auth: oauth2Client });
        const profile = await gmail.users.getProfile({ userId: "me" });

        return {
            email: profile.data.emailAddress!,
            accessToken: tokens.access_token!,
            refreshToken: tokens.refresh_token!,
            expiryDate: tokens.expiry_date
                ? new Date(tokens.expiry_date)
                : null
        }
    },

    /**
     * Refresh Gmail access token when expired
     */
    async refreshAccessToken(accountId: string) {
        const account = await prisma.emailAccount.findUnique({
            where: { id: accountId },
            select: { refreshToken: true }
        });

        if (!account?.refreshToken) {
            throw new Error("No refresh token available");
        }

        const oauth2Client = createOAuth2Client();
        oauth2Client.setCredentials({
            refresh_token: account.refreshToken
        });

        const { credentials } = await oauth2Client.refreshAccessToken();

        // Update access token in database
        await prisma.emailAccount.update({
            where: { id: accountId },
            data: {
                accessToken: credentials.access_token!,
                tokenExpiresAt: credentials.expiry_date
                    ? new Date(credentials.expiry_date)
                    : null
            }
        });

        return {
            accessToken: credentials.access_token!,
            expiryDate: credentials.expiry_date
                ? new Date(credentials.expiry_date)
                : null
        };
    },

    /**
     * Get valid access token (refresh if expired)
     */
    async getValidAccessToken(accountId: string): Promise<string> {
        const account = await prisma.emailAccount.findUnique({
            where: { id: accountId },
            select: {
                accessToken: true,
                refreshToken: true,
                tokenExpiresAt: true
            }
        });

        if (!account) {
            throw new Error("Email account not found");
        }

        // Check if token is expired or about to expire (5 min buffer)
        const now = new Date();
        const expiryBuffer = new Date(now.getTime() + 5 * 60 * 1000);

        if (!account.tokenExpiresAt || account.tokenExpiresAt < expiryBuffer) {
            console.log(`[Gmail] Refreshing expired token for account ${accountId}`);
            const refreshed = await this.refreshAccessToken(accountId);
            return refreshed.accessToken;
        }

        return account.accessToken!;
    },

    async getAuthorizedClient(accountId: string) {
        const account = await prisma.emailAccount.findUnique({
            where: { id: accountId },
            select: {
                accessToken: true,
                refreshToken: true,
            }
        });

        if (!account) {
            throw new Error("Email account not found");
        }

        if (!account.accessToken) {
            throw new Error("No access token available");
    }
    
}