# 🧾 현실영수증 (real-receipt)

> **돈과 시간을 솔직하게 계산하는 초간단 도구** — 서버 0, DB 0, 유료 API 0, 외부 CDN·폰트 0.
> 순수 HTML / CSS / JavaScript 정적 사이트라 어디에나 몇 초 만에 무료 배포할 수 있어요.

- 🚀 **배포 주소 (GitHub Pages 목표 URL):** https://yjsong9302.github.io/real-receipt/
- 📦 **GitHub 저장소:** https://github.com/yjsong9302/real-receipt

> ℹ️ 저장소 `real-receipt`가 아직 생성되지 않았다면, GitHub에서 Public 저장소를 먼저 만든 뒤 아래 3번(배포) 순서대로 push하고 Settings → Pages에서 `main` / `/`를 켜면 바로 위 주소로 서비스됩니다.

---

## 1. 사이트 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | 랜딩 페이지 — 두 도구 소개 카드, 사용 3단계, 추천 대상, FAQ |
| `receipt.html` | 🧾 2026년 내 인생 영수증 카드 생성기 (실시간 미리보기·테마 3종·항목 편집·PNG 저장·텍스트 복사·자동 저장) |
| `worktime.html` | 💸 이거 사려면 몇 시간 일해야 해? 환산기 (시급/월 실수령액 모드·현실 비교·판정 배지·짤 PNG 저장·영수증에 담기) |
| `about.html` | 사이트 소개 |
| `privacy.html` | 개인정보처리방침 (localStorage 저장 항목, AdSense 쿠키 안내) |
| `terms.html` | 이용약관 |
| `assets/style.css` | 모바일 퍼스트 스타일 (영수증·짤 카드·인쇄 스타일 포함) |
| `assets/app.js` | 공용 스크립트 — 숫자 포맷, localStorage 브리지, 토스트, 클립보드, PNG 다운로드, Canvas 유틸(줄바꿈·지그재그 종이·바코드), 영수증 Canvas 렌더러 |
| `assets/receipt.js` | 인생 영수증 페이지 로직 |
| `assets/worktime.js` | 시간 환산기 계산 로직 + 짤 카드 Canvas 렌더러 + 페이지 로직 |
| `robots.txt` | 검색 로봇 안내 + 사이트맵 주소 |
| `sitemap.xml` | 사이트맵 (6개 페이지) |
| `ads.txt` | AdSense 게시자 인증 파일 (발급 후 ID 교체) |

> 모든 내부 링크는 `./` 상대경로라 **루트 도메인**과 **GitHub Pages 하위 경로(`/real-receipt/`)** 에서 모두 동일하게 동작합니다.

### 주요 기능

- **100% 클라이언트 사이드:** 이미지 생성도 HTML5 Canvas로 브라우저 안에서만 처리, 입력 내용은 `localStorage`에만 저장.
- **영수증 카드:** 닉네임·제목·테마(클래식 크림 / 블랙 다크 / 레트로 핑크)·항목 1~12개(기본 6개, 금액 또는 점수)·한마디 메모·별점·도장. 폭 **1,080px** 고화질 PNG 저장, 카톡용 텍스트 복사.
- **시간 환산기:** 가격·물건 이름, 인기 품목 칩, 시급/월 실수령액 모드, 월 근무시간 커스텀(기본 209시간), 2026 최저시급 10,320원 프리셋. 국밥·아메리카노·최저시급 알바·월급 비율 비교, 7단계 판정 배지. **1,080 × 1,920(9:16)** PNG 저장.
- **두 도구 연결:** 환산기의 `🧾 2026 영수증에 이 항목 추가하기` → `localStorage`의 `fun-receipt.v1.pendingItem`에 담긴 뒤 `./receipt.html?from=worktime`으로 이동, 영수증 항목에 자동 추가.
- **접근성/모바일:** 모바일 하단 고정 액션 바, `aria-pressed`/`aria-live`, 키보드 포커스 링, `prefers-reduced-motion` 대응.

---

## 2. 로컬에서 미리 보기

빌드 과정이 없어요. 파일을 그대로 열어도 되지만, `localStorage`·클립보드를 정확히 테스트하려면 간단한 로컬 서버를 쓰세요.

```bash
cd sites/fun-receipt
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 열기
```

---

## 3. 무료 배포 가이드

### 방법 A. GitHub Pages (현재 배포 방식)

저장소 `real-receipt`의 `main` 브랜치 루트(`/`)에 push하면 GitHub Actions 없이 바로 정적 사이트로 배포됩니다. Settings → Pages에서 Source를 `Deploy from a branch`, Branch를 `main` / `/ (root)`로 설정하세요.

```bash
# 이 폴더(sites/fun-receipt)가 저장소 루트입니다.
git remote add origin https://github.com/yjsong9302/real-receipt.git   # 최초 1회
git add -A
git commit -m "현실영수증 사이트 업데이트"
git push -u origin main
# push 후 1~2분 내 자동 배포: https://yjsong9302.github.io/real-receipt/
```

처음부터 다시 배포해야 한다면:

1. GitHub에서 새 **Public** 저장소 `real-receipt` 생성
2. 이 폴더의 파일 전체를 `main` 브랜치에 push
3. 저장소 **Settings → Pages → Build and deployment**
   - Source: `Deploy from a branch`
   - Branch: `main` / `/ (root)` 저장
