# debounce — 디바운스 래퍼

## Purpose

연속 호출이 멈춘 뒤 지정한 대기 시간(`ms`)이 지나야 함수를 실행하는 `debounce`와 `DebouncedFn` 타입을 소유한다. 검색 입력·리사이즈처럼 마지막 상태만 반영해야 하는 경로에 사용한다.

## Conventions

- 기본 옵션은 `leading = false`, `trailing = true`다.
- 타이머·컨텍스트·인자 저장은 형제 내부 `FunctionContext` 진입점을 통해서만 처리하고, 옵션 타입은 `../helpers/type`의 `ExecutionOptions`를 사용한다.
- 반환된 래퍼의 `execute()`는 대기 타이머를 취소하는 `manualExecute()`로 연결한다.

## Boundaries

### Always do

- 호출마다 `FunctionContext.schedule(trailing)`으로 대기 타이머를 재설정한다
- `leading && context.isIdle` 판정을 `schedule()` 호출 전에 평가해 첫 호출의 즉시 실행 여부를 결정한다
- `dispose()`에서 `signal`의 abort 리스너를 제거한 뒤 `context.clear()`를 호출한다

### Ask first

- 기본 옵션(`leading: false, trailing: true`) 변경
- `DebouncedFn`의 제어 메서드(`execute`/`clear`/`dispose`) 추가 또는 반환 타입(`void`) 변경

### Never do

- `FunctionContext`를 우회해 자체 타이머나 인자 버퍼를 구현
- 이미 abort된 `signal` 상태에서 호출이나 예약을 통과시키는 경로 추가
