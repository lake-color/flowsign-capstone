# TODO

FLOWSIGN 개발 작업 목록입니다. 실제로 구현을 끝낸 항목만 체크합니다.

현재는 실제 게시대 데이터와 가짜 유동인구 데이터로 전처리 → 매핑 → 적재 → 조회 API → 지도 화면까지 동작하는 데모 초안 단계입니다.
데모에서 임시로 정한 규칙은 API 명세 11장을 참고하세요.
구현 현황 요약은 [README.md](../README.md)를 참고하세요.

---

## 1. API 명세 확정

- [ ] 추천 요청에 받을 조건 확정 (지역, 예산, 타겟 연령·성별, 시간대 중 무엇을 쓸지)
- [ ] 엔드포인트 목록과 URL 확정 (추천 목록, 게시대 상세, 문의 등록)
- [ ] 요청·응답 JSON 필드와 타입을 문서로 정리
- [ ] 에러 응답 형식과 HTTP 상태 코드 규칙 통일

> 이후 작업이 모두 이 명세를 기준으로 하므로 가장 먼저 확정합니다.

---

## 2. Python 데이터 전처리 및 PostgreSQL 적재

- [x] 원본 컬럼명·코드값을 매핑 파일로 분리 (`raw_mapping.json`은 로컬 전용, 공개용 예시 `raw_mapping.example.json`)
- [x] 매핑 형식 가짜 데이터 생성기 (`fake_data.py`, 실제 게시대 3×3 주변 Cell만 생성)
- [x] NULL 처리 규칙과 품질 리포트(`preprocess_report.json`)
- [x] 실제 파일로 전처리기 실행해 매핑 오류·NULL 위치 확인 (리포트만 공유)
- [ ] 연령 `UNKNOWN`을 API에서 언제 포함할지 결정
- [x] 원본 CSV 정제 → `population_fact.csv`, `cell.csv` 출력 (`preprocess.py`, 여러 파일로 나뉜 원본도 한 번에 처리)
- [x] 게시대 원본 정제 (`board` 표준 CSV, `board.py` — 공공데이터포털 CSV에서 대상 3개 시 445개)
- [x] `cell`, `population_fact` 테이블 Flyway migration 작성
  (`backend/src/main/resources/db/migration/V1__create_initial_schema.sql`)
- [x] 표준 CSV를 `psql \copy`로 적재하는 절차 작성 (`data-processing load`, 트랜잭션 하나로 교체, 테이블 생성은 Flyway만 담당)
- [x] 실제/가짜 데이터 세트 분리 (`data/generated_real/`, `data/generated_fake/`, `build fake|real`), 원본 누락·세트 혼합 검증
- [x] DB에 적재된 세트가 실제인지 가짜인지 자동 판별 (`load`가 `dataset_info` 테이블에 기록하고, 응답 `meta.syntheticData`와 상세 안내 문구가 이를 따름. 기록이 없으면 가짜로 간주)
- [ ] 적재 결과 검증 (행 수, NULL 비율, 좌표 범위가 기대값과 맞는지 쿼리로 확인)

---

## 3. 게시대 영향권 Cell 매핑 및 인구 집계

- [x] `board` 테이블 migration 작성 (실제 게시대 원본 확인 후 컬럼 보완)
- [x] 영향권 기준 확정 → 게시대가 속한 Cell 기준 3×3(최대 9 Cell), 명세 1.2
- [x] 게시대 ↔ Cell 매핑을 `board_cell`에 적재하는 로직 작성 (`mapping.py`, Python/numpy, PostGIS 미사용)
- [x] 매핑된 Cell의 인구를 합산해 `board_population`에 저장
- [x] 격자선용 `grid_spec` 계산과 격자 정합성 검증 (허용 오차는 임시값)
- [ ] 샘플 게시대 몇 건을 지도와 대조해 매핑이 맞는지 확인

---

## 4. 추천 점수 계산 로직 구현

- [ ] 점수 산식 확정 (인구 규모, 타겟 적합도, 예산 중 가중치를 어떻게 줄지)
  - [x] 임시안 v2: 유동 규모 40 / 타깃 비율 40 / 유형 비중 20, A는 log 척도·B·C는 후보 평균 대비 배수 (시뮬레이션으로 결정, [RECOMMENDATION_SCORE.md](RECOMMENDATION_SCORE.md))
  - [x] 인접 8셀 가중치 차등: 중심 0.8 + 주변 0.2를 게시대→Cell 거리 가우스(σ=250m)로 나눔
  - [x] 배점·리프트 범위·최소 타깃 인구·Cell 가중치를 설정으로 분리 (`flowsign.recommendation.*`, PRD N15·B4)
  - [x] 중심 0.8 가중 유지, PRD N16은 같은 가중 합으로 점검 (2026-11-21)
  - [x] 인구가 적은 게시대의 비율을 평균 쪽으로 보정 (`ratio-shrink` 0.5)
  - [x] 실제 데이터로 시뮬레이션 재실행 → 팀 초안 배점·설정값 유지 (2026-11-22, 결과 수치는 팀 내부에서만 공유)
- [x] 점수 저장 방식 결정 → Spring에서 요청 시 계산
- [x] Spring에 점수 계산 구현 (`recommendation/RecommendationScorer`·`ScoreFormula`·`CellWeights`)
- [ ] 추천 이유 문구 기준값 확정 (현재 임시: 비율 lift 1.1 이상, 유동 규모 0.7 이상)
- [ ] 입력 조건을 바꿔가며 상위 추천 결과가 납득 가능한지 검증 (가짜·실제 데이터 시뮬레이션 완료, 화면에서 결과 확인 남음)

---

## 5. React 지도·필터·추천·상세·문의 UI 구현

