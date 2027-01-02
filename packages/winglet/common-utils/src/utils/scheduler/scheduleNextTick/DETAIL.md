# scheduleNextTick contract

## Requirements

- `scheduleNextTick(task)`는 마이크로태스크·Promise 큐 이후 실행되지만, Node와 브라우저에서 매크로태스크(`setTimeout`)와의 상대 순서가 다르다 — Node에서는 microtask/nextTick 단계라 `setTimeout(0)`보다 먼저, 브라우저 폴백에서는 macrotask 단계라 이후 실행될 수 있다.

## API Contracts

- `scheduleNextTick: Fn<[task: Fn]>` — 모듈 로드 시 1회 감지한다. 우선순위:
  1. `typeof globalThis.process?.nextTick === 'function'`: `Promise.resolve().then(() => nextTick(task))`로 감싸 마이크로태스크 이후 `process.nextTick`에서 실행한다.
  2. `typeof globalThis.setImmediate === 'function'`: `globalThis.setImmediate.bind(globalThis)`.
  3. 그 외: `globalThis.setTimeout.bind(globalThis)`.

## Acceptance Criteria

### next-tick-platform-asymmetry — scheduleNextTick의 플랫폼별 비대칭

- 마이크로태스크·Promise 큐 이후에 실행되고 중첩 스케줄과 async 콜백을 지원한다.
- 현재 실행 환경(Node, `process.nextTick` 경로)에서는 동일 컨텍스트에 등록한 `setTimeout(0)`보다 먼저 실행된다 — 이 상대 순서는 플랫폼 간 보장 계약이 아니라 관찰된 현재 환경의 결과다.

## Last Updated

`process.nextTick` 래핑 방식, 폴백 우선순위, 또는 플랫폼별 상대 순서 전제가 바뀔 때 갱신합니다.