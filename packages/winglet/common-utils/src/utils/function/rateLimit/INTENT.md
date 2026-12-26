# rateLimit — 호출 빈도 제어 유틸리티

## Purpose

`debounce`와 `throttle` 공개 하위 fractal과 공유 타이머·컨텍스트 엔진 `FunctionContext` 내부 하위 fractal을 소유하는 집계 fractal이다. 두 공개 래퍼가 공유하는 옵션 타입(`ExecutionOptions`)은 `helpers` organ에 둔다.

## Conventions

- 기본 실행 모드는 함수마다 다르다 — `debounce`는 `leading: false`/`trailing: true`, `throttle`은 `leading: true`/`trailing: true`가 기본값이다. 이 비대칭을 바꾸는 변경은 두 하위 fractal의 문서화된 계약을 함께 갱신해야 한다.
- `clear`는 예정된 실행만 취소하고, `dispose`는 그에 더해 공유 `AbortSignal`에 등록한 리스너까지 해제한다 — signal이 오래 살아있는 경우 wrapper를 폐기할 때는 `dispose`를 쓴다.

## Boundaries

### Always do

- 타이머·컨텍스트 관리 로직 변경은 `FunctionContext` 하위 fractal을 통해서만 한다 — 래퍼별로 복제하지 않는다
- signal을 폐기 전에 정리해야 하는 경로를 추가할 때는 `dispose`로 리스너 해제까지 보장한다

### Ask first

- `debounce`/`throttle`의 기본 `leading`/`trailing` 값 변경(문서화된 비대칭을 깨뜨림)
- 공유 옵션 타입(`ExecutionOptions`) 확장

### Never do

- `FunctionContext`를 우회해 타이머를 개별 래퍼 안에 직접 구현
- `AbortSignal` 리스너 해제 없이 `clear`만으로 폐기를 대신하는 경로 추가
