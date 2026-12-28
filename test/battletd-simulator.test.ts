import { RarityType, towerCards } from '@/phaser/battletd/model/Cards';
import { combineRules, DailyRuleId } from '@/phaser/battletd/model/DailyRules';
import { classicRules, GameRules } from '@/phaser/battletd/model/GameRules';
import { BattleTDGameSimulator } from '@/phaser/battletd/model/GameSimulator';
import { bossesInWave } from '@/phaser/battletd/model/GameRules';
import { RelicId, relicSynergies } from '@/phaser/battletd/model/Relics';
import { enemyDefinitions, EnemyRank, EnemyType } from '@/phaser/battletd/model/Enemies';
import { isSupport, SynergyId, targetsLeadersFirst, towerDefinitions, TowerId } from '@/phaser/battletd/model/Towers';
import { surgeOf, towerContext, towerStats } from '@/phaser/battletd/model/Upgrades';
import { BattleTDGameState, TowerInstance } from '@/phaser/battletd/model/GameState';

const tower = (id: number): TowerInstance => ({ id, towerId: 'Rusty Cannon', stars: 1, xp: 0, roundsSurvived: 0 } as TowerInstance);

describe('interest', () => {
  test.each([[0, 0], [9, 0], [39, 3], [50, 5], [500, 5]])('%d gold earns %d', (gold, interest) => {
    expect(BattleTDGameSimulator.interestOn(gold, classicRules.modifiers)).toBe(interest);
  });
});

describe('moving a tower', () => {
  const setUp = (rules: GameRules = classicRules) => {
    const state = new BattleTDGameState(rules, true);
    state.mapState.towers = { '1,1': tower(1), '2,2': tower(2) };
    const simulator = new BattleTDGameSimulator(state);
    simulator.update(0, 16); // into the first shopping break
    return { state, simulator };
  };

  test('takes it to a free tile', () => {
    const { state, simulator } = setUp();
    expect(simulator.moveTower('1,1', '3,3')).toBe(true);
    expect(state.mapState.towers).toEqual({ '3,3': tower(1), '2,2': tower(2) });
  });

  test.each([['1,1', '2,2'], ['1,1', '1,1'], ['4,4', '3,3']])('from %s to %s changes nothing', (from, to) => {
    const { state, simulator } = setUp();
    expect(simulator.moveTower(from, to)).toBe(false);
    expect(state.mapState.towers).toEqual({ '1,1': tower(1), '2,2': tower(2) });
  });

  test('is never possible on a day that rules it out', () => {
    const { state, simulator } = setUp({ ...classicRules, modifiers: combineRules([DailyRuleId.SetInStone]) });
    expect(simulator.moveTower('1,1', '3,3')).toBe(false);
    expect(state.mapState.towers).toEqual({ '1,1': tower(1), '2,2': tower(2) });
  });

  test('is not possible during a battle', () => {
    const { state, simulator } = setUp();
    simulator.skipCooldown();
    expect(simulator.moveTower('1,1', '3,3')).toBe(false);
    expect(state.mapState.towers).toEqual({ '1,1': tower(1), '2,2': tower(2) });
  });
});

describe('clearing a wave', () => {
  const clearWaves = (count: number, relics: RelicId[] = []) => {
    const state = new BattleTDGameState(classicRules, true);
    const simulator = new BattleTDGameSimulator(state);
    state.playerState.relics = relics;
    simulator.update(0, 16);
    return Array.from({ length: count }, () => {
      simulator.skipCooldown();
      state.playerState.gold = 0;
      state.waveState.enemiesRemaining = 0;
      simulator.update(0, 16);
      state.playerState.relicOffer = undefined;
      return state.playerState.gold;
    });
  };

  test('pays the same every time, and more for a boss', () => {
    expect(bossesInWave(classicRules, 5)).toHaveLength(1);
    expect(clearWaves(11)).toEqual([3, 3, 3, 3, 10, 3, 3, 3, 3, 10, 3]);
  });

  test('pays more with the Golden Goose', () => {
    expect(clearWaves(5, [RelicId.GoldenGoose])).toEqual([8, 8, 8, 8, 15]);
  });
});

