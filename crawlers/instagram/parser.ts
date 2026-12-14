export function parseInstagramProfile(html: string) {
  const match = html.match(
    /window\._sharedData\s*=\s*(\{.*\});/
  );

  if (!match) throw new Error("No sharedData");

  const data = JSON.parse(match[1]);
  const user =
    data.entry_data.ProfilePage[0].graphql.user;

  if (user.is_private) {
    throw new Error("Private account");
  }

  const posts =
    user.edge_owner_to_timeline_media.edges
      .slice(0, 12)
      .map((e: any) => ({
        likes: e.node.edge_liked_by.count,
        comments: e.node.edge_media_to_comment.count,
        caption:
          e.node.edge_media_to_caption.edges[0]?.node.text || ""
      }));

  return {
    username: user.username,
    fullName: user.full_name,
    bio: user.biography,
    followers: user.edge_followed_by.count,
    following: user.edge_follow.count,
    postsCount:
      user.edge_owner_to_timeline_media.count,
    isVerified: user.is_verified,
    posts
  };
}
