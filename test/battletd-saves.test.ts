const put = jest.fn();
const query = jest.fn();
const remove = jest.fn();

jest.mock('@aws-sdk/lib-dynamodb', () => ({ DynamoDBDocument: { from: () => ({ put, query, delete: remove }) } }));

import { deleteSavedGame, getSavedGames, saveGame } from '../lib/lambda/battletd';
import { classicRules, dailyChallengeRules, GameRules } from '@/phaser/battletd/model/GameRules';
import { BattleTDGameSimulator } from '@/phaser/battletd/model/GameSimulator';
import { BattleTDGameState, WavePhase } from '@/phaser/battletd/model/GameState';

const event = (body?: unknown) => ({
  body: JSON.stringify(body),
  requestContext: { authorizer: { jwt: { claims: { sub: 'user-1', username: 'someone' } } } },
}) as any;

beforeEach(() => {
  put.mockReset().mockResolvedValue({});
  query.mockReset().mockResolvedValue({ Items: [] });
  remove.mockReset().mockResolvedValue({});
});

describe('the saves API', () => {
  test('keeps one game for the classic map and one for the daily challenge', async () => {
    await saveGame(event({ wave: 3, state: '{}' }));
    await saveGame(event({ wave: 5, state: '{}', day: '2026-12-31' }));
    const [classic, daily] = put.mock.calls.map(([{ Item }]) => Item);
    expect(classic).toMatchObject({ entityId: 'user-1', resourceId: 'BattleTD-Save-Classic', wave: 3, state: '{}' });
    expect(classic).not.toHaveProperty('day');
    expect(daily).toMatchObject({ entityId: 'user-1', resourceId: 'BattleTD-Save-Daily', wave: 5, day: '2026-12-31' });
  });

  test.each([
    undefined, null, {}, { wave: 0, state: '{}' }, { wave: 3 }, { wave: 3, state: {} },
    { wave: 3, state: '{}', day: 'today' }, { wave: 3, state: 'x'.repeat(100_001) },
  ])('turns away %p', async body => {
    expect(await saveGame(event(body))).toMatchObject({ statusCode: 400 });
    expect(put).not.toHaveBeenCalled();
  });

  test('returns only the games of the user', async () => {
    query.mockResolvedValue({ Items: [{ entityId: 'user-1', resourceId: 'BattleTD-Save-Classic', wave: 3, state: '{}', savedAt: 1 }] });
    const { body } = await getSavedGames(event()) as { body: string };
    expect(JSON.parse(body).items).toEqual([{ wave: 3, state: '{}' }]);
    expect(query.mock.calls[0][0].ExpressionAttributeValues).toEqual({ ':entityId': 'user-1', ':prefix': 'BattleTD-Save-' });
  });

  test('deletes one of the games', async () => {
    await deleteSavedGame(event({ daily: true }));
    expect(remove.mock.calls[0][0].Key).toEqual({ entityId: 'user-1', resourceId: 'BattleTD-Save-Daily' });
    expect(await deleteSavedGame(event({}))).toMatchObject({ statusCode: 400 });
  });
});

describe('a saved game', () => {
  /** Everything that a player can notice. */
  const visible = ({ gameState: { playerState, shopState, waveState, mapState } }: BattleTDGameSimulator) =>
    JSON.parse(JSON.stringify({ playerState, shopState, waveState, towers: mapState.towers }));

  const finishWave = (simulator: BattleTDGameSimulator) => {
    simulator.skipCooldown();
    simulator.gameState.waveState.enemiesRemaining = 0;
    simulator.update(0, 16);
    const [relic] = simulator.gameState.playerState.relicOffer ?? [];
    if (relic) {
      simulator.pickRelic(relic);
    }
  };

  const playTo = (wave: number, rules: GameRules) => {
    const simulator = new BattleTDGameSimulator(new BattleTDGameState(rules, true));
    simulator.update(0, 16);
    while (simulator.gameState.waveState.waveNumber < wave) {
      finishWave(simulator);
      simulator.gameState.playerState.gold += 20;
      simulator.buyShopRefresh();
      simulator.buyCard(0);
      simulator.buyXp();
    }
    simulator.gameState.playerState.selectedCard = 0;
    simulator.placeSelectedCard('1,1');
    return simulator;
  };

  const reload = (save: string, rules: GameRules) => new BattleTDGameSimulator(BattleTDGameState.fromSave(save, rules));

  test.each([
    ['the classic map', classicRules],
    ['a daily challenge', dailyChallengeRules('2026-12-31')],
  ])('of %s goes on exactly like it would have without the break', (_, rules) => {
    const original = playTo(7, rules);
    const loaded = reload(original.save(), rules);
    expect(loaded.gameState.rules).toBe(rules);
    for (let wave = 8; wave < 16; wave++) {
      [original, loaded].forEach(simulator => {
        simulator.buyShopRefresh();
        simulator.buyCard(1);
        finishWave(simulator);
      });
      expect(visible(loaded)).toEqual(visible(original));
    }
  });

  test('still has the mines that nothing has stepped on', () => {
    const simulator = playTo(2, classicRules);
    const mines = [{ x: 10, y: 20 }, { x: 30, y: 40 }];
    simulator.gameState.mapState.towers['1,1'].mines = mines;
    expect(reload(simulator.save(), classicRules).gameState.mapState.towers['1,1'].mines).toEqual(mines);
  });

  test('can only be made after a wave', () => {
    const simulator = new BattleTDGameSimulator(new BattleTDGameState(classicRules, true));
    const saves: [number, number][] = [];
    simulator.onSavePoint = () => {
      const { waveState } = simulator.gameState;
      expect(waveState.phase).toBe(WavePhase.BuyPhase);
      saves.push([waveState.waveNumber, JSON.parse(simulator.save()).playerState.gold]);
    };
    simulator.update(0, 16);
    finishWave(simulator);
    expect(saves).toEqual([[1, simulator.gameState.playerState.gold]]);
    // once more when the shopping is done, with what was bought
    simulator.gameState.playerState.gold = 3;
    simulator.skipCooldown();
    expect(simulator.canSave).toBe(false);
    expect(saves[1]).toEqual([1, 3]);
    expect(saves).toHaveLength(2);
  });

  test('has nothing selected and a full break ahead', () => {
    const simulator = playTo(2, classicRules);
    Object.assign(simulator.gameState.playerState, { selectedTile: '1,1', movingTile: '1,1', aimingSpell: true });
    simulator.update(0, 10_000);
    const { playerState, waveState } = reload(simulator.save(), classicRules).gameState;
    expect(playerState).toMatchObject({ selectedCard: undefined, selectedTile: undefined, movingTile: undefined, aimingSpell: false });
    expect(waveState.phaseTimeRemainingMillis).toBe(waveState.phaseTime);
  });

  test('of an older version is not loaded', () => {
    const save = playTo(2, classicRules).save();
    expect(BattleTDGameState.canLoad(save, false)).toBe(true);
    expect(BattleTDGameState.canLoad(JSON.stringify({ ...JSON.parse(save), version: '0.9' }), false)).toBe(false);
  });

  test('of a daily challenge is not loaded from before its maps got smaller, unlike a classic one', () => {
    const save = playTo(2, dailyChallengeRules('2027-01-01')).save();
    expect(BattleTDGameState.canLoad(save, true)).toBe(true);
    const older = JSON.stringify({ ...JSON.parse(save), version: '1.0' });
    expect(BattleTDGameState.canLoad(older, true)).toBe(false);
    expect(BattleTDGameState.canLoad(older, false)).toBe(true);
  });
});
