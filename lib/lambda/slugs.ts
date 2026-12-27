// Readable URL names ("slugs") for recipes, e.g. "Butter Chicken" -> "butter-chicken".

export interface SluggableRecipe {
  postId: string,
  title?: string,
  slug?: string,
  createdDate?: number,
}

// `/recipes/new` is the editor page, so no recipe can live there.
const RESERVED_SLUGS = ["new"];

export const slugify = (title: string): string => {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // accents, split off their letters by NFKD
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "recipe";
}

/**
 * returns the slug for a title, numbered (-2, -3, ...) if another recipe already has it.
 */
export const uniqueSlug = (title: string, taken: Iterable<string>): string => {
  const unavailable = new Set([...RESERVED_SLUGS, ...taken]);
  const base = slugify(title);
  let slug = base;
  for (let n = 2; unavailable.has(slug); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
}

/**
 * returns the slug of every recipe, keyed by postId.
 *
 * Recipes created before slugs existed have none saved, so theirs is worked out from the title,
 * oldest first. Editing such a recipe saves its slug, so a new title doesn't change its URL.
 */
export const getSlugs = (recipes: SluggableRecipe[]): Map<string, string> => {
  const slugs = new Map<string, string>();
  for (const recipe of recipes) {
    if (recipe.slug) slugs.set(recipe.postId, recipe.slug);
  }
  const unsaved = recipes
    .filter(recipe => !recipe.slug)
    .sort((a, b) => (a.createdDate ?? 0) - (b.createdDate ?? 0) || a.postId.localeCompare(b.postId));
  for (const recipe of unsaved) {
    slugs.set(recipe.postId, uniqueSlug(recipe.title ?? "", slugs.values()));
  }
  return slugs;
}
