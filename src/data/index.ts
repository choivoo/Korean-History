import { A } from './chapters/a.ts'; import { B_ } from './chapters/b.ts'; import { C } from './chapters/c.ts'; import { D } from './chapters/d.ts';
import type { SceneDef } from './types.ts';
export const SCENES: SceneDef[] = [...A, ...B_, ...C, ...D];
export const SCENE = new Map(SCENES.map(s => [s.id, s]));
export const byChapter = (id: string) => SCENES.filter(s => s.chapter === id);
import { FIGURE } from './figures.ts'; import { COSTUMES } from '../assets/costumes.ts';
/** 장면의 인물. 대표 복식이 장면 연도에 맞지 않으면 세트의 시대 복식을 쓰도록 복식을 비운다 */
export const cast = (s: SceneDef) => s.figures.map(id => FIGURE.get(id)!).filter(Boolean).map(f => (f.later && s.year >= f.later[0] ? { ...f, costume: f.later[1] } : f)).map(f => { const c = COSTUMES[f.costume ?? '']; return c && s.year >= c.from && s.year <= c.to ? f : { ...f, costume: undefined, over: undefined }; });
export { CHAPTERS, PERIODS } from './chapters.ts'; export { SOURCES } from './sources.ts'; export { FIGURES, FIGURE } from './figures.ts'; export { ENTRIES } from './encyclopedia.ts';
