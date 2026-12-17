Reading 2 is what the model should state

## 1. What the text gives

현행 [MODEL.md](../../../../src/core/engine/assets/MODEL.md)의 상태 목록을 닫힌 목록으로 읽으면 **5와 6 모두 `price`는 live이고 값과 출력은 `⊥`입니다.** Reading 1입니다. 다만 무효화의 소멸 시점을 직접 정한 문장은 없습니다. [정지된 루트의 초기화 결정](../../../behavior/DECISIONS.md)은 4의 게시 결과와 원본 메모의 복구를 정합니다. 원본에 없던 계산값까지 지정하지는 않습니다.

| Operation | Sources and comparison | Result |
| --- | --- | --- |
| 1 | 로드 범위의 출현 기준은 비어 있습니다. `memo`는 보호되고 `price`에는 보호할 값도 기본값도 없습니다. 출현으로 공식을 적용하고 성공한 해의 선언과 입력을 `K`에 저장합니다. | `{ memo: 'original', price: 2 }` |
| 2 | `/memo`는 가격의 조상도 의존 경로도 아닙니다. 가격의 소스와 키가 유지됩니다. | `{ memo: 'edited', price: 2 }`가 이후 두 실패 동안의 `x₀`입니다. |
| 3 | `@.fail`이 바뀝니다. 주어진 첫 `Solve` 소진으로 새 문맥은 남지만 진단 sweep은 커밋되지 않습니다. 독립적인 계산이 끝났더라도 `M₀`와 `x₀`는 2의 것입니다. | 루트 부재를 게시합니다. 바로 복구하면 보유 소스가 2입니다. |
| 4 | `x₀`에서 살아 있는 루트 슬롯의 원본을 설치합니다. 원본은 2의 출력과 다릅니다. 이 전체 교체는 살아 있던 `price`의 소스를 지우고 그 계산을 무효화합니다. 범위 안의 출현 기준도 비어 있습니다. 첫 `Solve`가 다시 실패하여 설치한 소스만 남고 계산 결과는 저장되지 않습니다. | 루트는 부재입니다. 저장된 메모는 `original`, 가격 소스는 `⊥`, 키는 2의 것입니다. |
| 5 | 2와 선언 및 문맥 입력이 같고 같은 인스턴스가 `x₀`에서 이미 live였습니다. 3과 4의 진단상 부재는 출현을 만들지 않습니다. 4의 무효화를 넘길 항목도 없습니다. 세 항이 모두 거짓이라 `held(price) = ⊥`입니다. | `{ memo: 'original' }` |
| 6 | 메모만 바뀝니다. 가격은 다시 보유 소스를 택합니다. | `{ memo: 'later' }` |

근거는 Objects 82, 86–96, Output 119–138, derived 197–206, How a write is judged 274–283, Settlement 322, 345, A load 387–395, Resets 411, The delivery 434입니다. `c = out|Dep`에는 160, 214행과 일치하도록 식이 읽는 문맥 입력도 포함해 읽었습니다.

모호한 부분은 세 곳입니다.

- 201행의 “since the previous Solve”는 직전 시도와 직전 성공을 구별하지 않습니다. 200행의 “previous solved state”, 206행의 “keys change only at its end”는 성공을 가리키지만 키와 무효화는 서로 다른 입력입니다. “that it has consumed”도 소비 시점을 정의하지 않습니다. 282행은 발생 조건만 정합니다.
- 86행의 “is this list”에 무효화는 없고 96행의 만료 목록에도 그 이름은 없습니다. 이를 “write provenance”에 포함할 수는 있습니다. 결정적인 제약은 345행이 `M₀`와 `x₀`를 고정하고 소스와 진단 읽기 어디에도 쓰기 종류를 남기지 않는다는 점입니다. “직전 성공”만으로 읽으면 5를 결정할 정보가 빠집니다.
- 411행의 “no live target”과 274행의 “the solved state the step started from”은 진단 게시와 성공 상태가 갈릴 때의 대상을 명시해야 합니다. 322행의 빈 범위 기준을 대상 조회보다 먼저 쓰면 정상적인 초기화조차 불가능합니다. 여기서는 대상과 기존 자손을 `x₀`에서 정한 다음 출현 기준을 비웠습니다. 411행의 “by loading”과 282행의 “whole write” 사이에도 명시적 연결이 필요합니다.

## 2. Purpose and guarantees

**설치한 전체 쓰기의 효력은 그 소스와 함께 다음 해에 도달해야 합니다.** 27, 35행은 계산을 해의 일부로 두고 337행은 어느 작성자의 쓰기에도 같은 staleness를 적용합니다. 345행이 실패해도 보존하는 입력에는 자손을 교체한 쓰기가 있습니다. 그 쓰기의 소스 변경만 남기면, 한 번도 완성된 해가 그 교체를 처리하지 않았는데도 다음 해는 지워진 자손을 직접 수동으로 지운 것처럼 취급합니다. 반대로 첫 해가 성공하고 나중에 실패했다면 이미 계산까지 포함한 첫 해를 선택합니다. 이 두 체크포인트의 차이가 소비 시점을 정할 근거입니다.

Reading 1 자체는 T5를 위반하지 않습니다. 정보를 버리고 항상 같은 답을 내도 재실행은 가능합니다. T7a는 성공한 로드의 수용된 초기 부분을 보호하며 원본에 가격이 없습니다. T8의 초기화 순서도 실패한 로드를 다음 문맥 입력에서 끝내라는 보장이 없습니다. T7b와 T9′는 루프 없는 경우에 한정됩니다. 여기에는 루프가 있고, 5의 출력을 다시 로드하면 비어 있는 가격을 채울 수 있어 T9′의 무충전 조건도 성립하지 않습니다. 루프 없는 변형에서도 이런 채움은 T7b가 허용합니다. 따라서 재로드 차이는 증상이며 이 정리들만으로 2를 강제할 수 없습니다.

**T5가 실제로 요구하는 구별**은 다음과 같습니다. 첫 로드 후 실패 문맥을 적용한 상태에서 A는 루트에 `{ memo: 'm', price: 9 }`를 한 번 쓰고 B는 `/memo`에 `'m'`, `/price`에 `9`를 따로 씁니다. 실패가 이어져 성공 기준과 키가 그대로이고 두 경로의 최종 소스도 같습니다. A에서만 가격의 조상을 교체했습니다. Reading 2의 복구 결과는 A가 2, B가 9입니다. 아래 실행에서는 진단까지 같았습니다. 이 차이를 숨은 이력으로 구현하면 T5가 깨집니다. 228행과 96행이 배제하는 예외, 보고, 이전 조건 결정은 필요 없습니다. 성공 여부가 정해지기 전에 쓰기 자체가 만든 사실만 있으면 됩니다.

