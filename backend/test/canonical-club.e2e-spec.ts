import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApplication } from '../src/application.setup';
import { Account } from '../src/auth/entities/account.entity';
import { CareerResponseDto } from '../src/careers/dto/career-response.dto';
import { ClubCatalogResponseDto } from '../src/clubs/dto/club-response.dto';
import { Club } from '../src/clubs/entities/club.entity';
import { ClubRoster } from '../src/clubs/entities/club-roster.entity';
import { Player } from '../src/players/entities/player.entity';
import { PlayerCard } from '../src/players/entities/player-card.entity';
import { Theme } from '../src/players/entities/theme.entity';
import { SetBonus } from '../src/set-bonuses/entities/set-bonus.entity';
import { Career } from '../src/careers/entities/career.entity';
import { LegendEvent } from '../src/legends/entities/legend-event.entity';
import { LegendSeason } from '../src/legends/entities/legend-season.entity';
import { LegendsService } from '../src/legends/legends.service';
import { validateDevelopmentSeed } from '../src/database/seeds/development-seed.validation';
import { PLAYER_CARD_BASE_STAT_FIELDS } from '../src/players/constants/player-card.constants';
import { DEVELOPMENT_PLAYER_DEFAULTS } from '../src/database/seeds/development-seed.types';

const json = <T>(response: { body: unknown }): T => response.body as T;

