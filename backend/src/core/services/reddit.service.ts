// services/reddit.service.ts
import axios from "axios";
import { TrendItem } from "../types/Trend";
import { RedditResponse } from "../types/reddit";

export async function fetchRedditTrends(
  niche: string,
  region: string,
  timeframe: string
): Promise<TrendItem[]> {
  const sub = niche.toLowerCase().replace(/[^a-z0-9]/g, "") || "technology";

  const res = await axios.get<RedditResponse>(
    `https://www.reddit.com/r/${sub}/hot.json?limit=20`
  );

  const items = res.data.data.children as any[];

  // Basic “engagement score”
  return items.map((p) => {
    const d = p.data;
    const score = d.score + d.num_comments * 2; // quick weight

    return {
      id: `rd_${d.id}`,
      source: "reddit",
      title: d.title,
      url: `https://reddit.com${d.permalink}`,
      description: d.selftext?.slice(0, 280),
      author: d.author,
      score,
      rawMetrics: {
        upvotes: d.score,
        comments: d.num_comments,
      },
      niche,
      region,
      publishedAt: d.created_utc
        ? new Date(d.created_utc * 1000).toISOString()
        : undefined,
    } as TrendItem;
  });
}
