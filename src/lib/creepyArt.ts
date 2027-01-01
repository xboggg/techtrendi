// Which picture a Creepy Tech article shows (owner's artwork library, 1 Jan 2027).
// Order: editor's choice → the article's own picture (by database ID) → an approved exact title
// → the topic's picture → the universal chip → the article's emoji. Unknown keys are skipped.
import map from "@/data/creepyArt.json";

// Raise after re-making public/creepy-tech: those files are cached for a year.
const ART_VERSION = 1;

export interface ArtPost {
  id: string;
  title: string;
  category: string;
}

/** Choices saved by editors in the admin. */
export interface ArtOverrides {
  post: Record<string, string>;
  category: Record<string, string>;
}

export const NO_OVERRIDES: ArtOverrides = { post: {}, category: {} };

const posts: Record<string, string> = map.posts;
const subjects: Record<string, string> = map.subjects;
const categories: Record<string, string> = map.categories;
const sprites: Record<string, number> = map.sprites;
const files = new Set(map.files);

const own = (o: Record<string, string>, k: string) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

export const isArtKey = (key: string | undefined): key is string => !!key && (files.has(key) || spriteOf(key) !== undefined);

/** Tile number (0–9) when the picture lives on the shared sheets; 9 is the power button. */
export const spriteOf = (key: string): number | undefined =>
  Object.prototype.hasOwnProperty.call(sprites, key) ? sprites[key] : undefined;

export const artUrl = (name: string) => `/creepy-tech/${name}.webp?v=${ART_VERSION}`;

/** Every usable picture for a topic, best first. */
export function categoryArt(category: string, o: ArtOverrides = NO_OVERRIDES): string[] {
  return [...new Set([own(o.category, category), own(categories, category), map.universal].filter(isArtKey))];
}

/** Every usable picture for an article, best first: if one fails to load, the next is tried. */
export function artChoices(post: ArtPost, o: ArtOverrides = NO_OVERRIDES): string[] {
  const exact = [own(o.post, post.id), own(posts, post.id), own(subjects, post.title)].filter(isArtKey);
  return [...new Set([...exact, ...categoryArt(post.category, o)])];
}

/** True when the article only has its topic's picture, so an editor may want to pick one. */
export const needsArt = (post: ArtPost, o: ArtOverrides = NO_OVERRIDES) =>
  ![own(o.post, post.id), own(posts, post.id), own(subjects, post.title)].some(isArtKey);