## 3. Comparison

| Reading | Fit and state | Failure and cost |
| --- | --- | --- |
| 1 | 현재 상태 목록과 체크포인트에 맞습니다. “previous Solve”를 시도로 읽습니다. 추가 상태가 없고 5와 6은 `⊥`입니다. | 매번 작업용 표시를 버립니다. 성공한 해에서 던진 식은 원래 키를 유지하고 전체 쓰기만으로 재시도하지 않습니다. 실패한 시도도 해당 효과를 없애므로 두 번째 실패가 와도 되살릴 수 없습니다. 경계 간 저장 비용은 없습니다. |
| 2 | 86–96, 201–206, 282, 345행 등을 아래처럼 명확히 해야 합니다. `M`과 별도로 인스턴스 트리에 미소비 무효화 `I`를 둡니다. 5에서 2를 저장하고 6은 그 2를 유지합니다. | 연속 실패는 합집합을 보존합니다. 한 해 안에서 식이 던져도 해가 성공하면 표시는 소비하고 원래 키는 유지합니다. 해 자체가 실패하면 소비하지 않습니다. 영향받은 생존 인스턴스 수에 비례해 표시를 저장하고 복사·이동·폐기합니다. 조상 범위로 압축하려면 이동 뒤에도 같은 대상을 골라야 합니다. |
| 3 | 5와 6은 2지만 92, 206, 345행의 키 보존과 충돌합니다. 253행도 기본값 쓰기에서 자손 키를 유지합니다. 별도 상태 없이 키를 지우면 연속 실패에도 손실이 남습니다. | 같은 입력의 기존 키가 있던 식이 던지면 지워진 키가 계속 불일치를 만들어 다음 무관한 입력에도 재시도합니다. `derivedFailureStaleness.test.ts`의 핵심 반례입니다. 키 삭제는 대상 순회가 필요하고, 원래 키를 복구하려면 삭제 전 키와 무효 여부를 보관해야 하므로 2의 비용이 돌아옵니다. |
| 4 | 5와 6은 이 사례에서 2입니다. 96, 322, 341, 345, 395, 411, 419행이 한 연산에 한정한 범위, 보호, 출현·주입 기준, 모드의 수명을 바꿉니다. 그 전부와 겹친 입력의 적용 순서를 `σ`에 넣어야 T5를 논할 수 있습니다. | 두 번째 실패 뒤 어느 초기화와 보호를 완성할지, 중간 수동 쓰기와 모드 중 무엇이 이길지 추가 규칙이 필요합니다. 성공한 해의 throw까지 재생하면 206행을 깹니다. 첫 해 실패만 보류해도 범위별 스냅샷과 충돌 처리가 필요하며 끝난 호출의 반응을 뒤로 미룹니다. |

네 해석 모두 276, 283행의 동등 판정을 먼저 지켜야 합니다. 동등하여 버린 쓰기는 새 무효화도, 키 삭제도, 보류 작업도 만들지 않으며 기존 것을 소비하지도 않습니다. 한 단계의 모든 쓰기가 탈락하면 다음 해가 없습니다. 1은 남길 것이 없고 2는 `I`, 3은 이미 잃은 키 상태, 4는 보류한 범위를 그대로 둡니다. 동등 판정은 앞선 쓰기를 덮은 작업값과 misfit을 보고, 통과한 전체 쓰기의 무효화는 단계 시작 출력과 비교합니다. 두 비교는 다릅니다.

T12에 따라 배치에서도 각 호출의 결과를 다음 호출로 넘깁니다. 1은 각 경계에서 만료하고 2는 각 성공한 해에서 소비하며 3은 각 쓰기에서 키를 잃습니다. 4도 각 접두 구간에 보류 상태와 진단을 그대로 노출하는 새 fold를 정의해야 합니다. 배치 끝에서만 재개하거나 앞선 실패 보고를 없애면 T12 위반입니다.

1–3 모두 복구 시 기존 형제의 기본값은 돌아오지 않습니다. 245행의 진입 시 부재 조건이 거짓이고 로드 범위가 끝났습니다. 새 인스턴스는 별도입니다. 266행의 `x_seen = x₀`에 비춰 새 부착이나 입력 변화만 주입을 일으킵니다. 예컨대 메모는 `edited → original`이므로 발화할 수 있고 가격은 1에서 `2 → ⊥`, 2·3에서 `2 → 2`입니다. 4는 빈 기준으로 기본값과 부착 발화를 다시 열고 보호까지 적용하므로 같은 입력의 핸들러도 실행될 수 있습니다. 이 차이는 계산값 하나보다 넓습니다.

## 4. Proposed model text

아래는 변경 제안입니다. 539행의 “new memory in the whole state”에 해당하므로 채택에는 승인이 필요합니다. 일곱 항목 중 인스턴스 트리에 표시를 넣어 `M₀` 보존을 그대로 둡니다.

### Principle and Objects (17, 27, 86–96)

17행과 모든 호출에서 `Solve(S, M, P, I)`로 쓰고 27행의 마지막 문장, 91행의 트리 항목, 96행의 작업 메모리 설명을 다음과 같이 보완합니다.

> A derived field compares its dependency key with the preceding solution and reads the outstanding whole-write invalidations in the same Solve.
>
> The instance tree also carries I, the set of instances invalidated by whole writes since the last successful Solve. It starts empty. A surviving instance takes its membership with it when it moves. Retiring an instance removes it from I. A fresh instance appears under the ordinary appearance rule.
>
> I₀ is the incoming set. Write provenance expires with the operation. The invalidations of installed writes belong to the store and survive until consumed.

### Derivation (197–206, 214, 228)

197행의 입력 표기와 200–201행을 명확히 하고 206행의 throw와 마지막 키 갱신 시점을 다음처럼 씁니다. 202–203행의 값 선택은 유지합니다.

```text
c         = the readings of Dep, including the context inputs of the expression
K(p)      = the incoming comparison key of p, possibly absent
stale(p)  ⇔  (d, c) ≠ K(p)  ∨  p appeared  ∨  p ∈ I
```

> Every evaluation within a Solve uses the same incoming keys and I. Only a successful Solve advances keys and consumes all of its incoming I, including for a formula held by the mode or the load filter. A throwing expression keeps its incoming held value and key, an absent key included. If the Solve succeeds, that whole write alone gives no retry. A failed Solve consumes nothing, even for an expression evaluated before exhaustion.

