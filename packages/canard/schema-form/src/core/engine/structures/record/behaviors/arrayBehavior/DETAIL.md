# arrayBehavior 계약

## Requirements

입력 완료에 새 문자열을 공급하지 않습니다. 배열 꼬리에서 생략할 빈 값의 판정은 정착의 출력과 주입 비교가 공유합니다.

## API Contracts

배열 행은 [behaviors의 계약](../DETAIL.md)에 따라 레코드의 종류, 전략 및 입력 완료 규칙을 제공합니다.

## Acceptance Criteria

### array-row — 필드 행

종류와 전략은 선택한 형판과 일치하며 입력 완료에서 처리할 값만 돌려줍니다.

### array-projection — 배열 꼬리 생략

빈 꼬리를 생략할 때 비어 있지 않은 값, 비어 있지 않은 중첩 값과 불투명 값은 보존합니다.

## Last Updated

이 종류의 행 또는 입력 완료 규칙이 바뀔 때 갱신합니다.
