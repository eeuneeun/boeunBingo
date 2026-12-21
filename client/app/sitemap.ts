import type { MetadataRoute } from "next";

const BASE_URL = "https://bingo.io.kr";

const GAME_ROUTES = [
  "/bingo",
  "/story-game",
  "/runner",
  "/merge",
  "/cat-whack",
  "/cat-snake",
  "/match",
  "/typing",
  "/cat-baseball",
  "/cat-climb",
  "/cat-fish",
  "/cat-defense",
  "/cat-jump",
  "/cat-stack",
  "/cat-rhythm",
  "/cat-simon",
  "/cat-mine",
  "/cat-slide",
  "/cat-brick",
  "/cat-timing",
  "/cat-pinball",
  "/cat-bubble",
  "/cat-sudoku",
  "/cat-shuffle",
  "/cat-latte",
  "/dog-wall",
  "/cat-breakout",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  const gamePages: MetadataRoute.Sitemap = GAME_ROUTES.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticPages, ...gamePages];
}
