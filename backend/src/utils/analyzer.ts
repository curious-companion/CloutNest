import { TrendItem } from "../types/Trend";
import { AnalysisResult } from "../types/AnalysisResult";

function daySince(dateIso?: string): number {
    if (!dateIso) return 9999;
    const d = new Date(dateIso);
    const diffMs = Date.now() - d.getTime();
    return diffMs/(1000*60*60*24);
}

function engagementRate(
    views?: number,
    likes?: number,
    comments?: number,
): number {
    if (!views || views <= 0 ) return 0;
    const l = likes || 0;
    const c = comments || 0;
    return (l+c)/views;
}

function normalize(text: string): string {
    return text.toLowerCase().trim();
}

const HOOK_PATTERNS = [
  /how to /i,
  /top \d+/i,
  /\d+ (tips|tricks|tools|ideas)/i,
  /(you won'?t believe|no one is talking about)/i,
  /(secret|secrets|hidden)/i,
  /(stop doing|never do)/i,
  /(before you)/i,
  /(mistakes)/i,
  /(free|for free)/i,
  /(ai|automation|hack|growth|viral)/i,
  /\?/,
  /!/,
];

function computeHookScore(text: string): { score: number; matches: string[] } {
    const matches: string[] = [];
    const t = text || "";
    let raw = 0;

    for (const pattern of HOOK_PATTERNS) {
        if (pattern.test(t)) {
            raw += 1;
            matches.push(pattern.toString());
        }
    }

    if (/\d+%/.test(t)) {
        raw += 0.5;
        matches.push("percent");
    }

    if (/vs/i.test(t)){
        raw+=0.5;
        matches.push("vs");
    }

    const maxReasonable = 6;
    const clamped = Math.min(raw, maxReasonable);
    const score = Math.round((clamped/maxReasonable)*100);

    return { score, matches };
}


export function analyzeYoutubeTrend(
  item: TrendItem & { relevanceScore?: number }
): AnalysisResult {
  const title = item.title || "";
  const description = item.description || "";
  const normTitle = normalize(title);
  const normDesc = normalize(description);

  const views = item.rawMetrics?.views ?? 0;
  const likes = item.rawMetrics?.likes ?? 0;
  const comments = item.rawMetrics?.comments ?? 0;
  const ageDays = daySince(item.publishedAt);

  const viewsPerDay = ageDays > 0 ? views / ageDays : views;
  const er = engagementRate(views, likes, comments); // 0–1

  const { score: hookTitleScore } = computeHookScore(normTitle);
  const { score: hookBodyScore } = computeHookScore(normDesc);

  const relevance = item.relevanceScore ?? 50;

  const reasons: string[] = [];
  const suggestions: string[] = [];

  // --- performance label ---
  let performanceLabel: AnalysisResult["performanceLabel"] = "solid";

  if (viewsPerDay > 10000 && er > 0.05) {
    performanceLabel = "crushing";
    reasons.push(
      `High view velocity (~${Math.round(
        viewsPerDay
      )} views/day) with strong engagement (${(er * 100).toFixed(1)}%).`
    );
  } else if (viewsPerDay < 500 && er < 0.02) {
    performanceLabel = "struggling";
    reasons.push(
      `Low view velocity (~${Math.round(
        viewsPerDay
      )} views/day) and weak engagement (${(er * 100).toFixed(1)}%).`
    );
  } else {
    performanceLabel = "solid";
    reasons.push(
      `Decent views (~${Math.round(
        viewsPerDay
      )} views/day) with engagement rate ${(er * 100).toFixed(1)}%.`
    );
  }

  // --- hook analysis ---
  if (hookTitleScore >= 70) {
    reasons.push("Title has strong hook elements (good for grabbing attention).");
  } else if (hookTitleScore >= 40) {
    reasons.push("Title has some hook elements but could be punchier.");
    suggestions.push(
      "Strengthen the hook in the title with specifics (numbers, 'how to', 'mistakes', 'secrets', etc.)."
    );
  } else {
    suggestions.push(
      "Title is weakly hooked. Try adding urgency, curiosity, or a clear benefit ('how to', 'X tools', 'mistakes to avoid')."
    );
  }

  if (hookBodyScore >= 50) {
    reasons.push("Description supports the hook with additional context or promises.");
  } else {
    suggestions.push(
      "Description is underused. Add 1–2 lines reinforcing the main hook and why viewers should care."
    );
  }

  // --- relevance ---
  if (relevance >= 75) {
    reasons.push("Topic is highly aligned with your niche, which helps build a consistent audience.");
  } else if (relevance < 40) {
    reasons.push(
      "Topic seems weakly aligned with your niche, which may hurt click-through from your existing audience."
    );
    suggestions.push(
      "Consider connecting the topic more clearly to your niche or typical content themes."
    );
  }

  // --- title length ---
  const titleLength = title.length;
  if (titleLength < 25) {
    suggestions.push(
      "Title is very short; try making it more descriptive without losing the hook."
    );
  } else if (titleLength > 90) {
    suggestions.push(
      "Title is quite long; tighten it to focus on one strong promise or idea."
    );
  }

  // --- age-based ---
  if (ageDays > 14 && performanceLabel === "struggling") {
    suggestions.push(
      "Video has been live for a while and hasn't picked up. Consider repackaging the idea with a new title/thumbnail or a different angle."
    );
  }

  const summary =
    performanceLabel === "crushing"
      ? "This video is performing very well for its age with strong engagement and a solid hook."
      : performanceLabel === "solid"
      ? "This video is doing okay, with room to improve hook, relevance, or engagement."
      : "This video is struggling; views and engagement are low for its age.";

  return {
    performanceLabel,
    summary,
    reasons,
    suggestions,
    metrics: {
      viewsPerDay,
      engagementRate: er,
      hookScoreTitle: hookTitleScore,
      hookScoreBody: hookBodyScore,
      relevanceScore: relevance,
    },
  };
}


export function analyzeRedditTrend(
  item: TrendItem & { relevanceScore?: number }
): AnalysisResult {
  const title = item.title || "";
  const body = item.description || ""; // you mapped selftext -> description
  const normTitle = normalize(title);
  const normBody = normalize(body);

  const upvotes = item.rawMetrics?.upvotes ?? 0;
  const comments = item.rawMetrics?.comments ?? 0;
  const ageDays = daySince(item.publishedAt);

  const upvotesPerDay = ageDays > 0 ? upvotes / ageDays : upvotes;
  const commentRatio = upvotes > 0 ? comments / upvotes : 0; // how discussion-heavy
  const relevance = item.relevanceScore ?? 50;

  const { score: hookTitleScore } = computeHookScore(normTitle);
  const { score: hookBodyScore } = computeHookScore(normBody);

  const reasons: string[] = [];
  const suggestions: string[] = [];

  // --- performance label ---
  let performanceLabel: AnalysisResult["performanceLabel"] = "solid";

  if (upvotesPerDay > 500 && commentRatio > 0.2) {
    performanceLabel = "crushing";
    reasons.push(
      `Post is getting strong traction (~${Math.round(
        upvotesPerDay
      )} upvotes/day) and good discussion (comments/upvotes: ${commentRatio.toFixed(2)}).`
    );
  } else if (upvotesPerDay < 50 && commentRatio < 0.05) {
    performanceLabel = "struggling";
    reasons.push(
      `Low upvote velocity (~${Math.round(
        upvotesPerDay
      )} upvotes/day) and very little discussion.`
    );
  } else {
    performanceLabel = "solid";
    reasons.push(
      `Decent upvotes (~${Math.round(
        upvotesPerDay
      )} upvotes/day) with comment ratio ${commentRatio.toFixed(2)}.`
    );
  }

  // --- hook analysis ---
  if (hookTitleScore >= 70) {
    reasons.push("Title has strong hook elements for Reddit (good for clicks and votes).");
  } else if (hookTitleScore >= 40) {
    reasons.push("Title has some hook potential but could be sharper.");
    suggestions.push(
      "Consider making the title more specific, emotional, or curiosity-driven, while staying honest."
    );
  } else {
    suggestions.push(
      "Title reads quite flat. Try using a question, personal story, or strong claim to attract interest."
    );
  }

  if (hookBodyScore >= 50) {
    reasons.push("Body text supports the title with enough context or detail.");
  } else if (body.length > 0) {
    suggestions.push(
      "Body text is underutilized. Add more context, examples, or details to invite discussion."
    );
  }

  // --- relevance ---
  if (relevance >= 75) {
    reasons.push("Topic is strongly aligned with your niche, good for building a consistent audience.");
  } else if (relevance < 40) {
    reasons.push(
      "Topic may not closely match your niche, which can reduce how useful this post is as a content inspiration."
    );
  }

  // --- age-based ---
  if (ageDays > 3 && performanceLabel === "struggling") {
    suggestions.push(
      "Post has likely finished its lifecycle on Reddit. Use the idea, but try a stronger hook or a different subreddit next time."
    );
  }

  const summary =
    performanceLabel === "crushing"
      ? "This post is performing very well for this subreddit with strong engagement signals."
      : performanceLabel === "solid"
      ? "This post is doing okay; there is room to improve hook or depth to generate more discussion."
      : "This post didn't resonate much; hook, timing, or topic may need iteration.";

  return {
    performanceLabel,
    summary,
    reasons,
    suggestions,
    metrics: {
      upvoteRate: upvotesPerDay,
      commentRatio,
      hookScoreTitle: hookTitleScore,
      hookScoreBody: hookBodyScore,
      relevanceScore: relevance,
    },
  };
}
