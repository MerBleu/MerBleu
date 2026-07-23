# DFIR 침해사고 분석 플랫폼 — 아키텍처 분석

> 작성 기준: Cursor 개발용 마스터 프롬프트  
> 저장소 현황: 기존 **MerBleu**(위협 보고서 IOC 추출·검토) 코드가 `main`에 존재  
> 문서 목적: Phase 1 착수 전 요구사항 분석, 아키텍처 제안, MVP 범위, 구현 Phase 세분화

---

## 1. 요구사항 분석 요약

### 1.1 제품 정의

본 시스템은 **티켓/이슈 트래커가 아니라**, 침해사고 접수부터 종결까지 DFIR 업무 전 과정을 **사건(Case) 단위**로 통합 관리하는 내부 업무 플랫폼이다.

| 영역 | 핵심 기능 |
|------|-----------|
| 사건 운영 | 접수, 상태 전이, 담당자 배정, 일정, 댓글/업무이력 |
| 고객/연락 | 피해기업, 담당자, 연락 이력, 인터뷰 |
| 수집 | 분석 대상 시스템(Asset), 데이터 수집, 증적 메타데이터 |
| 분석 | 분석 작업(칸반), 분석 결과, 검토, 타임라인, IOC, ATT&CK |
| 대응/산출물 | 대응방안, 이행점검, 보고서 버전·승인 |
| 거버넌스 | RBAC, 사건 단위 접근제어, 감사로그, Soft Delete |

### 1.2 비기능 요구사항 (요약)

- TypeScript strict, 계층 분리(UI / Service / Repository)
- Zod 이중 검증(클라이언트 + 서버)
- UTC 저장 / Asia/Seoul 표시
- Soft delete + audit trail
- Docker Compose + PostgreSQL
- Auth.js(이메일·비밀번호, 세션, bcrypt)
- 권한은 UI와 API 양쪽에서 강제

### 1.3 기존 저장소(MerBleu)와의 관계

현재 저장소는 **위협 보고서 PDF 업로드 → IOC 자동 추출 → 검토**에 특화된 별도 제품이다.

| 항목 | 기존 MerBleu | 신규 DFIR 플랫폼 |
|------|--------------|------------------|
| 도메인 | Threat Intel Report | Incident Response Case |
| DB | SQLite (`better-sqlite3`) | PostgreSQL + Prisma |
| 인증 | jose JWT + bcryptjs | Auth.js (세션) |
| 역할 | analyst / admin | ADMIN / MANAGER / ANALYST / REVIEWER |
| IOC | 보고서 추출 지표 검토 | 사건·시스템 연결, 정규화·중복 재사용 |
| UI | 단순 네비 | 사이드바·다크모드·고밀도 업무 UI |

**기본 결정(권장): Greenfield 재구성 + 선별적 재사용**

1. 제품 도메인·데이터 모델·권한 모델이 근본적으로 다름 → 스키마/API/화면을 그대로 확장하는 것은 부적절.
2. Phase 1에서 Next.js/TypeScript/Tailwind 기반은 유지하되, 앱 구조를 마스터 프롬프트의 도메인 중심으로 재편.
3. **재사용 후보**
   - IOC 정규화·필터링 아이디어 (`src/lib/ioc.ts`의 refang/정규식/stoplist) → 신규 `lib/utils/ioc-normalize.ts`로 이식·확장
   - Badge/상태 색상 UX 패턴
   - 로그인 UI 레이아웃 감각
4. **폐기/교체**
   - SQLite 스키마 및 `better-sqlite3` 접근 계층
   - jose 기반 커스텀 세션
   - Report/Indicator 중심 API·화면 (신규 Case 모델로 대체)
5. 기존 MerBleu 기능을 당분간 유지해야 한다면 `docs/migration-notes.md`에 이관 계획을 남기고, 동일 앱에 억지로 병합하지 않는다. **기본값은 DFIR 플랫폼으로 전환**.

---

## 2. 권장 아키텍처

### 2.1 전체 구조

