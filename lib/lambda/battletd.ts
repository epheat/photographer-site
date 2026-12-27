import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocument } from "@aws-sdk/lib-dynamodb";
import { APIGatewayProxyEventV2, APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from "aws-lambda";
import { error, fault, success } from "./responses";
import { getUserInfo } from "./auth";

const tableName = process.env.gameDataTableName;
const ddb = DynamoDBDocument.from(new DynamoDBClient({ region: "us-east-1" }));

// Scores are only comparable while the game stays about the same. To start a fresh leaderboard, bump this.
const SEASON = 1;
const HIGH_SCORE_RESOURCE_ID = `BattleTD-${SEASON}-HighScore`;
const DAILY_SEASON = 1;
const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;

const SAVE_RESOURCE_ID_PREFIX = "BattleTD-Save-";
// a long game takes up about 5 KB, and a table item can't be larger than 400 KB
const MAX_SAVE_LENGTH = 100_000;

const LEADERBOARD_SIZE = 10;
const MAX_WAVE = 500;

export interface HighScore {
    username: string,
    score: number,
    wave: number,
}

/** A game to continue later. Each player has at most one for the classic map, and one for a daily challenge. */
export interface SavedGame {
    /** Only for a daily challenge. */
    day?: string,
    /** The last wave that was finished. */
    wave: number,
    /** JSON that only the game itself looks into. */
    state: string,
}

/**
 * GET /games/battletd/leaderboard?day=2026-12-31
 *
 * The best score of each of the top players. Anyone can see it. Without a day, it's the one for the classic map.
 */
export async function getHighScores(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
    const day = event.queryStringParameters?.day;
    if (day != undefined && !isDay(day)) {
        return error({ message: "Invalid Request: Not a day." });
    }
    try {
        return success({ message: "Success.", items: await queryHighScores(resourceId(day)) });
    } catch (err) {
        console.log(err);
        return fault();
    }
}

/**
 * POST /games/battletd/scores { score, wave, day? }
 *
 * Saves the score if it is the user's best so far. Returns the updated leaderboard.
 */
export async function submitScore(event: APIGatewayProxyEventV2WithJWTAuthorizer): Promise<APIGatewayProxyResultV2> {
    const run = parseRun(event.body);
    if (!run) {
        return error({ message: "Invalid Request: Not a possible score." });
    }
    const { sub, username } = getUserInfo(event);
    const { day, ...result } = run;
    const item = { username: displayName(username), ...result };
    try {
        const isBest = await saveIfBest(sub, resourceId(day), item);
        const items = await queryHighScores(resourceId(day));
        // the index can lag behind the table for a moment
        const merged = isBest ? [item, ...items.filter(other => other.username != item.username)] : items;
        return success({
            message: "Success.",
            isBest,
            items: merged.sort((a, b) => b.score - a.score).slice(0, LEADERBOARD_SIZE),
        });
    } catch (err) {
        console.log(err);
        return fault();
    }
}

/**
 * GET /games/battletd/saves
 *
 * The user's saved games.
 */
export async function getSavedGames(event: APIGatewayProxyEventV2WithJWTAuthorizer): Promise<APIGatewayProxyResultV2> {
    try {
        const result = await ddb.query({
            TableName: tableName,
            KeyConditionExpression: "entityId = :entityId and begins_with(resourceId, :prefix)",
            ExpressionAttributeValues: { ":entityId": getUserInfo(event).sub, ":prefix": SAVE_RESOURCE_ID_PREFIX },
            ConsistentRead: true, // the player may have saved just before reloading the page
        });
        const items = (result.Items ?? []).map(({ day, wave, state }): SavedGame => ({ day, wave, state }));
        return success({ message: "Success.", items });
    } catch (err) {
        console.log(err);
        return fault();
    }
}

/**
 * POST /games/battletd/saves { wave, state, day? }
 *
 * Saves the game in place of the user's previous one.
 */
export async function saveGame(event: APIGatewayProxyEventV2WithJWTAuthorizer): Promise<APIGatewayProxyResultV2> {
    const save = parseSave(event.body);
    if (!save) {
        return error({ message: "Invalid Request: Not a saved game." });
    }
    try {
        await ddb.put({
            TableName: tableName,
            Item: {
                entityId: getUserInfo(event).sub,
                resourceId: saveResourceId(save.day != undefined),
                ...save,
                savedAt: Date.now(),
            },
        });
        return success();
    } catch (err) {
        console.log(err);
        return fault();
    }
}

/**
 * POST /games/battletd/saves/delete { daily }
 *
 * Deletes the user's saved game, either the one for a daily challenge or the one for the classic map.
 */
export async function deleteSavedGame(event: APIGatewayProxyEventV2WithJWTAuthorizer): Promise<APIGatewayProxyResultV2> {
    const { daily } = parseBody(event.body);
    if (typeof daily != "boolean") {
        return error({ message: "Invalid Request: Not a kind of game." });
    }
    try {
        await ddb.delete({
            TableName: tableName,
            Key: { entityId: getUserInfo(event).sub, resourceId: saveResourceId(daily) },
        });
        return success();
    } catch (err) {
        console.log(err);
        return fault();
    }
}

function saveResourceId(daily: boolean): string {
    return SAVE_RESOURCE_ID_PREFIX + (daily ? "Daily" : "Classic");
}

function parseSave(body?: string): SavedGame | undefined {
    const { day, wave, state } = parseBody(body);
    const valid = isWave(wave)
        && typeof state == "string" && state.length <= MAX_SAVE_LENGTH
        && (day == undefined || isDay(day));
    return valid ? { wave, state, ...(day != undefined && { day }) } : undefined;
}

/** Without a valid body, the result has nothing in it. */
function parseBody(body?: string): any {
    try {
        return JSON.parse(body ?? "") ?? {};
    } catch {
        return {};
    }
}

function isWave(wave: unknown): wave is number {
    return Number.isInteger(wave) && wave as number >= 1 && wave as number <= MAX_WAVE;
}

/**
 * The game runs in the browser, so a score can't be proven. This only turns away the ones that no run could reach.
 */
function parseRun(body?: string): { score: number, wave: number, day?: string } | undefined {
    const { score, wave, day } = parseBody(body);
    if (!Number.isInteger(score) || score <= 0 || !isWave(wave)) {
        return undefined;
    }
    if (day != undefined && !(isDay(day) && isCurrent(day))) {
        return undefined;
    }
    return score <= maxScore(wave) ? { score, wave, day } : undefined;
}

function resourceId(day?: string): string {
    return day == undefined ? HIGH_SCORE_RESOURCE_ID : `BattleTD-${DAILY_SEASON}-Daily-${day}`;
}

/** Whether this is a date like 2026-12-31. */
function isDay(day: unknown): day is string {
    if (typeof day != "string" || !/^\d{4}-\d\d-\d\d$/.test(day)) {
        return false;
    }
    const time = Date.parse(day);
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day);
}

