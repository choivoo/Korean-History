import type { TimeOfDay, Weather } from '../engine/sky.ts';
import type { Season } from '../engine/terrain.ts';
export type Confidence = 'fact' | 'debate' | 'reconstruct' | 'myth' | 'dramatized';
export const CONF_LABEL: Record<Confidence, string> = { fact: '사실(기록·유물로 확인)', debate: '학계 논쟁', reconstruct: '추정 복원', myth: '신화·설화', dramatized: '창작 연출' };
export type BeatKind = 'intro' | 'background' | 'figure' | 'event' | 'result' | 'impact';
export const BEATS: BeatKind[] = ['intro', 'background', 'figure', 'event', 'result', 'impact'];
export const BEAT_LABEL: Record<BeatKind, string> = { intro: '시대와 장소', background: '역사적 배경', figure: '주요 인물', event: '사건 진행', result: '결과', impact: '이후의 영향' };
export type ShotType = 'aerial' | 'wide' | 'orbit' | 'dolly' | 'track' | 'close' | 'crane' | 'low' | 'over' | 'fly';
/** 카메라 샷: at=초점 이름(세트가 정의), 나머지는 세트 기본값에 대한 배율·보정 */
export interface Shot { t: ShotType; at?: string; r?: number; a?: number; h?: number; fov?: number }
export interface Quote { text: string; by: string; kind: 'record' | 'creative'; src?: string }
export interface SceneDef { id: string; chapter: string; title: string; year: number; yearLabel: string; place: string; at?: [number, number]; figures: string[]; set: string; p?: Record<string, any>; time?: TimeOfDay; weather?: Weather; season?: Season; grade?: string; amb?: string; beats: [string, string, string, string, string, string]; shots?: (ShotType | Shot)[]; quote?: Quote; sources: string[]; conf: Confidence; note?: string; tags?: string[] }
export interface Chapter { id: string; no: number; title: string; from: number; to: number; period: string; summary: string }
export interface Figure { id: string; name: string; hanja?: string; life: string; from: number; to: number; role: string; desc: string; costume?: string; later?: [number, string]; seed?: number; over?: Record<string, any>; likeness: 'portrait' | 'inferred' | 'symbolic' | 'none' }
export interface Entry { id: string; kind: '인물' | '국가' | '문화재' | '사건' | '생활상' | '제도·사상'; title: string; years: string; body: string; scenes: string[]; src: string[] }