describe('canonical club career and legend market (isolated MySQL)', () => {
  jest.setTimeout(500_000);
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let accountId: number | undefined;
  const entities = [Club, SetBonus, PlayerCard, Player, Theme] as const;
  const beforeIds = new Map<unknown, Set<number>>();
  let safe = false;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
    dataSource = app.get(DataSource);
    if (
      !/^lol_manager_e2e_[0-9]+_[0-9]+$/.test(
        String(dataSource.options.database),
      )
    ) {
      throw new Error(
        'Canonical catalog E2E requires npm run test:e2e:isolated',
      );
    }
    for (const entity of entities) {
      const rows = await dataSource.manager.find(entity, {
        select: { id: true },
      });
      beforeIds.set(entity, new Set(rows.map((row) => row.id)));
    }
    expect(await dataSource.getRepository(Club).count()).toBe(0);
    safe = true;
  });

  function seed() {
    const result = execFileSync(
      process.execPath,
      [
        require.resolve('ts-node/dist/bin.js'),
        '--transpile-only',
        'src/database/seeds/development.seed.ts',
        '--catalog-only',
      ],
      {
        cwd: resolve(__dirname, '..'),
        env: {
          ...process.env,
          DB_DATABASE: String(dataSource.options.database),
        },
        encoding: 'utf8',
        timeout: 240_000,
      },
    );
    expect(result).toContain('Catalog ready:');
  }

  async function catalogSnapshot() {
    return Promise.all([
      dataSource.getRepository(Club).find({ order: { id: 'ASC' } }),
      dataSource.getRepository(ClubRoster).find({ order: { id: 'ASC' } }),
      dataSource.getRepository(PlayerCard).find({ order: { id: 'ASC' } }),
    ]);
  }

  it('starts EDG with its Worlds roster only when managed and preserves existing careers on reimport', async () => {
    seed();
    const input = validateDevelopmentSeed(
      JSON.parse(
        readFileSync(
          resolve(__dirname, '../data/development-seed.json'),
          'utf8',
        ),
      ) as unknown,
    );
    const storedCards = await dataSource
      .getRepository(PlayerCard)
      .find({ relations: { player: true, theme: true } });
    expect(storedCards).toHaveLength(input.playerCards.length);
    const eligible = storedCards.filter((card) => card.theme.legendEnabled);
    expect(
      eligible.filter((card) => card.theme.code === 'WORLDS_2021_EDG'),
    ).toHaveLength(5);
    expect(
      eligible.some((card) => card.theme.code === 'WORLDS_2021_TEST'),
    ).toBe(false);
    for (const card of input.playerCards) {
      const stored = storedCards.find(
        (row) =>
          row.player.nickname === card.nickname &&
          row.player.nationality ===
            (card.nationality ?? DEVELOPMENT_PLAYER_DEFAULTS.nationality) &&
          row.theme.code === card.themeCode &&
          row.cardYear === card.cardYear,
      )!;
      expect(stored).toBeDefined();
      for (const stat of PLAYER_CARD_BASE_STAT_FIELDS)
        expect(stored[stat]).toBe(card[stat]);
      expect(stored.startingAge).toBe(
        card.startingAge ?? DEVELOPMENT_PLAYER_DEFAULTS.startingAge,
      );
    }
    const active = input.teams.filter((team) => team.enabled !== false);
    const t1 = active.find((team) => team.code === 'T1')!;
    expect(t1).toBeDefined();
    const auth = json<{ accessToken: string; account: { id: number } }>(
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: `canonical-${Date.now()}-${process.pid}@example.com`,
          password: 'isolated-catalog-test-only',
          displayName: 'Canonical catalog test',
        })
        .expect(201),
    );
    accountId = auth.account.id;
    const headers = { Authorization: `Bearer ${auth.accessToken}` };
    const catalog = json<ClubCatalogResponseDto>(
      await request(app.getHttpServer()).get('/clubs').set(headers).expect(200),
    );
    expect(catalog.ready).toBe(true);
    expect(catalog.clubs).toHaveLength(active.length);
    expect(catalog.clubs.some((club) => /^DEV_/.test(club.code))).toBe(false);
    const champions = storedCards.filter(
      (card) => card.theme.code === 'WORLDS_2021_EDG',
    );
    const edgPreview = catalog.clubs.find((club) => club.code === 'EDG')!;
    expect(edgPreview.managedRosterLabel).toBe('2021 EDG 테스트');
    expect(
      edgPreview.starters.map((slot) => slot.playerCard.id).sort(),
    ).toEqual(champions.map((card) => card.id).sort());
    expect(catalog.clubs.filter((club) => club.managedRosterLabel)).toEqual([
      edgPreview,
    ]);
    expect(catalog.clubs.find((club) => club.code === 'T1')?.selectable).toBe(
      true,
    );
    const career = json<CareerResponseDto>(
      await request(app.getHttpServer())
        .post('/careers/from-club')
        .set(headers)
        .send({ clubCode: 'T1' })
        .expect(201),
    );
    expect(career.teams).toHaveLength(active.length);
    const managed = career.teams.find((team) => team.isUserControlled)!;
    expect(managed.code).toBe('T1');
    const aiEdg = career.teams.find((team) => team.code === 'EDG')!;
    expect(
      aiEdg.starters.every(
        ({ careerPlayer }) => careerPlayer.playerCard.cardYear === 2026,
      ),
    ).toBe(true);
    const otherWorldCardIds = career.teams.flatMap((team) =>
      [...team.starters, ...team.benches].map(
        (slot) => slot.careerPlayer.playerCard.id,
      ),
    );
    expect(
      champions.every((card) => !otherWorldCardIds.includes(card.id)),
    ).toBe(true);
    const edgCareer = json<CareerResponseDto>(
      await request(app.getHttpServer())
        .post('/careers/from-club')
        .set(headers)
        .send({ clubCode: 'EDG' })
        .expect(201),
    );
    const managerEdg = edgCareer.teams.find((team) => team.isUserControlled)!;
    expect(managerEdg.code).toBe('EDG');
    const reserves = managerEdg.benches.map(
      (slot) => slot.careerPlayer.playerCard,
    );
    expect(reserves.map((card) => card.id).sort()).toEqual(
      aiEdg.starters.map((slot) => slot.careerPlayer.playerCard.id).sort(),
    );
    expect(edgPreview.benches.map((slot) => slot.playerCard.id).sort()).toEqual(
      reserves.map((card) => card.id).sort(),
    );
    expect(
      managerEdg.starters.map((slot) => slot.careerPlayer.playerCard.id),
    ).toEqual(edgPreview.starters.map((slot) => slot.playerCard.id));
    const stageCodes = [2, 3, 4, 5].map((size) => `WORLDS_2021_EDG_${size}`);
    expect(
      managerEdg.activeSetBonuses.map((bonus) => bonus.code).sort(),
    ).toEqual(stageCodes);
    expect(aiEdg.activeSetBonuses).toEqual([]);
    for (const [position, remainingStages] of [
      ['TOP', 3],
      ['MID', 2],
    ] as const) {
      const substitute = managerEdg.benches.find(
        (slot) => slot.careerPlayer.currentPosition === position,
      )!;
      await request(app.getHttpServer())
        .patch(
          `/careers/${edgCareer.id}/teams/${managerEdg.id}/starters/${position}/swap`,
        )
        .set(headers)
        .send({ careerPlayerId: substitute.careerPlayer.id })
        .expect(200);
      const swapped = json<CareerResponseDto>(
        await request(app.getHttpServer())
          .get(`/careers/${edgCareer.id}`)
          .set(headers)
          .expect(200),
      );
      const owned = swapped.teams.find((team) => team.isUserControlled)!;
      expect(owned.activeSetBonuses.map((bonus) => bonus.code).sort()).toEqual(
        stageCodes.slice(0, remainingStages),
      );
      expect(owned.benches).toHaveLength(5);
    }
    const bonuses = (
      await request(app.getHttpServer())
        .get('/set-bonuses')
        .set(headers)
        .expect(200)
    ).body;
    expect(bonuses.map((bonus: { code: string }) => bonus.code).sort()).toEqual(
      expect.arrayContaining(stageCodes),
    );
    for (const save of [career, edgCareer]) {
      await dataSource.transaction(async (manager) => {
        const locked = await manager.findOneOrFail(Career, {
          where: { id: save.id },
          lock: { mode: 'pessimistic_write' },
        });
        // Force a draw in this isolated fixture through the usual two-season drought rule.
        await manager.save(LegendSeason, {
          careerId: save.id,
          year: 2025,
          seed: 'e'.repeat(64),
          eventCount: 0,
          zeroEventStreak: 2,
        });
        await app
          .get(LegendsService)
          .prepareSeason(manager, locked, '2026-11-19');
      });
    }
    const t1Events = await dataSource.manager.findBy(LegendEvent, {
      careerId: career.id,
    });
    expect(t1Events.map((event) => event.playerCardIds.sort())).toEqual([
      champions.map((card) => card.id).sort(),
    ]);
    expect(
      await dataSource.manager.countBy(LegendEvent, { careerId: edgCareer.id }),
    ).toBe(0);
    for (const starter of t1.starters) {
      const card = input.playerCards.find(
        (item) => item.key === starter.playerCardKey,
      )!;
      const slot = managed.starters.find(
        (item) => item.starterPosition === starter.position,
      )!;
      expect(slot.careerPlayer.playerCard.player.nickname).toBe(card.nickname);
    }
    const before = await catalogSnapshot();
    seed();
    expect(await catalogSnapshot()).toEqual(before);
    expect(
      json<CareerResponseDto>(
        await request(app.getHttpServer())
          .get(`/careers/${career.id}`)
          .set(headers)
          .expect(200),
      ),
    ).toEqual(career);
  });

  afterAll(async () => {
    try {
      if (safe && dataSource?.isInitialized) {
        if (accountId)
          await dataSource.getRepository(Account).delete(accountId);
        // Only remove rows created by this test in its isolated database.
        // Clubs cascade their roster templates; saves were removed above.
        for (const entity of entities) {
          const rows = await dataSource.manager.find(entity, {
            select: { id: true },
          });
          const ids = rows
            .filter((row) => !beforeIds.get(entity)!.has(row.id))
            .map((row) => row.id);
          if (ids.length)
            await dataSource.manager.delete(entity, { id: In(ids) });
        }
      }
    } finally {
      if (app) await app.close();
    }
  });
});
