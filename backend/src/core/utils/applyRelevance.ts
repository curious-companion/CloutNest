// src/utils/applyRelevance.ts
import { TrendItem } from "../types/Trend";
import { UserTrendsProfile } from "../types/UserTrendsProfile";
import { computeRelevance } from "./relevance.utils";

export type TrendWithRelevance = TrendItem & {
  relevanceScore: number;
  relevanceSignals: {
    keywordOverlap: number;
    tagOverlap: number;
    titleBoost: number;
    sourceBoost: number;
  };
};

export function applyRelevance(
  trends: TrendItem[],
  user: UserTrendsProfile
): TrendWithRelevance[] {
  return trends
    .map((item) => {
      const rel = computeRelevance(user, item);
      return {
        ...item,
        relevanceScore: rel.relevanceScore,
        relevanceSignals: rel.signals,
      };
    })
    .filter((item) => item.relevanceScore >= 30) // tweak threshold if needed
    .sort(
      (a, b) =>
        b.relevanceScore - a.relevanceScore || // relevance first
        b.score - a.score                      // engagement second
    );
}
