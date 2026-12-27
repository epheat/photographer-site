import { MersenneTwister } from "@/utils/mersenne-twister";

/** Seeded random numbers, with a few helpers on top. The same seed always gives the same sequence. */
export class Random {
    private readonly twister: MersenneTwister;

    constructor(seed: number) {
        this.twister = new MersenneTwister(seed);
    }

    /** Between 0 and 1. */
    public next(): number {
        return this.twister.random();
    }

    public nextInt(maxExclusive: number): number {
        return Math.floor(this.next() * maxExclusive);
    }

    public between(min: number, max: number): number {
        return min + this.nextInt(max - min + 1);
    }

    public pick<T>(items: readonly T[]): T {
        return items[this.nextInt(items.length)];
    }

    /** Shuffles the items in place. */
    public shuffle<T>(items: T[]): T[] {
        for (let i = items.length - 1; i > 0; i--) {
            const j = this.nextInt(i + 1);
            [items[i], items[j]] = [items[j], items[i]];
        }
        return items;
    }
}