/**
 * Players go by their own calendar, so somewhere it can be the day before or the day after. A saved run can also be
 * finished on the next day, wherever the player is.
 */
function isCurrent(day: string): boolean {
    const sinceNoon = Date.now() - (Date.parse(day) + MILLIS_PER_DAY / 2);
    return sinceNoon >= -1.5 * MILLIS_PER_DAY && sinceNoon <= 2 * MILLIS_PER_DAY;
}

/** A generous limit on any day: 150 points per wave number for each flawless wave, and 6000 per wave for kills and bosses. */
function maxScore(wave: number): number {
    return 75 * wave * (wave + 1) + 6000 * wave;
}

/** The leaderboard is public, so it shouldn't show the address of someone who signed up with an email as their name. */
function displayName(username: string): string {
    return username.split("@")[0];
}

async function saveIfBest(sub: string, resourceId: string, item: HighScore): Promise<boolean> {
    try {
        await ddb.put({
            TableName: tableName,
            Item: {
                entityId: sub,
                resourceId,
                username: item.username,
                points: item.score, // the sort key of pointsIndex
                wave: item.wave,
                achievedAt: Date.now(),
            },
            ConditionExpression: "attribute_not_exists(#points) OR #points < :points",
            ExpressionAttributeNames: { "#points": "points" },
            ExpressionAttributeValues: { ":points": item.score },
        });
        return true;
    } catch (err) {
        if (err instanceof ConditionalCheckFailedException) {
            return false;
        }
        throw err;
    }
}

async function queryHighScores(resourceId: string): Promise<HighScore[]> {
    const result = await ddb.query({
        TableName: tableName,
        IndexName: "pointsIndex",
        KeyConditionExpression: "resourceId = :resourceId",
        ExpressionAttributeValues: { ":resourceId": resourceId },
        ScanIndexForward: false,
        Limit: LEADERBOARD_SIZE,
    });
    return (result.Items ?? []).map(({ username, points, wave }) => ({ username, score: points, wave }));
}
