import { BEATS, type Quote, type SceneDef } from '../data/types.ts';
/** 내레이션 대본을 문장 단위 큐로 나누고, 음성 합성(있으면)과 자막·카메라의 시간을 하나로 맞춘다. */
export interface Cue { i: number; beat: number; text: string; est: number; quote?: Quote }
/** 한국어 낭독 속도(배속 1 기준) 추정: 숫자·한자는 더 길게 읽힌다 */
export const estimate = (s: string) => { const h = (s.match(/[가-힣]/g) ?? []).length, n = (s.match(/[0-9]/g) ?? []).length, a = (s.match(/[A-Za-z]/g) ?? []).length; return Math.max(1.6, h / 6.1 + n * 0.3 + a * 0.12 + (s.match(/[,·:]/g) ?? []).length * 0.18 + 0.55); };
export const sentences = (s: string) => (s.match(/[^.!?]+(?:\.(?=\d)[^.!?]+)*[.!?]+['”"’)]*|[^.!?]+$/g) ?? [s]).map(x => x.trim()).filter(Boolean);
export function cues(d: SceneDef): Cue[] { const out: Cue[] = []; BEATS.forEach((_, b) => { sentences(d.beats[b]).forEach(t => out.push({ i: 0, beat: b, text: t, est: estimate(t) })); if (b === 2 && d.quote) out.push({ i: 0, beat: 2, text: d.quote.text, est: estimate(d.quote.text) + 0.9, quote: d.quote }); }); out.forEach((c, i) => { c.i = i; }); return out; }
export const sceneLength = (d: SceneDef) => cues(d).reduce((a, c) => a + c.est, 0);
/** 한글 읽기 보정: 괄호 속 한자는 읽지 않는다 */
const speakable = (s: string) => s.replace(/\([^)]*[\u4e00-\u9fff][^)]*\)/g, '').replace(/[“”‘’『』「」]/g, '').replace(/·/g, ', ').replace(/~/g, '에서 ');
export class Voice { voice: SpeechSynthesisVoice | null = null; enabled = true; available = false; volume = 1; private tok = 0; private keep: SpeechSynthesisUtterance | null = null;
  constructor() { const s = window.speechSynthesis; if (!s) return; const pick = () => { const v = s.getVoices().filter(x => /^ko/i.test(x.lang)); this.voice = v.find(x => /natural|neural|google|premium|enhanced/i.test(x.name)) ?? v[0] ?? null; this.available = !!this.voice; }; pick(); s.addEventListener?.('voiceschanged', pick); }
  /** 끝나면 done(true), 재생할 수 없으면 done(false) */
  speak(text: string, rate: number, done: (ok: boolean) => void) { this.cancel(); if (!this.enabled || !this.available || !this.voice) { done(false); return; } const t = this.tok; const u = this.keep = new SpeechSynthesisUtterance(speakable(text)); u.voice = this.voice; u.lang = 'ko-KR'; u.rate = Math.min(2, 0.98 * rate); u.volume = this.volume; u.onend = () => { if (t === this.tok) done(true); }; u.onerror = e => { if (t === this.tok && e.error !== 'interrupted' && e.error !== 'canceled') done(false); }; speechSynthesis.speak(u); }
  cancel() { this.tok++; this.keep = null; try { window.speechSynthesis?.cancel(); } catch { /* 미지원 */ } }
}
