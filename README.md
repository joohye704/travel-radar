# Travel Radar

공식 여행 뉴스·공지·축제를 수집해 Topic으로 묶는 Next.js 앱입니다.

## 환경변수

`.env.example`을 `.env.local`로 복사하고 Supabase 프로젝트 값을 입력합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
CWA_API_KEY=
```

Partners Studio의 publishable key는 브라우저 읽기에만 사용합니다. `SUPABASE_SECRET_KEY`와 CWA OpenData에서 발급한 `CWA_API_KEY`는 서버와 Worker에서만 사용하고 Git에 추가하지 않습니다. CWA 키가 없으면 CWA 태풍 Source만 실패 상태를 유지합니다.

## Supabase

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push --include-seed
```

위 명령은 `supabase/migrations/`의 3개 migration을 순서대로 적용하고 `supabase/seed.sql`의 15개 Source를 등록합니다.

## 로컬 실행과 검증

```bash
npm run dev
npm run build
npm run lint
npm test
```

`/sources`의 `지금 확인` 버튼으로 Source 하나를 수집해 `travel_radar_items` 저장과 `travel_topics` 생성을 확인할 수 있습니다.

## Cloudflare Worker Cron

Worker는 15분마다 실행되고 DB의 `check_interval`과 `last_checked_at`을 비교해 15/30/60분 주기의 due Source만 수집합니다.

필수 Worker secret:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY`
- `CWA_API_KEY`

```bash
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SECRET_KEY
npx wrangler secret put CWA_API_KEY
npm run worker:check
npm run worker:dev
npm run worker:deploy
```

배포 후 Cloudflare 대시보드에서 Cron Trigger가 `*/15 * * * *`인지 확인합니다. 30분 및 60분 Source는 매 실행마다 due 여부를 계산해 해당 시점에만 수집됩니다.

## Vercel 배포

Vercel 프로젝트의 Root Directory를 저장소 루트로 설정하고 Production 환경에 다음 값을 등록합니다.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `CWA_API_KEY`

```bash
npm ci
npm run build
npx vercel --prod
```

Git 연동 배포를 사용하면 같은 환경변수를 등록한 뒤 production branch를 배포합니다. 배포 전에 `npm run lint`, `npm test`, `npm run worker:check`까지 통과해야 합니다.
