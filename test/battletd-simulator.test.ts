import { RarityType, towerCards } from '@/phaser/battletd/model/Cards';
import { combineRules, DailyRuleId } from '@/phaser/battletd/model/DailyRules';
import { classicRules, GameRules } from '@/phaser/battletd/model/GameRules';
import { describeOnPlay } from '@/phaser/battletd/model/OnPlay';
import { BattleTDGameSimulator } from '@/phaser/battletd/model/GameSimulator';
import { bossesInWave } from '@/phaser/battletd/model/GameRules';
import { RelicId, relicSynergies } from '@/phaser/battletd/model/Relics';
import { enemyDefinitions, EnemyRank, EnemyType } from '@/phaser/battletd/model/Enemies';
import { isSupport, SynergyId, targetsLeadersFirst, towerDefinitions, TowerId, towerSpriteInfo } from '@/phaser/battletd/model/Towers';
import { mergeBuffs, sellValue, strongestTower, surgeOf, towerContext, towerStats } from '@/phaser/battletd/model/Upgrades';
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
    const abilities = definitions.map(definition => isSupport(definition) ? definition.surge ?? definition.champion : definition.ability);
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

describe('playing a tower', () => {
  const play = (towerId: TowerId, others: TowerId[], stars: number = 1) => {
    const state = new BattleTDGameState(dailyRules, true);
    state.playerState.xp = 1000;
    others.forEach((other, i) => state.mapState.towers[`${i},9`] = { ...tower(i + 1), towerId: other });
    state.playerState.bench = [{ ...tower(50), towerId, stars }];
    state.playerState.selectedCard = 0;
    const simulator = new BattleTDGameSimulator(state);
    const onGift = simulator.onGift = jest.fn();
    simulator.placeSelectedCard('0,0');
    return { state, simulator, onGift, towers: others.map((_, i) => state.mapState.towers[`${i},9`]) };
  };
  const dailyRules: GameRules = { ...classicRules, synergies: Object.values(SynergyId) };

  test('gives something to a tower of the right synergy', () => {
    const { towers: [cannon, bow], onGift } = play(TowerId.TrainingTarget, [TowerId.RustyCannon, TowerId.HuntingBow]);
    expect(cannon.buffs).toBeUndefined();
    expect(bow.buffs).toEqual([{ damage: 0.1, fireRate: 0, range: 0 }]);
    expect(towerStats(bow).damage).toBeCloseTo(22);
    expect(onGift).toHaveBeenCalledWith('0,0', ['1,9'], '+10% damage');
  });

  test('does nothing without one, and never to itself or to towers that cannot use it', () => {
    expect(play(TowerId.TrainingTarget, [TowerId.RustyCannon]).onGift).not.toHaveBeenCalled();
    expect(play(TowerId.Campfire, [TowerId.Beacon]).onGift).not.toHaveBeenCalled();
    expect(play(TowerId.Signpost, [TowerId.AuroraDome]).onGift).not.toHaveBeenCalled();
  });

  test('gives more with more stars', () => {
    expect(play(TowerId.TrainingTarget, [TowerId.HuntingBow], 3).towers[0].buffs![0].damage).toBeCloseTo(0.4);
    expect(play(TowerId.ScribesQuill, [TowerId.SparkTotem], 2).towers[0].buffs![0].fireRate).toBeCloseTo(0.3);
    expect(play(TowerId.Windmill, [TowerId.LeafSlinger]).towers[0].roundsSurvived).toBe(4);
  });

  test('can reach all towers', () => {
    const { towers } = play(TowerId.WarDrum, [TowerId.HuntingBow, TowerId.SpearTrap]);
    expect(towers.map(({ buffs }) => buffs?.[0].fireRate)).toEqual([0.05, 0.05]);
  });

  describe('that copies one from the bench', () => {
    const copy = (bench: Partial<TowerInstance>[], placed: TowerId[] = [], stars: number = 1) => {
      const state = new BattleTDGameState(dailyRules, true);
      state.playerState.xp = 1000;
      placed.forEach((towerId, i) => state.mapState.towers[`${i},9`] = { ...tower(i + 1), towerId });
      state.playerState.bench = [{ ...tower(50), towerId: TowerId.MoonMirror, stars }, ...bench.map((other, i) => ({ ...tower(60 + i), ...other }))];
      state.playerState.selectedCard = 0;
      const simulator = new BattleTDGameSimulator(state);
      const onGift = simulator.onGift = jest.fn();
      simulator.placeSelectedCard('0,0');
      return { onGift, map: Object.keys(state.mapState.towers), bench: state.playerState.bench.map(({ towerId, stars }) => `${towerId} ${stars}`) };
    };

    test('adds a copy with 1 star', () => {
      const { bench, onGift } = copy([{ towerId: TowerId.HuntingBow, stars: 2 }]);
      expect(bench).toEqual(['Hunting Bow 2', 'Hunting Bow 1']);
      expect(onGift).toHaveBeenCalledWith('0,0', ['0,0'], '+1 Hunting Bow');
    });

    test('can complete a set of three, also with a tower on the map', () => {
      expect(copy([{ towerId: TowerId.HuntingBow }], [TowerId.HuntingBow])).toMatchObject({ bench: ['Hunting Bow 2'], map: ['0,0'] });
      expect(copy([{ towerId: TowerId.HuntingBow }], [], 2).bench).toEqual(['Hunting Bow 2']);
    });

    test('needs something to copy other than itself, and room for it', () => {
      expect(copy([]).onGift).not.toHaveBeenCalled();
      expect(copy([{ towerId: TowerId.MoonMirror }]).bench).toEqual(['Moon Mirror 1']);
      const full = [TowerId.HuntingBow, TowerId.RustyCannon, TowerId.Beacon, TowerId.WaterUrn, TowerId.LeafSlinger, TowerId.Campfire, TowerId.Chapel];
      expect(copy(full.map(towerId => ({ towerId }))).bench).toHaveLength(8);
    });
  });

  test('can wear off', () => {
    const { state, simulator, towers } = play(TowerId.Campfire, [TowerId.HuntingBow]);
    const buffed = () => towers.filter(({ buffs }) => buffs?.length).length;
    simulator.update(0, 16);
    const left = [1, 2, 3].map(() => {
      simulator.skipCooldown();
      state.waveState.enemiesRemaining = 0;
      simulator.update(0, 16);
      return buffed();
    });
    expect(left).toEqual([1, 1, 0]);
  });

  test('is described the way it works', () => {
    const describe = (towerId: TowerId, strength?: number) => describeOnPlay(towerDefinitions[towerId].onPlay!, strength);
    expect(describe(TowerId.ScribesQuill)).toBe('On play: +15% speed to a Magic tower');
    expect(describe(TowerId.Campfire, 2)).toBe('On play: +50% damage to a random tower for 3 rounds');
    expect(describe(TowerId.MoonMirror)).toBe('On play: copies a random tower on your bench');
    expect(describe(TowerId.MoonMirror, 2)).toBe('On play: copies a random tower on your bench twice');
    expect(describe(TowerId.WarDrum)).toBe('On play: +5% speed to all towers');
  });

  test('buffs add up, separately for each duration', () => {
    expect(mergeBuffs([{ damage: 0.1 }, { fireRate: 0.4, rounds: 2 }, { damage: 0.2 }])).toEqual([
      { damage: expect.closeTo(0.3), fireRate: 0, range: 0 }, { damage: 0, fireRate: 0.4, range: 0, rounds: 2 },
    ]);
  });

  test('copies keep their buffs when they combine', () => {
    const { state, simulator } = play(TowerId.HuntingBow, [TowerId.HuntingBow]);
    state.mapState.towers['0,9'].buffs = [{ damage: 0.1 }];
    state.mapState.towers['0,0'].buffs = [{ damage: 0.3 }];
    state.shopState.offerings = [TowerId.HuntingBow];
    simulator.buyCard(0);
    expect(state.playerState.bench[0]).toMatchObject({ stars: 2, buffs: [{ damage: 0.4 }] });
  });
});

