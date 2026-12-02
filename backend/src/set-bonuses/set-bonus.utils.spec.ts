import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DevelopmentSeedData } from '../database/seeds/development-seed.types';
import { SetBonus } from './entities/set-bonus.entity';
import { findActiveSetBonuses } from './set-bonus.utils';

describe('2021 EDG Worlds starting lineup', () => {
  const catalog = JSON.parse(
    readFileSync(join(__dirname, '../../data/development-seed.json'), 'utf8'),
  ) as DevelopmentSeedData;
  const idOf = (key: string) =>
    catalog.playerCards.findIndex((card) => card.key === key) + 1;
  const eligible = catalog.playerCards
    .filter((card) => card.themeCode === 'WORLDS_2021_EDG')
    .map((card) => idOf(card.key));
  const tiers = catalog.setBonuses
    .filter((tier) => tier.code.startsWith('WORLDS_2021_EDG_'))
    .map((tier, index) =>
      Object.assign(new SetBonus(), tier, {
        id: index + 1,
        requirements: tier.requiredPlayerCardKeys.map((key) => ({
          playerCardId: idOf(key),
        })),
      }),
    );

  it('counts each of the 32 possible official starter combinations and excludes other Viper cards', () => {
    expect(eligible).toHaveLength(5);
    const otherVipers = catalog.playerCards
      .filter(
        (card) =>
          card.nickname.startsWith('Viper') &&
          !eligible.includes(idOf(card.key)),
      )
      .map((card) => idOf(card.key));
    expect(otherVipers.length).toBeGreaterThanOrEqual(2);
    for (let mask = 0; mask < 32; mask++) {
      const starters = eligible.filter(
        (_, index) => (mask & (1 << index)) !== 0,
      );
      const active = findActiveSetBonuses(tiers, [
        ...starters,
        ...starters,
        ...otherVipers,
      ]);
      const level = Math.max(0, starters.length - 1);
      expect(active.map((tier) => tier.minimumStarterCount)).toEqual(
        [2, 3, 4, 5].slice(0, level),
      );
      expect(active.reduce((sum, tier) => sum + tier.chemistryBonus, 0)).toBe(
        level * 2,
      );
      expect(active.reduce((sum, tier) => sum + tier.teamPlayBonus, 0)).toBe(
        level,
      );
      expect(active.reduce((sum, tier) => sum + tier.teamFightBonus, 0)).toBe(
        level === 4 ? 2 : 0,
      );
      expect(active.reduce((sum, tier) => sum + tier.macroBonus, 0)).toBe(
        level === 4 ? 1 : 0,
      );
    }
  });

  it('keeps pre-existing sets all-or-nothing when no threshold is specified', () => {
    const allFive = Object.assign(new SetBonus(), tiers[0], {
      minimumStarterCount: null,
    });
    expect(findActiveSetBonuses([allFive], eligible.slice(0, 4))).toEqual([]);
    expect(findActiveSetBonuses([allFive], eligible)).toEqual([allFive]);
  });
});
