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
3. 같은 창에서 로그인할 사람 이메일 등록:
   `insert into public.allowed (email) values ('팀장메일'), ('부팀장메일');`
4. **Authentication → Users → Add user → Create new user**: 이메일·비밀번호 입력, *Auto Confirm User* 체크. 사람마다 한 번씩.
5. **Authentication → Sign In / Providers**: *Allow new users to sign up* 끄기.
6. **Project Settings → API**(또는 Data API): *Project URL* 과 *anon public* 키를 `docs/config.js` 에 넣기.
   (service_role 키는 절대 넣지 않는다.)

### 2. GitHub Pages
1. 이 폴더를 GitHub 저장소로 올린다.
2. 저장소 **Settings → Pages → Branch: main / folder: /docs** → Save.
3. 1~2분 뒤 `https://<아이디>.github.io/<저장소>/` 에서 열린다.

### 3. 기존 데이터 옮기기 (한 번)
`https://<아이디>.github.io/<저장소>/migrate.html` → 로그인 →
`his-export.json` 과 `files` 폴더 안 파일 전부를 함께 고르고 **옮기기 시작**.

### 4. 폰에 설치
- 아이폰: Safari로 열기 → 공유 → **홈 화면에 추가**
- 안드로이드: Chrome으로 열기 → ⋮ → **앱 설치**(또는 홈 화면에 추가)

## 수정 후 배포
```
python build.py
git add -A && git commit -m "..." && git push
```
1~2분 뒤 반영된다. 사용자는 앱을 다시 열면 새 버전을 받는다(재설치 불필요).
