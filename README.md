# 흐름 — PROJECT KOREA: THE FLOW OF HISTORY

구석기의 강가에서 2026년의 서울까지, 한국사를 실시간 3D로 재현한 웹 다큐멘터리입니다. 재생을 누르면 42개 시대, 162개 장면이 내레이션·자막·카메라 연출과 함께 이어집니다.

모델, 질감, 동작, 소리는 모두 이 저장소의 코드가 만들어 냅니다. 외부 3D 모델, 이미지, 음원, 유료 API를 쓰지 않습니다. 예외는 글꼴(Noto, OFL)과 해안선 자료(Natural Earth, 퍼블릭 도메인)입니다.

## 실행

Node.js 22 이상이 필요합니다.

```sh
npm install
npm run dev        # 개발 서버
npm run build      # 형 검사 → 역사 데이터 검사 → dist/ 생성
npm run preview    # http://localhost:4173
npm test           # dist 를 헤드리스 크로미움으로 검사
```

`VITE_WEB=1 npx vite build`는 글꼴을 Google Fonts에서 읽는 1.4MB짜리 묶음을 만듭니다. 파일 내려받기가 막힌 곳에 올리는 용도라 녹화 단추를 숨깁니다.

`dist/`는 정적 파일이라 아무 웹 서버에나 올릴 수 있습니다. WebGL2를 지원하는 최신 Chrome, Edge, Safari, Firefox가 필요합니다. 음성은 브라우저의 한국어 음성(Web Speech)을 쓰며, 없으면 자막으로 진행합니다.

## 조작

| 키 | 동작 |
|---|---|
| Space, K | 재생·멈춤 |
| ← → | 앞뒤 문장 |
| P, N | 이전·다음 장면 |
| V | 자유 관람(끌기로 둘러보기, W A S D 이동, Q E 높이, Shift 빠르게) |
| I | 출처와 해설 |
| C, M, F | 자막, 음소거, 전체 화면 |

## 녹화와 MP4

재생 화면의 녹화 단추는 자막과 배경음을 넣어 파일로 저장합니다. 브라우저가 지원하면 MP4, 아니면 WebM입니다. WebM은 `node scripts/to-mp4.mjs 파일.webm [내레이션.wav]`로 바꿉니다(ffmpeg 필요). 브라우저 음성 합성의 소리는 웹 규격상 녹음할 수 없으므로, 필요하면 내레이션 음성 파일을 따로 넣어야 합니다.

## 구조

```
src/core      잡음, 절차적 질감, 재질, 메시 도구
src/assets    사람(뼈대·IK·복식), 동작, 건축, 소품, 동물, 배
src/engine    세계, 하늘·지형·물·식생, 촬영 감독, 후처리, 음향, 내레이션, 자유 관람, 녹화, 저장
src/sets      장면 세트(데이터의 set 값으로 고른다)
src/map       역사 지도 자료와 렌더러
src/data      시대, 장면 대본, 인물, 백과사전, 출처
src/player.ts 자동 재생기 · src/main.ts 화면
scripts       데이터 검사, 자산 목록, 해안선 추출, MP4 변환
tests         통합 테스트(e2e), 전 장면 렌더 점검(scenes)
```

### 장면 추가하기

`src/data/chapters/`에 한 항목을 더하면 됩니다. 소개, 배경, 인물, 전개, 결과, 영향의 여섯 문단을 `|`로 나눠 적습니다.

```ts
s('c26-new', '제목', 1434, '1434년', '한양', 'study', { f: 'sejong', c: 'fact' }, `소개|배경|인물|전개|결과|영향`, 'sillok aks')
```

`npm run validate`가 ID, 연대, 출처, 복식과 소품의 시대착오, 인용 표시를 검사합니다. 오류가 있으면 빌드가 멈춥니다.

## 역사 표기 원칙

장면마다 사실, 학계 논쟁, 추정 복원, 신화를 구분해 표시합니다. 인용은 `기록`과 `창작 대사`로 나눕니다. 자세한 내용은 [HISTORICAL_SOURCES.md](HISTORICAL_SOURCES.md)에 있습니다.

현재 상태는 [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), 앞으로 할 일은 [ROADMAP.md](ROADMAP.md), 검사 결과는 [TEST_REPORT.md](TEST_REPORT.md)를 보세요.
