# throttle — 쓰로틀 래퍼

## Purpose

지정한 시간 창(`ms`)마다 최대 한 번의 시작 실행과 창 종료 시 마지막 대기 인자의 trailing 실행을 제어하는 `throttle`과 `ThrottledFn` 타입을 소유한다.

## Conventions

- 기본 옵션은 `leading = true`, `trailing = true`다.
- 타이머·컨텍스트·인자 저장은 형제 내부 `FunctionContext` 진입점을 통해서만 처리하고, 옵션 타입은 `../helpers/type`의 `ExecutionOptions`를 사용한다.
- 반환된 래퍼의 `execute()`는 타이머를 건드리지 않는 `context.execute()`로 연결한다.

## Boundaries

### Always do

- `context.isIdle`이 참일 때만 `context.schedule(trailing)`으로 새 시간 창을 연다
- `isIdle` 여부와 무관하게 매 호출마다 `context.setArguments(this, args)`로 최신 인자를 갱신한다
- `dispose()`에서 `signal`의 abort 리스너를 제거한 뒤 `context.clear()`를 호출한다

### Ask first

- 기본 옵션(`leading: true, trailing: true`) 변경
- `execute()`가 활성 타이머를 유지하는 현재 동작을 타이머 취소로 바꾸는 변경

### Never do

- `debounce`처럼 창 내부 호출마다 타이머를 재설정해 시간 창이 무한정 밀리게 만드는 변경
- `FunctionContext`를 우회해 자체 타이머나 인자 버퍼를 구현
