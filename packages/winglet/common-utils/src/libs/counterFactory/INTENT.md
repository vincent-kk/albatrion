# counterFactory — 클로저 캡슐화 카운터 팩토리

## Purpose

외부에서 직접 대입할 수 없도록 숫자 상태를 클로저에 감추고 증감·조회·초기화 메서드만 제공하는 동기 카운터 팩토리를 소유한다.

## Conventions

- 현재 값은 오직 `increment`/`decrement`/`reset`/`getValue`로만 읽고 바꾼다.
- `reset`은 `0`이 아니라 생성 시 전달된 `initialValue`로 되돌린다.

## Boundaries

### Always do

- `increment`와 `decrement`는 상태를 1씩 바꾼 뒤 갱신된 값을 반환한다
- 초기값은 클로저에 보존해 `reset()`이 언제든 최초 값으로 복원할 수 있게 유지한다

### Ask first

- 단계 크기(step) 옵션이나 경계 제한(min/max) 같은 추가 상태·매개변수 도입

### Never do

- 내부 카운터 변수를 반환 객체의 프로퍼티로 직접 노출해 외부에서 임의 대입을 허용
- `reset()`이 생성 시 전달된 `initialValue` 대신 무조건 `0`으로 초기화하도록 변경
