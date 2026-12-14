# reportHostError — 호스트 오류 보고 프리미티브

## Purpose

콜백이나 리스너 실행에서 격리된 예외를 현재 호출 흐름을 끊지 않고 호스트 런타임 오류 관측자(`reportError` 또는 별도 타이머 태스크)로 전달하는 내부 유틸리티다. 부모 `utils/errorReporting`에는 진입점이 없으며 패키지 외부로도 재수출되지 않는다. 소비자는 `utils/scheduler/MessageChannelScheduler`와 `utils/function/enhance/getTrackableHandler`다.

## Conventions

- `globalThis.reportError`가 함수면 원래 던져진 값(`unknown`)을 그대로 전달해 동기 보고하고, 없으면 `setTimeout(..., 0)` 별도 태스크에서 그 값을 다시 던진다.
- 내부 스케줄러(`scheduleMacrotask`, `MessageChannelScheduler`)를 통해 보고하지 않는다.

## Boundaries

### Always do

- 전달받은 `error` 참조를 `Error`로 감싸지 않고 원본 그대로 호스트에 전달한다
- `globalThis.reportError`가 없을 때 `MessageChannelScheduler`가 아닌 네이티브 `setTimeout`을 사용한다

### Ask first

- 부모 `utils/errorReporting` 또는 패키지 공개 진입점에서 외부 API로 export하는 변경(export from the parent entry)
- 호스트 보고 수단 우선순위나 오류 값 변환 규칙 변경

### Never do

- `scheduleMacrotask`나 `MessageChannelScheduler`를 호출해 스케줄러 오류 보고가 자기 큐로 재귀하게 만드는 변경
- 보고 과정에서 예외를 삼키거나 `console.error` 출력만으로 대체하는 변경
