// routes/redditTrends.route.ts
import { Router, Request, Response } from "express";
import { fetchRedditTrends } from "../services/reddit.service";
import { TrendItem } from "../types/Trend";
import { Timeframe } from "../constants/timeframe";
import { computeRelevance } from "../utils/relevance.utils";
import { UserTrendsProfile } from "../types/UserTrendsProfile";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const niche = (req.query.niche as string | undefined)?.trim();
    // Reddit isn't region-specific, so default to GLOBAL if not provided
    const region =
      (req.query.region as string | undefined)?.trim() || "GLOBAL";
    const timeframe = (req.query.timeframe as string | undefined)?.trim();
    const tagsParam = (req.query.tags as string | undefined)?.trim(); // ?tags=saas,agency,automation

    // For Reddit we really only *need* niche + timeframe
    if (!niche || !timeframe) {
      return res.status(400).json({
        message: "niche and timeframe are required",
      });
    }

    // timeframe validation (to stay consistent with other routes)
    if (!(timeframe in Timeframe)) {
      return res.status(400).json({
        message: `Invalid timeframe. Allowed: ${Object.keys(Timeframe).join(
          ", "
        )}`,
      });
    }

    // 1️⃣ Fetch raw Reddit trends
    const rawTrends: TrendItem[] = await fetchRedditTrends(
      niche,
      region,
      timeframe
    );

    // 2️⃣ Build user profile (niche + optional tags)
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
      .filter((item) => item.relevanceScore >= 30) // drop low-relevance posts
      .sort(
        (a, b) =>
          b.relevanceScore - a.relevanceScore || // relevance first
          b.score - a.score                      // then engagement
      )
      .slice(0, 50);

    // 4️⃣ Send response
    res.json({
      niche,
      region, // mostly informational for Reddit
      timeframe,
      tags: userProfile.businessTags,
      source: "reddit",
      trends: trendsWithRelevance,
    });
  } catch (err: unknown) {
    console.error("Reddit trends error:", err);

    const errorMessage =
      err instanceof Error ? err.message : "Unknown error occurred";

    res.status(500).json({
      message: "Failed to fetch Reddit trends",
      error: errorMessage,
    });
  }
});

export default router;
