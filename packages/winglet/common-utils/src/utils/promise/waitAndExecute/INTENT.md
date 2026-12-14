# waitAndExecute — 지연 후 콜백 실행 조합자

## Purpose

지정된 시간(`ms`)을 기다린 뒤에 함수를 실행하고 그 반환값을 전달하는 `waitAndExecute` 함수를 소유한다. 즉시 실행 후 결과만 지연하는 형제 `waitAndReturn`과 대비되는 지연 실행 패턴이다.

## Conventions

- 내부 대기는 형제 `delay` 진입점에 위임하고, `fn`이 함수가 아니면(`undefined` 등) `undefined`로 resolve한다.
- `AbortSignal` 옵션을 받지 않는다 — 취소 지원 여부는 `promise` 부모가 관리하는 의도된 비대칭이다.

## Boundaries

### Always do

- 첫 번째 인자를 `fn`, 두 번째 인자를 `ms = 0` 순서로 유지한다
- `delay(ms)`가 끝난 뒤에만 `fn()`을 호출하고 동기·비동기 예외를 그대로 전파한다

### Ask first

- `AbortSignal` 옵션 추가 — `promise` 부모의 의도된 비대칭 계약 변경이다
- 매개변수 순서 또는 `fn === undefined`일 때의 `undefined` 반환 계약 변경

### Never do

- `delay` 완료 전에 `fn`을 미리 평가하거나 실행하는 변경
- `fn`이 함수가 아닐 때(`undefined`) 예외를 던지는 변경
