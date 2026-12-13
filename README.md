# 3.3% 실수령 계산기

프리랜서 용역비에서 3.3%를 떼고 실제로 받는 금액, 또는 원하는 금액을 받으려면 얼마를 청구해야 하는지를 계산하는 단일 파일 웹 계산기입니다.

- 배포 주소: https://umth77707-jpg.github.io/freelancer-33-calc/
- 저장소: https://github.com/umth77707-jpg/freelancer-33-calc
- 서버·DB·로그인·외부 CDN 없음. 모든 계산은 브라우저에서 실행되고 입력값은 브라우저 밖으로 나가지 않습니다.

## 기능

| 페이지 | 주소 | 내용 |
|---|---|---|
| 3.3% 실수령 | `/` | 프리랜서 3.3%·부가세 청구액·실수령 역산·청구서 기록·5월 환급 추정 |
| 2027 최저임금 | `/minwage/` | 시급 10,700원(2027), 10,320원(2026) 기준 주휴수당·주급·월급·연봉 환산, 월급의 최저임금 충족 확인 |
| 퇴직금 | `/severance/` | 입사일·마지막 근무일·최근 3개월 급여(상여·연차수당 3/12 반영)로 법정 퇴직금(세전) |

| 탭 | 내용 |
|---|---|
| 세전 → 실수령 | 인적용역 3.3%(소득세 3% + 지방소득세 0.3%) 원천징수 내역과 실수령액. 사업자 부가세 별도·포함 청구액도 계산 |
| 실수령 → 세전 | 받고 싶은 실수령액에서 세전 청구액 역산(원 단위 절사 공식과 일치하는 금액) |
| 청구서 기록 | 날짜·거래처·세전금액을 최대 50건까지 저장(localStorage), 연 누적 원천징수 합계 |
| 5월 환급 추정 | 단순경비율·기본공제·표준세액공제 7만 원만 반영한 참고용 추정 |

## 계산식

```
소득세 = floor(세전 × 0.03)                      # 원 단위 절사
지방소득세 = floor(소득세 × 0.1 / 10) × 10        # 10원 미만 절사
원천징수 합계 = 소득세 + 지방소득세
실수령 = 세전 − 원천징수 합계

부가세 별도: 청구액 = 공급가액 × 1.1, 원천징수 0
부가세 포함: 공급가액 = round(청구액 ÷ 1.1), 부가세 = 청구액 − 공급가액

연간 소득금액 = 세전 합계 × (1 − 경비율)
과세표준 = 소득금액 − 150만 원 × 인적공제 인원
산출세액 = 과세표준 × 누진세율 − 누진공제
결정세액 = max(0, 산출세액 − 70,000)
환급 추정 = 원천징수 합계 − (결정세액 + 결정세액 × 0.1)
```

## 로컬에서 실행

빌드 과정이 없습니다. `index.html`을 브라우저로 열면 끝입니다.

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## 테스트

계산 함수는 `index.html`의 `// ==CALC-START==` ~ `// ==CALC-END==` 블록에 있고, 테스트는 그 블록을 읽어 실행합니다(로직 사본이 따로 없어 어긋나지 않음).

```bash
node tests/calc.test.mjs
node tests/minwage.test.mjs
node tests/severance.test.mjs
```

검증 항목(3.3%): 300만→2,901,000 / 실수령 2,901,000 역산→300만 / 100만→967,000 / 33,333→32,244 / 연 3,000만·64.1%·1인→환급 455,180 / 부가세 별도 100만→110만.
검증 항목(최저임금): 2027년 주 40시간 → 주휴 85,600원·주급 513,600원·월급 2,236,300원(209시간) / 2026년 2,156,880원 / 15시간 경계 주휴 3시간 / 연장 ×1.5·×1 / 시급 미달·충족 판정.
검증 항목(퇴직금): 2025-01-01~2025-12-31 월 300만 → 365일·평균임금 97,826원·2,934,782원 / 5년+상여·연차 → 16,567,048원 / 1년 미만 제외 / 3개월 산정기간 경계.

## 수정 방법

- `index.html` 하나에 CSS와 JS가 모두 들어 있습니다. 스타일은 상단 `<style>`, 계산 로직은 `==CALC-START==` 블록, 화면 렌더링은 그 아래 IIFE에 있습니다.
- 문구·색·표를 바꿀 때는 `<style>`의 CSS 변수(`--accent` 등)와 본문 섹션을 수정하세요.
- 세율·경비율 기본값은 `annualRefund()`와 `withholding33()` 안에 있습니다.
- 광고를 넣을 때는 `<!-- 광고 자리: ... -->` 주석 위치에만 스크립트를 추가하세요. 현재는 외부 요청 0개를 유지합니다.

## 배포

GitHub Pages(main 브랜치 `/` 루트)로 배포합니다. 파일을 수정한 뒤:

```bash
git add -A
git commit -m "fix: 계산 문구 수정"
git push origin main
```

1~2분 뒤 https://umth77707-jpg.github.io/freelancer-33-calc/ 에 반영됩니다.

## 검색 등록

- Google Search Console: 속성 `https://umth77707-jpg.github.io/freelancer-33-calc/` + `sitemap.xml` 제출
- Bing Webmaster Tools: GSC 가져오기 또는 URL 직접 추가
- 소유확인 파일: `googlea357d43407d2019e.html`(GSC), `BingSiteAuth.xml`(Bing) — 지우지 마세요.
- IndexNow 키 파일: `34b275c51cd447b184ed19ad05d8f4f8.txt` (공개 키, 비밀값 아님). 새 페이지를 알릴 때:

```bash
curl -X POST https://api.indexnow.org/indexnow -H 'Content-Type: application/json' \
  -d '{"host":"umth77707-jpg.github.io","key":"34b275c51cd447b184ed19ad05d8f4f8","keyLocation":"https://umth77707-jpg.github.io/freelancer-33-calc/34b275c51cd447b184ed19ad05d8f4f8.txt","urlList":["https://umth77707-jpg.github.io/freelancer-33-calc/","https://umth77707-jpg.github.io/freelancer-33-calc/minwage/","https://umth77707-jpg.github.io/freelancer-33-calc/severance/"]}'
```

## 면책

세무 신고를 대신하지 않습니다. 정확한 세액은 홈택스·세무사 확인 필요.
