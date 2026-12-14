// services/youtube.service.ts
import axios from "axios";
import dotenv from "dotenv";
import { TrendItem } from "../types/Trend";
import {
  YoutubeSearchResponse,
  YoutubeVideoResponse,
  YoutubeVideoStatsItem,
} from "../types/youtube";

dotenv.config();
const YT_KEY = process.env.YOUTUBE_API_KEY!;

export async function fetchYoutubeTrends(
  niche: string,
  region: string,
  timeframe: string // keep if you'll use later
): Promise<TrendItem[]> {
  // 1. Search top videos for the keyword
  const searchRes = await axios.get<YoutubeSearchResponse>(
    "https://www.googleapis.com/youtube/v3/search",
    {
      params: {
        key: YT_KEY,
        q: niche,
        part: "snippet",
        type: "video",
        maxResults: 20,
        regionCode: region === "GLOBAL" ? "US" : region,
        order: "viewCount",
      },
    }
  );

  const items = searchRes.data.items;

  // 2. Fetch stats (views, likes, etc.) for those video IDs
  const ids = items.map((v) => v.id.videoId).join(",");

  if (!ids) {
    return [];
  }

  const statsRes = await axios.get<YoutubeVideoResponse>(
    "https://www.googleapis.com/youtube/v3/videos",
    {
      params: {
        key: YT_KEY,
        id: ids,
        part: "statistics,contentDetails",
      },
    }
  );

  const statsMap: Record<string, YoutubeVideoStatsItem["statistics"]> = {};
  for (const v of statsRes.data.items) {
    statsMap[v.id] = v.statistics || {};
  }

  return items.map((v) => {
    const s = statsMap[v.id.videoId] || {};
    const views = Number(s.viewCount || 0);
    const likes = Number(s.likeCount || 0);
    const comments = Number(s.commentCount || 0);
    const engagementScore = views + likes * 5 + comments * 10;

    return {
      id: `yt_${v.id.videoId}`,
      source: "youtube",
      title: v.snippet.title,
      url: `https://www.youtube.com/watch?v=${v.id.videoId}`,
      description: v.snippet.description,
      author: v.snippet.channelTitle,
      score: engagementScore,
      rawMetrics: {
        views,
        comments,
      },
      niche,
      region,
      publishedAt: v.snippet.publishedAt,
    } as TrendItem;
  });
}
