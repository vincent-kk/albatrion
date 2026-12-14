# isCloneable contract

## Requirements

- `isCloneable`은 `getTypeTag(object)`가 `CLONEABLE_TAGS`에 포함되는지 여부로 기본 복제 가능 타입을 판별한다.
- `CLONEABLE_TAGS`는 `utils/object/clone/clone.ts`와 태그 화이트리스트를 공유하기 위해 이 하위 fractal의 진입점에서만 내보내며, 부모 `filter` 공개 엔트리에서는 재수출하지 않는다.

## API Contracts

- `isCloneable(value)`: 내부 타입 태그가 화이트리스트(Object/Array/Date/RegExp/Map/Set/TypedArray류/ArrayBuffer/DataView/Boolean/Number/String/Symbol/Arguments)에 속할 때만 `true`다 — 함수·`WeakMap`·`WeakSet`·`null`·`undefined`는 `false`다.
- `CLONEABLE_TAGS`는 위 22개 타입 태그를 담은 `ReadonlySet<string>`이다. `Blob`·`File`·`Error`·`SharedArrayBuffer`·`BigInt64Array`·`BigUint64Array`·`bigint`는 `CLONEABLE_TAGS`에 포함되지 않으므로 `isCloneable`에서는 `false`이며, `clone`의 추가 지원 여부는 `isCloneable` 계약과 독립적이다.

## Acceptance Criteria

### isCloneable — 이 문서의 요구와 API 계약

- `isCloneable`은 `getTypeTag(object)`가 `CLONEABLE_TAGS`에 포함되는지 여부로 기본 복제 가능 타입을 판별한다.
- `CLONEABLE_TAGS`는 `utils/object/clone/clone.ts`와 태그 화이트리스트를 공유하기 위해 이 하위 fractal의 진입점에서만 내보내며, 부모 `filter` 공개 엔트리에서는 재수출하지 않는다.
- `isCloneable(value)`: 내부 타입 태그가 화이트리스트(Object/Array/Date/RegExp/Map/Set/TypedArray류/ArrayBuffer/DataView/Boolean/Number/String/Symbol/Arguments)에 속할 때만 `true`다 — 함수·`WeakMap`·`WeakSet`·`null`·`undefined`는 `false`다.
- `CLONEABLE_TAGS`는 위 22개 타입 태그를 담은 `ReadonlySet<string>`이다. `Blob`·`File`·`Error`·`SharedArrayBuffer`·`BigInt64Array`·`BigUint64Array`·`bigint`는 `CLONEABLE_TAGS`에 포함되지 않으므로 `isCloneable`에서는 `false`이며, `clone`의 추가 지원 여부는 `isCloneable` 계약과 독립적이다.

## Last Updated

2026-12-14 — Acceptance Criteria를 이 문서의 Requirements와 API Contracts에서 적었다.

`CLONEABLE_TAGS` 화이트리스트 구성이나 `clone`과의 공유 경계가 바뀔 때 갱신합니다.
