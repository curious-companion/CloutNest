type Post = {
    likes: number;
    comments: number;
}

export function calculateEngagementRate(
    posts: Post[],
    followers: number
): number {
    if (!posts.length || followers <= 0) return 0;

    const totalEngagement = posts.reduce(
        (sum, post) => sum + post.likes + post.comments,
        0
    );

    const avgEngagementPerPost = totalEngagement / posts.length;

    return Number(
        ((avgEngagementPerPost / followers)*100).toFixed(2)
    );
}