describe('the health of enemies', () => {
  test('grows faster later in the game', () => {
    const state = new BattleTDGameState(classicRules, true);
    const simulator = new BattleTDGameSimulator(state);
    const healthIn = (waveNumber: number) => {
      state.waveState.waveNumber = waveNumber;
      return simulator.enemyHpMultiplier;
    };
    expect(healthIn(10) / healthIn(5)).toBeCloseTo(1.13 ** 5);
    // these waves aren't too big yet, which would add to the health too
    expect(healthIn(15) / healthIn(10)).toBeCloseTo((1.13 * 1.03) ** 5);
  });
});

describe('raid leaders', () => {
  const rankOf = (type: EnemyType) => enemyDefinitions[type].rank;

  /** The enemies of the first waves, in order. */
  const waves = (count: number): EnemyType[][] => {
    const state = new BattleTDGameState(classicRules, true);
    const simulator = new BattleTDGameSimulator(state);
    simulator.update(0, 16);
    return Array.from({ length: count }, () => {
      const wave = state.waveState.nextWave;
      simulator.skipCooldown();
      state.waveState.enemiesRemaining = 0;
      simulator.update(0, 16);
      state.playerState.relicOffer = undefined;
      return wave;
    });
  };

  test('come with every wave after the first few, except the ones with a boss', () => {
    const counts = waves(32).map(wave => wave.filter(type => rankOf(type) == EnemyRank.RaidLeader).length);
    expect(counts.slice(0, 12)).toEqual([0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1]);
    expect([counts[15], counts[29], counts[30]]).toEqual([2, 0, 3]);
  });

  test('are different ones, with others in front of and behind them', () => {
    const wave = waves(31)[30];
    const leaders = wave.filter(type => rankOf(type) == EnemyRank.RaidLeader);
    expect(new Set(leaders).size).toBe(3);
    leaders.forEach(leader => {
      const place = wave.indexOf(leader);
      [wave[place - 1], wave[place + 1]].forEach(type => expect(rankOf(type)).toBeLessThan(EnemyRank.RaidLeader));
    });
  });

  test.each([
    [TowerId.HuntingBow, true], [TowerId.TeslaCoil, true], [TowerId.Ballista, true], [TowerId.RustyCannon, false], [TowerId.WaterUrn, false],
  ])('are what the %s aims for: %p', (towerId, expected) => {
    expect(targetsLeadersFirst(towerId)).toBe(expected);
  });
});

describe('rearranging the bench', () => {
  const setUp = (selectedCard?: number) => {
    const state = new BattleTDGameState(classicRules, true);
    state.playerState.bench = [1, 2, 3, 4].map(tower);
    state.playerState.selectedCard = selectedCard;
    return { state, simulator: new BattleTDGameSimulator(state) };
  };
  const ids = (state: BattleTDGameState) => state.playerState.bench.map(({ id }) => id);

  test.each([
    [0, 2, [2, 3, 1, 4]], [3, 0, [4, 1, 2, 3]], [1, 1, [1, 2, 3, 4]], [0, 7, [2, 3, 4, 1]], [6, 0, [1, 2, 3, 4]],
  ])('from %d to %d', (from, to, expected) => {
    const { state, simulator } = setUp();
    simulator.moveCard(from, to);
    expect(ids(state)).toEqual(expected);
    expect(state.playerState.selectedCard).toBeUndefined();
  });

  test('keeps the same tower selected', () => {
    const { state, simulator } = setUp(0);
    simulator.moveCard(0, 3);
    expect(state.playerState.selectedCard).toBe(3);
    simulator.moveCard(0, 3);
    expect(state.playerState.selectedCard).toBe(2);
    expect(ids(state)).toEqual([3, 4, 1, 2]);
  });
});

