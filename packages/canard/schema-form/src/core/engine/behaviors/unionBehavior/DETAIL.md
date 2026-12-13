# unionBehavior 계약

## Requirements

분기와 단말 행을 공급합니다. 문자열 소스의 입력 완료는 문자열 행과 같은 정책을 사용합니다.

## API Contracts

유니온 행은 [behaviors의 계약](../DETAIL.md)에 따라 레코드의 종류, 전략 및 입력 완료 규칙을 제공합니다.

## Acceptance Criteria

### union-row — 필드 행

종류와 전략은 선택한 형판과 일치하며 입력 완료에서 처리할 값만 돌려줍니다.

### union-rule-a — 허용 종류로 읽기

활성 유니온의 읽기와 출력은 정착이 선택한 종류의 계약을 따릅니다.

### union-source — 원본과 적합 판정

적합 판정은 현재 읽기에서 게시하며, 활성 허용 종류를 바꾸면 판정도 갱신합니다.

## Last Updated

이 종류의 행 또는 입력 완료 규칙이 바뀔 때 갱신합니다.
