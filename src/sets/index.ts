import type { SetFn } from './common.ts';
import * as a from './ancient.ts'; import * as c from './court.ts'; import * as f from './field.ts'; import * as m from './modern.ts';
/** 장면 세트 등록소 — 장면 데이터의 set 값은 반드시 이 안에 있어야 한다('map' 은 지도 엔진이 처리) */
export const SETS: Record<string, SetFn> = { ...a, ...c, ...f, ...m };
