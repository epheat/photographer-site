import { getSlugs, slugify, uniqueSlug } from '../lib/lambda/slugs';

describe('slugify', () => {
  test.each([
    ['Butter Chicken', 'butter-chicken'],
    ["  Mom's Mac & Cheese!  ", 'moms-mac-and-cheese'],
    ['Crème Brûlée', 'creme-brulee'],
    ['30-Minute Chili (v2)', '30-minute-chili-v2'],
    ['麻婆豆腐', 'recipe'],
  ])('%s -> %s', (title, slug) => {
    expect(slugify(title)).toBe(slug);
  });
});

describe('uniqueSlug', () => {
  test('numbers duplicates', () => {
    expect(uniqueSlug('Chili', [])).toBe('chili');
    expect(uniqueSlug('Chili', ['chili', 'chili-2'])).toBe('chili-3');
  });

  test('avoids the /recipes/new route', () => {
    expect(uniqueSlug('New', [])).toBe('new-2');
  });
});

describe('getSlugs', () => {
  test('works out unsaved slugs oldest first, around the saved ones', () => {
    const slugs = getSlugs([
      { postId: 'c', title: 'Chili', createdDate: 3 },
      { postId: 'b', title: 'Renamed', createdDate: 2, slug: 'chili' },
      { postId: 'a', title: 'Chili', createdDate: 1 },
    ]);
    expect(Object.fromEntries(slugs)).toEqual({ a: 'chili-2', b: 'chili', c: 'chili-3' });
  });

  test("saving one recipe's slug leaves the others unchanged", () => {
    const recipes = [
      { postId: 'a', title: 'Chili', createdDate: 1 },
      { postId: 'b', title: 'Chili', createdDate: 2 },
    ];
    const before = getSlugs(recipes);
    const after = getSlugs([{ ...recipes[0], title: 'Stew', slug: before.get('a') }, recipes[1]]);
    expect(after).toEqual(before);
  });
});
