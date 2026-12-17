# commit 계약

## Requirements

연산이 선택한 체크포인트의 원본과 읽기를 확정하고 후속 게시가 읽을 결과를 남깁니다.

## API Contracts

실패 체크포인트에서는 진단 읽기와 마지막 성공 기준을 함께 유지합니다.

## Acceptance Criteria

### commit-boundary — 확정 불변식

리스너가 공개 레코드에 아직 반영하지 않은 값을 읽지 않도록 공개 전달은 게시 경계에 맡깁니다.

## Last Updated

이 모듈이 소유하는 계산 경계나 실패 의미가 바뀔 때 갱신합니다.
