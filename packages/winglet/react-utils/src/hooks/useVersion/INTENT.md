# useVersion — 커밋 콜백 동반 수동 리렌더 훅

## Purpose

외부 상태 변화 동기화·캐시 무효화·하위 컴포넌트 key 리마운트에 사용하는 단조 증가 버전 번호와 영구 안정 갱신 함수 튜플 계약을 소유한다.

단순 `useState(0)` 카운터와 달리 선택적 부수효과 `callback`이 매 렌더 바뀌어도 반환되는 `update` 함수의 참조가 변하지 않으며, `useCommittedReference` 위임을 통해 커밋된 렌더의 최신 `callback`만 실행한다.

## Conventions

- 버전 번호는 `0`에서 시작해 `update` 호출마다 1씩 증가한다.
- 반환 튜플의 두 번째 요소(`update`)는 컴포넌트 수명 동안 동일 참조를 유지한다.
- 선택 `callback` 동기화는 `useCommittedReference` 엔트리 포인트에만 위임한다.

## Boundaries

### Always do

- `callback` 변경과 무관하게 `update` 함수 참조를 컴포넌트 수명 동안 불변으로 유지한다
- `update` 호출 시 최신 커밋 `callback`을 먼저 실행한 뒤 버전 증가를 예약한다

### Ask first

- 초기값 지정, 리셋, 감소 등 카운터 API 확장
- 반환 형태를 객체나 별도 시그니처로 변경

### Never do

- `callback` 변경 시 `update` 함수 참조를 재생성해 effect·자식 props 안정성을 깨는 변경
- 커밋 전 렌더 단계에서 콜백 참조를 직접 덮어써 폐기된 렌더의 콜백이 실행되게 하는 변경
