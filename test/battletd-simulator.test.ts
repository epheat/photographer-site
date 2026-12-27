import { classicRules } from '@/phaser/battletd/model/GameRules';
import { BattleTDGameSimulator } from '@/phaser/battletd/model/GameSimulator';
import { BattleTDGameState, TowerInstance } from '@/phaser/battletd/model/GameState';

const tower = (id: number): TowerInstance => ({ id, towerId: 'Rusty Cannon', stars: 1, xp: 0, roundsSurvived: 0 } as TowerInstance);

describe('interest', () => {
  test.each([[0, 0], [9, 0], [59, 5], [100, 10], [500, 10]])('%d gold earns %d', (gold, interest) => {
    expect(BattleTDGameSimulator.interestOn(gold, classicRules.modifiers)).toBe(interest);
  });
});

describe('moving a tower', () => {
  const setUp = () => {
    const state = new BattleTDGameState(classicRules, true);
    state.mapState.towers = { '1,1': tower(1), '2,2': tower(2) };
    return { state, simulator: new BattleTDGameSimulator(state) };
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
});