214행의 “whole-write invalidation”은 “membership of the target instance in I”로 구체화합니다. 228행의 “Nothing about a failure persists in σ”는 94행의 진단 읽기와도 혼동되므로 범위를 좁힙니다.

> No exception, failure report or failed decision is carried to the next operation. The diagnostic readings supply the published view. An invalidation records an installed write and carries no outcome of an evaluation.

### Reactions and Settlement (253, 274–283, 321–332, 341, 345, 353)

253행의 키 보존과 276행의 동등 쓰기 규칙은 유지합니다. 274행의 단계 시작 상태와 282행의 발생 조건을 다음처럼 연결합니다.

> The solution starting a caller step is x₀. For a reaction step it is the solution the reaction reads. The empty appearance baseline in a load scope does not erase the solution used to identify the target and compare the replacement.
>
> After the equality test, an effective whole write whose value differs from the path's output at the start of the step adds its surviving strict descendant instances to I. No other write adds an invalidation. Only a selected derived rule reads it. An equal write dropped at its address leaves I untouched.

동일 인스턴스에서 나중에 선택되는 선언도 처리하도록 자손 인스턴스로 정의했습니다. 계산 선언이 전혀 없는 유형은 구현에서 생략할 수 있습니다. 322, 325, 328, 331행의 각 설치와 호출을 다음 표기로 통일합니다. `P`, `x_seen`, `L` 및 반응 순서는 그대로입니다.

```text
(S, I) := (S₀, I₀) ⊕ w
(S, I) := (S, I) ⊕ proposed default write
(S, I) := (S, I) ⊕ W
```

> Each installation above updates the sources and I together. At each call, x := Solve(S, M, P, I). On success set I := ∅ before the next reaction. On failure select the checkpoint under The budget error without advancing P or L.

341행의 모드와 345행의 두 체크포인트, 353행의 커밋을 함께 고칩니다.

> A successful Solve with automatic writes off consumes I under the same rule. Each Solve uses the mode of its own operation.
>
> If the first Solve succeeded, commit that first solution with its memory and empty I. Discard all later reaction writes and their invalidations. If the first Solve failed, store (S₀, I₀) ⊕ w as installed before that Solve. Memory stays M₀ and x₀ remains the baseline of the next settlement. Publish the diagnostic readings as specified above for loop exhaustion.
>
> A commit stores the sources, keys and marks of the selected checkpoint with no outstanding invalidations.

345행의 독립 교체, 소진 루프의 진입 교체 비활성, 양쪽 오류 보고 문장은 유지합니다. 첫 해 직후의 집합을 저장해야 나중에 실패한 반응의 무효화가 다음 호출로 새지 않습니다.

### A load, Resets and Edge (387–395, 411, 419, 434)

> A load installs a whole replacement at each root of its scope. A reset selects its live targets in x₀ before establishing the empty appearance baseline. Initialization still takes place when the original equals the output. Apply the whole-write difference test to each scope root for I.
>
> Load protection, the empty baselines and the opportunity to give defaults in that scope end with the operation, including on a budget error. Only the selected checkpoint survives. A reset clears interaction flags at its selected commit. A failed first Solve leaves interaction memory in M₀.
>
> Each batch member selects its own checkpoint and passes the resulting whole state to the next member. A diagnostic publication changes neither x₀ nor the outstanding invalidations of the installed store.

여기서 초기화 자체와 일반 쓰기의 동등 탈락을 구분하는 것은 제안한 선택입니다. 411행의 원본 정렬과 상호작용 초기화는 출력 동등만으로 생략할 수 없습니다. 434행의 게시 비교와 337행의 updater 입력은 계속 게시값을 사용합니다. 419행의 “settles and commits”는 첫 해 실패에도 커밋한 것처럼 읽혀 위의 체크포인트 표현으로 바꿉니다.

### Properties and proofs (450–511)

새 정리 행은 필요 없습니다. T5의 명제와 일곱 항목 수는 그대로이고 **증명 전제와 참조 범위**가 바뀝니다.

- T5 Status와 490행의 “T5 needs no additional state”를 교체합니다. “The seven-part state includes I in the instance tree. Equal stores and ordered writes give equal invalidations, and the selected checkpoint determines which survive. No history of attempts is needed.”
- 478행 T5에 “Derivation: derived”, “Reactions: how a write is judged”, “Settlement: the loop, a load”를 추가합니다. T1의 입력에는 `I`, T3의 완성된 해에는 해당 호출이 받은 `I`가 포함됩니다. 494행의 동일 입력 귀납과 500, 502, 504행의 구현 의무에는 “Include I in replay and in each affected formula's consumed facts.”를 반영합니다. C7의 캐시도 이 차이를 보존해야 합니다.
- T12의 486행에 “Objects: whole state”를 추가하고 511행에 “Pass the selected store, including I, to the next member.”를 넣습니다. T8에는 “Reactions: how a write is judged”를 추가합니다. 470행에 따라 연결된 증명들을 재검토해야 합니다. T2의 정렬된 설치 순서, T4·T11의 과금 단위, T7a·T7b·T9′의 적용 조건은 바꾸지 않습니다.
- T1의 `derivedFailureStaleness.test.ts`는 성공한 해 안의 throw 근거로 유지합니다. T5와 T12에는 실패 후 상태 복사와 배치 접두 구간을 각각 검증하는 테스트가 생기면 그 참조를 추가합니다. 현 작업본의 `detachedSubtreeReset.test.ts`는 루트 복구 예의 근거로 411행에서 연결할 수 있습니다. 이 예만으로 T5 재실행을 검증했다고 쓰지 않습니다.

## 5. Boundary cases

