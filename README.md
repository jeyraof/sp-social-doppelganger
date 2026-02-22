# sp-social-doppelganger

X, Truth Social, Bluesky 글을 가져와 "증권플러스" 계정으로 적재하기 위한 인터페이스 중심 프로젝트입니다.

## 핵심 원칙

- 소셜 1계정당 증권플러스 1계정(1:1 매핑) 강제
- 민감정보 토큰은 설정 파일이 아닌 환경변수로만 관리
- 수집 전략은 `public_proxy -> official_api` fallback 체인
- 상태(cursor/dedupe)는 `data/state`에 파일로 영속 저장

## 시작하기

1. Node 버전 활성화(mise)

```bash
mise install
mise current node
```

`mise current node`가 `24.11.1`로 나오면 정상입니다.

2. 의존성 설치

```bash
npm install
```

3. 환경변수 파일 생성

```bash
cp .env.example .env
```

4. 계정 매핑 수정

- `config/accounts.yaml`

5. 개발 실행

```bash
node --env-file=.env --import=tsx src/index.ts
```

또는

```bash
npm run dev
```

## 설정 파일

`config/accounts.yaml` 예시:

```yaml
mappings:
  - source:
      platform: x
      handle: elonmusk
      enabled: true
      providers: [public_proxy, official_api]
    target:
      spAccountId: sp_elon
      credentialRef: SP_ELON
```

- `providers` 순서대로 시도합니다.
- 앞선 provider가 실패하면 다음 provider로 자동 fallback 됩니다.
- 각 provider 내부에서도 endpoint 후보를 순차 시도합니다.

## 민감정보 관리

- `credentialRef`가 `SP_ELON`이면 아래 키를 찾습니다.
  - `SP_ELON_ACCESS_TOKEN`
  - `SP_ELON_REFRESH_TOKEN`
- `.env`는 Git에 포함하지 않습니다.

## Provider 환경변수

- X
  - `X_PUBLIC_PROXY_RSS_BASE_URLS` (쉼표 구분 후보 URL)
  - `X_PUBLIC_PROXY_RSS_BASE_URL` (단일 URL, 목록 미설정 시)
  - `X_API_BASE_URL` (기본: `https://api.x.com/2`)
  - `X_API_BEARER_TOKEN` (official_api 사용 시 필요)
- Truth Social
  - `TRUTHSOCIAL_PUBLIC_PROXY_RSS_URLS` (쉼표 구분 RSS URL 목록)
  - `TRUTHSOCIAL_PUBLIC_PROXY_RSS_URL` (단일 RSS URL)
  - `TRUTHSOCIAL_PUBLIC_PROXY_RSS_URL_TEMPLATE` (`{handle}` 치환 템플릿)
  - `TRUTHSOCIAL_PUBLIC_PROXY_BASE_URL` (`/@{handle}.rss` 패턴용)
  - 미설정 시 `@realdonaldtrump`는 기본 `https://trumpstruth.org/feed` 사용
  - `TRUTHSOCIAL_API_BASE_URLS` (쉼표 구분 API base URL 목록)
  - `TRUTHSOCIAL_API_BASE_URL` (기본: `https://truthsocial.com`)
  - `TRUTHSOCIAL_API_TOKEN` (선택)
- Bluesky
  - `BLUESKY_PUBLIC_API_BASE_URLS` (쉼표 구분 후보 URL)
  - `BLUESKY_PUBLIC_API_BASE_URL` (기본: `https://public.api.bsky.app/xrpc`)
  - `BLUESKY_OFFICIAL_API_BASE_URL` (기본: `https://bsky.social/xrpc`)
  - `BLUESKY_IDENTIFIER`, `BLUESKY_APP_PASSWORD` (official_api 사용 시 필요)
- 공통
  - `SYNC_MAX_POSTS_PER_RUN` (기본: `20`)

## 현재 구현 범위

- 설정 스키마 및 1:1 매핑 검증
- Provider Router(fallback)
- X/Truth/Bluesky provider 실제 수집기(public_proxy, official_api)
- 증권플러스 Publisher 스텁
- dedupe/cursor 파일 영속 저장(`data/state/*.json`)

증권플러스 게시 API 호출은 다음 단계에서 `SecuritiesPlusPublisher`에 연결하면 됩니다.
