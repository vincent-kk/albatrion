# rateLimit contract

## Requirements

- 두 공개 래퍼(`debounce`, `throttle`) 모두 `FunctionContext`를 통해 상태를 관리하고 `helpers/type.ts`의 `ExecutionOptions`를 공유한다.
- 두 함수 모두 `signal`을 받아 예정된 실행을 취소할 수 있고, 이미 abort된 signal을 넘기면 이후 호출은 아무 효과가 없다.
- 두 함수 모두 `execute`·`clear`·`dispose` 제어 메서드를 노출한다.
- `FunctionContext`는 내부 전용 하위 fractal이며 `debounce`와 `throttle`만 소비한다. 부모 `index.ts`는 `debounce`, `DebouncedFn`, `throttle`, `ThrottledFn`만 이름으로 재수출한다.

## API Contracts

- `ExecutionOptions`(`helpers/type.ts`)는 `signal`, `leading`, `trailing`을 선택 필드로 정의하며 두 래퍼가 공유한다.
- 두 반환 래퍼의 `dispose()`는 `clear()`와 동일하게 예정된 실행을 취소하고, 추가로 공유 `signal`에 등록한 abort 리스너를 제거한다.
- `debounce`·`throttle`·`FunctionContext`의 개별 타이밍, 재진입, 장기 지연 분할 계약은 각 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### ratelimit-dispose — dispose를 통한 리스너 해제

- `debounce`·`throttle` 각 wrapper의 `dispose()`는 공유 `signal`의 abort 리스너를 정확히 한 번씩 제거한다.
- `dispose()`는 예정된 실행을 `clear()`와 동일하게 취소한다.

## Last Updated

공유 `ExecutionOptions`, `dispose` 리스너 해제 규칙, 또는 재수출 표면이 바뀔 때 갱신합니다.