import axios from "axios";
import { prisma } from "../../lib/prisma";

const META_APP_ID = process.env.META_APP_ID!;
const META_APP_SECRET = process.env.META_APP_SECRET!;
const META_REDIRECT_URI = process.env.META_REDIRECT_URI!;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

export function buildInstagramOAuthUrl(userId: string): string {
  const state = encodeURIComponent(JSON.stringify({ userId }));

  const scopes = [
    "pages_show_list",
    "pages_read_engagement",
    "instagram_basic",
    "instagram_manage_comments",
    "instagram_manage_messages",
    "business_management",
  ].join(",");

  const url =
    `https://www.facebook.com/v24.0/dialog/oauth` +
    `?client_id=${META_APP_ID}` +
    `&redirect_uri=${encodeURIComponent(META_REDIRECT_URI)}` +
    `&scope=${encodeURIComponent(scopes)}` +
    `&state=${state}`;

  return url;
}

type OAuthCallbackResult =
  | { success: true; redirectUrl: string }
  | { success: false; redirectUrl: string; reason: string };

// ---- Response types to fix TS 'unknown' ----
type OAuthTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
};

type FacebookPage = {
  id: string;
  name: string;
  access_token: string;
  instagram_business_account?: {
    id: string;
  };
};

type MeAccountsResponse = {
  data: FacebookPage[];
};

export async function handleInstagramCallback(
  code: string,
  rawState: string
): Promise<OAuthCallbackResult> {
  let parsedState: { userId: string };

  try {
    parsedState = JSON.parse(decodeURIComponent(rawState));
  } catch (e) {
    console.error("Failed to parse state", e);
    return {
      success: false,
      redirectUrl: `${FRONTEND_URL}/instagram-connect?error=invalid_state`,
      reason: "invalid_state",
    };
  }

  try {
    // 1) Exchange code -> user access token
    const tokenResp = await axios.get<OAuthTokenResponse>(
      "https://graph.facebook.com/v24.0/oauth/access_token",
      {
        params: {
          client_id: META_APP_ID,
          client_secret: META_APP_SECRET,
          redirect_uri: META_REDIRECT_URI,
          code,
        },
      }
    );

    const userAccessToken = tokenResp.data.access_token;

    // 2) Get pages this user manages
    const pagesResp = await axios.get<MeAccountsResponse>(
      "https://graph.facebook.com/v24.0/me/accounts",
      {
        params: {
          access_token: userAccessToken,
          fields: "id,name,access_token,instagram_business_account",
        },
      }
    );

    const pages = pagesResp.data.data || [];

    console.log(
      "DEBUG pagesresp.data:",
      JSON.stringify(pagesResp.data, null, 2)
    )

    const pageWithIg = pages.find(
      (p) => p.instagram_business_account && p.instagram_business_account.id
    );

    if (!pageWithIg) {
      console.log("No Instagram business account found on user's pages");
      return {
        success: false,
        redirectUrl: `${FRONTEND_URL}/instagram-connect?error=no_ig_account`,
        reason: "no_ig_account", // <- match query param
      };
    }

    const pageId = pageWithIg.id;
    const pageAccessToken = pageWithIg.access_token;
    const igUserId = pageWithIg.instagram_business_account!.id;

    // 3) Get IG username
    const igResp = await axios.get<{ username: string }>(
      `https://graph.facebook.com/v24.0/${igUserId}`,
      {
        params: {
          access_token: pageAccessToken,
          fields: "username",
        },
      }
    );

    const igUsername = igResp.data.username;

    // 4) Save or update in DB
    const existing = await prisma.instagramAccount.findFirst({
      where: {
        userId: parsedState.userId,
        igUserId,
      },
    });

    if (existing) {
      await prisma.instagramAccount.update({
        where: { id: existing.id },
        data: {
          pageId,
          accessToken: pageAccessToken,
          igUsername,
        },
      });
    } else {
      await prisma.instagramAccount.create({
        data: {
          userId: parsedState.userId,
          igUserId,
          igUsername,
          pageId,
          accessToken: pageAccessToken,
        },
      });
    }

    console.log(
      "Instagram account connected for user",
      parsedState.userId,
      igUsername
    );

    return {
      success: true,
      redirectUrl: `${FRONTEND_URL}/instagram-connect?success=1`,
    };
  } catch (err: any) {
    console.error(
      "Instagram OAuth Callback error:",
      err?.response?.data || err.message
    );

    return {
      success: false,
      redirectUrl: `${FRONTEND_URL}/instagram-connect?error=oauth_failed`,
      reason: "oauth_failed",
    };
  }
}

export async function getUserInstagramAccounts(userId: string) {
  return prisma.instagramAccount.findMany({
    where: { userId },
    select: {
      id: true,
      igUserId: true,
      igUsername: true,
      pageId: true,
      createdAt: true,
    },
  });
}
