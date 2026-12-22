// HISTORICAL_SOURCES.md 의 장면별 표를 데이터에서 만든다.
import fs from 'node:fs'; import { CHAPTERS, SCENES, SOURCES } from '../src/data/index.ts'; import { CONF_LABEL } from '../src/data/types.ts';
const K = { primary: '1차 사료', institution: '기관 자료', press: '언론 보도' }; const head = fs.readFileSync('scripts/sources-head.md', 'utf8');
const src = Object.entries(SOURCES).map(([, s]) => `| [${s.label}](${s.url}) | ${s.org} | ${K[s.kind]} |`).join('\n'); const sc = CHAPTERS.map(c => `### ${c.no}. ${c.title}\n\n| 장면 | 연도 | 신뢰도 | 출처 | 비고 |\n|---|---|---|---|---|\n` + SCENES.filter(s => s.chapter === c.id).map(s => `| ${s.title} | ${s.yearLabel} | ${CONF_LABEL[s.conf]} | ${s.sources.map(x => SOURCES[x].label).join(', ')} | ${s.note ?? ''} |`).join('\n')).join('\n\n');
fs.writeFileSync('HISTORICAL_SOURCES.md', `${head}\n## 출처 목록\n\n| 자료 | 기관 | 종류 |\n|---|---|---|\n${src}\n\n## 장면별 출처와 신뢰도\n\n${sc}\n`); console.log('HISTORICAL_SOURCES.md 작성');
