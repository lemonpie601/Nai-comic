# 콘티 → 만화 페이지 (nai-comic)

한국어 콘티(대본)를 LLM으로 페이지/컷으로 나누고, NovelAI로 컷 이미지를 한 장씩 생성한 뒤, 컷 배치·말풍선·효과음·캡션을 얹어 JPG/ZIP으로 내보내는 개인용 정적 웹앱입니다. 빌드 과정이 없습니다.

## 파일 구성

```
index.html
app.js
style.css
functions/api/nai.js   # Cloudflare Pages Function (NovelAI 프록시)
README.md
```

외부 라이브러리(JSZip, mammoth.js, Noto Sans KR)는 cdnjs / jsDelivr에서 불러옵니다.

## Cloudflare Pages 배포

방법 1. 대시보드에서 업로드
1. Cloudflare 대시보드의 Workers & Pages에서 Pages 프로젝트를 만들고 "Direct Upload"를 고릅니다.
2. 이 폴더(`index.html`, `app.js`, `style.css`, `functions/`, `README.md`)를 폴더 구조 그대로 드래그 앤 드롭합니다. `functions/api/nai.js` 경로가 유지되어야 `/api/nai`가 동작합니다.
   (ZIP을 풀어 폴더째 올리세요. Functions는 대시보드 업로드에서 `functions` 폴더가 포함되어야 인식됩니다.)

방법 2. Wrangler CLI
```
npx wrangler pages deploy . --project-name nai-comic
```

로컬 확인: `npx wrangler pages dev .` (프록시까지 동작) 또는 아무 정적 서버(프록시는 동작하지 않으므로 "직접 호출" 모드 사용).

## 사용 순서

1. 설정: NovelAI 키, LLM 제공자/키/모델, 스타일·네거티브 프롬프트, 캐릭터 프리셋을 입력합니다.
2. 대본을 붙여넣거나 .txt / .docx를 올리고 "컷 나누기".
3. 콘티 카드에서 프롬프트·대사·효과음·캡션을 고친 뒤 "이미지 생성". 요청 사이에 2~10초 무작위 대기가 들어갑니다. 컷별 "다시 뽑기"도 가능합니다.
4. 페이지 구성에서 말풍선/효과음/캡션을 끌어 위치를 잡고, 크롭 위치를 조절합니다.
5. 폴더 이름을 정하고 "ZIP 다운로드" (`폴더/p01.jpg`, `p02.jpg` ...) 또는 페이지별 JPG 저장.

"데모 모드"는 샘플 콘티를 채우고 회색 자리표시 이미지를 쓰므로 API 키 없이 구성/내보내기를 시험할 수 있습니다.

## 보안 주의

- API 키와 설정은 이 브라우저의 localStorage에만 저장됩니다. 같은 브라우저를 쓰는 다른 사람은 개발자 도구로 키를 읽을 수 있습니다. 공용 기기에서는 사용 후 설정의 "모두 지우기"를 누르세요.
- LLM 호출(Anthropic, OpenAI, Gemini 등)은 브라우저에서 해당 서비스로 직접 나가며, 키가 이 브라우저에서 바로 사용됩니다. Anthropic은 `anthropic-dangerous-direct-browser-access` 헤더를 사용합니다.
- NovelAI 프록시(`/api/nai`)는 전송 중인 키를 볼 수 있지만 저장하거나 로그에 남기지 않습니다. 직접 호출 모드는 프록시를 거치지 않지만 NovelAI의 CORS 정책 때문에 브라우저에서 막힐 수 있습니다.
- 생성된 이미지는 IndexedDB, 콘티/위치는 localStorage에 저장됩니다(새로고침해도 유지). 프로젝트 데이터는 서버로 전송되지 않습니다.
- 배포 주소를 아는 사람이 `/api/nai`를 호출할 수는 있지만, 요청에 본인의 NovelAI 키가 있어야 동작합니다.

## 알려진 위험과 한계

- NovelAI가 Cloudflare Worker IP에서 오는 요청을 차단할 수 있습니다 (Cloudflare 오류 1010 / 403). 이 경우 앱에서 해결할 방법은 없습니다. 이 앱은 User-Agent, Origin, Referer 등을 위조하는 헤더 조작을 하지 않습니다. 직접 호출 모드가 CORS로 막히면 이 위험을 피할 수 없으니 NovelAI 쪽 정책을 확인하세요.
- 컷 크기는 레이아웃 칸의 비율에서 64 배수로 맞추고 가로x세로 ≤ 1,048,576 픽셀(Opus 무료 한도)로 제한합니다.
- 브라우저 저장소 용량 한도(localStorage 약 5MB, IndexedDB는 브라우저별)에 의존합니다.
- 웹폰트(Noto Sans KR)를 불러오지 못하면 시스템 폰트로 대체되어 JPG 글꼴이 달라질 수 있습니다.

## 백업

설정과 작업은 브라우저 저장소(localStorage, IndexedDB)에 있어서 브라우저 데이터를 지우거나 시크릿 창을 쓰면 사라집니다.
설정 → 백업에서 **설정 백업** 또는 **작업 백업(이미지 포함)** 으로 JSON 파일을 저장하고, **백업 불러오기**로 되살리세요.
"백업에 API 키 포함"을 켠 파일은 키가 평문으로 들어 있으니 남에게 보내지 마세요. 키 없이 백업한 파일을 불러오면 지금 브라우저에 있던 키는 그대로 유지됩니다.

## 클라우드 동기화 설정 (키가 지워지지 않게)

설정 → 클라우드 동기화에서 아이디와 비밀번호로 설정(API 키, 프롬프트, 캐릭터)을 서버에 보관할 수 있습니다.

- 암호화는 브라우저에서 합니다(PBKDF2 31만 회 + AES-GCM). 서버(KV)에는 암호문과 인증 토큰의 해시만 저장됩니다.
- 비밀번호를 잊으면 누구도 복구할 수 없습니다. 비밀번호는 이 브라우저에도 저장되지 않습니다.
- 이미 쓰이는 아이디는 다른 비밀번호로 덮어쓸 수 없습니다.
- 작업(콘티, 이미지)은 동기화하지 않습니다. 작업은 "작업 백업" 파일로 옮기세요.

**Cloudflare에서 한 번만 해 둘 것**

1. 대시보드 → Storage & Databases → KV → Create namespace (이름 예: `nai-comic-vault`).
2. Workers & Pages → 이 Pages 프로젝트 → Settings → Bindings → Add → KV namespace.
   변수 이름 `VAULT`, 방금 만든 namespace 선택 → 저장.
3. Deployments에서 최신 배포를 다시 배포(Retry deployment)해야 바인딩이 적용됩니다.

연결하지 않으면 동기화 버튼을 눌렀을 때 "서버에 KV(VAULT)가 연결되지 않았습니다"라고 나옵니다.

**한계:** 비밀번호를 여러 번 틀리는 시도를 막는 횟수 제한은 없습니다. 짧거나 흔한 비밀번호는 쓰지 마세요.
