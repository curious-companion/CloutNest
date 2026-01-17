import { Router, Response, Request } from "express";
import { fetchGoogleTrends } from "../services/googleTrends.service";
import { TrendItem } from "../types/Trend";
import { Timeframe, TimeframeKey } from "../constants/timeframe";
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

    // ✅ validate against Timeframe map
    if (!(timeframe in Timeframe)) {
      return res.status(400).json({
        message: `Invalid timeframe. Allowed: ${Object.keys(Timeframe).join(", ")}`,
      });
    }

    const tf = timeframe as TimeframeKey;

    // 1️⃣ Fetch raw Google trends
    const rawTrends: TrendItem[] = await fetchGoogleTrends(niche, region, tf);

    // 2️⃣ Build user profile (niche + optional tags)
    const userProfile: UserTrendsProfile = {
      niche,
      businessTags: tagsParam
        ? tagsParam.split(",").map((t) => t.trim()).filter(Boolean)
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
      .filter((item) => item.relevanceScore >= 30) // drop low-relevance items
      .sort(
        (a, b) =>
          b.relevanceScore - a.relevanceScore || // sort by relevance
          b.score - a.score                      // then by engagement
      )
      .slice(0, 50);

    // 4️⃣ Send response
    res.json({
      niche,
      region,
      timeframe,
      tags: userProfile.businessTags,
      trends: trendsWithRelevance,
    });
  } catch (err: unknown) {
    console.error(err);

    const errMessage =
      err instanceof Error ? err.message : "An unknown error occurred";

    res.status(500).json({
      message: "Failed to fetch trends",
      error: errMessage,
    });
  }
});

export default router;
