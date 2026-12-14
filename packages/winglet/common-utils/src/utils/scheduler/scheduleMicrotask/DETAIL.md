# scheduleMicrotask contract

## Requirements

- `scheduleMicrotask(task)`는 현재 실행 스택 이후, 어떤 매크로태스크보다도 먼저 `task`를 실행한다.

## API Contracts

- `scheduleMicrotask: Fn<[task: Fn]>` — 모듈 로드 시 `typeof globalThis.queueMicrotask === 'function'`이면 `globalThis.queueMicrotask.bind(globalThis)`를 바인딩하고, 없으면 미리 생성한 `Promise.resolve()`로 `(task) => resolve.then(task)`를 반환한다.

## Acceptance Criteria

### microtask-priority — scheduleMicrotask의 실행 우선순위

- 동기 코드 이후, 같은 매크로태스크 경계 이전에 실행된다.
- 여러 태스크와 중첩 스케줄(콜백 안에서 다시 스케줄)이 등록 순서를 지키며 실행된다.
- `setTimeout`보다 먼저 실행되고, async 콜백도 지원한다.

## Last Updated

마이크로태스크 전역 감지 또는 `Promise.resolve()` 폴백 방식이 바뀔 때 갱신합니다.