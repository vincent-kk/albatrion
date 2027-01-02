# getOwnProperty

## Purpose

상속된 값이 호출자가 넘긴 레코드의 데이터로 해석되는 일을 막는다.

## Conventions

공개 진입점은 이름을 명시하여 재수출한다.

## Boundaries

### Always do

- 동작을 바꾸기 전에 DETAIL.md를 갱신한다.

### Ask first

- 기존 공개 계약의 의미를 변경한다.

### Never do

- 내부 구현을 공개 진입점으로 노출한다.
