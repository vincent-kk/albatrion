# murmur3 contract

## Requirements

- `Murmur3`는 문자열·`ArrayBuffer`·`Uint8Array` 입력에 대해 32비트 MurmurHash3(x86_32) 해시를 계산하며, 여러 번의 `hash()` 호출로 데이터를 증분 처리한 결과와 전체 데이터를 한 번에 처리한 결과가 같다.
- `Murmur3.hash(data, seed?)` 정적 메서드는 `new Murmur3(data, seed).result()`와 동일한 값을 반환하는 원샷 편의 메서드다.
- 다른 realm의 `ArrayBuffer`와 `Uint8Array`도 `utils/normalizeForeignBytes`를 통해 같은 바이트열로 해싱한다. 생성자·정적 메서드·증분 메서드의 입력 판정이 동일하므로 realm이 결과나 허용 여부를 바꾸지 않는다.
- 문자열은 UTF-16 코드 단위를 겹치는 8비트 위치에서 OR로 결합한다. 완성 블록·꼬리·후속 호출에 같은 연산을 적용해 호출 분할이 결과를 바꾸지 않게 하며 바이트 입력의 해석은 바뀌지 않는다.

## API Contracts

- `new Murmur3(data?, seed = 0)` / `.hash(input)` / `.reset(seed = 0)` / `.result()`: `hash`와 `reset`은 인스턴스를 반환해 체이닝 가능하고, `input`이 문자열·`ArrayBuffer`·`Uint8Array`(다른 realm 포함)가 아니면 `TypeError`를 던진다. `reset`은 `seed`가 `number`가 아니면 `TypeError`를 던진다.
- `result()`는 내부 누적 상태를 보존한 채 부호 없는 32비트 정수(`>>> 0`)를 반환하며, 시드가 다르면 같은 입력도 다른 값을 낸다.
- 정렬된 `Uint8Array`(`index % 4 === 0 && byteOffset % 4 === 0`)가 32바이트 이상이면 `DataView` 기반 최적화 경로를 타지만, 비정렬 경로와 동일한 해시 값을 낸다 — 정렬 여부가 결과에 영향을 주지 않는다.
- `utils/normalizeForeignBytes`는 `ArrayBuffer.isView`와 네이티브 `TypedArray` brand getter 및 `ArrayBuffer.prototype.byteLength` 슬롯을 검증하므로 슬롯 없이 `toStringTag`만 위조된 객체는 `null`을 반환해 `TypeError`로 거부된다.

## Acceptance Criteria

### murmur3-reference-fidelity — Murmur3 알고리즘 정합성

- 시드 0에서 공개된 MurmurHash3 x86_32 레퍼런스 벡터(`''`→`0`, `'a'`→`1009084850`, `'abc'`→`3017643002`, `'abcd'`→`1139631978`, `'hello'`→`613153351`)와 정확히 일치한다.
- 정렬된 입력과 정렬되지 않은 동일 바이트 입력이 같은 해시를 낸다(길이 36·40·48·100에서 검증).
- 꼬리 바이트의 최상위 비트가 설정되어(`k1`이 음수 int32가 되는 경우) 있어도 블록이 유실되지 않는다.

### murmur3-incremental-api — 증분 해싱 API

- 문자열·`Uint8Array`·`ArrayBuffer` 각각에서 여러 번 나눠 `hash()`한 결과가 한 번에 해싱한 결과와 같다(4바이트 경계가 아닌 지점에서 나눠도 동일).
- `reset(seed)`는 상태를 초기화하고, 인자를 생략하면 시드 0으로 되돌아간다.
- 생성자·`hash()`·`reset()`은 지원하지 않는 입력 타입에 `TypeError`를 던진다.

## Last Updated

해시 믹싱, 다른 realm 바이트 정규화, 정렬 최적화, 또는 증분 API 계약이 바뀔 때 갱신합니다.