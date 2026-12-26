# fibonacci contract

## Requirements

- 음수·비정수·`Infinity`·`NaN` 입력에서 고정 메시지로 `Error`를 던지며 실패 입력은 캐시하지 않는다.
- `O(n)` 반복 루프와 모듈 스코프 `Map` 캐시로 동일 인자 재호출 시 저장된 결과를 반환한다.

## API Contracts

- `fibonacci(number)`는 `!Number.isInteger(number) || number < 0`일 때 `'Fibonacci is only defined for non-negative integers'`를 던진다.
- `0`은 `0`, `1`은 `1`을 반환하며, `number >= 2`는 반복 계산 결과를 `cache.set(number, right)`로 저장해 프로세스 수명 동안 유지한다.

## Acceptance Criteria

### fibonacci-memoization — 메모이제이션과 도메인 검증

- 모듈 스코프 `Map` 캐시를 두어 동일 인자를 다시 호출해도 같은 값을 반환한다.
- 음수·소수·`±Infinity`·`NaN`은 모두 고정 예외를 던진다.

## Last Updated

반복 계산 방식, `Map` 캐시 범위 또는 입력 예외 계약이 바뀔 때 갱신합니다.
