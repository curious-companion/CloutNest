export interface AnalysisResult {
    performanceLabel: "crushing" | "solid" | "struggling";
    summary: string;
    reasons: string[];
    suggestions: string[];
    metrics: {
        viewsPerDay?: number;
        engagementRate?: number;
        upvoteRate?: number;
        commentRatio?: number;
        hookScoreTitle?: number;
        hookScoreBody: number;
        relevanceScore: number;
    };
}