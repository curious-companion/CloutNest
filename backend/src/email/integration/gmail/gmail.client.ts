import { create } from 'zustand';
import { gmail_v1 } from "googleapis";
import { OAuth2Client } from "google-auth-library";

function createOAuth2Client() {
    return new OAuth2Client(
        process.env.GMAIL_CLIENT_ID,
        process.env.GMAIL_CLIENT_SECRET,
        process.env.GMAIL_REDIRECT_URI
    );
}

export const gmailConnect = {
    getAuthUrl(userId: string) {
        const oauth2Client = createOAuth2Client();
        return oauth2Client.generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            scope: ["https://www.googleapis.com/auth/gmail.send"],
            state: userId
        })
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
    }
}