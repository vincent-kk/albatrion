# FunctionContext contract

## Requirements

- 지연 실행 대상 함수의 `this` 컨텍스트(`self`), 인자(`args`), 타이머 핸들(`__timer__`)을 단일 인스턴스로 관리하고 형제 `debounce`·`throttle`에만 제공한다.
- `execute()`는 원래 함수를 호출하기 전에 저장한 인자를 비운다. 그래서 원래 함수 안에서 래퍼를 다시 부른 호출은 새 인자와 타이머로 남아 다음 실행에 반영되고, 원래 함수가 예외를 던져도 같은 인자로 다시 실행되지 않는다.
- 호스트 타이머 한도인 `2^31 − 1`ms(`0x7fffffff`)를 넘는 지연도 전체 시간을 기다리도록 구간으로 나눈다. `Infinity`는 trailing 실행 없이 계속 대기하며 `clear()`·`manualExecute()`로 예약을 취소할 수 있다.

## API Contracts

- `new FunctionContext<F>(fn: F, ms: number)`: 초기 상태는 `isIdle === true`(`__timer__ === null`), `__context__ = { self: undefined, args: null }`.
- `isIdle`(getter): 활성 타이머가 없을 때만 `true`.
- `setArguments(self, args)`: `this`와 인자 튜플을 저장한다.
- `execute()`: 저장된 `args === null`이면 아무 일도 하지 않는다. 아니면 `self`·`args`를 지역 참조로 꺼낸 뒤 `__clearContext__()`를 먼저 실행하고 `fn.apply(self, args)`를 호출한다. 활성 타이머는 건드리지 않는다.
- `manualExecute()`: `__clearTimer__()`로 대기 타이머를 취소한 뒤 `execute()`를 호출한다.
- `schedule(execute?: boolean)`: 기존 타이머가 있으면 먼저 `clearTimeout`으로 취소한다. 만료 콜백은 `__timer__ = null`로 전환한 뒤 `execute`가 참이면 `this.execute()`, 거짓이면 `__clearContext__()`를 호출한다. `__delay__ > 0x7fffffff`이면 `__scheduleLong__`으로 `0x7fffffff`ms 단위 세그먼트를 연쇄 예약해 매 단계 핸들을 `__timer__`에 저장한다.
- `clear()`: 활성 타이머를 취소하고 저장된 컨텍스트를 초기화한다.

## Acceptance Criteria

### FunctionContext — 이 문서의 요구와 API 계약

- 지연 실행 대상 함수의 `this` 컨텍스트(`self`), 인자(`args`), 타이머 핸들(`__timer__`)을 단일 인스턴스로 관리하고 형제 `debounce`·`throttle`에만 제공한다.
- `execute()`는 원래 함수를 호출하기 전에 저장한 인자를 비운다. 그래서 원래 함수 안에서 래퍼를 다시 부른 호출은 새 인자와 타이머로 남아 다음 실행에 반영되고, 원래 함수가 예외를 던져도 같은 인자로 다시 실행되지 않는다.
- 호스트 타이머 한도인 `2^31 − 1`ms(`0x7fffffff`)를 넘는 지연도 전체 시간을 기다리도록 구간으로 나눈다. `Infinity`는 trailing 실행 없이 계속 대기하며 `clear()`·`manualExecute()`로 예약을 취소할 수 있다.
- `new FunctionContext<F>(fn: F, ms: number)`: 초기 상태는 `isIdle === true`(`__timer__ === null`), `__context__ = { self: undefined, args: null }`.
- `isIdle`(getter): 활성 타이머가 없을 때만 `true`.
- `setArguments(self, args)`: `this`와 인자 튜플을 저장한다.
- `execute()`: 저장된 `args === null`이면 아무 일도 하지 않는다. 아니면 `self`·`args`를 지역 참조로 꺼낸 뒤 `__clearContext__()`를 먼저 실행하고 `fn.apply(self, args)`를 호출한다. 활성 타이머는 건드리지 않는다.
- `manualExecute()`: `__clearTimer__()`로 대기 타이머를 취소한 뒤 `execute()`를 호출한다.
- `schedule(execute?: boolean)`: 기존 타이머가 있으면 먼저 `clearTimeout`으로 취소한다. 만료 콜백은 `__timer__ = null`로 전환한 뒤 `execute`가 참이면 `this.execute()`, 거짓이면 `__clearContext__()`를 호출한다. `__delay__ > 0x7fffffff`이면 `__scheduleLong__`으로 `0x7fffffff`ms 단위 세그먼트를 연쇄 예약해 매 단계 핸들을 `__timer__`에 저장한다.
- `clear()`: 활성 타이머를 취소하고 저장된 컨텍스트를 초기화한다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

컨텍스트 초기화 시점, 장기 타이머 분할 방식, 또는 `execute`/`manualExecute` 계약이 바뀔 때 갱신합니다.
