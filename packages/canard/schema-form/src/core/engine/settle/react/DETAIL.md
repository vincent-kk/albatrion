# react contract

## Requirements

[계산 모델의 반응](../../assets/MODEL.md#reactions)이 기본값의 후보·순서, 주입 발화·병합, 채움 보호를 정합니다. 반응은 각 호출에 전달된 풀이를 읽습니다. 정착은 반응을 차감하고 반환한 쓰기를 적용합니다.

## API Contracts

`SelectDefault`는 `SolvedView`, `SolvedBaseline`, 작업의 기본값 표식, 진입 시 배열 슬롯, 선택적인 `LoadProtection`을 받아 표식과 차감 신원을 갖춘 기본값 `Write` 한 건 또는 부재를 반환합니다.

`CollectInjects`는 직전 층의 `SolvedBaseline`과 현재 `SolvedView`를 받아 `InjectLayer`를 반환합니다. 정착은 층의 발화 목록을 먼저 차감하고 격리된 입력으로 핸들러를 실행합니다. 반환된 `InjectReturns`에는 병합 순서의 모든 정의된 쓰기와 평가 결과가 담깁니다.

주입 쓰기는 [포인터 계약](../../../../helpers/jsonPointer/DETAIL.md)의 문법으로 해석한 목적지 이름 목록을 반환합니다. 같은 층의 앞선 쓰기가 컨테이너 종류를 바꿀 수 있으므로 정착이 적용 시점에 객체 키와 배열 위치를 구별합니다.

해석된 주소에 예약 연산자가 남으면 그 발화의 쓰기를 폐기하고 `InjectTargetMissing` 평가 결과를 반환합니다. 오류에는 작성된 주소와 발신 경로가 담기며 배달에서 원래 작업의 출처를 붙입니다.

## Acceptance Criteria

### react-defaults — 기본값 선택

- 참조 풀이의 같은 후보, 대기 관계와 로드 범위에서 같은 기본값 쓰기 또는 부재를 반환합니다.

### react-injects — 주입 층

- 참조 풀이가 부착한 핸들러의 발화 신원, 인자, 쓰기 순서와 실패 결과를 보존합니다.
- 차감이 승인되기 전에는 핸들러를 호출하지 않습니다. 한 핸들러의 데이터 변경은 다른 핸들러나 폼의 읽기에 전해지지 않습니다.

## Last Updated

반응 함수의 입력 경계, 출력 또는 정착과의 책임이 바뀔 때 갱신합니다.
