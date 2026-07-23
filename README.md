# MerBleu · 위협 인텔리전스 관리 플랫폼

로그인 후 위협 보고서(**PDF** 또는 **Markdown**)를 등록하면 기본 정보와 원본 파일을 저장하고,
보고서 본문에서 **IP · 도메인 · URL · 파일 해시 · CVE**를 자동으로 추출하여
분석자가 각 침해지표(IOC)를 **검토 · 승인 · 반려**할 수 있는 웹 애플리케이션입니다.

## 주요 기능

- **로그인 / 세션 인증** — 서명된 JWT를 담은 `httpOnly` 쿠키 기반 세션. 모든 보고서 화면과 API는 인증 필요.
- **위협 보고서 등록** — PDF / Markdown(.md) 업로드(드래그&드롭) + 기본 정보(제목, 출처, 작성일, TLP 등급, 심각도, 설명) 저장.
- **원본 파일 보관** — 업로드한 원본 파일(PDF·Markdown)을 서버에 저장하고 브라우저에서 열람/다운로드 가능.
- **IOC 자동 추출** — 업로드 즉시 본문 텍스트(PDF는 pdfjs 파싱, Markdown은 UTF-8 원문)를 분석하여 다음 지표를 추출:
  - `IP` (사설/루프백/멀티캐스트 IP 자동 제외, IPv4·IPv6)
  - `도메인`
  - `URL`
  - `파일 해시` (MD5/ SHA1 / SHA256 / SHA512)
  - `CVE`
  - 디팽(defang) 표기 자동 복원: `hxxp://`, `bad-domain[.]xyz` → `http://`, `bad-domain.xyz`
  - 파일 확장자(`report.pdf`, `agent.bin` 등) 및 예제/노이즈 도메인 필터링
- **분석자 검토 워크플로** — 지표별 승인/반려/되돌리기, 유형별 필터, 유형·전체 단위 일괄 승인/반려, 값 복사.
  모든 지표 검토가 끝나면 보고서 상태가 자동으로 `검토 완료`로 전환.
- **대시보드** — 등록 보고서 수, 추출/승인/대기 지표 수, 유형별 분포, 최근 보고서.

## 기술 스택

- [Next.js 16](https://nextjs.org/) (App Router) · React 19 · TypeScript
- Tailwind CSS v4
- SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3))
- 인증: [jose](https://github.com/panva/jose) (JWT) + [bcryptjs](https://github.com/dcodeIO/bcrypt.js)
- PDF 텍스트 추출: [pdf-parse](https://github.com/mehmet-kozan/pdf-parse) v2 (pdfjs 기반)

## 실행 방법

```bash
npm install
npm run dev       # 개발 서버 (http://localhost:3000)
# 또는
npm run build && npm start
```

최초 실행 시 `data/` 디렉터리에 SQLite DB(`data/merbleu.db`)와
업로드 파일 저장소(`data/uploads/`)가 자동 생성됩니다.

### 기본 계정

| 아이디     | 비밀번호       | 역할  |
| ---------- | -------------- | ----- |
| `analyst`  | `changeme123`  | admin |

> 운영 환경에서는 반드시 계정을 변경하고, 세션 서명 키를 환경 변수로 지정하세요.

### 환경 변수

| 변수             | 설명                          | 기본값                    |
| ---------------- | ----------------------------- | ------------------------- |
| `SESSION_SECRET` | JWT 세션 서명 키 (운영 필수)  | 개발용 기본값 (변경 권장) |

## 데이터 모델

- `users` — 사용자 계정(아이디, 비밀번호 해시, 이름, 역할)
- `reports` — 보고서 기본 정보 + 원본 파일 메타데이터 + 상태
- `indicators` — 보고서에서 추출된 IOC(유형, 값, 문맥, 검토 상태, 검토자)

## API 개요

| 메서드   | 경로                          | 설명                       |
| -------- | ----------------------------- | -------------------------- |
| `POST`   | `/api/auth/login`             | 로그인                     |
| `POST`   | `/api/auth/logout`            | 로그아웃                   |
| `GET`    | `/api/reports`                | 보고서 목록                |
| `POST`   | `/api/reports`                | 보고서 등록(PDF·MD 업로드+추출) |
| `DELETE` | `/api/reports/:id`            | 보고서 삭제                |
| `GET`    | `/api/reports/:id/file`       | 원본 파일 열람/다운로드    |
| `POST`   | `/api/reports/:id/review`     | 지표 일괄 승인/반려        |
| `PATCH`  | `/api/indicators/:id`         | 지표 개별 승인/반려/되돌림 |

## 화면 구성

- `/login` — 로그인
- `/dashboard` — 통계 대시보드
- `/reports` — 보고서 목록
- `/reports/new` — 보고서 등록
- `/reports/:id` — 보고서 상세 + IOC 검토
