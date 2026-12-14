import axios from "axios";

interface SendInstagramDMParams {
    pageId: string;
    pageAccessToken: string;
    recipientId: string;
    message: string;
}

export async function sendInstagramDM({
    pageId,
    pageAccessToken,
    recipientId,
    message,
}: SendInstagramDMParams) {
    if (!message || message.trim().length === 0) {
        throw new Error("Message text cannot be empty");
    }

    const url = `https://graph.facebook.com/v19.0/${pageId}/messages`;

    try {
        const response = await axios.post(
            url,
            {
                recipient: {
                    id: recipientId,
                },
                messaging_type: "RESPONSE",
                message: {
                    text: message,
                },
            },
            {
                params: {
                    access_token: pageAccessToken,
                },
                timeout: 10_000,
            }
        );

        return response.data;
    } catch (error: any) {
        const igError = 
            error?.response?.data?.error ||
            error?.response?.data || 
            error.message;

        throw new Error(
            `Instagram DM send failed: ${JSON.stringify(igError)}`
        );
    }
}