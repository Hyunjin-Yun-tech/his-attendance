# HIS 출석부 (독립 앱)

만나교회 찬양팀 HIS 출석·임사·콘티 앱. claude.ai 아티팩트와 **같은 본체(`app-src.html`)** 를 쓰고,
Claude 저장소 대신 Supabase(DB·파일·로그인)를 쓴다. GitHub Pages에 올려 폰 홈 화면에 설치(PWA)한다.

| 파일 | 역할 |
|---|---|
| `app-src.html` | 앱 본체 (클로드 아티팩트와 동일) |
| `build.py` | `app-src.html` → `docs/index.html` 생성 |
| `docs/supa.js` | Claude 기능(db·assets·downloads)을 Supabase로 대신하는 연결부 + 로그인 화면 |
| `docs/config.js` | Supabase 주소·공개 키 |
| `docs/sw.js`, `manifest.webmanifest`, 아이콘 | 설치형 웹앱(PWA) 설정 |
| `docs/migrate.html` | 처음 한 번, 기존 데이터 옮기기 |
| `supabase/schema.sql` | DB 테이블·권한·파일 저장소 설정 |

## 처음 설정

### 1. Supabase
1. supabase.com 가입 → **New project** (Region: Northeast Asia (Seoul)). DB 비밀번호는 본인만 보관.
2. **SQL Editor → New query** 에 `supabase/schema.sql` 전체를 붙여넣고 **Run**.
3. **Authentication → Users → Add user → Create new user**: 이메일 `his-team@example.com`, 비밀번호 = 팀 비밀번호, *Auto Confirm User* 체크.
   (팀 공용 계정 하나만 만든다. 이메일은 `docs/config.js` 의 `teamEmail` 과 같아야 한다. 허용 목록 등록은 schema.sql 이 이미 한다.)
4. **Authentication → Sign In / Providers**: *Allow new users to sign up* 끄기.
5. **Project Settings → API**(또는 Data API): *Project URL* 과 *anon public* 키를 `docs/config.js` 에 넣기.
   (service_role 키는 절대 넣지 않는다.)

### 2. GitHub Pages
1. 이 폴더를 GitHub 저장소로 올린다.
2. 저장소 **Settings → Pages → Branch: main / folder: /docs** → Save.
3. 1~2분 뒤 `https://<아이디>.github.io/<저장소>/` 에서 열린다.

### 3. 기존 데이터 옮기기 (한 번)
`https://<아이디>.github.io/<저장소>/migrate.html` → 팀 비밀번호로 로그인 →
`his-export.json` 과 `files` 폴더 안 파일 전부를 함께 고르고 **옮기기 시작**.

### 4. 폰에 설치
- 아이폰: Safari로 열기 → 공유 → **홈 화면에 추가**
- 안드로이드: Chrome으로 열기 → ⋮ → **앱 설치**(또는 홈 화면에 추가)

## 팀 비밀번호 바꾸기
Supabase **Authentication → Users** → 팀 계정 → 비밀번호 변경. 이미 로그인된 폰은 그대로 유지되니, 모두 끊으려면 Users에서 해당 계정의 세션을 로그아웃시킨다.

## 수정 후 배포
```
python build.py
git add -A && git commit -m "..." && git push
```
1~2분 뒤 반영된다. 사용자는 앱을 다시 열면 새 버전을 받는다(재설치 불필요).