describe('towers with a power of their own', () => {
  const stateWith = (...towers: Partial<TowerInstance>[]) => {
    const state = new BattleTDGameState(classicRules, true);
    towers.forEach((changes, i) => state.mapState.towers[`${3 * i},0`] = { ...tower(i + 1), ...changes });
    return state;
  };

  test('the Sword in the Stone doubles the damage of the strongest tower only', () => {
    const state = stateWith({ stars: 2 }, { towerId: TowerId.StormBow }, { towerId: TowerId.SwordInTheStone, stars: 3 });
    expect(strongestTower(state)!.id).toBe(1);
    const gain = (tile: string) => {
      const instance = state.mapState.towers[tile];
      return towerStats(instance, towerContext(state, tile)).damage / towerStats(instance).damage;
    };
    expect(gain('0,0')).toBeCloseTo(3);
    expect(gain('3,0')).toBeLessThan(2); // only the aura
  });

  test('the Wheat Field gets worth more until it is ripe, and looks like it', () => {
    expect([0, 2, 4, 6, 8, 20].map(rounds => towerSpriteInfo(TowerId.WheatField, rounds).frame)).toEqual([57, 58, 59, 60, 37, 37]);
    expect([0, 1, 2, 9, 20].map(roundsSurvived => sellValue({ ...tower(1), towerId: TowerId.WheatField, roundsSurvived }, classicRules))).toEqual([1, 1, 2, 5, 5]);
  });

  test('the Fortune Teller finds more pairs, without changing the odds of rarities', () => {
    const count = (...towers: Partial<TowerInstance>[]) => {
      const state = stateWith(...towers, { towerId: TowerId.HuntingBow });
      state.seed = 1;
      const simulator = new BattleTDGameSimulator(state);
      state.playerState.gold = 1e9;
      state.playerState.xp = 1000;
      let bows = 0, commons = 0;
      for (let i = 0; i < 2000; i++) {
        state.shopState.refreshes = 0;
        simulator.buyShopRefresh();
        bows += state.shopState.offerings.filter(id => id == TowerId.HuntingBow).length;
        commons += state.shopState.offerings.filter(id => towerCards.find(({ towerId }) => towerId == id)!.rarity == RarityType.Common).length;
      }
      return { bows: bows / 8000, commons: commons / 8000 };
    };
    const without = count(), withTeller = count({ towerId: TowerId.FortuneTeller });
    expect(withTeller.bows).toBeGreaterThan(without.bows * 2);
    expect(Math.abs(withTeller.commons - without.commons)).toBeLessThan(0.03);
  });
});
