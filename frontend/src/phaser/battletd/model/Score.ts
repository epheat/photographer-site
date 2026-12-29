import { EnemyRank } from "@/phaser/battletd/model/Enemies";

/** Points earned so far, by where they came from. */
export interface Score {
    kills: number,
    bosses: number,
    /** For clearing waves. Later waves are worth more. */
    waves: number,
    /** On top of that, for waves in which no enemy reached the castle. */
    flawless: number,
}

export const scoreLabels: { [key in keyof Score]: string } = {
    waves: "Waves cleared",
    flawless: "Flawless waves",
    bosses: "Bosses",
    kills: "Enemies",
}

export const killPoints: { [key in EnemyRank]: number } = {
    [EnemyRank.Soldier]: 10,
    [EnemyRank.Commander]: 15,
    [EnemyRank.Leader]: 30,
    [EnemyRank.Elite]: 50,
    [EnemyRank.RaidLeader]: 100,
    [EnemyRank.Boss]: 1000,
}

export const POINTS_PER_WAVE = 100;
export const FLAWLESS_POINTS_PER_WAVE = 50;

export function totalScore({ kills, bosses, waves, flawless }: Score): number {
    return kills + bosses + waves + flawless;
}
