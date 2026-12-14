// services/googleTrends.service.ts
import googleTrends from "google-trends-api";
import { TrendItem } from "../types/Trend";
import { Timeframe, TimeframeKey } from "../../constants/timeframe";


export async function fetchGoogleTrends(
  niche: string,
  region: string,
  timeframe: TimeframeKey
): Promise<TrendItem[]> {
  const geo = region === "GLOBAL" ? "" : region;

  const res = await googleTrends.relatedQueries({
    keyword: niche,
    geo,
    timeframe: Timeframe[timeframe] || "now 7-d",
  });

  const parsed = JSON.parse(res);
  const list = parsed?.default?.rankedList?.[0]?.rankedKeyword ?? [];

  return list.map((item: any, idx: number) => ({
    id: `gt_${item.query}_${idx}`,
    source: "google_trends",
    title: item.query,
    url: `https://www.google.com/search?q=${encodeURIComponent(item.query)}`,
    score: item.value, // already 0–100-ish
    rawMetrics: {},
    niche,
    region,
  }));
}
