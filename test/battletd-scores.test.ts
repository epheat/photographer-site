const put = jest.fn();
const query = jest.fn();

jest.mock('@aws-sdk/lib-dynamodb', () => ({ DynamoDBDocument: { from: () => ({ put, query }) } }));

import { getHighScores, submitScore } from '../lib/lambda/battletd';

const submit = async (run: object) => await submitScore({
  body: JSON.stringify(run),
  requestContext: { authorizer: { jwt: { claims: { sub: 'user-1', username: 'someone@example.com' } } } },
} as any) as { statusCode: number, body: string };

const view = async (day?: string) => await getHighScores({ queryStringParameters: day && { day } } as any) as { statusCode: number };

beforeEach(() => {
  jest.useFakeTimers({ now: Date.parse('2026-12-31T06:00:00Z') });
  put.mockReset().mockResolvedValue({});
  query.mockReset().mockResolvedValue({ Items: [] });
});
afterEach(() => jest.useRealTimers());

describe('scores', () => {
  test('of a daily challenge and the classic map are kept apart', async () => {
    await submit({ score: 500, wave: 3 });
    await submit({ score: 500, wave: 3, day: '2026-12-31' });
    const [classic, daily] = put.mock.calls.map(([{ Item }]) => Item);
    expect(classic).toMatchObject({ resourceId: 'BattleTD-4-HighScore', username: 'someone', points: 500, wave: 3 });
    expect(daily).toMatchObject({ resourceId: 'BattleTD-1-Daily-2026-12-31', points: 500, wave: 3 });
  });

  // it is still the day before in Hawaii, and players can finish a saved run a day later
  test.each(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'])('can be saved for %s', async day => {
    expect((await submit({ score: 500, wave: 3, day })).statusCode).toBe(200);
  });

  test.each(['2026-12-28', '2027-01-02', '2026-02-30', 'today', '', 5])('can not be saved for %p', async day => {
    expect((await submit({ score: 500, wave: 3, day })).statusCode).toBe(400);
  });

  test('that are too high are turned away', async () => {
    expect((await submit({ score: 500_000, wave: 3, day: '2026-12-31' })).statusCode).toBe(400);
    expect(put).not.toHaveBeenCalled();
  });
});

describe('the leaderboard', () => {
  test.each([
    [undefined, 'BattleTD-4-HighScore'],
    ['2026-12-31', 'BattleTD-1-Daily-2026-12-31'],
  ])('of %s', async (day, resourceId) => {
    expect((await view(day)).statusCode).toBe(200);
    expect(query.mock.calls[0][0].ExpressionAttributeValues).toEqual({ ':resourceId': resourceId });
  });

  test('of something else is an error', async () => {
    expect((await view('yesterday')).statusCode).toBe(400);
  });
});