describe('relics', () => {
  const withRelics = (towerId: TowerId, relics: RelicId[], change: (state: BattleTDGameState) => void = () => undefined) => {
    const state = new BattleTDGameState(classicRules, true);
    state.playerState.relics = relics;
    change(state);
    return towerStats({ ...tower(1), towerId }, towerContext(state));
  };

  test('let artillery hit flying enemies', () => {
    expect(withRelics(TowerId.Ballista, []).hitsFlying).toBe(false);
    expect(withRelics(TowerId.Ballista, [RelicId.FlakShells]).hitsFlying).toBe(true);
    expect(withRelics(TowerId.HuntingBow, []).hitsFlying).toBe(true);
  });

  test('can add damage against bosses and raid leaders', () => {
    expect(withRelics(TowerId.WaterUrn, []).leaderBonus).toBe(0);
    expect(withRelics(TowerId.WaterUrn, [RelicId.FallenCrown]).leaderBonus).toBe(0.5);
  });

  test('only work for the towers that they are made for', () => {
    expect(withRelics(TowerId.EmberCandles, [RelicId.EmberHeart]).burn).toBeCloseTo(0.6);
    expect(withRelics(TowerId.WaterUrn, [RelicId.EmberHeart]).burn).toBe(0);
    expect(withRelics(TowerId.HuntingBow, [RelicId.TwinArrow]).secondShot).toBe(0.5);
    expect(withRelics(TowerId.WaterUrn, [RelicId.TwinArrow]).secondShot).toBe(0);
    expect(withRelics(TowerId.WaterUrn, [RelicId.Hourglass]).slow).toEqual({ factor: 0.2 * 1.5, duration: 2000 });
  });

  test('that are offered include one for the towers on the map, and none for synergies that are not in the game', () => {
    for (let i = 0; i < 50; i++) {
      const state = new BattleTDGameState(classicRules, true);
      const simulator = new BattleTDGameSimulator(state);
      simulator.gameState.mapState.towers = { '1,1': { ...tower(1), towerId: TowerId.LeafSlinger } };
      simulator.update(0, 16);
      for (let wave = 0; wave < 5; wave++) {
        simulator.skipCooldown();
        state.waveState.enemiesRemaining = 0;
        simulator.update(0, 16);
      }
      const offer = state.playerState.relicOffer!;
      expect(new Set(offer).size).toBe(3);
      expect(offer.some(relic => relicSynergies[relic] == SynergyId.Nature)).toBe(true);
      offer.forEach(relic => expect([SynergyId.Light, SynergyId.Trade]).not.toContain(relicSynergies[relic]));
    }
  });
});

describe('legendary towers', () => {
  const definitions = towerCards.filter(({ rarity }) => rarity == RarityType.Legendary).map(({ towerId }) => towerDefinitions[towerId]);

  test('come with every synergy', () => {
    expect(new Set(definitions.flatMap(({ synergies }) => synergies))).toEqual(new Set(Object.values(SynergyId)));
  });

  test('all have an ability of their own', () => {
    const abilities = definitions.map(definition => isSupport(definition) ? definition.surge : definition.ability);
    expect(abilities).not.toContain(undefined);
    expect(new Set(abilities).size).toBe(definitions.length);
  });

  test('can reach the whole map, whatever changes their range', () => {
    const state = new BattleTDGameState(classicRules, true);
    state.playerState.relics = [RelicId.Spyglass];
    const stats = towerStats({ ...tower(1), towerId: TowerId.AuroraDome }, towerContext(state, '1,1'), true);
    expect(stats.range).toBe(Infinity);
  });

  test('give stronger surges with more stars', () => {
    const [one, two, three] = [1, 2, 3].map(stars => surgeOf({ ...tower(1), towerId: TowerId.Sanctum, stars })!.fireRate);
    expect(one).toBeLessThan(two);
    expect(two).toBeLessThan(three);
    expect(surgeOf({ ...tower(1), towerId: TowerId.Beacon })).toBeUndefined();
  });
});
