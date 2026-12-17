# gcd contract

## Requirements

- 유한하지 않은 입력과 소수 스케일링 오버플로에서 무한 루프 없이 `NaN`을 반환한다.
- 소수 입력은 내부 자식 모듈 `countDecimals`로 구한 자릿수만큼 정수로 스케일링한 뒤 계산해 되돌리며, `constant`의 `MAX_FRACTION_DIGITS` 상한을 준수한다.

## API Contracts

- `gcd(left, right)`는 `!Number.isFinite(left) || !Number.isFinite(right)`이면 즉시 `NaN`을 반환한다.
- `gcd(0, 0)`은 `0`, 한쪽이 `0`이면 다른 쪽의 절대값(`abs`)을 반환하며 항상 부호와 무관한 음이 아닌 값을 낸다.
- 둘 다 정수면 유클리드 알고리즘으로 바로 계산하고, 소수가 섞이면 `maxLite(countDecimals(left), countDecimals(right))`로 구한 `10^maxDecimals`를 곱하고 `Math.round`로 스케일링한다.
- `scaledLeft` 또는 `scaledRight`가 유한하지 않으면(`Infinity` 오버플로 등) `NaN`을 반환한다.
- `maxDecimals > MAX_FRACTION_DIGITS`(100)이면 `toFixed`가 `RangeError`를 던지지 않도록 마지막 반올림을 건너뛰고 원 나눗셈 결과를 반환한다.

## Acceptance Criteria

### gcd-precision — 정밀도 스케일링과 안전 경계

- 두 입력이 모두 정수면 유클리드 알고리즘으로 바로 계산하고, 소수가 섞이면 최대 소수 자릿수만큼 10의 거듭제곱으로 스케일링한 뒤 계산해 되돌린다.
- `1e-7`처럼 지수 표기로 출력되는 소수 입력에서도 올바른 결과를 낸다(`gcd(1e-7, 2e-7)` → `1e-7`).
- 스케일링이 오버플로하거나(`gcd(1e308, 1.5)`, `gcd(5e-324, 1e-323)`) 원본 입력이 유한하지 않으면 무한 루프 없이 `NaN`을 반환한다.
- 소수 자릿수가 `MAX_FRACTION_DIGITS`(100)를 넘어도(`gcd(1e-300, 2e-300)`) 예외 없이 계산한다.
- `gcd(0, 0)`은 `0`, 한쪽이 `0`이면 다른 쪽의 절대값을 반환하며 부호와 무관하게 절대값 기준으로 계산한다.

## Last Updated

소수 스케일링 방식, `MAX_FRACTION_DIGITS` 반올림 가드 또는 비유한·오버플로 반환 정책이 바뀔 때 갱신합니다.
