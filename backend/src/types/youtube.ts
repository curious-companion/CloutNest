export interface YoutubeSearchItem {
    id: {
        videoId: string;
    };
    snippet: {
        title: string;
        description: string;
        channelTitle: string;
        publishedAt: string;
    };
}

export interface YoutubeSearchResponse {
    items: YoutubeSearchItem[];
}

export interface YoutubeVideoStatsItem {
    id: string;
    statistics: {
        viewCount?: string;
        likeCount?: string;
        commentCount?: string;
    };
}

export interface YoutubeVideoResponse {
    items: YoutubeVideoStatsItem[];
}