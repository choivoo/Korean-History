import type { Confidence, Quote, SceneDef, Shot, ShotType } from '../types.ts';
import type { TimeOfDay, Weather } from '../../engine/sky.ts';
import type { Season } from '../../engine/terrain.ts';
export interface O { p?: Record<string, any>; t?: TimeOfDay; w?: Weather; s?: Season; g?: string; f?: string; c?: Confidence; n?: string; q?: Quote; sh?: (ShotType | Shot)[]; at?: [number, number] }
/** 장면 한 줄 정의: id 앞 세 글자가 시대(장)이다. 여섯 문단은 소개|배경|인물|전개|결과|영향 순서. */
export const s = (id: string, title: string, year: number, yearLabel: string, place: string, set: string, o: O, beats: string, src: string): SceneDef => { const b = beats.split('|').map(x => x.trim().replace(/\s+/g, ' ')); if (b.length !== 6) throw new Error(`${id}: 문단 ${b.length}개`); return { id, chapter: id.slice(0, 3), title, year, yearLabel, place, at: o.at, figures: o.f ? o.f.split(' ') : [], set, p: o.p, time: o.t, weather: o.w, season: o.s, grade: o.g, beats: b as SceneDef['beats'], shots: o.sh, quote: o.q, sources: src.split(' '), conf: o.c ?? 'reconstruct', note: o.n }; };
export const rec = (text: string, by: string, src: string): Quote => ({ text, by, kind: 'record', src });
export const cre = (text: string, by: string): Quote => ({ text, by, kind: 'creative' });
export const WX = '날씨와 시간대는 연출상 재구성이다.';
