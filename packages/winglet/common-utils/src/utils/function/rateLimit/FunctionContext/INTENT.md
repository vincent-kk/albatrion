# FunctionContext — rateLimit 공유 타이머·실행 컨텍스트 엔진

## Purpose

호출 빈도 제어 래퍼(`debounce`, `throttle`)가 공통으로 사용하는 `this` 바인딩·인자 버퍼·타이머 수명 관리 클래스 `FunctionContext`를 소유한다. 부모 `rateLimit/index.ts`에서 재수출되지 않는 내부 fractal이며, 소비자는 형제 `debounce`와 `throttle`뿐이다.

## Conventions

- `execute()`는 저장된 `self`/`args`를 지역 변수로 옮긴 뒤 원본 함수 호출 전에 `__context__`를 비운다.
- `schedule()`의 타이머 콜백은 `__timer__ = null`만 먼저 초기화하고 `clear()`를 부르지 않아, 함수 본문 안에서 재호출이 등록한 새 인자와 타이머가 살아남게 한다.

## Boundaries

### Always do

- 원본 함수 호출보다 먼저 `__context__`를 비워 재진입 호출의 새 인자를 보존하고 예외 시 같은 인자의 중복 실행을 막는다
- `0x7fffffff`ms(2^31−1ms)를 초과하는 지연은 취소 가능한 구간으로 분할 예약하고 매 구간 핸들을 `__timer__`에 갱신한다

### Ask first

- 부모 `rateLimit/index.ts` 진입점에서 외부 공개 API로 export하는 변경(export from the parent entry)
- `execute()`(타이머 유지)와 `manualExecute()`(타이머 취소 후 실행)의 구분 변경

### Never do

- 원본 함수 실행이 끝난 뒤에 `__context__`를 비우도록 순서를 바꿔 재진입 호출 인자를 덮어쓰는 변경
- 타이머 만료 콜백에서 `clear()`를 호출해 재진입으로 예약된 다음 타이머를 취소하는 변경
