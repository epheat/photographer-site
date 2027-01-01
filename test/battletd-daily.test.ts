import { availableCards, RarityType, towerSynergies } from '@/phaser/battletd/model/Cards';
import { DailyRuleId, dailyRules } from '@/phaser/battletd/model/DailyRules';
import { classicRules, dailyChallengeRules, dayNumber, GameRules } from '@/phaser/battletd/model/GameRules';
import { countCrossings, generateMap, MAP_SIZE_SINCE, mapSizeForDay, MAX_PATH_LENGTH, MIN_BUILDABLE, MIN_PATH_LENGTH, pathLength } from '@/phaser/battletd/model/MapGenerator';
import { synergyDefinitions } from '@/phaser/battletd/model/Synergies';
import { ThemeId } from '@/phaser/battletd/model/Themes';
import { SynergyId, TowerId } from '@/phaser/battletd/model/Towers';

const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;
const days = Array.from({ length: 730 }, (_, i) =>
  new Date(Date.UTC(2026, 11, 27) + i * MILLIS_PER_DAY).toISOString().slice(0, 10));

const toTiles = (path: { x: number, y: number }[]) => path.map(({ x, y }) => ({ col: x / 16 - 0.5, row: y / 16 - 0.5 }));

describe('dayNumber', () => {
  test.each(['', 'today', '2026-02-30', '2026-1-1', '2026-13-01'])('"%s" is not a day', day => {
    expect(dayNumber(day)).toBeUndefined();
  });
});

describe('daily maps', () => {
  const maps = days.map(day => {
    const { theme, seed } = dailyChallengeRules(day).daily!;
    return generateMap(theme, seed, mapSizeForDay(day));
  });

  test('are the same for everyone', () => {
    const { theme, seed } = dailyChallengeRules(days[0]).daily!;
    expect(generateMap(theme, seed, mapSizeForDay(days[0]))).toEqual(maps[0]);
  });

  test('only changed their size from a certain day on, so that older scores and saves keep their map', () => {
    const before = days.filter(day => day < MAP_SIZE_SINCE);
    expect(before.length).toBeGreaterThan(0);
    maps.forEach(({ columns, rows }, i) =>
      expect([columns, rows]).toEqual(i < before.length ? [22, 30] : [18, 25]));
  });

  test('have a path of a fair length that ends on the map', () => {
    maps.forEach(({ path, columns, rows }) => {
      const tiles = toTiles(path);
      expect(pathLength(tiles)).toBeGreaterThanOrEqual(MIN_PATH_LENGTH);
      expect(pathLength(tiles)).toBeLessThanOrEqual(MAX_PATH_LENGTH);
      const { col, row } = tiles[tiles.length - 1];
      expect(col >= 2 && col < columns - 2 && row >= 1 && row < rows - 1).toBe(true);
    });
  });

  test('only cross their path at right angles', () => {
    maps.forEach(({ path }) => {
      const visits = new Map<string, number>();
      const tiles = toTiles(path);
      tiles.slice(1).forEach((to, i) => {
        for (let { col, row } = tiles[i]; col != to.col || row != to.row;) {
          col += Math.sign(to.col - col);
          row += Math.sign(to.row - row);
          visits.set(`${col},${row}`, (visits.get(`${col},${row}`) ?? 0) + 1);
        }
      });
      const shared = [...visits.values()].filter(count => count > 1).length;
      expect(shared).toBe(countCrossings(tiles));
    });
  });

  test('leave room to build, also on the marked plots', () => {
    maps.forEach(({ blocked, plots, columns, rows }) => {
      expect(1 - blocked.size / (columns * rows)).toBeGreaterThanOrEqual(MIN_BUILDABLE);
      plots.forEach(({ col, row }) => expect(blocked.has(`${col},${row}`)).toBe(false));
    });
  });
});

describe('daily rules', () => {
  const allRules = days.map(dailyChallengeRules);

  test('never have the same theme twice in a row, and get to all of them', () => {
    const themes = allRules.map(({ daily }) => daily!.theme);
    themes.slice(1).forEach((theme, i) => expect(theme).not.toBe(themes[i]));
    expect(new Set(themes).size).toBe(Object.values(ThemeId).length);
  });

  test('are two different kinds, with six synergies', () => {
    allRules.forEach(({ daily, synergies }) => {
      expect(new Set(daily!.rules.map(rule => dailyRules[rule].kind)).size).toBe(2);
      expect(new Set(synergies).size).toBe(6);
    });
  });

  test('only include a new rule from its first day on', () => {
    // this day was played before the rule existed, and its map follows from the same random numbers
    expect(dailyChallengeRules('2026-12-28').daily).toMatchObject({ rules: [DailyRuleId.PayDay, DailyRuleId.Horde], seed: 1995458528 });
    const { since } = dailyRules[DailyRuleId.SetInStone];
    const withRule = days.filter((_, i) => allRules[i].daily!.rules.includes(DailyRuleId.SetInStone));
    expect(withRule[0] >= since!).toBe(true);
  });

  test('always leave enough towers', () => {
    allRules.forEach(rules => {
      Object.values(RarityType).forEach(rarity => expect(availableCards(rules, rarity).length).toBeGreaterThan(0));
      const towers = allTowers(rules);
      rules.synergies.forEach(synergy => {
        const { tiers } = synergyDefinitions[synergy];
        const count = towers.filter(towerId => towerSynergies(towerId, rules).includes(synergy)).length;
        expect(count).toBeGreaterThanOrEqual(tiers[tiers.length - 1].count);
      });
    });
  });
});

test('the classic map has every tower with at least one of its synergies', () => {
  const towers = allTowers(classicRules);
  expect(towers).toContain(TowerId.Sanctum); // Magic is in, Light isn't
  [TowerId.Beacon, TowerId.MarketStall, TowerId.GoldenIdol].forEach(towerId => expect(towers).not.toContain(towerId));
});

function allTowers(rules: GameRules) {
  return Object.values(RarityType).flatMap(rarity => availableCards(rules, rarity)).map(({ towerId }) => towerId);
}
