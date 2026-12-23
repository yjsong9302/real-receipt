# 현실영수증 (real-receipt)

> **돈과 시간을 솔직하게 정산하는 초간단 도구** — 서버 0, DB 0, 유료 API 0, 외부 CDN·폰트 0.
> 순수 HTML / CSS / JavaScript 정적 사이트입니다.

- 배포 주소: https://yjsong9302.github.io/real-receipt/
- GitHub 저장소: https://github.com/yjsong9302/real-receipt

---

## 1. 사이트 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | 2026 인생 영수증 — 한 화면 즉시 플레이(카테고리 뽑기·다시 뽑기·접이식 직접 수정·PNG 저장·텍스트 복사) |
| `receipt.html` | 이전 주소 → `index.html`로 이동(리다이렉트, 쿼리스트링 유지) |
| `worktime.html` | 이거 사려면 몇 시간 버텨야 해? — 물건·가격·월급(또는 시급) 입력 → 근무 시간·한 줄 평·3가지 지표·짤 카드 PNG·영수증에 담기 |
| `about.html` | 사이트 소개 |
| `privacy.html` | 개인정보처리방침 (localStorage 저장 항목, AdSense 쿠키 안내) |
| `terms.html` | 이용약관 |
| `assets/style.css` | 공용 스타일 (플랫 `#F4F5F7` 배경, 화이트 카드, 시스템 폰트) |
| `assets/app.js` | 공용 스크립트 — 포맷·저장소·토스트·클립보드·PNG 저장, 큐레이션 세트 12종, 영수증·짤 카드 Canvas 렌더러 |
| `assets/receipt.js` | 인생 영수증 페이지 로직 |
| `assets/worktime.js` | 팩폭 계산기 로직 |
| `robots.txt` / `sitemap.xml` | 검색 로봇·사이트맵 |
| `ads.txt` | AdSense 게시자 인증 파일 (발급 후 ID 교체) |
| `.nojekyll` | GitHub Pages Jekyll 비활성화 |

> 모든 내부 링크는 `./` 상대경로라 루트 도메인과 GitHub Pages 하위 경로(`/real-receipt/`)에서 모두 동일하게 동작합니다.

### 주요 기능

- **100% 클라이언트 사이드:** 이미지 생성도 HTML5 Canvas로 브라우저 안에서만 처리, 입력 내용은 `localStorage`(`fun-receipt.v1.*`)에만 저장.
- **인생 영수증:** 탕진 · 직장 · 배달·커피 · 현생 · 전체 랜덤 카테고리 뽑기 / `🎲 다시 뽑기` / `내 거로 직접 수정하기`(닉네임·제목·항목·한마디·도장) / 1,080px PNG 저장(대각선 워터마크 없음) / 텍스트 복사.
- **팩폭 계산기:** 물건·가격·월급(기본 250만 원, 칩: 최저·250만·350만·500만) 또는 시급 입력 → 큰 숫자(`25시간`)와 `3일 1시간`, 상황별 한 줄 평 10종, `국밥 30그릇 · 커피 67잔 · 월급의 12%` 스트립 / 1,080 × 1,350 짤 카드 PNG / `이걸 내 2026 영수증에 넣기`.
- **두 도구 연결:** 계산기의 `이걸 내 2026 영수증에 넣기 →` → `localStorage`의 `fun-receipt.v1.pendingItem`에 담긴 뒤 `./index.html?from=worktime`으로 이동, 영수증 항목 맨 위에 자동 추가.

### 큐레이션 세트

`assets/app.js`의 `FR.SETS`에 카테고리별 3세트(총 12세트, 각 6항목)가 들어 있습니다. 문구를 바꾸고 싶으면 이 배열만 고치면 됩니다.

---

## 2. 로컬에서 미리 보기

빌드 과정이 없습니다. 파일을 그대로 열어도 되고, `localStorage`·클립보드까지 테스트하려면 로컬 서버를 쓰세요.

```bash
cd sites/fun-receipt
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 열기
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

`index.html`·`worktime.html`의 `.ad-slot`은 `hidden` 상태의 자리 표시자입니다. AdSense 승인 후 `data-enabled="true"`와 `data-client`, `data-ad-slot`을 채우고 스크립트 주석을 해제하면 됩니다.
