export const Timeframe = {
  "24h": "now 1-d",
  "7d": "now 7-d",
  "30d": "today 1-m",
  "90d": "today 3-m",
  "365d": "today 12-m",
} as const;

// derived type
export type TimeframeKey = keyof typeof Timeframe;