- **범위와 수명.** `/box` 아래에서도 같은 규칙을 씁니다. 진단상 숨은 대상과 이미 성공적으로 떠난 대상을 구별합니다. 일반 비활성 대상은 건너뜁니다. 가상 그룹은 각 실제 멤버 범위를 한 번에 설치합니다. 배열에서 `/rows/1`이 이동하면 문자열 경로만 저장한 표시는 잘못된 항목을 다시 계산할 수 있습니다. 타입 교체, 제거, terminal 전환으로 끝난 수명에는 표시를 넘기지 않습니다.
- **실패 사이의 입력.** 무관한 쓰기도 첫 해가 실패하면 기존 표시가 남습니다. 성공하면 그 자리에서 소비합니다. 다른 범위의 교체는 합치고 같은 범위의 반복은 중복을 만들지 않습니다. 4 뒤에 직접 `/price = 9`를 써도 계속 실패했다면 앞의 조상 무효화는 남아 5에서 2가 됩니다. 반대로 조상 교체 없이 가격만 썼다면 9가 유지됩니다. 복구 호출의 자동 쓰기가 꺼져 있으면 빈 소스를 유지한 채 소비하고, 이후 켜도 그 이유만으로 재시도하지 않습니다.
- **로드와 보호.** 새 폼에는 성공한 `x₀`가 없어 첫 성공에서 출현할 수 있습니다. 기존 폼의 전체 재로드는 387행의 동일 타입 수명과 345행의 기존 기준을 보존해야 합니다. 원본 스냅샷 교체와 출현 기준 초기화는 별개입니다. 실제 작업본은 전체 로드 시 `settleInput.ts`에서 `baseline`을 비워 기존 형제 기본값까지 돌아왔습니다. 이 차이를 초기화의 근거로 쓰면 안 됩니다. 또 원본에 수용된 가격 9가 있으면 보호가 루프 자체를 막을 수 있습니다. 보호 만료를 시험하려면 별도 루프가 첫 해를 실패시키는 사례가 필요합니다.
- **적용 범위의 한계.** 계산 필드 자체를 초기화하면 그 필드는 자신의 엄격한 자손이 아닙니다. 같은 출력의 초기화, 원본이 없는 슬롯, 무효화 없이 로드 출현만으로 계산할 자리도 모두 첫 로드와 같아진다고 약속할 수 없습니다. 작업본의 `applyInputWrites.ts`는 reset이면 차이 검사 없이 표시하고 load는 표시에서 제외합니다. 실패 뒤 비교에도 게시 진단을 사용합니다. 이 세 선택은 위 제안과 별도 대조가 필요합니다.

## Evidence and limits

### Derived from the text

1–5절의 판정과 영문은 모델에서 도출한 해석 및 수정 제안입니다. 루프 소진은 제시된 사례와 아래 실행에 근거합니다. 현재 인터프리터의 선택을 규범으로 삼지 않았습니다.

### Ran

`git archive`로 `HEAD`(`c9ce3857d`)의 참조 디렉터리를 저장소 밖에 풀고 설치된 `tsx/cjs`로 두 사본의 `step`을 직접 호출했습니다. 표의 가격은 복구와 다음 메모 쓰기에서 같았습니다.

| Probe | HEAD | Working tree |
| --- | --- | --- |
| 루트 4의 출력 | `{}` | `⊥` |
| 기본 순서, 중첩 `/box`, 4 뒤 무관한 문맥 변경으로 한 번 더 실패, 3–5 배치의 최종 가격 | live, 값과 출력 없음 | live, 2 |
| 형제 `flag` 기본값 `'D'` 추가 후 초기화 | 가격과 flag 없음 | 가격 2, flag 없음 |
| 같은 형제를 두고 초기화 생략 | `edited`, 2, D | `edited`, 2, D |
| 4를 전체 load로 대체 | `original`, 2, D | `original`, 2, D |
| 자동 쓰기를 끈 복구 | 가격과 flag 없음 | 가격과 flag 없음 |
| 4 뒤 가격 9 직접 쓰기 | 9 | 2 |
| 원본에 가격 9 포함 | 4 성공, 9 | 4 성공, 9 |

2절의 A와 B는 작업본에서 `isDeepStrictEqual`로 비교했습니다. A에서 `pendingWhole`만 제외하면 B와 같았습니다. A와 그 `structuredClone`은 복구 시 2, 해당 항목을 제외한 복사본과 B는 9였습니다. 배치의 마지막 출력과 누적 오류를 관찰했으며 접두 구간 전체를 비교하지는 않았습니다.

### Not checked

제품 엔진, 전체 테스트, 성능 측정, 증명 전체의 재검증은 수행하지 않았습니다. 배열 이동, 별도 실패 루프 아래 보호값, throw와 소진의 동시 발생, 동등 초기화와 주입 변형은 실행하지 않았습니다. 모델과 코드에는 변경을 적용하지 않았습니다.

## Re-review of the applied text

The applied text does not hold: recovery equality is unspecified, and the stated whole state is insufficient for replay.

Reading 2의 결론은 유지합니다. 실패 중 설치한 전체 쓰기의 표시는 다음 성공한 해까지 남고, 원래 장면의 복구 가격은 2이며, 기존 형제의 기본값은 돌아오지 않습니다. **그대로 승인하기에는 모델 내부 충돌이 6건 있습니다.** 아래는 같은 원인의 여러 문장을 한 건으로 센 결과입니다. 동등 판정의 공백과 인터프리터의 추가 결함은 이 수에 넣지 않았습니다.

### 1. Consistency from the top

행 번호는 검토한 작업본의 [MODEL.md](../../../../src/core/engine/assets/MODEL.md) 기준입니다. 표의 영문은 각 문장에서 바꿀 부분과 대체 문구입니다.

| ID | Lines and present text | Conflict and replacement |
| --- | --- | --- |
| C1 | 19–24 “commit”, “after the commit only”, `Edge(pub(σ_first), pub(σ_last))` ↔ 349, 436–438, 467 | 첫 해 실패 때 커밋 없이도 진단과 오류를 전달합니다. 양 끝이 같아도 중간 오류가 다릅니다. “Settle selects a checkpoint and returns the resulting state and member records. Fold the states in call order and concatenate the records. Edge takes both published endpoints, the ordered reports and the cleared identities after settlement.” 23–24행도 이 세 입력군을 넘기도록 바꿉니다. |
| C2 | 84 “A held write resolves its instance's current path” ↔ 276 “For target selection ... the solution starting a caller step is x₀”, 415 “selects its live targets in x₀” | 실패한 삽입도 소스 정렬을 바꿉니다. 옛 주소에 남은 다른 인스턴스에 쓸 수 없습니다. “Use x₀ for eligibility. Resolve a held target by its surviving identity in the installed alignment. Refuse a retired target. For an addressed write, resolve the current slot at the address.” 이동 뒤 차이 비교도 아래 2절처럼 대상을 고정해야 합니다. |
| C3 | 224 “derived members at held”, “An appearing derived member ... is computed during the loop's first run” ↔ 204–208, 345, 395–396, 523 “its sweeps start from held values” | 출현해도 모드·보호·기본값 보류가 적용됩니다. 523행은 예외를 잃었습니다. 3절의 시작 레지스터 규칙으로 교체하고 523행은 “A loop can have several stable solutions. The canonical start under Order of evaluation and loops can select a different one on reload.”로 줄입니다. |
| C4 | 226 “A restart keeps the counts and latest charged tuples” ↔ “resumes from the first layout's charge count and last tuple”, 498 “retain their charges and latest charged tuples” | 첫 실행, 유료 재시작, 재사용, 재시작 순이면 최초 기록과 최신 기록이 다릅니다. “A reuse adds no charge. On every restart continue from each member's latest count and last charged tuple in this Solve.” |
| C5 | 276–278 “a write is dropped as equal exactly when ...”, 285 “opens no further step” ↔ 391 “A load installs a whole replacement”, 415 “Initialization still takes place when the original equals the output.” | 같은 값의 초기화에서 한쪽은 종료하고 다른 쪽은 설치합니다. “A load or scoped reset installs its input even on equality. It bypasses the drop test and still takes the difference test for I. Apply the following drop test to ordinary caller and reaction writes.” 284행의 “After the equality test”도 “For each installed whole replacement”로 바꿉니다. |
| C6 | 86–94 “is this list”, “the form context”, “the last successful commit x₀” ↔ 360 “all from the preceding successful commit, its selected schemas included”, 459 “Equal whole states produce equal observations” | 실패 뒤에는 현재 문맥만으로 이전 성공의 resolver 입력을 복원할 수 없습니다. 93행에 “x₀ also retains the context and selected callback schemas of that commit, including the parent and root schemas needed by departure resolvers.”를 넣습니다. 4절에 반례가 있습니다. |

