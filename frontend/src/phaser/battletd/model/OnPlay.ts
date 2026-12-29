import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { Random } from "@/phaser/battletd/model/Random";
import { isSupport, OnPlay, towerDefinitions } from "@/phaser/battletd/model/Towers";
import { levelForXp, lightStrength, MAX_LEVEL, mergeBuffs, xpForLevel } from "@/phaser/battletd/model/Upgrades";

/**
 * What some towers do for others at the moment they are placed. That happens once, so a player can sell them again
 * afterwards. A combined tower goes back to the bench, so playing it does it again, and better.
 */

const STRENGTH_BY_STARS = [1, 2, 4];

/** How much more a tower gives than it would with 1 star and without synergies. */
export function onPlayStrength({ towerId, stars }: TowerInstance, gameState: GameState): number {
    return STRENGTH_BY_STARS[stars - 1] * lightStrength(towerId, gameState);
}

/** Does what the tower on a tile does when it is played. Returns the tiles of the towers that got something, and what, if there are any. */
export function playTower(gameState: GameState, tile: string, random: Random): { targets: string[], text: string } | undefined {
    const { mapState: { towers } } = gameState;
    const { onPlay } = towerDefinitions[towers[tile].towerId];
    if (!onPlay) {
        return undefined;
    }
    const strength = onPlayStrength(towers[tile], gameState);
    const targets = pickTargets(gameState, tile, onPlay, random);
    targets.forEach(target => give(towers[target], onPlay, strength));
    return targets.length == 0 ? undefined : { targets, text: describeGift(onPlay, strength) };
}

function pickTargets(gameState: GameState, tile: string, onPlay: OnPlay, random: Random): string[] {
    const { target: { synergy, count = 1 } } = onPlay;
    const { towers } = gameState.mapState;
    const others = Object.keys(towers).filter(other => other != tile
        && (!synergy || towerDefinitions[towers[other].towerId].synergies.includes(synergy))
        && canUse(towers[other], onPlay));
    return random.shuffle(others).slice(0, count);
}

/** Whether something makes a difference for a tower, so that it isn't wasted. */
function canUse({ towerId, xp }: TowerInstance, { levels, range }: OnPlay): boolean {
    const definition = towerDefinitions[towerId];
    if (levels) {
        return levelForXp(xp) < MAX_LEVEL;
    }
    return !isSupport(definition) && !(range && definition.range == Infinity);
}

function give(tower: TowerInstance, { damage = 0, fireRate = 0, range = 0, rounds, levels = 0, growth = 0 }: OnPlay, strength: number) {
    if (damage || fireRate || range) {
        const buff = { damage: damage * strength, fireRate: fireRate * strength, range: range * strength, ...(rounds && { rounds }) };
        tower.buffs = mergeBuffs([...(tower.buffs ?? []), buff]);
    }
    if (levels) {
        const level = Math.min(MAX_LEVEL, levelForXp(tower.xp) + Math.round(levels * strength));
        tower.xp = Math.max(tower.xp, xpForLevel(level));
    }
    tower.roundsSurvived += Math.round(growth * strength);
}

const describeGain = (gain: number, name: string) => gain > 0 ? [`+${Math.round(100 * gain)}% ${name}`] : [];

/** Like "+10% damage, +20% speed". */
export function describeGains({ damage = 0, fireRate = 0, range = 0 }: { damage?: number, fireRate?: number, range?: number }): string {
    return [...describeGain(damage, "damage"), ...describeGain(fireRate, "speed"), ...describeGain(range, "range")].join(", ");
}

/** What a target gets, like "+10% damage". */
function describeGift({ damage = 0, fireRate = 0, range = 0, levels = 0, growth = 0 }: OnPlay, strength: number): string {
    const plural = (amount: number, one: string, more: string) => `+${amount} ${amount == 1 ? one : more}`;
    if (levels) {
        return plural(Math.round(levels * strength), "level", "levels");
    }
    if (growth) {
        return plural(Math.round(growth * strength), "round of growth", "rounds of growth");
    }
    return describeGains({ damage: damage * strength, fireRate: fireRate * strength, range: range * strength });
}

export function describeOnPlay(onPlay: OnPlay, strength: number = 1): string {
    const { target: { synergy, count = 1 }, rounds } = onPlay;
    const target = count == Infinity ? "all towers"
        : count > 1 ? `${count} random towers`
        : synergy ? `${/^[AEIOU]/.test(synergy) ? "an" : "a"} ${synergy} tower` : "a random tower";
    const duration = rounds == undefined ? "" : rounds == 1 ? " for 1 round" : ` for ${rounds} rounds`;
    return `On play: ${describeGift(onPlay, strength)} to ${target}${duration}`;
}
