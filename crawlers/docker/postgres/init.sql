CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS creators (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform VARCHAR(50) NOT NULL,
    username VARCHAR(100) NOT NULL,
    full_name VARCHAR(200),
    bio TEXT,
    followers INT,
    following INT,
    posts_count INT,
    avg_likes INT,
    avg_comments INT,
    engagement_rate FLOAT,
    is_verified BOOLEAN,
    last_crawled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    created_at TIMESTAMP DEFAULT now(),
    updated_at TIMESTAMP DEFAULT now(),
    UNIQUE(platform, username)
);

CREATE INDEX IF NOT EXISTS idx_creators_platform
ON creators (platform);

CREATE INDEX IF NOT EXISTS idx_creators_engagement
ON creators(engagement_rate DESC);