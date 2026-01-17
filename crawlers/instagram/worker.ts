import { RateLimiter } from "./rateLimiter";
import { fetchInstagramProfile } from "./fetchProfile";
import { parseInstagramProfile } from "./parser";
import { calculateEngagementRate } from "../analytics/engagementRate";
import { saveCreator } from "../db/client";

const limiter = new RateLimiter(1200);

export async function crawlInstagram(username: string) {
  try {
    await limiter.wait();

    const html = await fetchInstagramProfile(username);
    const profile = parseInstagramProfile(html);

    const engagement =
      calculateEngagementRate(profile.posts, profile.followers);

    await saveCreator({
      platform: "instagram",
      username: profile.username,
      fullName: profile.fullName,
      bio: profile.bio,
      followers: profile.followers,
      engagementRate: engagement,
      lastCrawledAt: new Date()
    });

    console.log(`✅ ${username} updated`);
  } catch (err: any) {
    console.warn(`⚠️ ${username}: ${err.message}`);
  }
}
