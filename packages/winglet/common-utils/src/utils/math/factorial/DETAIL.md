# factorial contract

## Requirements

- 음수·비정수·`Infinity`·`NaN` 입력에서 고정 메시지로 `Error`를 던지며 실패 결과는 캐시하지 않는다.
- 모듈 스코프 `Map` 캐시는 프로세스 수명 동안 유지되며 어떤 작은 `n`을 먼저 호출했는지와 무관하게 동일한 결과를 보장한다.

## API Contracts

- `factorial(n)`은 `!Number.isInteger(n) || n < 0`일 때 `'Factorial is only defined for non-negative integers'`를 던진다.
- `0`과 `1`은 `1`을, `n > 170`은 `Infinity`를 반환한다.
- `highestCachedInput + 1`부터 `n`까지 오름차순으로 중간 곱을 `Map`에 적재하므로 `n = 20..170` 전 구간에서 캐시 이력에 따른 부동소수점 결과 차이가 없다.

## Acceptance Criteria

### factorial-cache-determinism — 캐시 이력 독립성과 메모이제이션

- `factorial`은 작은 인자부터 오름차순으로 같은 곱셈 순서를 사용하여 캐시 이력과 무관한 결과를 반환한다.
- 모듈 스코프 `Map` 캐시를 두어 동일 인자를 다시 호출해도 같은 값을 반환한다.
- 음수·소수·`±Infinity`·`NaN`은 모두 고정 예외를 던진다.

## Last Updated

캐시 수명·채움 순서, `n > 170` 오버플로 한계 또는 입력 예외 계약이 바뀔 때 갱신합니다.
