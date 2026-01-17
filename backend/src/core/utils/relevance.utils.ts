// src/utils/relevance.ts
import { TrendItem } from "../types/Trend";
import { UserTrendsProfile } from "../types/UserTrendsProfile";

function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function keywordOverlapScore(sourceTokens: string[], targetTokens: string[]): number {
  if (!sourceTokens.length || !targetTokens.length) return 0;

  const sourceSet = new Set(sourceTokens);
  let matches = 0;

  for (const t of targetTokens) {
    if (sourceSet.has(t)) matches++;
  }

  return Math.min(1, matches / sourceSet.size);
}

export interface RelevanceResult {
  relevanceScore: number;      // 0–100
  signals: {
    keywordOverlap: number;    // 0–100
    tagOverlap: number;        // 0–100
    titleBoost: number;        // 0–100
    sourceBoost: number;       // 0–100
  };
}

/**
 * Compute how relevant a trend item is to a user’s niche + tags.
 */
export function computeRelevance(
  user: UserTrendsProfile,
  item: TrendItem
): RelevanceResult {
  const nicheTokens = normalize(user.niche);
  const tagTokens = normalize((user.businessTags || []).join(" "));

  const titleTokens = normalize(item.title || "");
  const descTokens = normalize(item.description || "");

  const contentTokens = [...titleTokens, ...descTokens];

  // 1) overlap between niche and content
  const nicheOverlap = keywordOverlapScore(nicheTokens, contentTokens); // 0–1

  // 2) overlap between tags and content
  const tagOverlap = tagTokens.length
    ? keywordOverlapScore(tagTokens, contentTokens)
    : 0;

  // 3) title importance – if niche words appear in title, big boost
  const titleOverlapNiche = keywordOverlapScore(nicheTokens, titleTokens);
  const titleOverlapTags = tagTokens.length
    ? keywordOverlapScore(tagTokens, titleTokens)
    : 0;
  const titleBoost = Math.max(titleOverlapNiche, titleOverlapTags);

  // 4) source-specific boost (you can tweak these numbers)
  let sourceBoost = 0;
  if (item.source === "google_trends") {
    // query IS the title and usually very tight
    if (titleOverlapNiche > 0) sourceBoost += 0.2;
    if (titleOverlapTags > 0) sourceBoost += 0.2;
  } else if (item.source === "youtube") {
    // title matters a lot
    if (titleOverlapNiche > 0.3) sourceBoost += 0.15;
  } else if (item.source === "reddit") {
    if (titleOverlapNiche > 0.3) sourceBoost += 0.1;
  }

  // weighted combination (all 0–1)
  const raw =
    nicheOverlap * 0.5 +
    tagOverlap * 0.2 +
    titleBoost * 0.2 +
    sourceBoost * 0.1;

  const clamped = Math.max(0, Math.min(1, raw));
  const relevanceScore = Math.round(clamped * 100);

  return {
    relevanceScore,
    signals: {
      keywordOverlap: Math.round(nicheOverlap * 100),
      tagOverlap: Math.round(tagOverlap * 100),
      titleBoost: Math.round(titleBoost * 100),
      sourceBoost: Math.round(sourceBoost * 100),
    },
  };
}