C1과 C6의 누락은 `HEAD`에도 있습니다. C2는 제 첫 제안에서 이동 뒤의 경로와 자격을 한데 묶었던 오류입니다. C5 역시 첫 제안에서 일반 동등 규칙의 예외를 278행에 쓰지 않았습니다. `I` 자체의 수명은 91, 96, 203, 208, 216, 284, 324–337, 345, 349, 357, 391, 399, 415, 423, 438행에서 같은 방향입니다. 첫 해 실패는 저장이고, 357행의 커밋은 성공한 해를 선택할 수 있을 때만 적용됩니다.

**중복과 남은 옛 표현.** 91·96행의 존속, 96·230행의 보고 비보존, 208·230행의 throw, 208·345행의 모드, 278·284행의 동등 탈락, 327·330·337행의 호출과 비우기, 349·357행의 빈 집합, 349·415행의 메모리, 349·438행의 성공 기준은 각각 같은 규칙을 다시 설명합니다. 391·415행의 범위 출현·보호, 423·467·515행의 fold, 216·468·504행의 소비 사실도 정의와 적용의 관계입니다. 적용 위치에는 짧은 참조만 있어도 됩니다. 459·494행의 세 문장은 그대로 반복되므로 494행에는 귀납 단계를 씁니다. 359·370행의 `S₀ ⊕ w`는 소스만 복원한다는 뜻으로 “the source projection of (S₀, I₀) ⊕ w”로 한 번 정의합니다. 이 복원이 소비한 표시까지 되살리지는 않습니다.

