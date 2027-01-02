# combination — 이항 계수 계산

## Purpose

팩토리얼 중간 오버플로 없이 이항 계수 `C(n, r)`을 계산한다. 작은 입력은 number 연산으로 빠르게 끝내고, `n > 51`의 큰 입력은 내부 organ `utils`의 단계별 약분 및 `BigInt` 전환 경로로 안전 정수 범위 내 정확성을 보장한다.

## Conventions

- `C(n, r) = C(n, n - r)` 대칭성으로 반복 횟수를 `min(r, n - r)`로 줄인다.
- `n <= 51`은 number 반복 곱셈·나눗셈 후 `Math.round`를 사용하고, `n > 51`은 `utils`의 `calculateLargeCombination`에 위임한다.
- 음수·비정수·`±Infinity`·`NaN` 인자는 고정 메시지 `Error`로 거부한다.

## Boundaries

### Always do

- `n > 51` 경로에서 안전 정수를 넘지 않는 중간 곱은 약분으로 유지하고, 초과 단계부터만 `BigInt`로 전환한다.
- 큰 조합 계산 helper는 내부 organ `utils`에 격리한다.

### Ask first

- `n <= 51` 분기 기준값 변경 또는 안전 정수 초과 시 `BigInt` 반환·예외 전환
- 입력 검증 오류 메시지 변경

### Never do

- `utils` organ의 `calculateLargeCombination`을 `combination` 엔트리 포인트로 노출하거나 외부에서 직접 참조하지 않는다.
- 음수·비정수 입력에 예외 대신 `0`이나 `NaN`을 반환하지 않는다.
