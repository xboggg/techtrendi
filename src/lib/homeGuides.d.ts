export interface HomeGuide {
  id: string;
  slug: string;
  category: string;
  tags?: string[] | null;
  /** 1-3 pictures, 4-9 headlines; missing = not shown in the section. */
  spot?: number;
}
export function guideWeek(now: number): number;
export function inSeason(now: number): boolean;
export function weeklyStars<T extends HomeGuide>(stars: T[], now: number): T[];
export function arrangeHomeGuides<T extends HomeGuide>(lists: { newest: T[]; stars?: T[]; popular?: T[]; now: number }): T[];
