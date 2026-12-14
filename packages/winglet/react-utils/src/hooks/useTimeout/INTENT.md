# useTimeout — 생명주기 안전 타이머 제어 훅

## Purpose

수동 예약·재예약·취소·대기 상태 조회를 React 컴포넌트 생명주기에 맞춰 안전하게 제공하는 명령형 `setTimeout` 제어 계약을 소유한다.

`useEffect`에서 직접 `setTimeout`을 관리할 때 발생하는 콜백 stale closure, 재예약 시 타이머 누수, 언마운트 이후 잔존 핸들 호출 문제를 피하기 위해 최신 커밋 콜백 동기화(`useCommittedReference`)와 마운트 수명 표지(`useCommitEffect`)·언마운트 자동 정리를 하나로 묶는다.

## Conventions

- 마운트 시 타이머를 자동으로 시작하지 않는다 — 반드시 `schedule()` 호출로 명시적으로 시작한다.
- `isIdle`과 `cancel`은 컴포넌트 수명 동안 동일 참조를 유지하고, `schedule`은 `timeout` 변경 시에만 새로 생성된다.
- 콜백은 `useCommittedReference`로, 마운트 상태 표지는 `useCommitEffect`로 각각 커밋 단계에 동기화한다.

## Boundaries

### Always do

- 타이머 발화 시 `state.current()`를 호출하기 전에 `idle = true`와 `timer = null`로 상태를 먼저 정리한다
- 언마운트(또는 effect 정리) 시 대기 중인 타이머를 취소하고 `mounted = false`를 반영해 보관된 `schedule` 호출을 no-op으로 만든다

### Ask first

- 마운트 시 자동 예약 옵션 추가 또는 `timeout` 변경 시 실행 중인 타이머를 자동 재시작하도록 변경
- 반환 객체의 메서드 구성이나 시그니처 확장

### Never do

- `callback` 참조 변경만으로 실행 중인 타이머를 취소하거나 재시작하는 경로 추가
- 언마운트 이후에도 `schedule()` 호출이 새 host 타이머를 등록하도록 허용
