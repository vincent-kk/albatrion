# lcm contract

## Requirements

- 유한하지 않은 입력에 무한 루프 없이 `NaN`을 반환하며, `gcd`의 결과를 바탕으로 소수 결과의 반올림 자릿수를 결정한다.
- 형제 모듈(`abs`, `gcd`, `maxLite`)과 내부 모듈(`countDecimals`, `constant`)을 각 진입점으로만 참조한다.

## API Contracts

- `lcm(left, right)`는 `!Number.isFinite(left) || !Number.isFinite(right)`이면 `NaN`, `left === 0 || right === 0`이면 `0`을 반환하며 부호와 무관하게 절대값 기준으로 계산한다.
- `abs(left * right) / gcd(left, right)`를 계산하므로 `gcd`가 스케일링 오버플로 등으로 `NaN`을 반환하면 `NaN`이 전파된다.
- 결과가 정수가 아니면 `maxLite(countDecimals(left), countDecimals(right))`로 구한 `maxDecimals`에 대해 `maxDecimals >= MAX_FRACTION_DIGITS`(100)일 때 `toFixed`를 건너뛰고, 그 미만에서는 `parseFloat(result.toFixed(maxDecimals + 1))`로 반올림한다.

## Acceptance Criteria

### lcm-precision — 소수 정밀도와 경계 처리

- `1e-7`처럼 지수 표기로 출력되는 소수 입력에서도 올바른 결과를 낸다(`lcm(1e-7, 2e-7)` → `2e-7`).
- `lcm(a, 0)`은 `0`이며 부호와 무관하게 절대값 기준으로 계산한다.
- 원본 입력이 유한하지 않으면 무한 루프 없이 `NaN`을 반환한다.

## Last Updated

최소공배수 계산 식, 소수 반올림 자릿수(`maxDecimals + 1`) 또는 `MAX_FRACTION_DIGITS` 가드 조건이 바뀔 때 갱신합니다.
