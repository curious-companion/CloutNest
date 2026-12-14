import { URLSearchParams } from 'url';

export type InstagramMediaItem = {
    id: string;
    caption?: string;
    media_type?: string;
    media_url?: string;
    thumbnail_url?: string;
    permalink?: string;
    timestamp?: string;
}

const GRAPH_VERSION = 'v18.0';


export async function fetchInstagramMedia(igUserId: string, pageAccessToken: string, limit = 10) {
    if (!igUserId || !pageAccessToken) {
        throw new Error('Missing igUserId or pageAccess token');
    }

    const fields = [
        'id',
        'caption',
        'media_type',
        'media_url',
        'thumbnail_url',
        'permalink',
        'timestamp',
    ].join(',');

    const params = new URLSearchParams({
        fields,
        limit: String(limit),
        access_token: pageAccessToken,
    });

    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(igUserId)}/media?${params.toString()}`;

    const res = await fetch(url);

    const json = await res.json();

    if (!res.ok) {
        const errMsg = JSON.stringify(JSON);
        throw new Error(`IG media fetch failed: ${res.status} ${errMsg}`);
    }

    const media: InstagramMediaItem[] = Array.isArray(json.data) ? json.data : [];
    return { data: media, paging: json.paging ?? null };
}