4. 1~2분 뒤 `https://yjsong9302.github.io/real-receipt/` 접속 확인

> ⚠️ 저장소 이름을 `real-receipt`가 아닌 다른 이름(예: `fun-receipt`)으로 바꾸면 `robots.txt`, `sitemap.xml`의 주소도 함께 바꿔 주세요.

### 방법 B. Cloudflare Pages (무료, 빠름)

1. Cloudflare 대시보드 → **Workers & Pages → Create → Pages → Upload assets** (또는 Git 연결)
2. 이 폴더의 파일 전체를 업로드 (빌드 명령: 없음, 출력 디렉터리: `/`)
3. 발급된 `*.pages.dev` 주소 확인 → 커스텀 도메인 연결 가능

### 방법 C. 저장소 없이 끌어다 놓기

- [Netlify Drop](https://app.netlify.com/drop) 등에 이 폴더를 통째로 드래그하면 끝. (무료 플랜에서는 주소가 바뀔 수 있음)

---

## 4. 배포 후 해야 할 일 (AdSense · 검색 노출)

### ✅ AdSense 체크리스트

1. **`ads.txt`** — AdSense 승인 후 발급받은 게시자 ID로 아래 주석을 지우고 한 줄 추가:
   ```
   google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0
   ```
   (예시 ID를 실제 `ca-pub-...`의 숫자 부분으로 교체)
2. **AdSense 스크립트 활성화** — 모든 HTML의 `<head>`에 있는 주석을 풀고 `ca-pub-XXXXXXXXXXXXXXXX`를 본인 ID로 교체:
   ```html
   <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
   ```
3. **광고 슬롯 활성화** — 각 HTML의 `.ad-slot` 요소에서
   - `data-enabled="false"` → `data-enabled="true"`
   - `data-client="ca-pub-..."`, `data-ad-slot="1234567890"`(광고 단위 ID) 채우기
   - `hidden` 속성 제거
   - `app.js`의 `FR.initAdSlots()`가 자동으로 `<ins class="adsbygoogle">`를 만들어 넣습니다.
   - 광고가 꺼져 있을 때는 슬롯이 완전히 숨겨져 레이아웃에 영향을 주지 않아요.
4. **필수 페이지** — `privacy.html`(쿠키·광고 안내 포함), `terms.html`, `about.html`, `robots.txt`, `sitemap.xml` 준비 완료.
5. AdSense 사이트 추가 시 URL: `yjsong9302.github.io/real-receipt` (또는 연결한 커스텀 도메인)
6. `[운영자 이메일을 입력하세요]` 플레이스홀더를 `about.html` · `privacy.html` · `terms.html`에서 실제 연락처로 교체하세요.

### ✅ 검색 콘솔 체크리스트

- **Google Search Console** — 속성 추가(`https://yjsong9302.github.io/real-receipt/`) → 소유권 확인 → `sitemap.xml` 제출 → URL 점검 도구로 색인 요청
- **네이버 서치어드바이저** — 사이트 등록 → 소유권 확인(HTML 파일 업로드 또는 meta 태그) → `sitemap.xml` 제출 → 웹페이지 수집 요청
- **Bing Webmaster Tools / Daum 검색** — 원하면 동일하게 등록
- **커스텀 도메인을 연결하면** `robots.txt`·`sitemap.xml`의 URL과 Search Console 속성도 새 도메인으로 업데이트하세요.

### ✅ 콘텐츠 업데이트 시 상수 위치

| 바꿀 값 | 파일 |
| --- | --- |
| 기준 날짜 `2026.12.23`, 2026 최저시급 `10,320`, 기본 월 근무시간 `209` | `assets/app.js` 상단 (`FR.RECEIPT_DATE`, `FR.MIN_WAGE_2026`, `FR.DEFAULT_MONTHLY_HOURS`) |
| 국밥·아메리카노 기준 단가, 최저시급 알바 비교, 한 줄 평 기준 | `assets/worktime.js` (`calculate`, `getVerdict`) |
| 기본 영수증 항목 프리셋 | `assets/app.js` (`FR.defaultReceipt`) |
| 연도가 바뀌면 화면 문구(2026/2027, 209시간 설명 등) | 각 HTML 및 `assets/app.js`, `assets/worktime.js` |

---

## 5. 개인정보·저장소

- 서버·DB·회원가입·로그인 없음, 외부 분석 도구/폰트/CDN 없음
- `localStorage` 키 (모두 `fun-receipt.v1.` 접두사)
  - `receipt` — 영수증 입력값
  - `worktime` — 환산기 입력값
  - `pendingItem` — 환산기 → 영수증 전달 항목 (담은 직후 삭제)
- 초기화: 영수증 페이지의 `🔄 입력 초기화` 버튼 또는 브라우저 사이트 데이터 삭제

## 6. 브라우저 지원

- 최신 Chrome, Safari(iOS 15+), Firefox, Edge, Samsung Internet
- PNG 저장은 Blob + `<a download>` 사용. 카톡·인스타 인앱 브라우저에서 다운로드가 막히면 기본 브라우저로 열거나 미리보기를 길게 눌러 저장하세요.

## 7. 라이선스 메모

사이트 디자인·코드는 운영자 소유이며, 사이트를 통해 만든 영수증·짤 이미지와 텍스트는 사용자가 자유롭게 저장·공유할 수 있습니다. (자세한 내용은 `terms.html` 제7조)
