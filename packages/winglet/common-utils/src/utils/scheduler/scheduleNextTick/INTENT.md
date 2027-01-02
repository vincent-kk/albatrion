# scheduleNextTick — 플랫폼별 nextTick 스케줄러

## Purpose

마이크로태스크·Promise 큐 이후 다음 실행 단위로 작업을 미루기 위해 Node `process.nextTick`(Promise 래핑) → `setImmediate` → `setTimeout` 우선순위로 바인딩하는 `scheduleNextTick`을 소유한다.

## Conventions

- 환경 감지는 모듈 로드 시 1회만 수행한다.
- Node 경로(`Promise.resolve().then(() => process.nextTick(task))`)는 microtask/nextTick 단계에서 실행되고 브라우저 폴백(`setImmediate`/`setTimeout`)은 macrotask 단계에서 실행되므로, 두 플랫폼의 상대 타이머 순서는 의도적으로 통일하지 않는다.

## Boundaries

### Always do

- `globalThis.process?.nextTick` → `globalThis.setImmediate` → `globalThis.setTimeout` 우선순위를 유지한다
- Node에서 `process.nextTick`을 `Promise.resolve().then(...)`으로 감싸 동기 스택 직후의 마이크로태스크들이 먼저 비워지게 한다

### Ask first

- 두 플랫폼에서 `setTimeout(0)` 대비 상대 실행 순서를 동일하게 강제하는 구현 변경
- 환경 감지 우선순위 순서 변경

### Never do

- `Promise.resolve().then` 래핑을 제거해 `process.nextTick`이 마이크로태스크보다 먼저 실행되게 만드는 변경
- Node와 브라우저의 `setTimeout(0)` 대비 상대 순서가 같다고 가정하거나 문서화하는 변경
