# useRestProperties contract

## Requirements

- 직전 커밋 객체와 own enumerable 문자열·심볼 키 집합 및 각 값이 얕게(`!==`) 일치하면 이전 객체 참조를 반환한다.
- 키 추가·삭제·이름 변경, 상속/비열거형 키에서의 변경, 또는 값 참조 불일치가 하나라도 있으면 새 `props` 참조를 반환한다.
- 동일한 `props` 참조로 재렌더될 때는 프로퍼티를 다시 순회하지 않는다.
- Suspense·transition 등으로 중단된 렌더 시도는 이후 커밋 렌더의 비교 기준을 바꾸지 않는다.

## API Contracts

- `useRestProperties<T extends Dictionary>(props: T): T`:
  - **반복 참조 생략**: `useMemo`가 `[props]`에 의존하므로 직전 렌더와 같은 `props` 참조가 들어오면 프로퍼티 getter를 다시 읽지 않고 직전 결과를 재사용한다.
  - **own enumerable 문자열 키 비교**: `Object.keys(props)`로 얻은 키 개수와 각 키의 `props[key] !== previous.value[key]`를 검사한다. 키 순서만 다르고 같은 own enumerable 키 집합과 값을 가지면 이전 참조를 유지한다. 반면 이전 객체에 상속(`Object.prototype.constructor` 등)되거나 non-enumerable로만 있던 키가 incoming 객체의 own key로 들어오면(`key !== previousKeys[index] && !isEnumerable.call(previous.value, key)`), 양쪽 값이 같거나 `undefined`더라도 새 객체 참조를 반환한다. 각 프로퍼티는 루프당 한 번만 읽는다.
  - **심볼 키 비교(`equalRestSymbols` organ)**: 객체 rest(`...rest`)와 spread는 문자열 키뿐 아니라 열거 가능한 심볼 키도 복사한다. `Object.keys`가 심볼을 누락하므로 `equalRestSymbols`가 `Object.getOwnPropertySymbols` 중 `Object.prototype.propertyIsEnumerable`을 통과한 own enumerable 심볼 키 개수와 `Reflect.get` 값(`!==`)을 비교해 심볼 속성의 추가·삭제·값 변경을 감지한다. 비열거형 심볼은 무시한다.
  - **커밋 시점 게시**: 후보 비교 결과는 `useCommitEffect`(`useInsertionEffect ?? useLayoutEffect`)에서 `holder.current`에 기록된다. 따라서 중단된 transition 렌더가 반환한 새 객체는 커밋되지 않으면 폐기되어 다음 정상 렌더의 비교 기준을 덮어쓰지 못한다.
  - **falsy 입력**: `!props`(`null`, `undefined`)일 때는 비교를 건너뛰고 `props`를 그대로 반환한다.

## Acceptance Criteria

### shallow-and-symbol-equality — 얕은 비교 및 심볼 키 감지

- 동일 내용을 가진 새 평면 객체(키 순서 변경, falsy 값 `0`·`false`·`''`·`null`, 동일 배열/함수 참조, 동일 enumerable 심볼 키 포함)는 이전 참조를 유지한다.
- 중첩 객체/배열의 참조가 달라지거나, 값이 변경되거나, 키가 추가·삭제·이름 변경(양쪽 값이 `undefined`인 경우 포함)되면 새 참조를 반환한다.
- 동일 `props` 참조로 재렌더할 때 프로퍼티 getter 호출 횟수가 늘어나지 않는다.

### own-enumerable-guard — own enumerable 및 단회 읽기 보장

- 이전 객체의 프로토타입 체인(`Object.prototype` 포함)이나 non-enumerable 키에만 존재하던 키가 새 객체의 own enumerable 키로 들어오면, 값이 같아도 새 참조를 반환한다.
- 첫 번째 읽기에서만 `undefined`를 반환하고 이후 다른 값을 반환하는 getter가 새 키로 들어와도 재읽기 없이 새 객체 참조를 반환한다.

### commit-isolation — 중단된 렌더 격리

- Suspense로 중단된 transition 렌더 이후 직전 커밋과 얕게 같은 객체로 정상 갱신할 때, 직전 커밋 참조를 유지해 `React.memo` 자식을 리렌더하지 않는다.

## Last Updated

useRestProperties의 얕은 비교 규칙, `equalRestSymbols`의 심볼 비교 범위, getter 읽기 횟수 또는 커밋 시점 캐시 게시 계약이 바뀔 때 갱신합니다.