```
┌─────────────────────────────────────────────────────────┐
│  Browser (Next.js App Router)                           │
│  - Server Components (목록/상세 초기 렌더)                │
│  - Client Components (폼, 칸반 DnD, 차트, 필터)         │
│  - TanStack Query (클라이언트 상태/캐시)                 │
│  - React Hook Form + Zod                                 │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTPS
┌───────────────────────▼─────────────────────────────────┐
│  Next.js Route Handlers (`src/app/api/**`)               │
│  - Auth session 검증                                     │
│  - Zod 입력 검증                                         │
│  - 권한 가드 (role + case membership)                    │
│  - 일관된 API 응답 envelope                              │
└───────────────────────┬─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│  Service Layer (`src/server/services/**`)                │
│  - 비즈니스 규칙, 상태 전이, 진행률 계산                  │
│  - 감사로그 / 시스템 댓글 자동 기록                      │
│  - 트랜잭션 경계                                         │
└───────────────────────┬─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│  Repository Layer (`src/server/repositories/**`)         │
│  - Prisma 쿼리만 담당                                    │
│  - Soft delete 필터 기본 적용                            │
└───────────────────────┬─────────────────────────────────┘
                        │
┌───────────────────────▼─────────────────────────────────┐
│  PostgreSQL (Prisma ORM)                                 │
└─────────────────────────────────────────────────────────┘
```

### 2.2 계층 분리 원칙

| 계층 | 책임 | 하지 않는 것 |
|------|------|--------------|
| Route Handler | HTTP, 인증 세션, 요청 파싱, 응답 포맷 | 복잡한 비즈니스 분기 |
| Service | 도메인 규칙, 권한 정책 조합, 부수효과(감사/이력) | Prisma 세부 쿼리 나열 |
| Repository | CRUD/조회, 인덱스 활용 쿼리 | HTTP/세션 의존 |
| Feature/UI | 화면 조합, 폼, 상호작용 | DB 직접 접근 |

향후 NestJS 등 별도 백엔드 분리 시 Service/Repository/Validations를 거의 그대로 이전할 수 있도록 **프레임워크 비의존 도메인 로직**을 `src/server`와 `src/lib`에 둔다.

### 2.3 렌더링 전략

- **서버 컴포넌트**: 대시보드 요약, 사건 목록 초기 데이터, 상세 탭 읽기 전용 영역
- **클라이언트 컴포넌트**: 검색/필터, 페이지네이션 인터랙션, 칸반 DnD, 차트(Recharts), 다크모드 토글, 모달 폼
- 민감 데이터(감사로그, 개인정보)는 서버에서 권한 필터 후 전달

### 2.4 인증·세션

- Auth.js (Auth.js v5 / NextAuth) Credentials Provider
- 세션 전략: **Database session 또는 JWT session** 중 선택 → **기본값: JWT session**(운영 단순) + 짧은 만료 + 갱신
- 비밀번호: bcrypt (cost factor 12)
- 로그인 실패 횟수 제한: User 또는 별도 `LoginAttempt` 테이블로 IP+email 기준 잠금(초기: 5회/15분)

### 2.5 API 응답 Envelope

```ts
// 성공
{ success: true, data: T, message: null }

// 실패
{ success: false, data: null, message: string, errorCode: string }

// 페이지네이션
{
  success: true,
  data: {
    items: T[],
    pagination: { page, pageSize, totalItems, totalPages }
  },
  message: null
}
```

공통 헬퍼: `ok()`, `fail()`, `paginated()` in `src/lib/api/response.ts`.

---

## 3. Prisma 데이터 모델 관계

### 3.1 ER 관계 개요 (논리)

```
User ──────────── <CaseMember> ──────── Case
  │                                      │
  │                                      ├── Company
  │                                      ├── Contact / ContactHistory
  │                                      ├── Interview
  │                                      ├── Asset
  │                                      │     └── Collection
  │                                      │           └── Evidence
  │                                      ├── AnalysisTask
  │                                      │     └── AnalysisFinding
  │                                      │           ├── FindingEvidence > Evidence
  │                                      │           └── FindingAttackTechnique > AttackTechnique
  │                                      ├── TimelineEvent
  │                                      ├── CaseIOC > IOC
  │                                      ├── Recommendation
  │                                      ├── CaseComment
  │                                      ├── Report ── ReportVersion
  │                                      └── AuditLog
```

### 3.2 관계 상세

| 부모 | 자식 / 연결 | 카디널리티 | 비고 |
|------|-------------|------------|------|
| User | Case (manager) | 1:N | `Case.managerId` |
| User | CaseMember | 1:N | 사건 참여 역할 |
| User | 다수 작성/수정 필드 | 1:N | createdBy/updatedBy/assignee 등 |
| Company | Case | 1:N | 피해기업 |
| Company | Contact | 1:N | 기업 담당자 |
| Case | Contact | 1:N | 사건 단위 연락처(선택적 company 연결) |
| Case | ContactHistory | 1:N | 연락 이력 |
| Case | Interview | 1:N | 인터뷰 |
| Case | Asset | 1:N | 분석 대상 시스템 |
| Asset | Collection | 1:N | 수집 건 |
| Asset | Evidence | 1:N | 증적 메타 |
| Collection | Evidence | 1:N | 수집 결과 증적 |
| Case | AnalysisTask | 1:N | 분석 작업 |
| AnalysisTask | AnalysisFinding | 1:N | 작업→결과 |
| AnalysisFinding | Evidence | N:M | `FindingEvidence` |
| AnalysisFinding | AttackTechnique | N:M | `FindingAttackTechnique` |
| Case | TimelineEvent | 1:N | 타임라인 |
| Case | IOC | N:M | `CaseIOC` (+ optional Asset) |
| IOC | — | unique | `(type, normalizedValue)` |
| Case | Recommendation | 1:N | 대응방안 |
| Case | CaseComment | 1:N | 댓글/자동이력 |
| Case | Report | 1:N | 보고서 |
| Report | ReportVersion | 1:N | 버전 본문 |
| Case / User | AuditLog | 1:N | 불변 로그 |

### 3.3 Soft Delete / Audit 공통 패턴

- Soft delete 대상: User, Case, Company, Contact, Interview, Asset, Collection, Evidence, AnalysisTask, AnalysisFinding, TimelineEvent, IOC, Recommendation, CaseComment, Report
- Soft delete **비대상(불변)**: AuditLog, ReportVersion(히스토리), CaseIOC/Finding* junction은 연결 해제 시 hard delete 또는 soft 플래그 — **기본값: junction은 hard delete + AuditLog 기록**
- 공통 감사 필드: `createdAt`, `updatedAt`, `createdById`, `updatedById` (엔티티별 적용)
- 모든 시각: DB `DateTime @db.Timestamptz` (UTC)

### 3.4 핵심 인덱스 / Unique (초안)

| 모델 | 제약 |
|------|------|
| User | `email` unique |
| Case | `caseNumber` unique |
| CaseMember | `(caseId, userId)` unique |
| IOC | `(type, normalizedValue)` unique |
| CaseIOC | `(caseId, iocId)` unique |
| Evidence | `evidenceNumber` unique (또는 case 내 unique) |
| AttackTechnique | `externalId` unique |
| ReportVersion | `(reportId, version)` unique |

조회 최적화 인덱스: `Case(status, reportedAt)`, `Case(companyId)`, `AnalysisTask(assigneeId, status)`, `TimelineEvent(caseId, occurredAt)`, `AuditLog(caseId, createdAt)`, `Collection(status)`, `Recommendation(caseId, status)`.

### 3.5 사건번호 생성

- 형식: `IR-{YYYY}-{NNNN}` (예: `IR-2026-0001`)
- 연도별 시퀀스: `CaseSequence(year, lastNumber)` 테이블 + 트랜잭션/`UPDATE ... RETURNING`로 동시성 안전 확보

---

## 4. 주요 권한 정책

### 4.1 역할 정의

| 역할 | 설명 |
|------|------|
| ADMIN | 시스템 전체 관리, 사용자/역할, 전체 사건·감사로그 |
| MANAGER | 전체 사건 운영, 배정, 검토·승인, 종결 |
| ANALYST | 배정된 사건만 조회·작성(인터뷰~대응방안·댓글) |
| REVIEWER | 배정된 사건 조회, 분석결과/보고서 검토·보완요청 |

### 4.2 기능 × 역할 매트릭스

| 기능 | ADMIN | MANAGER | ANALYST | REVIEWER |
|------|:-----:|:-------:|:-------:|:--------:|
| 전체 사건 목록 | ✅ | ✅ | ❌ (배정건만) | ❌ (배정건만) |
| 사건 생성 | ✅ | ✅ | ❌ | ❌ |
| 사건 수정(기본정보) | ✅ | ✅ | 제한적* | ❌ |
| 상태 변경 | ✅ | ✅ | 제한적* | ❌ |
| 참여자 배정 | ✅ | ✅ | ❌ | ❌ |
| 사용자 관리 | ✅ | ❌ | ❌ | ❌ |
| 인터뷰/시스템/수집/증적 작성 | ✅ | ✅ | ✅(배정) | ❌ |
| 분석 작업/결과/타임라인/IOC/대응방안 작성 | ✅ | ✅ | ✅(배정) | ❌ |
| 분석 결과 검토/보완요청 | ✅ | ✅ | ❌ | ✅(배정) |
| 보고서 승인 | ✅ | ✅ | ❌ | 검토만* |
| 사건 종결 | ✅ | ✅ | ❌ | ❌ |
| 감사로그 조회 | ✅ | ❌** | ❌ | ❌ |
| Soft delete 수행 | ✅ | ✅(담당 범위) | 본인 작성물 | ❌ |

\* ANALYST 상태 변경: 실무상 수집/분석 단계 전이는 허용하고, `CLOSED` / `ANALYSIS_DECLINED` / `INTERNAL_REVIEW` 진입은 MANAGER+ 로 제한 (**기본 정책**).  
\*\* MANAGER 감사로그: 초기 MVP는 ADMIN only. 필요 시 Phase 후순위로 사건 단위 감사로그 개방.

### 4.3 사건 단위 접근 규칙

```
canAccessCase(user, caseId):
  if role == ADMIN or MANAGER → allow
  if CaseMember(user, caseId) exists and not deleted → allow
  else → deny (404와 동일하게 취급하여 존재 여부 숨김 권장)
```

### 4.4 화면 가드

- `(dashboard)` 레이아웃: 미인증 → `/login`
- `/admin/*`: ADMIN only
- 사건 상세 `감사로그` 탭: ADMIN only (MVP)
- 액션 버튼은 권한에 따라 hide + API에서도 재검증

---

## 5. MVP vs 후순위 기능

### 5.1 MVP (Phase 1–8 + 최소 대시보드에 필수)

반드시 포함:

1. 프로젝트 기반(Docker, Prisma, Lint/Format, env 검증, README)
2. 로그인/로그아웃/세션/RBAC/사건 접근제어
3. 공통 레이아웃(사이드바, 헤더, 다크모드, 표/페이지네이션/필터)
4. 사건 CRUD, 상태 변경, 참여자 배정, 사건번호 자동생성
5. 기업/연락처/연락이력/인터뷰 (사건 상세 탭)
6. Asset / Collection / Evidence 메타데이터
7. AnalysisTask (표 + 칸반 DnD), AnalysisFinding + 검토
8. TimelineEvent, IOC(+정규화·중복재사용), ATT&CK 샘플 연결
9. Recommendation + 이행률
10. CaseComment(수동+시스템 자동기록), AuditLog 기록/ADMIN 조회
11. 대시보드 핵심 카드·간단 차트·지연/검토대기 목록
12. Seed 데이터(사용자 6명 + 사건 5건 + 연계 데이터)
13. 단위/통합 테스트 핵심 세트 + E2E 스모크(로그인·사건등록)

### 5.2 후순위 (MVP 이후)

| 기능 | 이유 |
|------|------|
| 보고서 고급 버전 비교 UI / PDF 렌더링 | 본문 저장·승인만 MVP, 문서 편집기는 후속 |
| 전체 검색의 고급 relevance/전문검색 | ILIKE/OR MVP → 이후 Postgres Full Text |
| CSV Import(IOC) 대용량/검증 리포트 UI | Export는 MVP, Import는 Phase 후반 |
| 일정(캘린더) 전용 화면 | dueDate 목록으로 대체 가능 |
| 통계 고급 드릴다운 | 대시보드 차트로 충분 |
| 로그인 MFA, SSO(SAML/OIDC) | 내부망 초기엔 Credentials로 충분 |
| 파일 스토리지(S3) 실파일 업로드 | Evidence는 메타데이터만 MVP |
| 알림 센터(실시간/이메일) | 헤더 알림 UI 스텁 가능, 백엔드는 후속 |
| 개인정보 필드 세밀 마스킹 정책 UI | 기본 마스킹 유틸 MVP, 설정 UI 후속 |
| ANALYST 세분 상태머신 워크플로 엔진 | 단순 허용/거부 매트릭스로 시작 |
| MerBleu PDF IOC 자동추출 통합 | 별도 모듈/후속 에픽 |

---

## 6. 기술적 위험요소

| 위험 | 영향 | 완화 |
|------|------|------|
| 기존 MerBleu와 도메인 충돌 | 스키마/라우트 혼선 | Greenfield 전환 명확화, 재사용은 유틸 단위 |
| Prisma 모델 비대화 | 마이그레이션/시드 복잡도 | Phase 2에서 한 번에 스키마 확정, enum 집중 |
| 칸반 DnD 상태 불일치 | UX/데이터 깨짐 | optimistic UI + 서버 검증 + 실패 롤백 |
| 사건 접근제어 누락 | 정보 유출 | 공통 `requireCaseAccess` 미들웨어화, 테스트 필수 |
| 감사로그 누락/과다 | 규정 미준수 또는 성능 | Service 계층에서만 write, 중요 액션 목록 체크리스트 |
| 타임존 버그 | 타임라인 왜곡 | DB UTC, 표시만 KST, Zod datetime 파서 통일 |
| Auth.js + App Router 설정 복잡 | 인증 지연 | 공식 Credentials + middleware 패턴 고정 |
| Next.js 16 / React 19 / Tailwind 4 조합 | 라이브러리 호환 | Phase 1에서 실제 설치·빌드로 버전 핀닝 |
| Playwright E2E in CI/Docker | 환경 불안정 | 우선 로컬/compose 스모크, CI는 후속 |
| Soft delete 누락 쿼리 | 삭제 데이터 노출 | Repository 기본 `deletedAt: null` 헬퍼 |
| IOC 중복 경합 | unique 위반 | upsert/`findFirst`+create 트랜잭션 |

---

## 7. 프로젝트 디렉터리 구조 (제안)

마스터 프롬프트 구조를 기본으로 하되, 기존 `src/app`, `src/components`, `src/lib`를 확장한다.

```
src/
  app/
    (auth)/
      login/page.tsx
    (dashboard)/
      layout.tsx
      page.tsx                    # 대시보드
      cases/
      my-work/
      analysis-tasks/
      timeline/
      iocs/
      recommendations/
      reports/
      stats/
      admin/
    api/
      auth/[...nextauth]/route.ts
      cases/
      companies/
      ...
  components/
    common/
    layout/
    cases/
    companies/
    assets/
    collections/
    evidence/
    analysis/
    timeline/
    ioc/
    recommendations/
    reports/
  features/                      # 페이지 조합·폼·테이블 등 feature UI
    auth/
    cases/
    ...
  lib/
    auth/
    db/                          # prisma client
    permissions/
    validations/
    utils/
    constants/
    api/                         # response helpers
  server/
    services/
    repositories/
    audit/
  types/
  hooks/
prisma/
  schema.prisma
  seed.ts
  migrations/
tests/
  unit/
  integration/
  e2e/
docker-compose.yml
Dockerfile
.env.example
docs/
  architecture.md                # 본 문서
```

**기존 대비 변경 이유**

- `features/`와 `components/` 분리: 재사용 UI(common)와 도메인 화면 조립(feature) 구분
- `server/services|repositories`: 백엔드 분리 대비
- 기존 `src/lib/ioc.ts` 등은 `lib/utils/`로 이관 후 DFIR IOC 규칙에 맞게 재작성

---

## 8. 구현 Phase — 세부 작업 단위

### Phase 1. 프로젝트 기반 구성

1. 의존성 정리: Prisma, Auth.js, Zod, RHF, TanStack Query, shadcn/ui, Lucide, Recharts, Vitest, Playwright, Prettier
2. `docker-compose.yml` (postgres:16)
3. `src/lib/env.ts` (Zod 환경변수 검증)
4. ESLint + Prettier + `strict` 유지
5. 경로 별칭/`src` 구조 뼈대 생성
6. README를 DFIR 플랫폼 기준으로 갱신(기존 MerBleu 안내는 `docs/legacy-merbleu.md`로 이동)
7. `.env.example` 작성
8. `lint` / `typecheck` / 빈 테스트 스위트 통과

### Phase 2. 데이터베이스

1. 전체 Prisma schema (enums 포함)
2. 인덱스·unique
3. Initial migration
4. Seed: 사용자/기업/사건 5건/연계 데이터/ATT&CK 샘플
5. CaseNumber 시퀀스 테이블

### Phase 3. 인증 및 권한

1. Auth.js Credentials 로그인
2. 세션 타입 확장(role, userId)
3. `permissions` 모듈 (role 체크, case access)
4. middleware 보호 라우트
5. 로그인 실패 제한
6. 감사로그: login success/fail

### Phase 4. 공통 레이아웃

1. 사이드바/헤더/테마
2. DataTable, Pagination, FilterBar, StatusBadge, SeverityBadge
3. Loading/Error/Empty 상태
4. 전역 검색 UI 스켈레톤(API는 Phase 10 근접에서 연결 가능하나, MVP는 Phase 5 이후 단순 검색)

### Phase 5. 사건 관리

1. Cases repository/service/API
2. 목록(검색·필터·정렬·페이지네이션·CSV export)
3. 생성(기업 인라인 생성)·수정·상세 헤더
4. 상태 변경 + 사유 + Audit/Comment 자동기록
5. CaseMember 배정

### Phase 6. 피해기업 및 연락

1. Company/Contact CRUD
2. ContactHistory
3. Interview 폼/상세 탭

### Phase 7. 시스템 및 데이터 수집

1. Asset CRUD
2. Collection 상태머신
3. Evidence 메타 CRUD (실파일 저장 없음)

### Phase 8. 분석 기능

1. AnalysisTask 표/칸반 + DnD 저장
2. AnalysisFinding + Evidence/IOC/ATT&CK 연결
3. Reviewer 검토 완료/보완요청
4. Timeline (표+세로뷰, CSV)
5. IOC 정규화·upsert·CaseIOC
6. ATT&CK seed 연결 UI

### Phase 9. 대응방안 및 보고서

1. Recommendation 카테고리/상태/이행률
2. Report + ReportVersion
3. 검토/승인 플로우

### Phase 10. 대시보드 및 통계

1. 요약 카드/차트(Recharts)
2. 지연 사건 계산 규칙
3. 담당자별 현황
4. 전역 검색 API

### Phase 11. 테스트 및 보안

1. 단위: 사건번호, IOC normalize, permission, 진행률, Zod
2. 통합: Case/IOC/Task API
3. E2E: 로그인~IOC~댓글
4. 보안 헤더, CSRF(Auth.js), 에러 마스킹 점검

### Phase 종료 시마다 수행

- 구현 파일 목록 요약
- 설계 결정 기록
- 실행 명령 기록
- `lint` / `typecheck` / `test` 실행 및 수정
- 다음 Phase 체크리스트 갱신

---

## 9. 결정이 필요한 항목 — 기본값 제안

| 항목 | 기본값 | 근거 |
|------|--------|------|
| 제품 전환 전략 | MerBleu → DFIR로 전환(레거시 문서화) | 도메인 불일치 |
| 패키지 매니저 | npm (기존 lock 유지) | 저장소에 package-lock 존재 |
| Auth 세션 | Auth.js JWT session, 8h 만료 | 내부망·구현 단순 |
| 비밀번호 해시 | bcrypt cost 12 | 보안/성능 균형 |
| 기본 타임존 표시 | Asia/Seoul | 요구사항 |
| 페이지 크기 | 20 | API 규격 예시 |
| 장기 미처리 기준 | 상태 ∈ 진행중 AND `now - updatedAt >= 7일` | 운영 초깃값, 설정화 가능 |
| Evidence 번호 | `EV-{caseNumber}-{seq}` | 사건 내 추적 용이 |
| 칸반 열 매핑 | TODO→예정, IN_PROGRESS→진행 중, REVIEW_REQUESTED→검토 요청, REVISION_REQUIRED→보완 필요, COMPLETED/REVIEWED→완료; UNAVAILABLE/NOT_APPLICABLE는 필터 | UX 단순화 |
| REVIEWER 보고서 | 검토·의견만, 최종 승인은 MANAGER/ADMIN | 역할 분리 |
| 감사로그 열람 | ADMIN only (MVP) | 최소권한 |
| Soft delete 기본 필터 | Repository에서 자동 | 누락 방지 |
| 파일 업로드 | MVP 미포함(메타만) | 요구사항 |
| shadcn 스타일 | Zinc + CSS variables, light/dark | 전문적·차분한 DFIR UI |
| 앱 명칭 | **MerBleu IR** 또는 **MerBleu DFIR** | 기존 브랜드 유지, 기능 전환 명시 |
| Seed 비밀번호 | `ChangeMe!123` (README 명시) | 개발 전용 |
| API 에러 코드 | `UPPER_SNAKE` enum 상수화 | 클라이언트 분기 |
| Case 상태 전이 | 초기엔 “임의 전이 + 사유 필수”, 이후 허용 그래프 강화 | 납기 우선 |
| 전역 검색 | SQL `ILIKE` OR MVP | 구현 비용 |

---

## 10. 사건 상태 한글 매핑 (구현 상수)

| Enum | 한글 |
|------|------|
| NEW | 신규 접수 |
| CONTACT_PENDING | 연락 예정 |
| CONSENT_PENDING | 동의 대기 |
| INTERVIEW_PENDING | 인터뷰 예정 |
| COLLECTION_PENDING | 수집 예정 |
| COLLECTING | 데이터 수집 중 |
| ANALYSIS_PENDING | 분석 대기 |
| ANALYZING | 분석 중 |
| ADDITIONAL_DATA_REQUIRED | 추가 자료 요청 |
| REPORT_WRITING | 보고서 작성 |
| INTERNAL_REVIEW | 내부 검토 |
| RESULT_DELIVERY | 결과 안내 |
| REMEDIATION_CHECK | 이행점검 |
| CLOSED | 종결 |
| ON_HOLD | 보류 |
| ANALYSIS_DECLINED | 분석 미진행 |

---

## 11. 진행률 계산 규칙 (기본값)

| 지표 | 계산 |
|------|------|
| 분석 진행률 | `count(task.status ∈ {COMPLETED, REVIEWED, NOT_APPLICABLE}) / count(all tasks)`; 작업 0개면 `null`(N/A) |
| 데이터 수집 진행률 | `count(collection.status ∈ {COMPLETED, PARTIALLY_COMPLETED, UNAVAILABLE}) / count(all)`; 가중치는 MVP에서 동일 비중 |
| 대응방안 이행률 | `count(status ∈ {COMPLETED, VERIFIED, NOT_APPLICABLE}) / count(all where category ≠ REFERENCE?)` → **기본: REFERENCE 포함 전체 분모**, 설정으로 제외 가능 |

---

## 12. Phase 1 착수 전 체크리스트

- [x] 요구사항 분석
- [x] 아키텍처 제안
- [x] Prisma 관계 정리
- [x] 권한 정책 표
- [x] MVP/후순위 구분
- [x] 위험요소 정리
- [x] 디렉터리 구조 제안
- [x] Phase 세부 작업
- [x] 기본값 결정
- [x] 기존 저장소 확인 (MerBleu Next.js 16 + SQLite IOC 플랫폼)
- [ ] Phase 1 구현 시작 (본 문서 확정 후)

---

## 13. 다음 액션

1. 본 문서의 기본값으로 **Phase 1** 착수
2. 기존 MerBleu 설명을 `docs/legacy-merbleu.md`로 보존
3. PostgreSQL/Prisma/Auth.js/shadcn 기반 골격 생성
4. Phase 1 완료 시 lint·typecheck·test 통과 후 Phase 2로 진행
