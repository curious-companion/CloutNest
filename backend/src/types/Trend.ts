export type TrendSource = "google_trends" | "reddit" | "youtube";

export type TrendItem = {
    id: string;
    source: TrendSource;

    title: string;
    url: string;

    description?: string;
    author?: string;

    score: number;
    rawMetrics?: {
        views?: number;
        likes?: number;
        upvotes?: number;
        comments?: number;
        subscribers?: number;
    }

    niche: string;
    region: string;
    publishedAt?: string;
}