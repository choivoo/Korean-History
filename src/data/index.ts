import { A } from './chapters/a.ts'; import { B_ } from './chapters/b.ts'; import { C } from './chapters/c.ts'; import { D } from './chapters/d.ts';
import type { SceneDef } from './types.ts';
export const SCENES: SceneDef[] = [...A, ...B_, ...C, ...D];
export const SCENE = new Map(SCENES.map(s => [s.id, s]));
export const byChapter = (id: string) => SCENES.filter(s => s.chapter === id);
export { CHAPTERS, PERIODS } from './chapters.ts'; export { SOURCES } from './sources.ts'; export { FIGURES, FIGURE } from './figures.ts'; export { ENTRIES } from './encyclopedia.ts';
