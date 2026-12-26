# filter contract

## Requirements

- 모든 `isX` 함수는 어떤 입력(순환 참조나 프로토타입이 오염된 객체 포함)에도 예외를 던지지 않고 boolean을 반환한다.
- 대상 전역(`Blob`/`Buffer`/`File`/`SharedArrayBuffer`)이 없는 실행 환경에서도 관련 판별자는 예외 없이 `false`를 반환한다.
- own-속성 기반 판별(`isEmpty`/`isEmptyObject`/`isEmptyPlainObject`)은 `Object.prototype`에 나중에 추가된 속성의 영향을 받지 않는다.

## API Contracts

- 이 fractal은 40개 하위 판별자 fractal의 공개 심벌과 타입(`TypedArray`/`PrimitiveType`/`Falsy`)을 이름으로 재수출하는 집계 진입점이다. 개별 판별자의 동작 계약과 타입 좁힘 규칙은 각 하위 fractal의 `DETAIL.md`를 따른다.
- 환경 의존 판별자(`isBuffer`/`isBlob`/`isFile`/`isSharedArrayBuffer`)는 대상 전역 생성자를 모듈 스코프에서 한 번 캡처해 두고 `undefined` 가드를 먼저 거친 뒤 판별한다. 각 판별자가 사용하는 인스턴스·정적 검사 방식은 소유 하위 fractal의 `DETAIL.md`를 따른다.

## Acceptance Criteria

### empty-prototype-pollution-safety — 빈 값 판별의 프로토타입 오염 내성

- `Object.prototype`에 임의 속성을 추가해도 own 키가 없는 `{}`/`Object.create(null)`은 `isEmptyObject`·`isEmptyPlainObject` 모두에서 여전히 true다.
- own 속성이 있는 객체는 오염 여부와 무관하게 항상 false다.

### reexport-fidelity — 하위 fractal 재수출 충실성

- 이 fractal 루트는 자체 `__tests__`를 갖지 않으며, 재수출되는 각 심벌의 런타임 동작은 소유 하위 fractal의 테스트 스위트가 검증한다.

## Boundary Exemptions

### `isCloneable` — 복제 프로필의 태그 집합 공유

- **Consumers**: `utils/object/clone/clone.ts`
- **Direct import**: `allowed`
- **Reason**: 공개 판별과 객체 복제가 같은 기본 태그 집합(`CLONEABLE_TAGS`)을 사용합니다. 집합은 부모 `filter` 공개 엔트리에서 내보내지 않으며, 객체 복제만 자체 지원 범위를 추가합니다.

## Last Updated

하위 판별자 재수출 구성, 공통 불변식 또는 경계 예외가 바뀔 때 갱신합니다.
