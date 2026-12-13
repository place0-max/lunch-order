# 급식 순서 안내 웹페이지

- **안내 화면** (`/`): 이번 주 급식 순서, 담임 안내 문구 복사, 부착용 A4 가로 인쇄.
- **관리 화면** (`/admin.html`): 관리자 비밀번호로 들어가서 방학, 행사일, 공지, 기본 설정을 바꾸고 저장해요. 저장하면 안내 화면에 바로 반영되고, 다시 배포할 필요가 없어요.
- 매주 순서는 날짜로 자동 계산돼요 (3월 첫 주에 각 학년 1반부터 시작, 매주 한 칸씩 뒤로, 방학 주는 멈춤).
- 설정은 Netlify에 저장돼요 (Netlify Blobs). Claude 계정과는 상관없이 동작해요.

## 처음 한 번만 하는 설정 (Netlify)

1. **Netlify에 저장소 연결**: Add new project → Import an existing project → GitHub → `lunch-order` → 설정은 그대로 두고 Deploy.
2. **관리자 비밀번호 정하기**: Site configuration → **Environment variables** → Add a variable
   - Key: `ADMIN_PASSWORD`
   - Value: 원하는 비밀번호
   - 저장한 뒤 **Deploys → Trigger deploy → Deploy site**를 한 번 눌러야 적용돼요.
3. 사이트 주소 뒤에 `/admin.html`을 붙여 들어가 비밀번호를 넣고, 방학 날짜 등을 확인한 다음 **저장하기**를 눌러요.

비밀번호를 바꾸고 싶을 때는 2번에서 값만 바꾸고 다시 Trigger deploy를 하면 돼요.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.html`, `app.js` | 안내 화면 |
| `admin.html`, `admin.js` | 관리 화면 |
| `core.js` | 순서 계산 (두 화면이 같이 씀) |
| `config.js` | 처음 기본값. 관리 화면에서 한 번 저장하면 저장된 값이 우선해요 |
| `netlify/functions/settings.mjs` | 설정 저장/읽기 (`/api/settings`), 비밀번호 확인 |
