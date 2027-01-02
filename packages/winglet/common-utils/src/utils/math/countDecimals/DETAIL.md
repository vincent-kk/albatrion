# countDecimals contract

## Requirements

- `utils/math` 내부 전용 모듈로, 부모 엔트리 포인트에서 외부로 노출하지 않으며 형제 `gcd`와 `lcm`만 소비한다.
- 지수 표기로 직렬화되는 소수에서도 음이 아닌 정확한 십진 소수 자릿수를 반환한다.

## API Contracts

- `countDecimals(value)`는 `'' + value`에서 가수부 소수 자릿수 `fractionDigits`와 `e` 뒤의 지수 `exponent`를 분리해 `maxLite(0, fractionDigits - exponent)`를 반환한다.
- `1e-7`은 `7`, `1.5e-7`은 `8`, `1.25`는 `2`, `150`과 `1e21`처럼 양수 지수·정수는 `0`을 반환해 `Math.pow(10, n)` 스케일 인수로 직접 사용할 수 있다.
- 유한한 숫자 입력을 전제로 하며 비유한 입력에 대한 별도 가드는 두지 않는다(호출 측 `gcd`, `lcm`이 유한성을 먼저 검사한다).

## Acceptance Criteria

### countDecimals — 이 문서의 요구와 API 계약

- `utils/math` 내부 전용 모듈로, 부모 엔트리 포인트에서 외부로 노출하지 않으며 형제 `gcd`와 `lcm`만 소비한다.
- 지수 표기로 직렬화되는 소수에서도 음이 아닌 정확한 십진 소수 자릿수를 반환한다.
- `countDecimals(value)`는 `'' + value`에서 가수부 소수 자릿수 `fractionDigits`와 `e` 뒤의 지수 `exponent`를 분리해 `maxLite(0, fractionDigits - exponent)`를 반환한다.
- `1e-7`은 `7`, `1.5e-7`은 `8`, `1.25`는 `2`, `150`과 `1e21`처럼 양수 지수·정수는 `0`을 반환해 `Math.pow(10, n)` 스케일 인수로 직접 사용할 수 있다.
- 유한한 숫자 입력을 전제로 하며 비유한 입력에 대한 별도 가드는 두지 않는다(호출 측 `gcd`, `lcm`이 유한성을 먼저 검사한다).

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

소수 자릿수 파싱 규칙, 음이 아닌 반환 보장 또는 내부 소비자 경계가 바뀔 때 갱신합니다.
