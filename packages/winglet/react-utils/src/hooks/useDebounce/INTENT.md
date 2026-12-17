# useDebounce — 의존성 기반 선행·후행 디바운스

## Purpose

의존성 배열의 변화를 감지해 콜백 실행을 디바운스하고, 대기 여부 조회(`isIdle`)와 취소(`cancel`) 제어 표면을 제공하는 공개 계약을 소유한다. 선행·후행 결합 실행(`immediate: true` 기본값)과 최신 커밋 콜백 보장을 위해 타이머 수명과 정리는 `useTimeout`에, 콜백 최신화는 `useHandle`에 위임한다.

## Conventions

- `options.immediate`의 기본값은 `true`이며, 첫 렌더에서 한 번만 캡처해 컴포넌트 수명 동안 고정한다.
- `dependencyList`를 생략(`undefined`)하면 `useEffect` 표준 규칙대로 매 렌더마다 디바운스를 재무장한다.

## Boundaries

### Always do

- 반환 객체의 `isIdle`·`cancel` 함수 참조 동일성을 컴포넌트 수명 동안 유지한다
- 타이머 만료 시 항상 마지막으로 커밋된 `callback`을 호출하고, 언마운트 시 대기 타이머를 취소한다
- `immediate: true`에서 유휴 상태의 단독 트리거는 선행 1회만 실행하고 만료 시 중복 실행하지 않는다

### Ask first

- `options.immediate` 기본값을 `false`로 바꾸거나 리렌더 중 옵션 동적 변경을 허용하는 변경
- 반환 객체의 제어 메서드 추가·변경

### Never do

- `immediate: true` 단독 호출 시 선행과 후행이 함께 실행되어 2회 호출되는 회귀 추가
- `useTimeout`·`useHandle` 경계를 우회해 오래된 클로저 실행이나 언마운트 후 잔류 타이머 실행을 남기는 변경
