import type { MetadataRoute } from "next";
import { GAMES } from "@/lib/games";

const BASE_URL = "https://bingo.io.kr";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
  ];

  const seenHrefs = new Set<string>();
  const gameRoutes: MetadataRoute.Sitemap = [];

  for (const game of GAMES) {
    if (seenHrefs.has(game.href)) continue;
    seenHrefs.add(game.href);

    gameRoutes.push({
      url: `${BASE_URL}${game.href}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return [...staticRoutes, ...gameRoutes];
}
