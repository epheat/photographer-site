import { GameState, TowerInstance } from "@/phaser/battletd/model/GameState";
import { Random } from "@/phaser/battletd/model/Random";
import { isSupport, OnPlay, towerDefinitions, TowerId } from "@/phaser/battletd/model/Towers";
import { lightStrength, mergeBuffs } from "@/phaser/battletd/model/Upgrades";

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
    if (!onPlay || onPlay.copies) {
        return undefined;
    }
    const strength = onPlayStrength(towers[tile], gameState);
    const targets = pickTargets(gameState, tile, onPlay, random);
    targets.forEach(target => give(towers[target], onPlay, strength));
    return targets.length == 0 ? undefined : { targets, text: describeGift(onPlay, strength) };
}

/** The tower on the bench that gets copied when this one is played, and how often. */
export function pickCopies(gameState: GameState, played: TowerInstance, random: Random): { towerId: TowerId, count: number } | undefined {
    const { copies } = towerDefinitions[played.towerId].onPlay ?? {};
    // copying each other would go on forever, with gold for selling every one of them
    const [original] = random.shuffle(gameState.playerState.bench.filter(({ towerId }) => !towerDefinitions[towerId].onPlay?.copies));
    return copies && original
        ? { towerId: original.towerId, count: countCopied(copies, onPlayStrength(played, gameState)) }
        : undefined;
}

const countCopied = (copies: number, strength: number) => Math.floor(copies * strength);

function pickTargets(gameState: GameState, tile: string, onPlay: OnPlay, random: Random): string[] {
    const { synergy, all } = onPlay.target ?? {};
    const { towers } = gameState.mapState;
    const others = Object.keys(towers).filter(other => other != tile
        && (!synergy || towerDefinitions[towers[other].towerId].synergies.includes(synergy))
        && canUse(towers[other], onPlay));
    return all ? others : random.shuffle(others).slice(0, 1);
}

/** Whether something makes a difference for a tower, so that it isn't wasted. */
function canUse({ towerId }: TowerInstance, { range }: OnPlay): boolean {
    const definition = towerDefinitions[towerId];
    return !isSupport(definition) && !(range && definition.range == Infinity);
}

function give(tower: TowerInstance, { damage = 0, fireRate = 0, range = 0, rounds, growth = 0 }: OnPlay, strength: number) {
    if (damage || fireRate || range) {
        const buff = { damage: damage * strength, fireRate: fireRate * strength, range: range * strength, ...(rounds && { rounds }) };
        tower.buffs = mergeBuffs([...(tower.buffs ?? []), buff]);
    }
    tower.roundsSurvived += Math.round(growth * strength);
}

const describeGain = (gain: number, name: string) => gain > 0 ? [`+${Math.round(100 * gain)}% ${name}`] : [];

/** Like "+10% damage, +20% speed". */
export function describeGains({ damage = 0, fireRate = 0, range = 0 }: { damage?: number, fireRate?: number, range?: number }): string {
    return [...describeGain(damage, "damage"), ...describeGain(fireRate, "speed"), ...describeGain(range, "range")].join(", ");
}

/** What a target gets, like "+10% damage". */
function describeGift({ damage = 0, fireRate = 0, range = 0, growth = 0 }: OnPlay, strength: number): string {
    if (growth) {
        return `+${Math.round(growth * strength)} rounds of growth`;
    }
    return describeGains({ damage: damage * strength, fireRate: fireRate * strength, range: range * strength });
}

export function describeOnPlay(onPlay: OnPlay, strength: number = 1): string {
    const { target: { synergy, all } = {}, rounds, copies } = onPlay;
    if (copies) {
        const count = countCopied(copies, strength);
        return `On play: copies a random tower on your bench${count == 1 ? "" : count == 2 ? " twice" : ` ${count} times`}`;
    }
    const target = all ? "all towers"
        : synergy ? `${/^[AEIOU]/.test(synergy) ? "an" : "a"} ${synergy} tower` : "a random tower";
    const duration = rounds == undefined ? "" : rounds == 1 ? " for 1 round" : ` for ${rounds} rounds`;
    return `On play: ${describeGift(onPlay, strength)} to ${target}${duration}`;
}
