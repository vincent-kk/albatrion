# round contract

## Requirements

- 입력을 검증해 예외를 던지지 않으며, 이진 부동소수점 곱셈 오차 없이 십진 자릿수 기준으로 반올림한다.

## API Contracts

- `round(value, precision = 0)`는 `value.toString()`의 지수 부분을 직접 이동시켜 스케일링한다 — 곱셈 방식의 이진 부동소수점 오차(`1.005 * 100`류)를 피하며, 스케일링 결과가 표현 범위를 벗어나면 원래 `value`를 반환한다.
- 내부 `shiftExponent`가 기존 지수를 합산하므로 이미 지수 표기로 출력되는 값(`1e-6` 미만, `1e21` 이상)도 안전하게 스케일링된다.
- `Infinity`, `-Infinity`, `NaN` 입력은 변환 없이 `value`를 그대로 반환한다.

## Acceptance Criteria

### round-precision — 십진 지수 이동 반올림

- `round`는 `1.005`를 `1.01`로, `-1.005`를 `-1`로 반올림한다(0.5는 항상 +Infinity 방향으로 올림).
- 지수 표기로 출력되는 입력(`1e-7`, `1.2e-7`, `1.5e-7`)과 음수 `precision`(-1, -2, -3 등)을 올바르게 반올림한다.
- 스케일링이나 역스케일링이 표현 범위를 넘으면(`round(1e300, 20)`) 예외나 `NaN` 대신 원래 값을 반환한다.

## Last Updated

반올림 반사 규칙(0.5 처리), 지수 이동 방식 또는 오버플로 fallback 동작이 바뀔 때 갱신합니다.
