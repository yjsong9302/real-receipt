# 팩폭계산기 · 현실영수증 (real-receipt)

> **이거 사려면 몇 시간 버텨야 해?** — 물건 가격과 월급만 넣으면 내 노동 시간으로 되돌려 주는 초간단 팩폭 계산기.
> 서버 0, DB 0, 유료 API 0, 외부 CDN·폰트 0. 순수 HTML / CSS / JavaScript 정적 사이트입니다.

- 배포 주소: https://yjsong9302.github.io/real-receipt/
- GitHub 저장소: https://github.com/yjsong9302/real-receipt

---

## 1. 사이트 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | **팩폭 계산기 (메인)** — 빠른 아이템 칩, 물건·가격·월급(또는 시급) 입력, 공유 카드 미리보기, 멘트 바꾸기, 화이트·블랙·핑크 3가지 테마, 1,080×1,350 PNG 저장, 공유 링크 복사, 텍스트 복사 |
| `receipt.html` | 2026 인생 영수증 — 한 화면 즉시 플레이(카테고리 뽑기·다시 뽑기·접이식 직접 수정·PNG 저장·텍스트 복사). 메인 하단 푸터에서만 조용히 연결 |
| `worktime.html` | 이전 주소 → `index.html`로 이동(리다이렉트, 쿼리스트링 유지) |
| `about.html` | 사이트 소개 |
| `privacy.html` | 개인정보처리방침 (localStorage 저장 항목, 공유 링크 쿼리 파라미터, AdSense 쿠키 안내) |
| `terms.html` | 이용약관 |
| `assets/style.css` | 공용 스타일 (매트 `#F5F5F7` 배경, 화이트 24px 라운드 카드, 시스템 폰트, 카드 테마 토큰) |
| `assets/app.js` | 공용 스크립트 — 포맷·저장소·토스트·클립보드·PNG 저장, 큐레이션 세트 12종, 영수증·팩폭 카드 Canvas 렌더러 |
| `assets/receipt.js` | 인생 영수증 페이지 로직 |
| `assets/worktime.js` | 팩폭 계산기 페이지 로직 |
| `robots.txt` / `sitemap.xml` | 검색 로봇·사이트맵 |
| `ads.txt` | AdSense 게시자 인증 파일 (발급 후 ID 교체) |
| `.nojekyll` | GitHub Pages Jekyll 비활성화 |

> 모든 내부 링크는 `./` 상대경로라 루트 도메인과 GitHub Pages 하위 경로(`/real-receipt/`)에서 모두 동일하게 동작합니다.

### 주요 기능

- **100% 클라이언트 사이드:** 이미지 생성도 HTML5 Canvas로 브라우저 안에서만 처리, 입력 내용은 `localStorage`(`fun-receipt.v1.*`)에만 저장.
- **팩폭 계산기 (메인):**
  - 빠른 아이템 칩 `치킨`(25,000) · `에어팟`(300,000) · `아이패드`(649,000) · `일본여행`(1,200,000) · `명품백`(3,500,000) · `야근수당`(150,000) 원터치 입력
  - 물건 이름 · 가격 · 내 월급(`최저`·`250만`·`350만`·`500만` 칩 + `시급 전환`) 입력 → 큰 숫자(`25시간`)와 `하루 8시간 기준 · 3일 1시간`
  - 근무 시간 구간별 멘트 10구간 × 4종(총 40종), `↻ 멘트 바꾸기`로 순환
  - `국밥 30그릇` · `커피 67잔` · `월급의 12%` 3지표 스트립
  - 카드 테마 3종: 화이트 미니멀(기본) · 시크 블랙 · 핑크 카드 — 미리보기와 PNG에 즉시 반영
  - `이미지 저장`: 1,080 × 1,350 PNG (워터마크 없음, 하단에 작은 `yjsong9302.github.io/real-receipt`)
  - `공유 링크 복사`: `?item=...&price=...&mode=salary|hourly&pay=...&theme=white|black|pink` 쿼리 파라미터로 같은 계산을 바로 열기. 모바일에서는 Web Share(`navigator.share`) 지원
  - `텍스트 복사`: 카카오톡에 붙여넣기 좋은 짧은 한 줄 요약 + 공유 링크
- **2026 인생 영수증 (`receipt.html`):** 탕진 · 직장 · 배달·커피 · 현생 · 전체 랜덤 카테고리 뽑기 / `🎲 다시 뽑기` / `내 거로 직접 수정하기`(닉네임·제목·항목·한마디·도장) / 1,080px PNG 저장(대각선 워터마크 없음) / 텍스트 복사.
- **카드 테마 토큰:** 페이지 CSS(`body[data-theme]`)와 Canvas 렌더러(`FR.WT_THEMES`)의 색상이 같은 값으로 맞춰져 있어 미리보기와 저장 이미지가 일치합니다.

### 큐레이션 세트

`assets/app.js`의 `FR.SETS`에 카테고리별 3세트(총 12세트, 각 6항목)가 들어 있습니다. 문구를 바꾸고 싶으면 이 배열만 고치면 됩니다.

---

## 2. 로컬에서 미리 보기

빌드 과정이 없습니다. 파일을 그대로 열어도 되고, `localStorage`·클립보드·공유 링크까지 테스트하려면 로컬 서버를 쓰세요.

```bash
cd sites/fun-receipt
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 열기
# 예: http://localhost:8080/?item=에어팟&price=300000&mode=salary&pay=2500000&theme=black
```

---

## 3. 배포 (GitHub Pages)

`main` 브랜치 루트(/)에 push하면 GitHub Pages가 바로 정적 사이트로 배포합니다. (Settings → Pages: Deploy from a branch, `main` / `/ (root)`)

```bash
cd sites/fun-receipt
git add -A
git commit -m "..."
git push origin main
```

배포 확인: `https://yjsong9302.github.io/real-receipt/`

---

## 4. 광고(AdSense) 자리

`index.html`(`data-placement="worktime-below"`)·`receipt.html`(`data-placement="home-mid"`)의 `.ad-slot`은 `hidden` 상태의 자리 표시자입니다. AdSense 승인 후 `data-enabled="true"`와 `data-client`, `data-ad-slot`을 채우고 스크립트 주석을 해제하면 됩니다.
