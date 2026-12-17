# combination contract

## Requirements

- 음수·비정수·`Infinity`·`NaN` 입력에서 고정 메시지로 `Error`를 던진다.
- 최종 이항 계수가 `Number.MAX_SAFE_INTEGER` 이하인 입력에서는 중간 곱 오버플로 없이 정확한 정수를 반환한다.
- `utils` organ은 `combination` 내부 전용 구현 구획이며 외부 엔트리 포인트로 노출하지 않는다.

## API Contracts

- `combination(n, r)`는 `!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0`일 때 `'Combination is only defined for non-negative integers'`를 던진다.
- `r > n`이면 `0`, `r === 0` 또는 `r === n`이면 `1`을 반환하며, 대칭성(`C(n, r) = C(n, n - r)`)으로 반복 횟수를 줄인다.
- `n <= 51`은 number 반복 곱셈·나눗셈과 `Math.round`를 사용한다.
- `n > 51`은 내부 organ `utils/calculateLargeCombination`으로 위임해 매 단계 분자·분모를 최대공약수로 약분해 안전 정수 중간값을 유지하고, 약분한 결과도 `Number.MAX_SAFE_INTEGER`를 넘는 최초 단계부터만 `BigInt` 누산으로 전환한다. 최종 정답이 안전 정수를 넘으면 `Number(exact)` 변환에서 정밀도를 잃을 수 있다.

## Acceptance Criteria

### combination-exact-range — 약분과 BigInt 전환 정확성

- `0 <= n <= 70` 범위에서 최종 정답이 `Number.MAX_SAFE_INTEGER` 이하인 모든 `(n, r)`이 정확한 `BigInt` 이항 계수와 일치한다.
- 작은 입력(`n <= 51`)은 `BigInt` 할당 없이 number 연산만 사용한다.
- `r > n`이면 `0`, 대칭 쌍 `(n, r)`과 `(n, n - r)`은 같은 결과를 반환하며, 음수·비정수·비유한 입력은 예외를 던진다.

## Last Updated

대칭성 최적화, `n <= 51` 분기 기준, `BigInt` 전환 조건 또는 입력 예외 계약이 바뀔 때 갱신합니다.
