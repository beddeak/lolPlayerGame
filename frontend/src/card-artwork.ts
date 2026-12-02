import type { CareerPlayer, PlayerCard, PlayerCardStats } from "./types";

const WORLDS_2021_ARTWORK = new Set([
  "/player-cards/2021flandreEDG.png",
  "/player-cards/2021jiejieEDG.png",
  "/player-cards/2021scoutEDG.png",
  "/player-cards/2021viperEDG.png",
  "/player-cards/2021meikoEDG.png",
]);

export function hasCardArtwork(card: Pick<PlayerCard, "imageUrl">) {
  return card.imageUrl !== null && WORLDS_2021_ARTWORK.has(card.imageUrl);
}

const STATS = [
  ["MECH", "mechanics", "currentMechanics"],
  ["SENSE", "gameSense", "currentGameSense"],
  ["LANE", "laning", "currentLaning"],
  ["FIGHT", "teamFight", "currentTeamFight"],
  ["MACRO", "macro", "currentMacro"],
  ["TEAM", "teamPlay", "currentTeamPlay"],
  ["MENTAL", "mental", "currentMental"],
  ["POOL", "championPool", "currentChampionPool"],
] as const;

export function artworkStats(stats: PlayerCardStats, player?: CareerPlayer) {
  return STATS.map(([label, base, current]) => ({
    label,
    value: player?.[current] ?? stats[base],
  }));
}