- [x] Naver Maps SDK 연동 코드 및 API 키 환경변수 분리 (`VITE_NAVER_MAP_CLIENT_ID`)
- [x] Naver Maps 실제 키로 동작 확인 (NCP 웹 서비스 URL 등록)
- [x] 지도 렌더링과 게시대 마커 표시 (게시대 위경도 위치, Naver / Leaflet 전환)
- [x] 250m 격자선 표시와 체크박스 켜기/끄기 (픽셀 기준은 임시값, 2026-11-23부터 `NOT_VERIFIED`여도 근사 표시)
- [x] 선택 게시대의 3×3 Cell 표시
- [x] 통신사 Cell 전체 레이어 (`GET /cells`, 화면 범위만 조회, 인구값 없음) — 2026-11-23 메뉴에서 빼고 URL `allcells=1`로만
- [x] 게시대 Cell 레이어 (`GET /board-cells`, 모든 게시대의 3×3, 인구값 없음)
- [x] Naver 지도 Cell 레이어 렉 개선 (Cell 사각형을 Polygon 하나로 그림)
- [x] Naver 지도에서 게시대 Cell·근사 격자선 화면 확인
- [x] 실제 원본 Cell로 레이어 표시 확인 (Cell은 중심 ±125m 근사 사각형으로 그림)
- [x] `FilterPanel.tsx` 조건 입력 폼과 draft/적용 상태 관리 (데모: 상세 인구 조회 조건)
- [x] 추천 결과 목록 (추천 API 연결, 10개씩 더 보기)
- [x] 추천 조건 게시대 용도 선택 UI (조건 설정 맨 아래, 기본 상업용·겸용)
- [ ] 추천 조건 지역 선택 UI (현재는 기본 조건 3개 시로 요청)
- [x] `BoardDetail.tsx`에 선택한 게시대 정보와 3×3 인구 표시
- [x] 추천 결과에서 선택 시 추천 점수·이유·항목별 점수 표시
- [x] 게시대 상세 차트 구성 (시간대 꺾은선, 월별 세로 막대, 성별·서비스·주변 업종 원형, 연령대 가로 막대, 주변 업종 탭)
- [ ] 차트 라이브러리 결정 (데모는 SVG·CSS로 직접 그림)
- [x] 문의 등록 화면 추가 (상세 패널 '광고 문의하기' → 문의 모달)

---

## 6. Spring Boot API 및 DB 연동

- [ ] 테이블에 대응하는 JPA Entity 작성 여부 결정 (데모는 JdbcTemplate만 사용)
- [x] 조회 쿼리 작성 (데모: JdbcTemplate, `/meta`·`/boards`·`/population`·`/cells`)
- [x] 게시대 목록·상세·인구·3×3 Cell API (`/meta`, `/boards` 계열)
- [x] 추천 목록 API 구현 (`POST /recommendations/search`)
- [x] 문의 등록 API 구현 (`POST /inquiries`, `inquiry` 테이블 V4, 업종은 주변 업종 15개 코드 + 기타, 동의 없음은 `CONSENT_REQUIRED`)
- [ ] 요청 값 검증(`spring-boot-starter-validation`)과 에러 응답 처리
- [ ] 각 API에 대한 테스트 작성

---

## 7. React ↔ Spring 실제 연동

- [x] API 호출 모듈과 응답 타입 정의 (`src/lib/api.ts`, `src/lib/types.ts`)
- [x] 로컬 연동 경로 → Vite dev server 프록시(`/api` → `localhost:8080`) 사용, CORS 미사용
- [x] 화면의 임시 placeholder를 실제 API 데이터로 교체
- [x] 로딩 및 에러 상태 처리 (데모 수준: 상세 로딩 문구, 오류 배너)

---

## 7-1. 주변 업종 (피드백 반영, 명세 4.8)

- [x] 상가(상권)정보 원본 정제와 업종 묶음 15개 (`store.py`, 분류 코드 기준)
- [x] 상가 소속 Cell 매핑과 게시대 3×3 안 상가만 적재 (`mapping.py`, `store` 테이블 V3)
- [x] `GET /boards/{id}/stores` (상가 목록 + 업종별 개수)
- [x] 상세 패널 '주변 업종'과 지도 '주변 업종' 레이어 (업종 클릭 시 강조)
- [ ] Naver 지도에서 '주변 업종' 레이어 동작 확인 (NCP 키 필요)
- [ ] 추천 점수에 업종 반영 여부 결정
- [ ] 학교·아파트·오피스 등 주요 시설 데이터 (상가 데이터에 없음)
- [ ] 도로·보행환경(횡단보도 등): 대상 3개 시 좌표 데이터를 쉽게 구하지 못해 보류

---

## 8. 통합 테스트 및 배포

- [ ] 조건 입력 → 추천 → 상세 → 문의 전체 흐름 수동 점검
- [ ] Backend 통합 테스트 (Testcontainers 기반)
- [ ] 배포 환경 결정 및 `prod` profile 환경변수 정리
- [ ] 운영 DB에 Flyway migration 적용 절차 확인

---

## 완료

- [x] 저장소 폴더 구조 정리 (`frontend` / `backend` / `python` / `database`)
- [x] PostgreSQL 17 Docker Compose 환경 구성
- [x] Spring Boot ↔ PostgreSQL 연결 및 Flyway 설정 (`spring-boot-starter-flyway`)
- [x] 상태 확인 API `GET /api/v1/health` 구현 및 테스트
- [x] React + TypeScript + Vite 초기 화면 구성
- [x] Python 3.13 + uv 환경 구성 (pandas, NumPy)

---

## 범위에서 제외

- 지도 전체 인구 표시 기능
- `grid250_population` 테이블
