# waitAndReturn — 최소 대기 시간 보장 조합자

## Purpose

함수를 즉시 실행하되 결과나 거부 전달만 최소 지정 시간(`ms`) 이후로 늦추는 `waitAndReturn` 함수를 소유한다. 로딩 스피너 최소 표시 시간처럼 실제 작업은 곧바로 시작하면서 응답 전달 시점을 고르게 유지해야 할 때 쓴다.

## Conventions

- `fn`을 `Promise.resolve().then(...)`으로 시작해 `delay(ms)`와 함께 `Promise.allSettled`로 대기함으로써, 대기 도중 거부된 Promise가 미처리 거부(`unhandledRejection`)로 새지 않게 막는다.
- `AbortSignal` 옵션을 받지 않는다 — 취소 지원 여부는 `promise` 부모가 관리하는 의도된 비대칭이다.

## Boundaries

### Always do

- `fn`의 동기 예외까지 `delay(ms)` 완료 뒤에만 거부로 드러나도록 Promise 체인 안에서 실행한다
- `Promise.allSettled([pending, delay(ms)])`로 양쪽이 모두 정착할 때까지 대기해 미처리 거부를 방지한다

### Ask first

- `AbortSignal` 옵션 추가 — `promise` 부모의 의도된 비대칭 계약 변경이다
- `Promise.allSettled` 대기 전략 변경(미처리 거부 방지와 동기 예외 지연 보장에 영향)

### Never do

- `Promise.all`로 교체해 `fn`이 지연보다 먼저 실패할 때 즉시 거부되어 최소 대기 시간 계약이 깨지게 만드는 변경
- `fn()`을 `Promise.resolve().then` 밖에서 직접 호출해 동기 throw가 지연 없이 즉시 탈출하게 만드는 변경
