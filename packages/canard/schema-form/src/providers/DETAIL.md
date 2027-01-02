# providers

## Requirements

폼별 설정·작업공간과 엔진 루트의 수명을 Context 경계로 분리합니다. Context를 편의 저장소로 합치면 여러 폼의 상태와 설정이 섞이므로 각 소유자가 자기 계약을 유지합니다.

## API Contracts

두 사용자 context 공급자는 @winglet/react-utils의 `useSnapshot`으로 입력 참조를 안정화합니다. `@winglet/common-utils`의 `equals`가 직전 커밋의 입력과 같다고 판단하면 기존 참조를 재사용하고, 차이가 있으면 새 참조를 게시합니다. 내용이 같은 설정을 새 객체로 전달할 때 반복 전파를 피하며, 렌더가 중단되어도 이후 비교가 게시되지 않은 참조를 사용하지 않게 합니다. 태그만 바꾼 불투명 값과 지원하지 않는 인스턴스는 같은 참조일 때만 재사용하므로 열거 가능한 키가 우연히 같아도 변경을 전달합니다. 같은 객체를 제자리에서 수정하는 방식은 새 snapshot을 발행하지 않습니다.

조립 순서는 [FormCore](../components/Form/components/FormCore/DETAIL.md)가 소유합니다. 각 Context는 설정 전달과 자기 수명만 담당하며 노드 로드·준비·reset·검증 예약·콜백 전달을 상위 providers 계약으로 복제하지 않습니다. 해당 계약은 [RootNodeContext](RootNodeContext/DETAIL.md)에 둡니다.

- 라이프사이클 소비자는 FieldLifecycleContext의 진입점을 직접 사용합니다. 상위 providers가 같은 이름을 재노출하지 않아 소유 경계를 우회하는 별도 주소를 만들지 않습니다.
- 라이프사이클 레지스트리는 FormRoot가 소유하고 FieldLifecycleContext의 Context 요소가 전달합니다. 다른 Provider와 달리 래퍼 컴포넌트가 없으며 Form 재렌더의 고정 호출 수를 유지하기 위한 예외입니다.

## Acceptance Criteria

### providers-contract — 폼별 소유권을 유지합니다

선택적 외부 설정을 폼 수준 설정으로 덮어쓸 수 있어야 하며, 설정이나 workspace를 다른 Form 인스턴스와 공유 상태로 만들지 않습니다. 오류 보고와 가상화 자원도 각각 [FormErrorContext](FormErrorContext/DETAIL.md)와 [VirtualizationContext](VirtualizationContext/DETAIL.md)의 수명을 따릅니다. React 이펙트 정리와 엔진 load 은퇴를 구별하여 숨겨진 폼의 준비된 콜백을 실수로 끊지 않습니다.

## Last Updated

Context 사이의 소유 경계 또는 조립 의존성이 바뀌면 갱신합니다.
