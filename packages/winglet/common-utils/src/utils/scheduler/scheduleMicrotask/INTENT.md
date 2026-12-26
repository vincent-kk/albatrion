# scheduleMicrotask — 크로스 플랫폼 마이크로태스크 스케줄러

## Purpose

현재 실행 스택이 끝난 직후 어떤 매크로태스크보다도 먼저 작업을 실행하기 위해 네이티브 `queueMicrotask` 또는 `Promise.resolve().then`을 모듈 로드 시 한 번 선택해 바인딩하는 `scheduleMicrotask`를 소유한다.

## Conventions

- 환경 감지는 모듈 로드 시 1회만 수행하며, 이후 호출에는 검사 분기를 두지 않는다.
- `queueMicrotask`가 없으면 매 호출마다 새 Promise를 만들지 않고 모듈 로드 시 만든 단일 resolved Promise(`Promise.resolve()`)의 `.then(task)`로 큐잉한다.

## Boundaries

### Always do

- `globalThis.queueMicrotask`가 함수면 `.bind(globalThis)`로 바인딩하고 없을 때만 `Promise.resolve().then` 폴백을 쓴다
- 매크로태스크(`setTimeout` 등)보다 먼저, 등록 순서대로 실행되는 마이크로태스크 큐 우선순위를 유지한다

### Ask first

- 모듈 로드 시 1회 감지 패턴 대신 호출 시점 감지로 전환
- 에러 격리나 취소 래퍼를 추가해 `Fn<[task: Fn]>` 시그니처를 바꾸는 변경

### Never do

- `setTimeout(..., 0)`이나 `process.nextTick`으로 폴백해 매크로태스크·nextTick 단계로 밀어내는 변경
- 매 호출마다 `typeof globalThis.queueMicrotask`를 다시 검사하는 분기 추가
