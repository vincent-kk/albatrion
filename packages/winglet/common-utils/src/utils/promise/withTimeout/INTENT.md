# withTimeout — 비동기 작업 타임아웃 경주 래퍼

## Purpose

임의의 비동기 thunk `fn()`을 형제 `timeout(ms)`와 `Promise.race`로 경주시키고, 먼저 정착한 쪽이 무엇이든 `finally`에서 내부 타이머와 외부 `AbortSignal` 리스너를 즉시 정리하는 `withTimeout` 함수를 소유한다.

## Conventions

- 호출 시점 선행 abort 검사 → `AbortController` 지원 확인 → `fn()` 동기 호출 → 외부 `signal` 리스너 등록 및 `Promise.race` 순서를 엄격히 지킨다.
- 이미 생성된 `Promise`가 아니라 thunk `() => promise`를 받는다.

## Boundaries

### Always do

- 이미 중단된 외부 `signal`이면 `fn()`을 시작하지 않고 즉시 `AbortError`로 거부한다
- `fn()`을 외부 `signal` 리스너 등록보다 먼저 호출해 동기 throw 시 호출자 `signal`에 리스너가 남지 않게 한다
- `finally`에서 외부 리스너 제거와 내부 `controller.abort()`를 모두 수행해 진 타이머를 남기지 않는다

### Ask first

- `AbortController` 미지원 호스트에서의 동기 `TypeError` 정책 변경
- `fn`의 동기 throw를 Promise 거부로 감싸도록 바꾸는 예외 전파 정책 변경

### Never do

- `fn()` 호출 전에 외부 `signal.addEventListener`를 등록해 동기 throw 시 리스너 누수를 만드는 변경
- `finally`의 `controller.abort()`를 생략해 `fn()`이 먼저 끝나도 타임아웃 타이머가 Node 프로세스를 붙잡게 만드는 변경
