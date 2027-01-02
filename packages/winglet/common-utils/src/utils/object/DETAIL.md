# object contract

## Requirements

- 예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 불투명한 문자열, 즉 own 데이터 속성으로 취급하는 접근 프리미티브를 제공한다.
- 어떤 예약 멤버 접근 프리미티브 호출에서도 대상 객체의 프로토타입과 상속 객체(`Object.prototype` 포함)는 변경되지 않는다.
- 예약 멤버가 아닌 키에 대해서는 일반 프로퍼티 접근과 동일하게 동작하고, 배열 인덱스 접근을 방해하지 않는다.
- 프로토타입 없는 딕셔너리(`Object.create(null)`)와 예약 키를 다루는 복제·정리·변환 멤버는 결과의 `null` 프로토타입 또는 own 데이터 속성을 유지한다.
- 부모는 자식 모듈들의 공개 API를 이름으로 재수출하며, 개별 연산과 재귀 병합·동등성·직렬화·지문의 세부 계약은 각 자식 `DETAIL.md`를 따른다.

## API Contracts

- 공개 진입점은 모든 객체 유틸리티 함수와 옵션·결과 타입을 이름으로 재수출한다.
- `merge`가 형제 `getDataProperty`·`setDataProperty` 진입점을 통해 예약 멤버 안전 프리미티브를 소비하고 부모가 이를 함께 재수출하는 의존 그래프는 순환 없는 단방향 구조를 유지한다.

## Acceptance Criteria

### serialization-surface — 직렬화 공개 경계

- 일반 JSON 직렬화는 플랫폼 API를 사용하고, 패키지는 graph codec과 목적별 fingerprint 생성기만 object/root에서 이름을 명시한 내보내기로 제공합니다. 별도 package subpath는 추가하지 않습니다.
- graph token 생성은 serialization 내부가 소유하며 fingerprint runtime은 graph encoder나 parser에 의존하지 않습니다.
- 0.16.0에서 제거한 범용 serializer 이름과 구현 helper는 공개 object/root 배럴에 노출하지 않습니다.

## Last Updated

객체 연산 전반의 예약 멤버·프로토타입 안전 규약이나 공개 집합이 바뀔 때 갱신합니다.