**HEAD 대조.** [H6e](H6-JUDGE.md#h6e-outstanding-invalidations)의 첫 표는 인계본의 상태입니다. “미반영”으로 적힌 로드·초기화·배치·증명은 뒤 표와 작업본에 있습니다. 27행의 계산 분류는 35행, 예외 결정 비보존은 96·230행, 배치의 개별 처리와 성공 기준은 349·423행에 남습니다. 독립 교체와 실패 보고도 유지됐습니다. 다만 표에 교체 전후 문장이 있어도 다음 약화의 의미는 설명되지 않았습니다.

- 이전 200행의 `K = (d,c)`가 201행에서 “incoming comparison key”만 남았습니다. 208행의 “stores its value and K”를 문자대로 따르면 받은 키를 다시 저장할 수 있습니다. “K(p) is the last stored pair (d, c), or absent. Advancing it stores the current pair.”로 복원합니다.
- 이전 206행의 “incoming memory”가 208행의 “incoming keys”로 좁아지고 “only when the staleness rule next applies”가 빠졌습니다. 204행은 값 선택식이라 호출 자체와 오류 보고를 제한하지 않습니다. “All evaluations read the same incoming M and I. After a throw, evaluate again only when stale under the current mode and load filter.”를 권합니다.
- 이전 411행의 “every field ... as on remount”는 415행에서 “interaction flags in its scope”로 줄었습니다. “At the selected commit clear Edited and Touched for every field in the reset scope.”로 범위를 보존합니다. 이전 490행의 소스와 선택 결정성도 494행에서 `I` 서술로 대체됐습니다. 4절의 귀납에 함께 넣어야 합니다.

### 2. Adaptations and the two comparisons

**두 기준을 나누는 변경에 동의합니다. 현재 문장만으로 두 번째 기준을 찾을 수는 없습니다.** [결정 77행](../../../behavior/DECISIONS.md#what-survives-a-loop-budget-error)의 `0 → 5 → 0`에서 마지막 0은 성공 출력과 같지만 실패 때 설치한 5를 되돌립니다. 276행 마지막의 “output of the solved state the step started from”과 278행의 “complete solution that starts the step”은 여전히 `x₀`로 읽힙니다. 341행의 updater **값**은 게시된 노드의 값입니다. 주소 동등 판정의 **출력**과도 다릅니다.

276–278행을 다음처럼 구분하는 방안을 권합니다. 마지막 소스 확인은 결정 77행만으로 강제되지 않습니다. 현 구현이 이미 하는 일을 계약으로 채택할 때 필요한 문구입니다.

> Resolve the target before testing equality. For the difference test against a caller replacement use the output of the corresponding instance in x₀, or absence if it had no reading. For a reaction use the solution it reads. Freeze that comparison before applying any write of the step.
>
> For the drop test start from the published readings at caller entry, including a diagnostic publication, or from the solution a reaction reads. Overlay earlier writes of the step in order. Use the same starting readings for liveness and selected types, and the working source for misfit. After a failed first Solve, drop an otherwise equal caller write to an installed slot only if applying it to the stored portion would leave that portion unchanged. For a merge, apply the patch to that portion for this check.

예를 들어 독립 루프 실패 중 `/box ← {price:9}`를 쓰면 공식이 진단에 2를 표시해도 설치된 소스는 9입니다. 이어 `/box/price ← 2`는 게시값과 같고 misfit도 없습니다. 구현은 이를 설치하고 다시 실패합니다. 278행의 “exactly when”에는 이 세 번째 검사가 없습니다. 단순히 “published”로만 고치면 이 사례는 여전히 어긋납니다. 일반 반응에서는 중간 쓰기와 단계 시작 기준을 별개로 둔 것이 맞습니다.

| H6e adaptation | Judgment |
| --- | --- |
| 27, 91의 네 독립 문장, 96의 `I₀`와 provenance | 의도와 같습니다. 27의 “preceding solution”은 예외 때 더 오래된 키를 유지하므로 “incoming key”가 정확합니다. 91의 이동·폐기는 C2의 주소 해석까지 확장해야 합니다. |
| 197–208의 식 분리, 모드·보호 고정, 정상 결과·거부·throw 및 테스트 참조 | 고정 입력과 결과 처리의 취지는 같습니다. 위의 키 정의와 재시도 조건을 복원해야 합니다. 보호 입력은 고정하고 선택된 종류에 따른 수용 판정은 339행처럼 다시 합니다. |
| 276의 호출자와 반응, 324의 범위 주석, 327·330의 성공 경로 | 비교 분리는 타당합니다. 반응에서는 대상 선택도 그 해를 따릅니다. `P`와 `x_seen`만 비우는 주석은 옳습니다. 실패 분기는 두 호출에서 다음 대입보다 먼저 빠져야 합니다. |
| 349의 첫 성공·이후 폐기, 첫 실패·메모리·기준, 진단과 독립 교체, 357의 비활성 소거 | 모두 제안과 같습니다. 226의 첫 sweep 전 소진 대체값을 94·349에서도 참조해야 합니다. |
| 391·399·415의 설치·종료·상호작용·테스트, 423·438의 배치·게시 | 제안과 같습니다. 415의 대상은 subtree reset에 한정하고 C5의 예외를 명시합니다. 새 폼의 전체 로드는 기존 live 대상이 필요 없습니다. |
| 454–515의 증명·참조, T8과 T1의 기존 근거 | T8의 쓰기 판정 참조는 이미 있었으므로 추가가 필요 없었습니다. T5·T12의 새 파일 참조는 각각 복사와 접두 구간을 검사합니다. 4절의 전제까지 검증하지는 않습니다. |

### 3. Part D

- **224.** 203행의 출현은 stale 여부를 결정합니다. 224행에서 필요한 추가 정보는 첫 평가 전에 다른 멤버가 무엇을 읽느냐입니다. “starts stale”는 중복이고 “is computed”는 조건이 너무 넓습니다. “At each canonical start, a derived register starts at held. Before an appearing member's first evaluation, omit its dormant value from the projection when automatic writes are on and no initial or inherited value supplies the place. Evaluate the selected rule in sweep order under derived and A load.” `I`만으로 stale인 기존 live 멤버는 이 생략 대상이 아닙니다. 생략은 소스 삭제도 아닙니다.
- **226의 ledger.** C4처럼 최초 레이아웃으로 되감으면 안 됩니다. 같은 튜플의 재평가는 과금되지 않으므로 “65th attempt”도 “65th charge”로 바꿉니다. `solve.ts:267–281,676–682`는 재사용 때 재과금하지 않고 가장 최근 튜플을 비교합니다. 별도의 가상 장부는 필요 없습니다.
- **226의 진단.** 직전 실행의 완성 sweep을 되살리지 않는 규칙은 `I`와 양립합니다. “On exhaustion restore the last complete sweep of the current run, or its canonical start if none completed.” 첫 실행에도 적용합니다. `solve.ts:392–404`는 매 sweep 직전의 레지스터를 복원합니다. 복원은 성공이 아니므로 표시를 소비하지 않습니다. 94·349행의 “last complete sweep”은 “diagnostic readings under Order of evaluation and loops”로 연결합니다.

### 4. Proofs read through

네 정리의 Exact statement 열은 `HEAD`와 같습니다. 바뀐 것은 T1·T3·T5의 Status, T5·T12의 테스트 및 의존 행, 귀납과 구현 의무입니다. T1·T3 의존 행 자체는 그대로입니다.

- **T1** (454, 478, 498, 504). 한 해에 받은 집합을 고정하고 각 대상의 멤버십을 비교하면 같은 입력에서 재사용 판정이 같습니다. 504행의 “Include I”는 216·468행처럼 “Include the target instance's membership in I”가 정확합니다. 집합 전체의 변화로 무관한 루프를 재시작하면 과금이 달라질 수 있습니다. C3·C4를 해소해야 시작값과 최신 과금 기록까지 귀납이 닫힙니다. 17행의 함수 표기에는 모드, 보호, 문맥 등 고정 매개변수가 암묵적입니다.
- **T3** (456, 480, 494, 498, 506). 327·330행에서 실패 시 즉시 빠져나가면 반응은 방금 성공한 해만 읽습니다. 식이 사용한 것은 받은 `I`이고 반응이 쓰기를 시작할 때 집합은 비어 있습니다. 456행의 “that settlement's memory”는 “the inputs of that Solve, including its incoming M and I”로 좁히는 것이 맞습니다. 이 전제에서 성립합니다.
- **T5** (459, 482, 494, 496, 508). “Equal stores and ordered writes”만으로 부족합니다. 동등 탈락은 게시·설치 상태에, 무효화는 성공 출력과 정렬에 의존합니다. 더구나 C6의 두 이력은 `x = go ? (x ?? 0) + 1 : 0`인 독립 루프와 `active = !@.hide`인 문자열 필드를 둡니다. 그 필드의 departure resolver는 이전 성공 문맥의 `label`을 반환합니다. `go=false`에서 각각 A와 B 문맥으로 같은 값을 로드한 뒤 `go=true`로 실패시키고, 똑같이 `{hide:true}`로 바꿔 다시 실패시킵니다. 현재 상태에서 인터프리터의 `committedCallbacks`만 달랐습니다. 같은 `go=false`로 복구하자 보관값이 A와 B로 갈렸습니다. 93행에 그 입력을 포함한 뒤 494행을 “Equal whole states and equal inputs select the same targets, comparisons, ordered installations and surviving invalidations. The same Solve and checkpoint then give equal observations and equal next states.”로 바꿉니다. 482행에는 T1과 The delivery의 게시 기준을 연결합니다. 96행의 `σ` 밖 이력이 필요 없다는 주장은 이 조건에서만 맞습니다.
- **T12** (467, 490, 494, 515). 같은 초기 상태에서 같은 호출을 순서대로 적용하면 각 접두 구간에서 같은 체크포인트와 `I`를 얻습니다. 실패에는 새 커밋이 없으므로 “equal commits and readings”를 “equal resulting states and published readings”로 고치고 C1처럼 보고와 초기화된 식별자를 따로 누적합니다. 490행에 T5를 연결하면 이 귀납의 전제가 드러납니다.

나머지 정리는 표와 영향을 읽었습니다. 과금 단위와 성공한 로드의 보호·재로드 조건 자체는 바뀌지 않았습니다. T2·T4·T6·T7a·T7b·T8·T9·T9′·T10·T11을 독립적으로 재증명하지 않았습니다. 문서에서 여러 번 쓰는 `H`의 단일 정의도 찾지 못했습니다.

### 5. Interpreter and individual expectations

**일치하는 부분.** `applyInputWrites.ts:119–163`은 교체 전 대상의 엄격한 자손을 수집하고 설치 뒤에도 남은 `slot.instance`만 더합니다. `birthPending`은 제외합니다. `solveInputLayout.ts:65–82,102,142`는 사라진 수명을 빼고 오류면 비우기 전에 반환합니다. `solve.ts:469–473`과 `solve/consumedFacts.ts:124–125`는 같은 멤버십을 봅니다. 키 저장에 쓰는 `slot.id`와 구별됩니다. `advanceDerived.ts`는 throw 때 키 갱신을 건너뛰고 모드 off에서도 정상 키는 갱신합니다. `settleInput.ts:463–541,749–756`은 설치 사본과 첫 성공 사본을 구분합니다. `copyState.ts`의 독립 집합 복사, `fixtures/stateReplay.setup.ts`의 노출, `step.ts`의 멤버별 전달도 맞습니다. 직접 Solve를 부르는 두 곳의 빈 집합은 해당 호출에서 앞선 전체 쓰기가 없다는 뜻입니다.

**차이가 있는 부분.** 주소 동등 판정의 진단·소스 확인은 2절과 같습니다. 일반 쓰기와 하위 초기화의 차이 검사는 `comparisonStart`, 반응은 `work.current`를 사용합니다. 전체 로드는 6절의 결손이 있습니다. `settleInput.ts:336–343`은 하위 초기화 시작 때 키까지 삭제합니다. 첫 해 실패라면 473행이 복구하지만 **초기화의 해가 성공하고 식만 던지면** 208행이 보존하라고 한 키가 이미 없습니다. 모드 off로 빈 `box`를 로드하고 같은 모드로 가격 9를 쓴 다음, 매번 던지는 `@.cost()`를 모드 on으로 `/box` 초기화에서 평가했습니다. 키 개수는 1에서 0으로 줄었고 다음 무관한 메모 쓰기에서도 예외가 재보고됐습니다. 출현과 기존 키 삭제를 분리해야 합니다. 247행의 default mark도 이미 채운 동일 수명의 재초기화에서 언제 새 기회를 얻는지 명시해야 합니다.

| New case, by starting line | Expectation and basis |
| --- | --- |
| `detachedSubtreeReset:92,168` | 루트 부재, 원본 메모와 2, 정상 폐쇄 뒤 초기화 생략과 편집값 보존은 결정 80 및 82·203·284·349·415행과 맞습니다. 선언 순서가 바뀌어도 메모는 루프 입력이 아닙니다. |
| `:187` | 원본 `{}`가 수동 가격 9를 비우고 표시를 남겨 복구 시 2입니다. 정상 폐쇄 후에는 재출현이 2의 근거입니다. |
| `:205` | 실패 복구 시 원본 note가 남고 tag는 없습니다. 247·349·399행에 맞습니다. 정상 폐쇄 후 tag는 282·360행의 보관 소스만으로도 설명됩니다. H6c의 재출현과 마크 소거만으로 기본값이 다시 **실행됐다**고 단정할 수 없습니다. |
| `:232` | 391·395행의 보호로 초기화 때 5, 이후 문맥 변화로 2입니다. 224행을 무조건 계산으로 읽으면 같은 결론을 보장하지 못합니다. |
| `:331,366` | 각각 전체 쓰기와 복사의 2, 개별 쓰기의 9, 두 범위의 2와 2는 91·203·284·349·459행에 맞습니다. A와 B의 차이는 성공 해가 중간에 없어서 유지됩니다. |
| `:382` | 삽입 뒤 7과 2는 84·91행의 수명 이동과 일치합니다. 새 주소에 **다시 쓰는** 경우까지 확인하지는 않습니다. |
| `:409` | 자동 쓰기 off로 성공한 해와 다시 켠 뒤의 빈 값은 208·345행의 소비와 맞습니다. |
| `:429` | 2는 맞지만 제시된 원인만 검증하지 않습니다. `play(form, {})`의 최초 문맥은 `{}`, 복구는 `{fail:false}`입니다. 받은 상태의 표시를 제외해도 2였습니다. 최초 문맥을 `{fail:false}`로 맞추면 표시가 있을 때 2, 없으면 9입니다. |
| `:448` | 초기화를 설치하면서 무효화를 만들지 않으면 이후 9입니다. 391·415행이 의도한 결과입니다. C5를 해소해야 같은 초기화에서 다시 `solve` 오류가 난다는 단언까지 유일하게 정해집니다. |
| `:464` | 각 접두 구간의 상태·읽기 동등과 마지막 2는 423·467행에 맞습니다. 오류 순서와 외부 전달은 이 단언의 범위 밖입니다. |
| `layoutLoopReach:279,303,341` | 재진입 직전의 보관값을 먼저 노출하지 않으면 각각 `(0,0)`, `(2,2)`, `(0,0,0,0)`입니다. 203행만으로 시작 투영은 정해지지 않습니다. 224행의 예외와 선언 순서가 필요합니다. |
| `:396` | 재로드의 7과 7은 391·395행의 수용값 보호를 우선할 때 맞습니다. 전체 재로드의 수명 보존과 첫 해 실패는 검증하지 않습니다. |

`compileSchema.ts:386`의 공통 조건 전달과 `solve.ts:169–174`, `project.ts:479–485`의 첫 투영 생략은 별개입니다. 후자는 자동 모드, 이전 live 여부, 초기 입력의 존재, 현재 live·선택, 이미 계산된 값과 상속값 여부를 봅니다. `initialSources.ts:44`의 `hasValue`는 잠재 입력의 존재이며 실제 수용 판정인 `owns`와 다릅니다. 224행은 거부된 입력이나 opening의 부분 공급까지 어떤 레지스터를 노출할지 충분히 정하지 않습니다. 네 사례 통과로 일곱 조건의 필요성이 모두 입증되지는 않습니다.

### 6. Disposition of the open items

1. **Reload of an existing form.** 91·324·349·391·399행이 이미 보장합니다. `settleInput.ts:160,175–203,220,473–480`은 기존 폼에도 `baseline = undefined`를 사용합니다. 비교 출력만 전달해도 사라진 수명·키·성공 기준·기존 표시는 돌아오지 않습니다. 별도 루프 실패 중 같은 데이터를 하위 초기화와 전체 로드로 각각 설치했을 때, 하위 초기화는 키 3개와 성공 기준을 유지했고 전체 로드는 키 0개와 빈 기준을 남겼습니다. 복구 시 기존 형제의 기본값 D가 전체 로드에서만 돌아왔습니다. **모델을 유지하고 구현을 고치십시오.** 즉시 고칠 수 없다면 기존 폼 전체 재로드에 한정한 참조 구현의 알려진 차이로 명시하는 편이 맞습니다. 543행의 승인 대상입니다. 새 폼까지 성공 기준을 요구할 이유는 없습니다.
2. **Equality during recovery.** 구현의 두 비교를 유지하고 2절처럼 계약을 보충해야 합니다. 실패 후 게시값과 원시 소스가 다른 경우의 추가 검사까지 합의해야 닫힙니다. 이 부분을 열어 둔 채 278행을 완전한 판정식으로 인용할 수 없습니다.
3. **Protection across a failed load.** 268·349·399행은 보호 만료와 `x₀` 대비 발화를 이미 정합니다. 독립 루프 실패 중 하위 초기화로 수용값 7을 설치한 뒤 복구하면 가격이 2였습니다. 메모가 편집값에서 원본으로 돌아갈 때 핸들러가 한 번 실행되어 보호됐던 tag를 `injected`로 바꿨습니다. 하위 범위에서는 전용 회귀 검사가 남습니다. 전체 로드는 첫 항목의 결함과 분리할 수 없습니다.
4. **Other boundary cases.** 제거 뒤 같은 위치에 삽입했을 때 이전 표시가 사라지고 생존 형제의 8은 유지됐습니다. 반면 실패한 맨 앞 삽입 뒤 원래 B의 메모 참조로 쓰면 B가 이동한 인덱스 2가 아닌 인덱스 1의 A가 변경됐습니다. `settleInput.ts:93–104`의 이전 커밋 경로 조회가 원인입니다. 84행을 유지하고 구현을 고쳐야 합니다. 일반 전체 쓰기의 throw와 해 소진 조합은 아래처럼 맞았으나 하위 초기화의 키 삭제는 별도 결함입니다. 가상 그룹, 타입 교체, terminal 폐기는 이미 91·355·415행의 대상이므로 전용 검증을 남길 수는 있어도 계약에서 제외할 수 없습니다. 계산 필드 자신에게만 한 쓰기, 원본 부재, 로드 출현만 있던 경우는 284행의 엄격한 자손 조건을 넓힐 이유가 없습니다.

### 7. Terms and editing

- 13–20, 276, 323–337, 423행에 공통으로 “One operation is one caller settlement, including one batch member. A step installs one caller input, one default or one ordered handler layer. The first Solve is the call immediately after the caller installation. Layout restarts belong to that call.”을 둡니다. 동등 탈락으로 해를 열지 않는 경우는 285행을 따릅니다.
- 208행 “A failed Solve consumes nothing”은 비용·보고까지 지운다는 뜻으로 읽힙니다. “A Solve succeeds when it returns a complete solution, even if a declaration threw. A failed Solve consumes none of I and advances no comparison key.” 208행의 “that whole write”는 “a consumed invalidation”으로 바꿉니다. 230행의 진단 게시는 첫 해 실패에만 한정합니다.
- 203행 `p ∈ I`의 `p`는 경로처럼 쓰이기도 합니다. “instance(p) ∈ I”로 쓰고 284행에서 “surviving”을 “present before and after this installation with the same lifetime identity”로 정의합니다. 200행의 문맥 입력은 `solve.ts:649`처럼 `@` 전체인지 개별 속성인지 결정해야 합니다.
- 327·330행의 공통 성공 후 대입은 337행에 한 번만 둡니다. “On failure return the selected checkpoint immediately. On success install the solved sources and memory, advance P, add the live instances to L and clear I.” 324행에서 `M := M₀`를 명시합니다. 초기화의 작업용 기본값 마크와 성공 기준의 키를 분리합니다.
- 349행은 첫 성공, 첫 실패, 게시의 세 문장으로 나누고 415행은 대상 선택과 슬롯 원본을 두 단락으로 나눕니다. 508행의 “including ... included”는 뒤의 “included”를 뺍니다. 515행의 “selected store”는 `x₀`와 진단까지 넘기는 “resulting whole state”가 정확합니다.

### Evidence and limits of the re-review

**Derived from the text.** `v2/step-00-baseline`의 검토 시점 `HEAD`는 `1ab7a0ceb`입니다. 모델 단독 diff를 읽고 작업본 544행 전체를 순서대로 읽었습니다. H6e와 H6c의 기대값 근거, 결정 77·80행, 참조 디렉터리의 변경 파일 15개와 관련 호출부를 대조했습니다. 위 판정은 해당 문장의 적용 범위에서 도출했습니다.

**Ran.** `yarn workspace @canard/schema-form test --run --project unit`에 `detachedSubtreeReset`, `layoutLoopReach`, `derivedFailureStaleness`, `settlementBaselines`, `publishedUpdaterValue`의 다섯 테스트 파일을 지정했습니다. 40건 중 39건이 통과했고 종료 코드는 1입니다. 유일한 실패는 `publishedUpdaterValue.test.ts:61`의 제품 비교가 `gate at #`에서 구성을 거부한 것입니다. 같은 파일의 참조 updater 단언은 통과했습니다.

작업본 `step`을 `tsx/cjs`로 직접 호출해 2·4·5·6절의 사례를 확인했습니다. 추가로 독립 루프와 함께 일반 전체 쓰기의 식이 던지면 실패 시 표시가 남고 복구에서 한 번 더 던진 뒤 성공한 해가 표시를 소비했습니다. 다음 메모 쓰기는 재보고하지 않았습니다. 첫 해 성공 후 주입 연쇄가 소진된 경우 가격 2와 빈 집합이 남았고 다음 수동 가격 6이 유지됐습니다. 표시 제거 비교는 반환 상태의 별도 사본만 사용했습니다.

**Not checked.** 제품 엔진의 거부 이후 동작, 전체 프로젝트와 등록 실패 대조, 원격 CI, 비용 측정, 모든 선언 순열과 레이아웃 재시작 조합, 가상 그룹·타입 교체·terminal 전환의 추가 실행은 확인하지 않았습니다. 모델·인터프리터·테스트는 수정하지 않았습니다.
