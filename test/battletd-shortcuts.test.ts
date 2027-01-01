import { readFileSync } from 'fs';
import { join } from 'path';
import { dailyChallengeRules } from '@/phaser/battletd/model/GameRules';
import { generateMap } from '@/phaser/battletd/model/MapGenerator';
import { findShortcuts } from '@/phaser/battletd/model/Shortcuts';

const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;
const dailyPaths = Array.from({ length: 365 }, (_, i) => {
  const { theme, seed } = dailyChallengeRules(new Date(Date.UTC(2027, 0, 1) + i * MILLIS_PER_DAY).toISOString().slice(0, 10)).daily!;
  return generateMap(theme, seed).path;
});
const classicMap = JSON.parse(readFileSync(join(__dirname, '../frontend/src/phaser/battletd/tiled/map3.json'), 'utf8'));
const classicPath: { x: number, y: number }[] = classicMap.layers.find(({ name }: { name: string }) => name == 'MonsterPath').objects;

describe.each([['the classic map', [classicPath]], ['daily maps', dailyPaths]])('shortcuts on %s', (_, paths) => {
  const all = paths.map(findShortcuts);

  test('always exist', () => {
    all.forEach(shortcuts => expect(shortcuts.length).toBeGreaterThan(0));
  });

  test('skip part of the path, but never most of it', () => {
    all.flat().forEach(({ fromProgress, toProgress }) => {
      expect(toProgress - fromProgress).toBeGreaterThan(0.1);
      expect(toProgress - fromProgress).toBeLessThanOrEqual(0.3);
      expect(toProgress).toBeLessThan(0.9); // not right in front of the castle
    });
  });

  test('start and end on the path', () => {
    all.forEach((shortcuts, i) => shortcuts.forEach(({ from, to }) => [from, to].forEach(point =>
      expect(distanceToPath(point, paths[i])).toBeLessThan(0.001))));
  });

  test('come one after the other', () => {
    all.forEach(shortcuts => shortcuts.slice(1).forEach(({ fromProgress }, i) =>
      expect(fromProgress).toBeGreaterThanOrEqual(shortcuts[i].toProgress)));
  });
});

type Point = { x: number, y: number };

function distanceToPath({ x, y }: Point, path: Point[]): number {
  return Math.min(...path.slice(1).map((b, i) => {
    const a = path[i];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a.x + t * dx - x, a.y + t * dy - y);
  }));
}
