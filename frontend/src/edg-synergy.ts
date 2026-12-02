import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import type { CareerTeam } from "./types";

export { edgMatchPlayer } from "./position-fit";

export const EDG_WORLDS_THEME = "WORLDS_2021_EDG";

export interface SynergyBonuses {
  chemistryBonus: number;
  teamPlayBonus: number;
  teamFightBonus: number;
  macroBonus: number;
  laningBonus: number;
}

export interface EdgSetBonus extends SynergyBonuses {
  code: string;
  minimumStarterCount: number;
}

const emptyBonuses: SynergyBonuses = {
  chemistryBonus: 0,
  teamPlayBonus: 0,
  teamFightBonus: 0,
  macroBonus: 0,
  laningBonus: 0,
};

function addBonuses(total: SynergyBonuses, bonus: Partial<SynergyBonuses>): SynergyBonuses {
  return {
    chemistryBonus: total.chemistryBonus + (bonus.chemistryBonus ?? 0),
    teamPlayBonus: total.teamPlayBonus + (bonus.teamPlayBonus ?? 0),
    teamFightBonus: total.teamFightBonus + (bonus.teamFightBonus ?? 0),
    macroBonus: total.macroBonus + (bonus.macroBonus ?? 0),
    laningBonus: total.laningBonus + (bonus.laningBonus ?? 0),
  };
}

function isEdgTier<T extends { code?: string; minimumStarterCount?: number | null }>(
  bonus: T,
): bonus is T & { code: string; minimumStarterCount: number } {
  return (
    bonus.minimumStarterCount != null &&
    bonus.code === `${EDG_WORLDS_THEME}_${bonus.minimumStarterCount}`
  );
}

export function useEdgSynergyCatalog(enabled: boolean) {
  const [catalog, setCatalog] = useState<EdgSetBonus[]>([]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    apiRequest<EdgSetBonus[]>("/set-bonuses", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setCatalog(data.filter(isEdgTier));
      })
      .catch(() => { /* The career payload still contains all active bonuses. */ });
    return () => controller.abort();
  }, [enabled]);
  return catalog;
}

export function getEdgSynergy(team: CareerTeam, catalog: EdgSetBonus[]) {
  const count = new Set(
    team.starters
      .filter((slot) => slot.careerPlayer.playerCard.theme.code === EDG_WORLDS_THEME)
      .map((slot) => slot.careerPlayer.playerCardId),
  ).size;
  const active = (team.activeSetBonuses ?? []).filter(isEdgTier);
  const totals = active.reduce<SynergyBonuses>(addBonuses, emptyBonuses);
  const activeCount = Math.max(0, ...active.map((tier) => tier.minimumStarterCount));
  let running = emptyBonuses;
  const knownTiers = catalog.length ? catalog.filter(isEdgTier) : active;
  const tiers = knownTiers
    .sort((a, b) => a.minimumStarterCount - b.minimumStarterCount)
    .map((tier) => {
      running = addBonuses(running, tier);
      return { minimumStarterCount: tier.minimumStarterCount, totals: running };
    });
  const next = tiers.find((tier) => tier.minimumStarterCount > count);
  return { count, activeCount, totals, tiers, next };
}
