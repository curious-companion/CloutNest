// src/integrations/youtubeAPI.ts
import { google, youtube_v3 } from "googleapis";
import dayjs from "dayjs";

const youtube = google.youtube({
  version: "v3",
  auth: process.env.YOUTUBE_API_KEY,
});

/**
 * Fetch top trending videos for a given region.
 * @param regionCode - 2-letter region code (e.g., 'IN', 'US')
 * @param maxResults - max number of videos to return (default 10)
 */
export async function getTrendingVideos(
  regionCode = "IN",
  maxResults = 10
): Promise<youtube_v3.Schema$Video[]> {
  const res = await youtube.videos.list({
    part: ["snippet", "statistics"],
    chart: "mostPopular",
    regionCode,
    maxResults,
  });

  return res.data.items || [];
}

/**
 * Fetch videos by keyword search (for niche-based discovery)
 * @param query - keyword or niche (e.g. "cold email tips")
 * @param maxResults - number of videos to fetch
 */
export async function searchVideosByKeyword(
  query: string,
  maxResults = 10
): Promise<youtube_v3.Schema$SearchResult[]> {
  const res = await youtube.search.list({
    part: ["snippet"],
    q: query,
    maxResults,
    type: ["video"],
    order: "viewCount",
    safeSearch: "moderate",
  });

  return res.data.items || [];
}

/**
 * Fetch channel details (used for competitor analytics)
 * @param channelId - YouTube Channel ID (starts with 'UC...')
 */
export async function getChannelDetails(
  channelId: string
): Promise<youtube_v3.Schema$Channel | null> {
  const res = await youtube.channels.list({
    part: ["snippet", "statistics"],
    id: [channelId],
  });

  return res.data.items?.[0] || null;
}

/**
 * Fetch recent videos from a given channel.
 * @param channelId - YouTube channel ID
 * @param maxResults - number of recent videos to fetch (default 10)
 */
export async function getRecentVideosByChannel(
  channelId: string,
  maxResults = 10
): Promise<
  {
    id: string;
    title: string;
    views: number;
    likes: number;
    comments: number;
    publishedAt: string;
    url: string;
  }[]
> {
  const search = await youtube.search.list({
    part: ["snippet"],
    channelId,
    order: "date",
    maxResults,
    type: ["video"],
  });

  const videoIds = (search.data.items || [])
    .map((i) => i.id?.videoId)
    .filter(Boolean) as string[];

  if (videoIds.length === 0) return [];

  const stats = await youtube.videos.list({
    part: ["snippet", "statistics"],
    id: videoIds,
  });

  return (stats.data.items || []).map((v) => ({
    id: v.id!,
    title: v.snippet?.title || "",
    views: parseInt(v.statistics?.viewCount || "0"),
    likes: parseInt(v.statistics?.likeCount || "0"),
    comments: parseInt(v.statistics?.commentCount || "0"),
    publishedAt: dayjs(v.snippet?.publishedAt).format("YYYY-MM-DD"),
    url: `https://www.youtube.com/watch?v=${v.id}`,
  }));
}

/**
 * Fetch analytics summary for a given channel
 * (Aggregates video stats — ideal for competitor overview)
 * @param channelId - YouTube Channel ID
 */
export async function getChannelAnalytics(
  channelId: string
): Promise<{
  channelId: string;
  title: string;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  videos: number;
  subscribers: number;
  avgViews: number;
  avgEngagement: number;
}> {
  const channel = await getChannelDetails(channelId);
  if (!channel) throw new Error("Channel not found");

  const videos = await getRecentVideosByChannel(channelId, 15);

  const totalViews = videos.reduce((a, v) => a + v.views, 0);
  const totalLikes = videos.reduce((a, v) => a + v.likes, 0);
  const totalComments = videos.reduce((a, v) => a + v.comments, 0);
  const videosCount = videos.length || 1;
  const subscribers = parseInt(channel.statistics?.subscriberCount || "0");

  const avgViews = Math.round(totalViews / videosCount);
  const avgEngagement = subscribers
    ? Number(((totalLikes + totalComments) / subscribers).toFixed(4))
    : 0;

  return {
    channelId,
    title: channel.snippet?.title || "",
    totalViews,
    totalLikes,
    totalComments,
    videos: videosCount,
    subscribers,
    avgViews,
    avgEngagement,
  };
}
