export interface RedditPost {
    data: {
        id: string;
        title: string;
        score: number;
        num_comments: number;
        permalink: string;
        author: string;
        selftext?: string;
        created_utc?: number;
    }
}

export interface RedditResponse {
    data: {
        children: RedditPost[];
    };
}