# 심화 리포트 결제 연동 메모 (Polar Checkout Link + License Key)

이상형 도감(`ceptall/ideal-type`)의 유료 레이어는 타로·사주·MBTI와 **같은 방식**으로 동작합니다.
사이트는 `assets/pro-config.js` 한 파일만 고치면 됩니다.

## 1. 지금 채워져 있는 값

| 항목 | 값 |
| --- | --- |
| Organization ID | `8ddc3e9e-f7ed-4f91-b6eb-e15a7196560c` |
| 고객 포털 | `https://polar.sh/ceptall/portal` |
| License Key Benefit | `45149bf1-004f-482f-b377-ae7e8ba236c5` (공용 패스 `CEPTALL-…`) |
| Checkout Link | **비어 있음** (아래 2번에서 결정) |
| 상품명(화면 표시) | `이상형 심화 리포트` / 가격 `$2.99` |

`organizationId` 와 `portalUrl` 만으로도 **이용권 코드 검증은 이미 동작**합니다.

## 2. Checkout Link — 둘 중 하나를 고르세요

### (A) 공용 ceptall 패스 하나로 모든 앱 열기

```js
checkoutUrl: "https://buy.polar.sh/polar_cl_5eUEYyLA5s7vToBhci5fS96NbLj3GmN31aJl33o71BK",
```

- 타로·사주에서 쓰는 링크 그대로입니다. 결제 1건으로 타로·사주·MBTI·이상형 심화가 모두 열립니다.
- 그 링크의 **Success URL 이 타로 페이지**로 되어 있어, 결제 후 타로 페이지로 돌아옵니다.
  Polar 대시보드에서 Success URL 을 아래처럼 바꾸거나,
  `https://ceptall.github.io/ideal-type/?checkout_id={CHECKOUT_ID}`
  링크를 하나 더 만드는 편이 좋습니다.

### (B) 이상형 전용 상품

- Catalog → Products 에서 `이상형 심화 리포트` ($2.99 one-time) + License Key Benefit(prefix 예: `IDEAL`) 생성
- Checkout Link 를 새로 만들어 `checkoutUrl` 에 넣고, `benefitId` 도 새 Benefit ID 로 교체

> `checkoutUrl` 이 비어 있는 동안 사이트는 결제 버튼을 **"Polar 연동 준비 중"** 으로 표시하고,
> 이용권 코드 입력과 `?preview=pro` 검수만 안내합니다. 코드 검증·잠금 해제는 그대로 동작합니다.

## 3. 잠금 해제 기록 (storageKey)

`storageKey: "ceptall_pro_purchase_v1"` — 타로·사주·MBTI와 **같은 키**입니다(공용 패스).
앱마다 따로 열리게 하려면 `ceptall_pro_ideal_v1` 처럼 바꾸세요.

## 4. 운영자 검수

| 방법 | 동작 |
| --- | --- |
| `https://ceptall.github.io/ideal-type/?preview=pro` | 결제 없이 심화 리포트가 열림 (예시 유형 `poet` · 유형 기본 축으로 자동 생성) |
| `?preview=pro&type=sunny` | 특정 유형의 심화 리포트 (`type` 은 `sunny`·`bear`·`cat`·`fox`·`poet`·`penguin`·`eagle`·`rabbit`·`dolphin`·`candle`·`lion`·`mood`) |
| 잠금 카드의 미리보기 버튼 | **없음** — 무료 우회를 막기 위해 일반 방문자용 '심화 미리보기 체험' 버튼을 제거함 (검수는 `?preview=pro`) |
| 잠금 해제 초기화 | 콘솔에서 `localStorage.removeItem('ceptall_pro_purchase_v1')` |

## 5. 기간제(30일) 이용권과 캐시 버스터

- Polar License Key Benefit 만료를 **30 days after grant** 로 설정했습니다. 앱은 `expiresAt`이 지나면 로드 시 잠금으로 돌아가고, 로드할 때마다 Polar API로 `status`를 확인합니다.
- 파일을 고치면 `index.html` 의 `?v=` 값을 함께 올리세요 (현재 `v=5`).

## 6. 남은 확인 사항

- Polar 조직이 아직 **test mode** 라 실제 카드 결제는 승인되지 않습니다(타로·사주와 동일).
- Success URL 을 이상형 페이지로 지정하지 않으면 결제 후 타로 페이지가 열립니다(2-A 참고).
