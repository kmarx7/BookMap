# BookMap 개발 진행 현황

> 마지막 업데이트: 2026-05-30

---

## 프로젝트 개요

키워드 하나를 입력하면 Claude AI가 전문 깊이(3개 분야) + 장르 확장(5개 장르)으로 구성된 방사형 독서 지도를 생성해주는 서비스.

- **기술 스택:** Node.js + Express, Vanilla JS, Claude API (claude-sonnet-4-6), 네이버 책 검색 API
- **로컬 주소:** http://localhost:3000
- **주요 파일:** `index.html`, `server.js`, `radial.js`

---

## 완료된 기능

### 랜딩 페이지 (`index.html`)
- [x] 전체 디자인 시스템 — 다크 테마, 골드 액센트(`#c9a84c`), Noto Serif KR / Playfair Display
- [x] 반응형 레이아웃 (모바일 CSS 작성됨 — 렌더링 검증 필요)
- [x] 네비게이션 바 (스크롤 시 blur 효과)
- [x] 히어로 섹션 — 타이틀 슬라이드업 애니메이션, 키워드 입력 폼
- [x] 추천 키워드 칩 클릭 → 입력창 자동 채움
- [x] 섹션 구성: 데모 → 작동 방식(3단계) → 6가지 기능 → 통계 → 사용자 후기 → CTA → 푸터
- [x] 스크롤 진입 시 reveal 애니메이션
- [x] 숫자 카운터 애니메이션 (12,000+ / 340+ / 4.9★)
- [x] Toast 알림 컴포넌트

### 방사형 다이어그램 엔진 (`radial.js`)
- [x] 중심 노드 + A방향(전문 깊이 3개) + B방향(장르 확장 5개) 구조
- [x] 순차 등장 애니메이션 (in-1 → in-2 → in-3 단계)
- [x] 호버 시 해당 노드·선 강조, 나머지 흐려짐
- [x] 터치 인터랙션 지원
- [x] ResizeObserver로 화면 크기 변화에 대응
- [x] Hero용(작은 라벨) / Demo용(책 목록 포함 카드) 두 가지 모드

### UI 인터랙션
- [x] 검색 자동완성 — 50+ 키워드 목록, 키보드 탐색(↑↓ Enter Escape) 지원
- [x] 최근 검색 히스토리 — localStorage 저장, 최대 8개, 지우기 버튼
- [x] 장르 필터 토글 — 소설/에세이/인문/사회과학/철학 개별 ON/OFF
- [x] 깊이 수준 슬라이더 — 입문/심화/응용 단계별 표시
- [x] Replay 버튼 — 다이어그램 애니메이션 재실행
- [x] URL 공유 — `?keyword=키워드` 파라미터로 공유 가능
- [x] 클립보드 복사 Toast 피드백

### 책 상세 모달
- [x] 책 클릭 시 모달 오픈
- [x] 네이버 책 검색 API 실시간 조회 (표지 이미지, 저자, 출판사, 출판연도, 설명)
- [x] 로딩 스피너 → 데이터 채워짐
- [x] 교보문고 / 네이버 책 외부 링크
- [x] ESC키 / 오버레이 클릭 닫기

### 서버 (`server.js`)
- [x] `POST /api/generate-map` — Claude API 호출, JSON 파싱, 독서 지도 반환
- [x] `POST /api/signup` — 이메일 베타 신청 수집 (`signups.json` 저장), 중복 방지
- [x] `GET /api/book-info?title=` — 네이버 책 검색 API 연동, 메모리 캐시
- [x] `.env.local` 자동 로드 (dotenv)

### 환경 설정
- [x] `.env.local` — API 키 관리 (ANTHROPIC_API_KEY, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET)
- [x] `.gitignore` — `.env.local`, `node_modules/`, `signups.json` 제외

---

## 남은 작업

### 1. 네이버 API 키 입력 (즉시)
- [ ] [developers.naver.com](https://developers.naver.com) 에서 Client ID / Secret 발급
- [ ] `.env.local`에 키 입력 후 서버 재시작
- [ ] 책 모달 클릭 테스트

### 2. 저장 / 공유 기능 완성
- [ ] 생성된 지도 상태(JSON)를 서버에 저장 → 고유 ID 발급
- [ ] `/map/:id` 라우트로 지도 복원
- [ ] 공유 버튼 → `?id=xxxxx` URL 복사

### 3. 모바일 최적화
- [ ] 소형 화면(320~480px)에서 방사형 노드 겹침 검증
- [ ] 노드 크기 / 폰트 사이즈 추가 조정
- [ ] 터치 스크롤과 노드 탭 충돌 처리

### 4. 배포
- [ ] Vercel 연결 및 환경 변수 설정
- [ ] 서버리스 함수 or Express 서버 배포 방식 결정
- [ ] 프로덕션 도메인 설정

---

## 파일 구조

```
BookMap/
├── index.html          # 메인 랜딩 페이지 (전체 UI)
├── radial.js           # 방사형 다이어그램 엔진
├── server.js           # Express 서버 + API 라우트
├── package.json        # 의존성 (express, @anthropic-ai/sdk, dotenv)
├── .env.local          # API 키 (git 제외)
├── .gitignore
├── signups.json        # 베타 신청 이메일 (자동 생성, git 제외)
└── api/                # (미사용 구버전 라우트)
    ├── generate-map.js
    └── signup.js
```

---

## API 엔드포인트

| 메서드 | 경로 | 설명 |
|--------|------|------|
| `POST` | `/api/generate-map` | 키워드 → Claude가 독서 지도 JSON 생성 |
| `POST` | `/api/signup` | 이메일 베타 신청 수집 |
| `GET`  | `/api/book-info?title=` | 네이버 API로 책 상세 정보 조회 |
