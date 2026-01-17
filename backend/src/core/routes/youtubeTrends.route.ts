// routes/youtubeTrends.route.ts
import { Router, Request, Response } from "express";
import { fetchYoutubeTrends } from "../services/youtube.service";
import { TrendItem } from "../types/Trend";
import { Timeframe } from "../constants/timeframe";
import { computeRelevance } from "../utils/relevance.utils";
import { UserTrendsProfile } from "../types/UserTrendsProfile";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const niche = (req.query.niche as string | undefined)?.trim();
    const region = (req.query.region as string | undefined)?.trim();
    const timeframe = (req.query.timeframe as string | undefined)?.trim();
    const tagsParam = (req.query.tags as string | undefined)?.trim(); // ?tags=saas,automation,agency

    if (!niche || !region || !timeframe) {
      return res.status(400).json({
        message: "niche, region and timeframe are required",
      });
    }

    // validate timeframe against shared Timeframe map
    if (!(timeframe in Timeframe)) {
      return res.status(400).json({
        message: `Invalid timeframe. Allowed: ${Object.keys(Timeframe).join(
          ", "
        )}`,
      });
    }

    // 1️⃣ Fetch raw YouTube trends
    const rawTrends: TrendItem[] = await fetchYoutubeTrends(
      niche,
      region,
      timeframe
    );

    // 2️⃣ Build user profile from niche + optional tags
    const userProfile: UserTrendsProfile = {
      niche,
      businessTags: tagsParam
        ? tagsParam
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
    };

    // 3️⃣ Apply relevance engine
    let trendsWithRelevance = rawTrends
      .map((item) => {
        const rel = computeRelevance(userProfile, item);
        return {
          ...item,
          relevanceScore: rel.relevanceScore,
          relevanceSignals: rel.signals,
        };
      })
      .filter((item) => item.relevanceScore >= 30) // drop low-relevance videos
      .sort(
        (a, b) =>
          b.relevanceScore - a.relevanceScore || // relevance first
          b.score - a.score                      // then engagement
      )
      .slice(0, 50);

    // 4️⃣ Respond
    res.json({
      niche,
      region,
      timeframe,
      tags: userProfile.businessTags,
      source: "youtube",
      trends: trendsWithRelevance,
    });
  } catch (err: unknown) {
    console.error("YouTube trends error:", err);

    const errorMessage =
      err instanceof Error ? err.message : "Unknown error occurred";

    res.status(500).json({
      message: "Failed to fetch YouTube trends",
      error: errorMessage,
    });
  }
});

export default router;
