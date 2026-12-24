# collect 계약

## Requirements

조작 하나가 남긴 후보와 이전 읽기를 비교하여 바뀐 것만 결과에 담습니다. 조작의 진행은 [operate](../operate/DETAIL.md)이, 결과의 반영은 [reflect](../../reflect/DETAIL.md)가 맡습니다.

## API Contracts

이미 끝난 수명과 주소가 같은 새 수명의 읽기를 구분합니다. 둘을 같은 것으로 다루면 새 필드가 끝난 필드의 변경을 이어받습니다.

## Acceptance Criteria

### collect-boundary — 결과 정리의 불변식

정리는 폼의 값과 원본을 바꾸지 않으며, 수명별 읽기와 보고 목록만 새로 고칩니다. 버릴 입력의 보고는 되돌리기 전에 모으며, 그 결과에는 바뀐 읽기나 수명이 없습니다.

## Last Updated

결과에 담는 항목이나 순서의 계약이 바뀔 때 갱신합니다.
