import { combineRules, DailyRuleId, dailyRules, defaultModifiers, Modifiers } from "@/phaser/battletd/model/DailyRules";
import { bossesForWave, classicRoster, EnemyType, Roster } from "@/phaser/battletd/model/Enemies";
import { Random } from "@/phaser/battletd/model/Random";
import { ThemeId, themeDefinitions } from "@/phaser/battletd/model/Themes";
import { SynergyId } from "@/phaser/battletd/model/Towers";

/** What sets one game apart from another. It doesn't change while playing. */
export interface GameRules {
    /** Only for a daily challenge. */
    readonly daily?: DailyChallenge,
    /** The synergies that are in the game. Towers that have none of these don't show up in the shop, see availableCards(). */
    readonly synergies: SynergyId[],
    /** Whether towers show up that have only some of their synergies in the game. */
    readonly allowsPartialTowers: boolean,
    readonly modifiers: Modifiers,
    readonly roster: Roster,
}

export interface DailyChallenge {
    /** Like 2026-12-31. */
    readonly day: string,
    readonly theme: ThemeId,
    readonly rules: DailyRuleId[],
    /** Everyone who plays on this day gets the same map and the same waves. */
    readonly seed: number,
}

/** The handmade map, with the synergies that it was made for. */
export const classicRules: GameRules = {
    synergies: [
        SynergyId.Archery,
        SynergyId.Artillery,
        SynergyId.Fire,
        SynergyId.Magic,
        SynergyId.Nature,
        SynergyId.Water,
    ],
    // its towers have to stay the same, or its high scores couldn't be compared
    allowsPartialTowers: false,
    modifiers: defaultModifiers,
    roster: classicRoster,
};

export const SYNERGIES_PER_DAY = 6;
export const RULES_PER_DAY = 2;
const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;

/** The player's own date, so that a new map comes out at midnight wherever they are. */
export function today(): string {
    const now = new Date();
    return dayString(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function dayString(millis: number): string {
    return new Date(millis).toISOString().slice(0, 10);
}

/** Days since 1970, or undefined if this isn't a date. */
export function dayNumber(day: string): number | undefined {
    const millis = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(day) : NaN;
    return Number.isNaN(millis) || dayString(millis) != day ? undefined : millis / MILLIS_PER_DAY;
}

/** Everything about a day follows from its date, so there is nothing to publish. */
export function dailyChallengeRules(day: string): GameRules {
    const number = dayNumber(day);
    if (number == undefined) {
        throw new Error(`Not a day: ${day}`);
    }
    const random = new Random(number);
    const theme = themeForDay(number);
    const rules = pickRules(random, day);
    const synergies = random.shuffle(Object.values(SynergyId)).slice(0, SYNERGIES_PER_DAY).sort();
    return {
        daily: { day, theme, rules, seed: random.nextInt(2 ** 31) },
        synergies,
        allowsPartialTowers: true,
        modifiers: combineRules(rules),
        roster: themeDefinitions[theme].roster,
    };
}

/** Goes through all of the themes in a new order each time, without showing one twice in a row. */
function themeForDay(day: number): ThemeId {
    const count = Object.values(ThemeId).length;
    const round = Math.floor(day / count);
    const order = themeOrder(round);
    const last = themeOrder(round - 1)[count - 1];
    if (order[0] == last) {
        // trading places with the second one leaves the last one alone, which the next round depends on
        [order[0], order[1]] = [order[1], order[0]];
    }
    return order[day % count];
}

function themeOrder(round: number): ThemeId[] {
    return new Random(round).shuffle(Object.values(ThemeId));
}

function pickRules(random: Random, day: string): DailyRuleId[] {
    const available = Object.values(DailyRuleId).filter(rule => day >= (dailyRules[rule].since ?? ""));
    const picked: DailyRuleId[] = [];
    for (const rule of random.shuffle(available)) {
        if (picked.length < RULES_PER_DAY && picked.every(other => dailyRules[other].kind != dailyRules[rule].kind)) {
            picked.push(rule);
        }
    }
    return picked;
}

export function bossesInWave({ roster, modifiers }: GameRules, waveNumber: number): EnemyType[] {
    return bossesForWave(waveNumber, roster.bosses, modifiers.wavesPerBoss);
}
