# virtualBehavior — 가상 그룹 필드 행

## Purpose

정착에서 선택한 가상 그룹 형판에 사용할 필드 행을 제공합니다.

## Conventions

레코드가 값과 수명을 소유하며 행은 불변입니다.

## Boundaries

### Always do

- 선택된 형판의 종류와 전략을 그대로 표기합니다.

### Ask first

- 행 선택이나 입력 완료가 공개 값에 주는 효과를 바꾸려는 경우.

### Never do

- 이 행에서 레코드를 변경하거나 정착을 실행하지 않습니다.
