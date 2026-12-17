# operation 계약

## Requirements

값 쓰기, 로드, 리셋과 구조 편집을 정착의 한 연산에 연결합니다.

## API Contracts

하나의 연산 안에서 호출자 설치, 첫 Solve와 반응의 체크포인트를 구분합니다.

## Acceptance Criteria

### operation-boundary — 조작 경계 불변식

반응 실패가 호출자 원본을 지우거나 적용되지 않은 쓰기를 다음 연산으로 넘기지 않게 합니다.

## Last Updated

이 모듈이 소유하는 계산 경계나 실패 의미가 바뀔 때 갱신합니다.
