**Scope** — 두 제품 번들의 공개 API에서 32개 연산 × 4개 너비의 현재/기준 시간을 잽니다. 정식 1회는 빌드·사전 검사 제외 약 30~120분으로 예산을 잡습니다. 실측 전 추정입니다.<br>
**Reuse** — 교대 순서·분위수·규모 입력과 Darwin 계수기를 재사용하고, 번들별 프로세스·공개 Form 어댑터·거부 판정·기록 비교기를 새로 만듭니다.<br>
**Risk** — 더 적은 일을 한 쪽이 빠르게 보일 수 있습니다. 같은 값·수명·전달을 확인한 쌍만 나누고, 거부에서 지원으로 바뀐 항목은 첫 측정으로 분리합니다.

## 1. Scenarios and boundaries

**판독 범위** — 이 문서에서 기존 코드·태그·정책·과거 수치에 관한 서술은 모두 파일과 로컬 Git 객체를 **읽은 결과**입니다. 기준으로 읽은 HEAD는 `b4f80fd936f05bdca6b01330dc92edf81afa3b4c`입니다. 설치·빌드·테스트·벤치마크·원격 조회를 하지 않았습니다. 아래 명령, 수치 기준 중 새로 정한 값, 표의 기대 동작은 구현·검증할 설계입니다. 단계 번호는 영향을 예상하는 작업입니다.

### Public boundary

[패키지 규칙](../../../../CLAUDE.md)과 `src/index.ts`, `src/core/surface/utils/binding/buildFieldNodeTree.ts`를 읽으면 소비자에게 열린 생성 경로는 `Form`입니다. `buildFieldNodeTree`와 `mountFieldNode`는 바인딩 전용입니다. [기존 로더](../../../../bench/distEngine/loadDistEngine.ts)는 사본에 export를 붙이고 모든 노드의 값을 미리 읽습니다. 이를 공개 마운트 시간으로 보고하지 않습니다.

- **public-v1**이 공식 계열입니다. 각 번들 옆에서 해석한 production React·React DOM으로 독립 jsdom에 `createRoot`를 준비합니다. `Form`에 ref, 동일한 옵션, 고정된 빈 Fragment 자식을 줍니다. `FormRootProxy.tsx`의 `children || <FieldProxy />` 때문에 null 자식은 전체 필드 렌더링을 부릅니다. StrictMode·입력 위젯·브라우저 페인트는 제외합니다. 빈 form 한 개와 입력 DOM 0개를 확인합니다.
- 로드는 새 React root 준비 **후** `flushSync`로 최초 render를 시작해 ref에 게시된 root와 첫 `getValue()`를 얻을 때까지입니다. 스키마·입력·React element 만들기와 해제는 밖입니다. `context-change`만 같은 root에서 context prop을 바꿔 동기 커밋까지 잽니다. 이 두 경계에는 React 바인딩 비용이 포함됩니다. 빈 호스트 대조 시간을 따로 기록하고 빼지 않습니다.
- 그 외 연산은 미리 마운트하고 대상 핸들을 찾은 뒤 해당 공개 메서드 호출부터 동기 반환까지입니다. 후속 UI 렌더링은 밖입니다. 공개 결과가 반환 시점에 맞아야 합니다. 명시적 검증만 Promise 완료까지 잽니다. 모든 표본은 새 폼으로 시작합니다. 정리·지연 오류 확인·구독 해제·unmount를 마친 뒤 다음 폼을 만듭니다. 프로세스 기동, 모듈 import, 준비용 쓰기, 결과 순회는 재지 않습니다.
- **binding-diagnostic-v1**은 05에서 마운트·문맥·과거 18개 항목을 분해할 때만 별도 실행합니다. `bench/alternating/utils/adaptCurrentBundle.ts`와 같은 생성·마운트·값 순회, `setContext` 경계를 별도 사본에 노출합니다. 제품 번들의 해시와 사본 해시를 모두 보관합니다. 두 계열 간 비율을 만들지 않습니다.

### Catalog v1

일반 너비는 `64,256,1024`, 정식과 출시 전은 `SCHEMA_FORM_SCALE_RANGE=complete`로 `4096`까지입니다. 아래 모든 ID에 전 너비를 적용합니다. `n`은 보통 관계없는 숫자 형제 `v0…v(n−1)` 수입니다. 다른 축은 표에 명시합니다. 생성한 필드 수, 살아 있는 노드 수, 바뀌어야 할 집합의 크기 `reach`를 각각 기록합니다. 너비와 실제 필드 수는 다를 수 있습니다. [TESTPOLICY.md](../../../../../../../TESTPOLICY.md)의 여러 너비 추세는 scaling에 해당합니다. 여기서 성능 시나리오를 테스트 파일로 재분류하지 않습니다.

[규모 입력](../../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts)에서 첫 여섯 행과 load·batch·delivery 등의 입력을 가져올 때 초기값, 순서, 사전 쓰기를 고정합니다. 첫 여섯 × 앞 세 너비가 과거 18개 항목과 연결됩니다. 표의 검증은 타이머 밖에서 수행합니다.

| ID | Operation and witness | Step |
|---|---|---|
| 01 `commit` | 평평한 n개 중 `/v0`만 0→1로 써서 나머지 값과 핸들이 유지되는지 봅니다. | 04·05 게시 고정비 |
| 02 `leaf-write` | 깊이 12의 changed를 2로 쓰고 dependent=3, 무관한 수식 n개의 결과 불변을 봅니다. | 05 쌍 레코드 복사 |
| 03 `object-write` | 준비 쓰기 2회 후 전체 객체를 교체합니다. changed만 1→2이고 독립 수식 n개의 원본을 확인합니다. | 03·05 전체 입력 |
| 04 `context-change` | `shown=false→true`로 바꾸고 같은 root에서 reader 하나의 표시 상태를 확인합니다. | 01·05 문맥 |
| 05 `subtree-reset` | 16개를 1로 더럽힌 scope에 `resetSubtree()`를 호출합니다. 모두 0이 되고 형제는 유지됩니다. | 03·05 초기화 |
| 06 `load-defaults` | 빈 입력으로 기본값 1이 있는 n개를 새 스키마에서 엽니다. n개가 모두 채워져야 합니다. | 02·05 탐색·최초 지원 판정 |
| 07 `load-flat` | 모두 0인 n개를 새 스키마에서 엽니다. 끝 필드와 전체 출력까지 대조합니다. | 04·05 일반 로드 |
| 08 `load-reused` | 07과 같은 값으로 한 번 마운트·해제한 스키마 객체를 다시 사용합니다. 새 root와 같은 출력을 봅니다. | 05 분석 재사용 |
| 09 `load` | n개 출현의 균형 재귀 트리를 엽니다. 각 amount=1에서 total=2, 자식 수와 깊이를 확인합니다. | 02·05 재귀 |
| 10 `batch-write` | `root.batch` 한 번으로 n개에 1을 씁니다. 모두 바뀌고 바깥 전달이 한 번인지 봅니다. | 01·05 일괄 처리 |
| 11 `delivery` | anchor를 0→1로 바꿉니다. 16개 watcher의 대상별 전달과 무관한 n개 구독의 무전달을 셉니다. | 03·05 감시 |
| 12 `array-front-insert` | 무관한 n개 옆의 길이 16 목록에 −1을 앞삽입합니다. 길이 17과 기존 행 이동을 봅니다. | 01·05 고정 도달 |
| 13 `array-push` | 길이 n에서 새 항목을 붙입니다. 반환 길이 n+1과 앞부분 보존을 봅니다. | 01·05 확장 |
| 14 `array-pop` | 마지막을 꺼냅니다. 반환값과 마지막 핸들의 이탈을 봅니다. | 05 축소 |
| 15 `array-insert` | 0에 새 항목을 넣습니다. 전 항목의 이동과 핸들 보존을 봅니다. | 01·05 재바인딩 |
| 16 `array-remove` | 0을 지웁니다. 반환값, 첫 항목의 이탈과 뒤 항목의 당김을 봅니다. | 01·05 이탈 |
| 17 `array-update` | 가운데 항목의 값만 바꿉니다. 길이와 대상 핸들이 유지되어야 합니다. | 03·05 국소 갱신 |
| 18 `array-clear` | n개를 비웁니다. 길이 0과 이전 핸들의 이탈을 봅니다. | 05 해제 |
| 19 `gate-toggle` | `open`을 껐다 켜는 두 쓰기가 1회입니다. 필드 4개짜리 행의 이탈·보관·복귀를 각 경계에서 봅니다. | 01·05 조건 |
| 20 `selection-switch` | `allOf`의 mode를 s→n으로 씁니다. 4개의 문자열 노드가 숫자 노드로 교체되고 기존 핸들이 이탈해야 합니다. | 01·05 선택 |
| 21 `derived-chain` | 8단계 +1 사슬에서 시작값 0→2 뒤 마지막 값 10과 중간값을 봅니다. | 01·05 전파 |
| 22 `inject-fixed` | 고정 `controls.injectTo`가 send의 false→true에 target을 B로 쓰는지 봅니다. | 02 공통 경로 |
| 23 `inject-gated` | SKU는 그대로 두고 조건을 열어 새로 연결된 핸들러가 receipt에 SKU를 쓰는지 봅니다. | 01 GB8·02 GI |
| 24 `ref-gated` | 깊이 3의 유한 `$ref` 하위 가지를 조건으로 열고 공급한 끝값과 생성 경로를 봅니다. | 02 GR |
| 25 `position-read` | 가격 4인 행 앞에 9를 넣습니다. 현재 첫 위치를 읽는 값 4→9, 준비 검증에서 제거 후 4를 봅니다. | 01 GB3·4 |
| 26 `strategy-switch` | oneInput을 켜서 details를 branch에서 terminal로 바꿉니다. 같은 호스트, quantity=2와 자식 부재를 봅니다. | 01 GB7 |
| 27 `terminal-fixed` | 고정 terminal 배열 전체를 [A]→[B]로 씁니다. 출력은 바뀌고 항목 노드가 없어야 합니다. | 03 terminal |
| 28 `prefix-tuple` | `prefixItems` 둘만 있는 튜플을 줄인 상태에서 두 번째 위치를 복구합니다. 위치별 타입과 값을 봅니다. | 03 튜플 |
| 29 `validate-request` | n개 숫자 중 `/v0`만 minimum 위반으로 준비하고 `await handle.validate()`를 호출합니다. 실행 1회와 해당 경로·키워드를 봅니다. | 03·05 검증 라우팅 |
| 30 `mixed-order` | n개 형제 옆 16개 주문 행 중 한 수량을 바꿉니다. 단가 3 × 수량 2→3, 파생값 6→9, 조건부 할인 표시와 다른 행 보존을 봅니다. | 01~05 복합 형태 |
| 31 `trim-tail` | `omitTrailingEmpty`를 켠 고정 배열의 마지막 문자열을 비웁니다. 게시 길이와 설치된 위치를 따로 봅니다. | 03 투영 |
| 32 `loop-discovery` | limit 1→2에 상호 참조 a,b가 2로 수렴하고 파생 배열이 []→[7]인지 봅니다. | 01 GB5·03 파생 컨테이너 |

13~18은 `rows[i]={p0:i}`인 n행에 한 번씩 독립 실행합니다. 새 p0은 n+7입니다. 19~20은 `gateCounts.mts`와 `gateSelectionCounts.mts`의 고정 대상 4개를 쓰고 n은 폭입니다. 30의 할인 문턱은 8입니다. 06·07·09는 준비 때마다 동일한 구조를 **새 객체 그래프**로 만들어 최초 분석을 포함합니다. 08은 키를 재사용하되 내부 캐시 적중을 측정 없이 단정하지 않습니다.

기본은 양쪽 각각의 `ValidationMode.None`입니다. 조건 판정에 guard가 필요하면 동일한 validator를 양쪽에 넣고 실제 참·거짓 전환을 증명합니다. 29는 `OnRequest`와 동일한 버전의 AJV를 사용합니다. 유효한 값으로 컴파일·첫 검증을 끝낸 다음 유효하지 않은 값을 쓰고 카운터를 비웁니다. `onValidate`와 반환값을 대조합니다. 지연 컴파일, 자동 OnChange 대기, 최초 AJV 컴파일은 별도 비용으로 남기며 이 행에 더하지 않습니다.

### Refusal protocol

`attachEngineBinding.ts`, `flushRootLoad.ts`와 `reportErrorToHost.ts`를 읽으면 직접 예외만 잡아서는 거부가 빠질 수 있습니다. 각 arm에서 사전 검증 시 throw, `onError`의 원오류, 호스트 오류와 미처리 거부를 수집하고 동일 객체의 중복 전달만 합칩니다. 로드 단계의 `isJSONSchemaError`, `FormErrorCode.UnknownJsonSchema`, 비어 있지 않은 `details.refusal`을 모두 만족한 경우만 `refused`입니다. 예를 들어 `controls.injectTo`, `ref`, `options.terminal`을 접두사 가공 없이 저장합니다. 이 이름들은 문서·목록에서 읽은 예이며 표의 실행 결과는 아닙니다.

거부한 쪽의 시간·표본·비율은 null입니다. 상대가 통과하면 그쪽 단독 시간은 같은 조건에서 독립적으로 보존하되 짝 비교에서 제외합니다. 잘못된 값, 사라진 API, 잘못된 거부명, 다른 오류, 시간 초과, 중간 표본의 거부는 `invalid`로 실패합니다. 최초 판정은 장면·근거와 함께 검토해 별도 기대 상태로 고정합니다. 이후 `refused→ok`는 검증을 통과한 첫 비용, `ok→refused`는 회귀입니다. 기존 거부가 다른 거부를 가린 경우도 이름 변경을 자동 승인하지 않습니다.

## 2. Indicators

| Metric | Boundary | Maintenance |
|---|---|---|
| `ms/op`, 현재/기준 | 원본 번들, 단조 시계로 구간 양 끝만 읽습니다. 시간의 주 지표입니다. | 공개 동작이 같으면 소스 이름과 무관합니다. |
| 완료 명령어/op, 호출 스레드 CPU ns/op | 원본 번들, 별도 프로세스에서 구간 밖과 안의 경계만 `instr/count.c`의 `thread_selfcounts`와 `cpu.c`로 읽습니다. Darwin 전용이며 대기 시간·다른 스레드·비동기 작업 전체를 대표하지 않습니다. | 엔진 이름에 독립적입니다. Node ABI·헤더·clang·OS 변경 시 다시 빌드하고 빈 구간, 고정 연산, 권한·단조 증가를 검증합니다. |
| 수식·알림·검증 횟수, 변경·유지 노드 수 | 제품을 고치지 않고 사전 검증 실행의 공개 구독·공개 읽기·입력 callback으로 셉니다. 관측을 위해 추가한 callback은 본 시간에서 뺍니다. 11의 구독 등 본래 부하는 유지합니다. | 공개 계약과 예상 영향 집합을 관리합니다. 내부 방문 수로 환산하지 않습니다. |
| 함수 호출·필드 방문 | 진단 전용 V8 precise coverage로 원본 번들의 호출은 셀 수 있지만 최적화와 시간이 달라집니다. 필드별 방문·할당 주체는 별도 계측이 필요합니다. | 번들 위치와 함수 이름을 같은 빌드의 소스 맵에 연결합니다. 매핑·함수 분할·코드 이동 때 재검토합니다. |
| 유지 heap·바이트/필드 | 비계측 번들에서 강제 GC 뒤 `heapUsed` 차이를 별도 실행으로 잽니다. 단명 할당량과 구분합니다. | DOM·캐시·공유 객체가 섞입니다. 05의 소유자별 분해에는 heap snapshot과 유지 경로 검토가 추가됩니다. |
| 할당·페이지·식별자 | 별도 프로파일에서 할당 표본과 snapshot을 씁니다. 비공개 카운터의 정확한 값은 별도 진단 사본의 탐침으로 확인합니다. | 표본에는 오차가 있고 내부 구조를 바꿀 때 탐침도 갱신합니다. |

**00의 범위**는 전 행 시간·정확성, 같은 구현끼리의 대조, Darwin에서 일반 7개 항목의 보조 계수, 평면 폼 유지 기울기입니다. 7개는 `commit=64,256`, `context-change=64`, `leaf-write=256`, `object-write=256,1024`, `load-defaults=256`입니다. 읽은 `instr.sh`·`instr.mts`의 일반 비교는 각 측 80회 준비, 슬롯당 28회, 예열 한 라운드 뒤 3라운드(`commit=64`만 5), 두 슬롯씩의 산술평균과 라운드별 범위를 씁니다. 이를 **별도 계수 실행**에서 유지합니다. `--expose-gc --max-opt=1 --always-sparkplug --no-concurrent-sparkplug`를 양쪽에 적용합니다. 해당 런타임에서 옵션·계수기를 지원하지 않으면 `unavailable`과 원인을 남기고 요구한 계수 실행은 실패합니다. 일반 시간에 이 플래그를 섞지 않습니다.

**05로 연결할 측정**은 다음과 같습니다.

- `counts.mts`의 source 경로와 `fieldVisitorCounts.sh`의 기존 3개 너비를 읽었습니다. 현재 파일 경로 필터를 번들에 그대로 적용하면 누락됩니다. 새 진단은 번들 URL과 함수 구간으로 식별하고 익명 수식은 생성 출처까지 확인합니다. `count(z,n) ≤ a × reach(z) + b`의 a,b는 이전 기록과 기법의 상한에서 먼저 고정합니다. 네 너비에서 고정 도달·가변 도달을 나눠 범위 밖 증가, 새 방문자, `commit`·`subtree-reset` 64/256 비율을 보고합니다. 일반 로드의 9개 방문 후보와 `copyTwin`은 [05 작업](../../05-speed/README.md)에 연결합니다. 이름이 달라진 함수는 0회로 처리하지 않습니다.
- `observeReferenceCohort.mjs`의 상수 변경 사례처럼 탐침은 앵커가 정확히 한 곳인지와 양성 입력에서 예상 횟수로 실제 호출되는지를 모두 확인합니다. 매핑 실패·0개·중복은 진단 실패입니다. `measure.mts`는 장면 지원·거부 경계를 검증하고 `measure.mjs`는 소스 규모를 셉니다. 어느 쪽도 경과 시간 측정기가 아닙니다.
- `measureMemory.ts`의 4회 GC와 7회 반복을 가져옵니다. 각 측에서 입력과 빈 호스트를 미리 보유하고 안정화 후, root 하나를 강하게 유지한 채 같은 읽기 집합으로 마운트 전후 차이를 구합니다. 해제 후 잔류량도 기록합니다. 64→256→1024→4096 인접 차이를 필드 수 차이로 나눠 중앙값과 사분위를 냅니다. 음수도 숨기지 않습니다. 05의 약 2,800 B/필드는 바인딩 소유분을 분해해 판정합니다. 공개 Form 전체 기울기는 선행 신호입니다.
- 05는 너비 고정 상태에서 값 왕복·push/pop 등 길이를 복원하는 명시적 이력 1, 100, 1,000, 10,000회 뒤 노드·페이지·식별자·소유자별 유지량을 추가합니다. 이력 1회에 해당하는 호출 수를 명시합니다. snapshot 지배자 경로로 호스트·스키마·레코드·전파 상태·공유분을 중복 없이 귀속합니다. 출처 미상은 별도 합산합니다. 첫 지원 판정·기본값 탐색은 06~08의 할당 표본과 진단 탐침으로 분리합니다. 공개 시간의 차이만으로 원인을 확정하지 않습니다.

## 3. Artifacts and adapters

### Immutable inputs

로컬 태그를 `git rev-parse --verify`로 읽은 결과입니다. 원격과 일치하는지는 빌드 작업에서 확인합니다.

| Role | Ref | Peeled commit |
|---|---|---|
| base | `archive/settlement-engine-before-rebuild` | `41c0ce5b08fb5ddfe79538f2b3e32c4c5563d098` |
| model | `archive/settlement-engine-step-model` | `ce99a18df2867d586e57f9dcb4a9b190bb0cfc17` |
| candidate | 측정 직전 `HEAD^{commit}` | 매번 해석해 기록합니다. |

[도구 안내](../../../../tools/step-engine/README.md)가 가리키는 `tools/step-engine/baselines/README.md`는 현재 HEAD에 없습니다. `baselines/build.mjs`와 `check-bundle.mts`, `harness/stageBaseline.py`, `bundle-build.mjs`는 별도 호스트와 교체할 과거 사본을 전제로 합니다. `before-arrays`·G0·BR9는 위 두 태그와 별개입니다. `timecells.sh`가 호출하는 `rund.sh`·`ownCopy.sh`와 문서의 `h2h.sh`도 현재 harness에서 찾지 못했습니다. 이 경로를 정식 태그 생성기에 연결하지 않습니다.

### Build recipe

1. 저장소 루트에서 아래 명령을 각각 실행합니다. 태그가 없으면 빌드 담당자가 `git fetch --no-tags origin refs/tags/archive/settlement-engine-before-rebuild:refs/tags/archive/settlement-engine-before-rebuild`로 해당 ref만 가져옵니다. model도 같은 방식입니다. 강제 갱신은 하지 않습니다. annotated tag는 `^{}`까지 대조합니다. 핀 변경은 검토 전 중단합니다.

```bash
git ls-remote --tags origin 'refs/tags/archive/settlement-engine-*'
git rev-parse --verify 'refs/tags/archive/settlement-engine-before-rebuild^{commit}'
git rev-parse --verify 'refs/tags/archive/settlement-engine-step-model^{commit}'
git status --porcelain --untracked-files=normal
git rev-parse --verify 'HEAD^{commit}'
```

2. 정식 candidate는 깨끗한 커밋만 허용합니다. 다른 작업자의 수정이 있으면 대기합니다. 각 측마다 저장소 바깥 `$HOME/Library/Caches/albatrion-speed/v1/<key>/` 아래 빈 디렉터리를 준비합니다. `SHA`는 위에서 확정한 커밋이고 `CACHE`는 해당 디렉터리입니다. HEAD를 전환하지 않고 Git의 파일 출력을 사용합니다.

```bash
git archive --format=tar --output="$CACHE/tree.tar" "$SHA"
tar -xf "$CACHE/tree.tar" -C "$CACHE/tree"
```

3. `tree`는 미리 만든 빈 폴더입니다. 각 `tree` 루트를 실행기의 cwd로 지정합니다. CI의 `20.19.5`와 저장소의 `yarn@4.12.0`을 고정합니다. 저장소의 lock과 릴리스 파일을 확인하고, 기존 dist가 들어 있으면 추출물에서만 빌드 대상 출력 디렉터리를 비웁니다. 캐시 밖 링크는 거절합니다. `createBuildSteps.mjs`의 bootstrap 순서에 따라 각 명령을 단독으로 실행합니다.

```bash
yarn install --immutable
yarn workspace @slats/agents-assets-sync build
yarn workspace @aileron/development-helper build
yarn workspace @winglet/common-utils build
yarn workspace @winglet/json build
yarn workspace @winglet/json-schema build
yarn workspace @winglet/react-utils build
yarn workspace @canard/schema-form exec rolldown -c
yarn workspace @canard/schema-form build:types
yarn workspace @canard/schema-form-ajv6-plugin build
yarn workspace @canard/schema-form-ajv7-plugin build
yarn workspace @canard/schema-form-ajv8-plugin build
yarn workspace @canard/schema-form-antd5-plugin build
yarn workspace @canard/schema-form build
```

4. 대상은 각 `tree/packages/canard/schema-form/dist/index.node.mjs`입니다. `exports["."].node.import.default`와 실제 경로를 대조합니다. `NODE_ENV=production`은 자식 프로세스를 시작하기 전에 고정합니다. 소스 조건, tsx, 별도 로더와 상속된 `NODE_OPTIONS`는 제거합니다. 제품 빌드가 실패하면 bootstrap 산출물로 대체하지 않습니다. 설치·빌드·런타임 로그와 해시를 분리합니다.
5. 키는 저장소 식별자, 커밋·tree OID, lock·workspace manifest·빌드 설정과 레시피 해시, Node 실행 파일·Yarn·플랫폼·아키텍처·빌드 환경의 정규화 JSON을 SHA-256으로 계산합니다. 불완전한 캐시는 재사용하지 않습니다. 성공 후 `artifact.json`을 원자적으로 확정합니다. 번들, 실제 해석된 외부 의존성·workspace dist, React·DOM·AJV·jsdom 버전과 해시를 재검증합니다. 하나라도 다르면 해당 키의 새 격리 공간에서 다시 만듭니다. 같은 키에 재빌드 해시가 다르면 재현성 실패입니다.
6. `prepare`가 역할별 manifest 경로를 `tools/step-engine/out/speed/arms.json`에 씁니다. `--arms`로 전달하고 각 자식은 지정된 한 manifest의 절대 file URL만 엽니다. React 중복을 피하려고 측정 대상 패키지 기준으로 호스트 의존성을 해석합니다. 다른 트리의 node_modules로 넘어가면 실패합니다. 외부 의존성이 서로 다른 비교는 제품 전체 변화로 표기하고 엔진만의 개선으로 귀속하지 않습니다. model은 별도 `model/base` 쌍으로 동일 절차를 실행합니다. `candidate/base`의 분모는 바뀌지 않습니다.

### API comparison

| Surface | Read | Adapter rule |
|---|---|---|
| 생성·주소 | 기준 태그 패키지 버전은 0.16.1이지만 두 태그의 Form 바인딩도 `buildFieldNodeTree → mountFieldNode`입니다. HEAD와 두 태그의 `src/index.ts`, 공개 handle 선언에서 이 시나리오에 필요한 이름 차이는 찾지 못했습니다. | 세 측 모두 동일 `Form`, `ref.current.node`, `findNode`, `getValue`를 씁니다. 버전 문자열로 분기하지 않습니다. |
| 쓰기·배열·배치 | 기준 태그와 현재의 `FieldNode.ts`에서 batch 인자명과 내부 저장 슬롯이 달라집니다. 공개 동기 호출 형태는 같습니다. | `node.setValue`, 여섯 배열 메서드, `resetSubtree`, `batch(callback)`를 직접 호출합니다. 누락 메서드를 대체 쓰기로 흉내 내지 않습니다. |
| 조건·문맥·검증 | 두 태그의 provider도 context 변경을 `setContext`로 넘깁니다. 기준 태그 빌드는 gate 모드 검증 스크립트도 호출합니다. 현재의 지원 거부와 노드 선택 결과가 비교 지점입니다. | 동일 `controls`·context prop·`validatorFactory`와 각 번들의 enum을 사용합니다. 내부 선택 모드를 강제하지 않습니다. |
| 설치판 전용 | `adaptLegacyBundle.ts`와 `translateLegacySchema.ts`는 `nodeFromJSONSchema`, `computed`, `contextNodeFactory`, `BatchDefault`와 비동기 drain을 다룹니다. | 설치 별칭을 기준 태그 대신 사용하지 않습니다. 이 변환과 `setImmediate`를 두 태그의 동기 시간에 넣지 않습니다. |

입력은 `{id, version, width, buildInput, prepare, run, observe, expected}` 한 벌이며 generation adapter는 핸들 획득과 옵션 전달만 담당합니다. 소스 비교에서 보이지 않는 의미 차이는 양쪽의 사전 실행으로 판정합니다. 다른 계약이 확인되면 근거와 차이를 남겨 `incomparable`로 분리합니다. 기대값을 기준 엔진의 출력에서 생성하지 않습니다.

## 4. Protocol and time budget

### Sampling

[교대 벤치마크](../../../../bench/alternating/compare.ts)는 한 프로세스에서 양쪽을 열고, 준비 오류를 `not runnable`로 모으며, 실행 가능한 쌍의 슬롯 합을 나눕니다. [복사 실험](../../05-speed/records/inputs/leaf-plateau/REPORT.md)에는 같은 isolate에서 준비 순서만 달라져도 명령어가 달라진 기록이 있습니다. `instr.sh`의 격리·요청/응답 방식을 시간에도 적용합니다.

1. [작업 2](../README.md)와 TESTPOLICY의 전 그룹·장면·타입·빌드 판정을 먼저 확인합니다. 현재 측정 커밋의 증거를 연결합니다. 미해결 오류가 있으면 진단 기록만 허용합니다. 설치·빌드가 끝나고 다른 중부하 작업이 없는 구간에서 시작합니다.
2. `node --expose-gc --max-old-space-size=4096`, production, 같은 실행 파일·타임존 UTC·locale·환경 허용 목록을 씁니다. 일반 JIT는 켜 둡니다. 하나의 (시나리오, 너비, 측, 계열)에 자식 한 개를 씁니다. 미리 요청한 한 자식만 구동하고 다른 쪽은 대기합니다. 자식의 import·사전 판정·예열도 겹치지 않습니다. 한 셀이 끝나면 둘 다 종료합니다.
3. 두 측의 정확성 확인 후 3회씩 예비 시간을 잽니다. candidate 중앙값이 300 ms/op를 넘으면 `--min-ms 1 --rounds 5`, 그 외 정식은 `--min-ms 20 --rounds 9`입니다. 양쪽 각각 총 10회 예열(느린 경우 3회, 예비 실행 포함) 후 완전한 교대 한 라운드를 버립니다. 예열 자료도 저장합니다.
4. A=base, B=candidate입니다. ABBA, BAAB를 라운드마다 교대하고 첫 순서는 카탈로그 순번과 너비 순번의 합의 짝홀로 정합니다. 슬롯마다 `k=max(1,ceil(minMs/min(pilotA,pilotB)))`번 수행합니다. **빠른 측**의 시간으로 양쪽 k를 맞춥니다. 매 연산을 새 폼에서 준비하고 GC를 1회 강제한 뒤 `performance.now()` 두 번 사이의 시간만 합합니다. 구간 내 자연 GC는 포함합니다. 개별 읽기, IPC, 출력, 준비용 마운트와 표본 간 GC는 시간 합 밖입니다.
5. 네 슬롯 중 하나라도 `minMs` 미만이면 해당 라운드 전체를 미채택으로 기록하고 `k=max(k+1,ceil(1.1×k×minMs/shortestMs))`로 같은 순서를 반복합니다. 0·비정상 시계나 3회 재시도 소진은 `invalid`입니다. 이후 라운드의 k를 유지합니다. 거부 상대가 있는 단독 측은 자기 예비 시간과 두 슬롯을 씁니다. 작동하던 측이 한 번이라도 잘못된 결과를 내면 그 셀의 비율을 폐기합니다.
6. 라운드 j에서 `Aⱼ=(a₁+a₂)/(2k)`, `Bⱼ=(b₁+b₂)/(2k)`, `Rⱼ=Bⱼ/Aⱼ`입니다. 대표값은 **median(Rⱼ)**, 산포는 선형 보간 Q1·Q3, 최솟값·최댓값입니다. A와 B의 ms/op 중앙값도 각각 보입니다. 두 중앙값을 다시 나눈 값으로 R을 대체하지 않습니다. R=1.20은 연산 시간이 20% 더 든다는 뜻입니다. 너비별 시간 배율과 R의 추세를 같이 보입니다.

### Controls and decisions

- 머신 모델·CPU·코어 수·RAM·OS/커널·아키텍처·전원/절전 모드·Node/V8·플래그·PID와 셀 전후 시각, load average, 다른 작업의 CPU 점유율, 사용 가능 메모리·swap 변화, 열 제한 신호와 고정 루프 교정값을 기록합니다. 제공되지 않는 센서는 사유를 남깁니다. 다른 빌드·테스트 겹침, 절전/열 제한 전환, swap 증가 또는 교정 중앙값 10% 초과 변동이면 원시 행을 남기고 휴지 후 셀 전체를 새 프로세스로 한 번 재측정합니다. 계속되면 `noisy`입니다.
- 같은 base 바이트를 두 독립 프로세스에 넣은 A/A를 4개 핵심 셀(`commit=64,256`, `context-change=64`, `leaf-write=256`)과 `context-change=256`, `load-defaults=1024`, `batch-write=4096`에서 선행합니다. 4096은 complete에서만 씁니다. 모든 이상 후보는 해당 셀 A/A와 새 A/B로 다시 확인합니다. 동일 구현의 과거 분해능 0.97~1.06은 [05 문서](../../05-speed/README.md)의 기록입니다. 새 절차의 분해능은 아직 모릅니다.
- 탐색용 오차 폭은 `ε=max(0.06, max |median(R_AA)−1|)`입니다. 같은 환경의 대조 범위에서 산출합니다. A/A가 0.97~1.06 밖이거나 상대 사분위 범위 `(Q3−Q1)/median`이 10%를 넘으면 재측정 대상으로 보냅니다. 경계 안의 값은 동등성을 증명하지 않습니다. 단계 간 변화는 `D=R_new/R_old`로 표시하고 `|D−1|≤max(ε_old,ε_new)`면 개선·악화로 단정하지 않습니다. 그 밖도 두 기록의 사분위 범위가 겹치지 않고 새 쌍에서 방향이 반복되어야 발견으로 보고합니다.
- **기준 초과 경보는 잡음 판정과 독립**입니다. [지표](../../../goals/INDICATORS.md)의 직전 대비 시간 10% 초과 악화는 즉시 중단·조사입니다. [작업 규칙](../../../method/WORKING-RULES.md)의 4개 핵심 셀 5%는 같은 시간대 직전 커밋을 따로 빌드해 직접 대조합니다. 5%를 분해하지 못하면 미판정입니다. 05의 각 연산 256·1024·4096에서 `candidate/base ≤ 1` 목표도 초과값을 전부 보고합니다. 00의 느린 행은 기준선의 내용입니다. 05 목표 미달을 00의 측정 실패와 섞지 않습니다.
- 이전의 18개 중 15개가 1.10을 넘었다는 수치는 **배열 도입 전** 대비입니다. 05의 18개 1.10, BR9 등 직전 기준의 명령어 1.03·새 방문 0·레코드 형태 하나는 각각 지정된 비교군과 진단 경계로 검증합니다. `STEP_ENGINE_BR9` 등 입력이 없으면 미측정으로 보존합니다. 두 태그 대비 시간과 섞지 않습니다. `context-change=256`과 `load-defaults=1024`는 매번 별도로 표시합니다.

### Duration estimate

`PORT-REPORT.md`에는 과거 18개 150.89초, [도구 문서](../../../tools/README.md)에는 세 실행 합계 11분으로 적혀 있습니다. 셀당 약 8.4~12.2초를 128개에 단순 적용하면 18~26분입니다. 새 프로세스, 4096, 매회 준비·GC와 A/A, 보조 계수·메모리를 감안한 **계획 예산은 30~120분**입니다. 상한 보장이 아닙니다. 빠른 쓰기를 위해 비싼 마운트를 수백 번 반복하면 초과할 수 있습니다. 보조 model, 과거 진단, 05의 긴 이력과 빌드·검증 시간은 별도입니다.

첫 파일럿에서 `기동+사전검증+예열+Σ슬롯 k×(준비+GC+연산+확인+해제)`를 실측해 전체 ETA와 실제 wall을 기록합니다. 예산의 1.5배를 넘으면 이상을 조사합니다. `focus`는 `leaf-write=256`과 지정한 변경 셀 하나, 5라운드로 약 1~3분을 예상합니다. 한 셀만 고르는 명령도 둡니다. 일반 `standard`는 96개, `full`은 128개이며, 짧은 기록은 단계 비용 판정에 쓰지 않습니다.

## 5. Record and comparison

정식 측정마다 `agents-workflow/steps/<step>/records/speed/<UTC>-<candidate12>-<runId>.json` 한 파일을 보존합니다. 정식 실행은 시작 시점의 커밋과 manifest를 잠그고 기록 초안은 외부 캐시에 씁니다. 동일 커밋의 두 실행을 마친 뒤 검증한 두 파일을 함께 반입하면 첫 기록이 두 번째 실행의 깨끗한 트리 조건에 걸리지 않습니다. 로그·임시 결과와 진단 snapshot은 `tools/step-engine/out/speed/` 또는 외부 캐시에 둡니다. 중단 시에도 선택된 셀 전부를 적고 남은 셀은 `notMeasured`와 사유를 넣습니다. 임시 파일에서 검증 후 원자적으로 확정하고 기존 기록을 덮지 않습니다.

| Field | Required content |
|---|---|
| `format, runId, startedUtc, endedUtc, wallMs` | `schema-form-speed/1`, 단계, 모드, 명령과 인수, 실제 시간, 사전 검사 증거와 종료 판정 |
| `protocol, catalog, harness` | 버전·파일 해시, 독립 기대값 버전, 시나리오별 입력과 연산 순서 해시, 너비·warmup·rounds·minMs·GC·순서 규칙 |
| `arms.base, arms.candidate` | ref·commit·tree·lock·빌드 레시피·패키지 버전·상대 entry·번들 SHA-256·런타임 의존성 해시·adapter·캐시 키 |
| `environment, controls` | 4절의 환경과 A/A 원자료, 기기별 교정값·오차 폭, 지정한 부하 기준과 위반 여부 |
| `cells[]` | 유일 키 `(series,id,scenarioVersion,width)`, 실제 크기·reach·예상 작업 단계·입력 해시·검증 증거·전후 부하 |
| `cells[].base, .candidate` | `status, phase, code, refusal, reason, observationHash, msPerOp, q1, q3`와 계수·메모리 단위별 값, 지원하지 않는 값은 null과 사유 |
| `cells[].rounds[], .ratio, .verdict` | k, 순서, 슬롯별 원시 ms 합과 연산 수, 예열·재시도·채택 여부, 짝별 비율과 중앙값·Q1·Q3, 회귀·잡음·불비교 근거 |
| `diagnostics, totals` | 보조 측정별 독립된 경계·분모·반복·원자료, 선택·양쪽 지원·단독 지원·거부·오류·미측정 수와 단계별 전환 |

`compare`는 두 기록의 합집합을 대조합니다. 중복·누락·다른 분모 바이트·환경·프로토콜·카탈로그·경계 차이는 명시하며, 비교할 수 없는 셀의 D는 null입니다. 하네스 코드가 달라졌으면 이전 커밋도 새 도구로 다시 측정합니다. 기대 상태 변경은 검토한 거부 해소 내역을 별도 버전으로 남깁니다. 같은 입력이라도 원래 거부였던 항목에 과거 비용을 채워 넣지 않습니다.

```bash
node tools/step-engine/speed/prepare.mjs --candidate HEAD --reference base
node bench/alternating/speed/run.mjs --arms tools/step-engine/out/speed/arms.json --mode focus --cell leaf-write=256
SCHEMA_FORM_SCALE_RANGE=complete node bench/alternating/speed/run.mjs --arms tools/step-engine/out/speed/arms.json --mode full --step 00-floor
node tools/step-engine/speed/compare.mjs --old "$OLD" --new "$NEW"
```

사람이 읽을 출력 예시입니다. 숫자는 형식 설명용 가상값입니다.

```text
public-v1  candidate / base   ms/op   R [Q1,Q3]    previous R   Δ
commit=256       0.120 / 0.100        1.20 [1.18,1.22]  1.25   -4.0%  within-noise
inject-gated=64  refused(controls.injectTo) / 0.080    —       —       refused
ref-gated=64     0.150 / 0.100        1.50 [1.45,1.54]  —      —      first-supported
```

끝에 상태별 수, 새 지원과 새 거부, 05 목표 초과, 필수 재측정, 최악의 증가와 두 미결 셀을 출력합니다. `0`은 요청 범위가 완전하고 검토한 상태와 맞는 경우, `1`은 정확성·지원 회귀 또는 적용한 중단 기준 위반, `2`는 입력·진단·측정 누락 및 해소되지 않은 잡음입니다. 두 문제가 겹치면 1을 우선하고 둘 다 표시합니다.

## 6. Ownership and imports

- [패키지 CLAUDE.md](../../../../CLAUDE.md)의 버전 비교 예외와 [도구 위치](../../../tools/LOCATIONS.md)에 맞춰 `bench/distEngine/`에는 번들·호스트 어댑터만, `bench/alternating/speed/`에는 공개 시나리오와 측정·통계를 둡니다. `tools/step-engine/speed/`는 Git 입력·빌드·기록 검증·비교를 맡습니다. 새 제품 export, `src/index.ts` 변경, 소스 alias, 제품 소스의 런타임 import는 없습니다.
- 기존 규모 fixture의 생성 규칙과 순서를 버전별 입력으로 고정합니다. 기존 fixture와 같은 입력인지 구현 시 별도 대조하고, 실행기는 `src/**` 테스트·참조 해석기·제품 helper를 불러오지 않습니다. 예상값은 모델·결정·손계산으로 독립 작성합니다. Node 20에서 TypeScript 로더 없이 실행하려고 `summarizeSamples.ts`의 보간식을 새 `summarize.mjs`에 옮겨 고정 표로 대조합니다. 기존 `measureRound`의 같은 isolate 실행은 교체합니다. `createBenchmarkValidator.ts`의 AJV 옵션과 오류 변환 규칙만 재사용하고 validator 소스는 측별로 같은 버전인지 확인합니다.
- 분석을 위한 내부 단위 벤치가 더 필요하면 해당 fractal의 `__benchmarks__/` 안에서 직접 import합니다. `bench/`의 경계는 수동 검토합니다. 본 측정의 제품 의존성은 각 arm의 `dist`와 그 배포 의존성뿐입니다. 부모만 Git·파일·프로세스를 다루고 자식은 다른 arm을 열지 않습니다.

## 7. Verification

1. **번들 식별** — import 직전 실경로·해시와 자식이 반환한 PID·해시·실행 파일·플래그를 대조합니다. 별도 로딩 감사에서 실제 로드한 제품 URL과 의존 경로를 확인합니다. source 조건, 다른 checkout, 중복 React, 잘못 바뀐 arm 이름, 캐시 1바이트 손상, 같은 해시를 다른 구현으로 제출한 경우를 거부합니다. A/A와 빌드 결과가 실제로 동일한 커밋 간 비교는 명시적으로 구분합니다.
2. **방향 검증** — 검증 전용 추출물의 별도 번들 사본에서 `commit=256`이 지나는 공개 쓰기 본문 한 곳에만 관측 가능한 고정 CPU 반복을 삽입합니다. 앵커가 정확히 한 곳이고 호출이 연산마다 1회인지 먼저 확인합니다. 예비 시간의 3배 이상을 추가하도록 반복 수를 한 번 보정해 고정합니다. B에만 넣으면 R>2, A에만 넣으면 R<0.5, 원복한 A/A는 오차 안이어야 합니다. 결과값 불변과 변경 파일 해시를 확인하고 합성 사본을 정식 출력 경로에서 거절합니다. 대기 시간을 IPC에 넣는 검사는 이 증명을 대신할 수 없습니다.
3. **동작 검증** — 전 ID에 사전 상태·행동·사후 상태와 반례 하나씩을 둡니다. 예를 들어 같은 값 재쓰기, 잘못된 행 삭제, watcher 한 개 누락, 예상한 SKU 미주입, 검증 생략, 이전 핸들 교체가 각각 실패해야 합니다. 별도 검증 실행에서 중간 전달 순서까지 대조합니다. 실측 표본에도 최종값과 진단을 검사합니다. 속도가 빨라도 차이가 있으면 시간만 채택하지 않습니다.
4. **판정 검증** — 직접·간접 거부, 이름 누락·변경, 지원 복귀, 양측 거부, 늦은 오류·시간 초과, 빈 셀, 마지막 슬롯 유실을 합성 입력으로 구분합니다. 비대칭 k와 이상치가 있는 고정 표로 짝별 중앙값·사분위·방향·D를 손계산과 대조합니다. 원시 슬롯 합에서 요약 전체를 재현하고 파일 하나를 자기 자신과 비교하면 비교 가능한 셀의 D가 1이어야 합니다.
5. **재현성 검증** — 같은 커밋을 독립 추출한 두 빌드와 캐시 적중 실행을 대조합니다. 정식 실행 2회의 환경·상태·오차를 비교하고 최초 실제 wall과 준비비를 남깁니다. 잡음·오류가 남은 기록으로 단계 비용을 확정하지 않습니다.

## Work orders

아래 파일과 명령은 **후속 구현용 제안**입니다. 실행 위치는 패키지 루트입니다. `$ARMS`는 `tools/step-engine/out/speed/arms.json`, `$OLD`와 `$NEW`는 이전·이번 기록의 경로입니다. 정식 측정은 현재 작업자의 파일 변경과 부하가 끝나고 00의 사전 판정이 확정된 뒤에 시작합니다.

| Order | Files and work | Proof command and acceptance |
|---|---|---|
| 1 | `tools/step-engine/speed/{protocol.json,record.schema.json,validate.mjs}`와 `__tests__/record.test.mjs`에 버전, 역할, 상태, null 제약과 고정 예제를 둡니다. | `node --test tools/step-engine/speed/__tests__/record.test.mjs`로 거부의 숫자 시간·중복 키·누락 슬롯이 실패해야 합니다. |
| 2 | `tools/step-engine/speed/{prepare,materialize,build,verifyArtifact}.mjs`와 `tools/step-engine/baselines/README.md`를 작성합니다. 기존 실험 사본과 두 태그의 용도를 분리합니다. | `node tools/step-engine/speed/prepare.mjs --candidate HEAD --reference base --also-model --verify-rebuild`로 세 측의 독립 재빌드 해시와 재사용을 확인합니다. `node --test tools/step-engine/speed/__tests__/artifact.test.mjs`에서 잘못된 ref·경로 탈출·캐시 손상을 잡습니다. |
| 3 | `bench/distEngine/{loadPublicBundle,mountPublicForm,createPublicValidator}.mjs`에 측별 의존성, 호스트 오류 수집과 해제를 구현합니다. | `node bench/alternating/speed/verify.mjs --arms "$ARMS" --check bindings`로 세 측의 공개 ref·배열·batch·context·검증과 실제 로드 경로를 확인합니다. 이 단계에 `verify.mjs`의 첫 검사도 만듭니다. |
| 4 | `bench/alternating/speed/{catalog.mjs,scenarios/,expectations/,observe.mjs}`에 입력과 독립 판정을 분리합니다. `verify.mjs`에 작은 반례와 전체 너비 사전 판정을 추가합니다. | `SCHEMA_FORM_SCALE_RANGE=complete node bench/alternating/speed/verify.mjs --arms "$ARMS" --check catalog`로 측마다 128개를 빠짐없이 판정합니다. 기대 거부는 실제 원오류와 장면을 검토한 뒤 고정합니다. |
| 5 | `bench/alternating/speed/{run,worker,sample,summarize}.mjs`와 `__tests__/sampling.test.mjs`에 교대·예열·GC·기각·시간 예산을 구현합니다. | `node --test bench/alternating/speed/__tests__/sampling.test.mjs`와 `node bench/alternating/speed/verify.mjs --arms "$ARMS" --check slowdown`으로 순서·통계·A/A·양방향 감속을 증명합니다. |
| 6 | `bench/alternating/speed/{instructions,memory}.mjs`와 `tools/step-engine/speed/verifyCounters.mjs`를 추가합니다. 기존 `harness/instr/`의 C 코드를 이용하고 ABI별 산출물을 분리합니다. | `zsh tools/step-engine/harness/instr/build.sh` 후 `node tools/step-engine/speed/verifyCounters.mjs --arms "$ARMS"`로 7개 항목·빈 구간·고정 부하를 확인합니다. `node bench/alternating/speed/verify.mjs --arms "$ARMS" --check memory`로 7회 유지·해제와 4개 너비를 확인합니다. |
| 7 | `tools/step-engine/speed/{compare,writeRecord}.mjs`, `__tests__/compare.test.mjs`와 `tools/step-engine/README.md`, `agents-workflow/tools/README.md`를 갱신합니다. | `node --test tools/step-engine/speed/__tests__/compare.test.mjs`로 동일 기록·거부 해소·분모 변경·누락·잡음·회귀의 출력과 종료 코드를 확인합니다. 5절의 focus 명령으로 실제 ETA를 교정합니다. |
| 8 | `agents-workflow/steps/00-floor/records/speed/`에 정식 기준 기록을 남깁니다. 단계별로 같은 버전의 명령을 반복합니다. | 5절의 full 명령을 독립적으로 두 번 실행합니다. `node tools/step-engine/speed/validate.mjs "$NEW"`와 `node tools/step-engine/speed/compare.mjs --old "$OLD" --new "$NEW"`로 128개 상태, 산포, 목표 초과, 원시 재계산과 재현성을 검토합니다. |

**Out of scope** — 이 설계 작업에서는 이 문서만 씁니다. 후속 00 구현에서도 제품·공개 export·검증 기준·기존 assertion 변경, 이전 엔진의 소스 편입, 기존 검사 대체, 최적화와 성능 예외 승인을 제외합니다. 이전 실험 사본 복원, 18개 내부 진단, 함수별 매핑과 장기 소유자 분석은 05에서 같은 레코드의 진단 영역으로 확장합니다.

## Decisions for Vincent

- **공식 경계**는 원본 번들의 공개 Form·노드 호출을 권합니다. 외부 소비자 경로를 보존하고 마운트·문맥의 바인딩 비용을 식별할 수 있습니다.
- **분모**는 재구축 전 태그의 고정 커밋을 유지하고 점화식v1은 필요할 때 별도 쌍으로 권합니다. 분모가 바뀌면 단계 간 차이를 분리하기 어렵습니다.
- **측정 시점**은 기능을 반영한 커밋마다 full, 작업 중에는 focus를 권합니다. 앞뒤 기록에 같은 128개가 있어야 거부 해소와 비용 변화를 함께 읽을 수 있습니다.
- **판정**은 초기 잡음 폭 6%와 기존 중단 기준의 독립 운영을 권합니다. 5% 기준을 구별할 수 없을 때 임의의 통과를 막습니다.
- **보조 계측**은 00에서 Darwin 7개와 평면 유지량까지 권합니다. 이름에 민감한 세부 탐침은 04의 구조 변경 뒤 05에서 정비하는 편이 유지 비용이 낮습니다.
- **기록 보존**은 단계별 JSON과 커밋·번들 해시를 저장소에 남기고 빌드 트리와 대형 진단 자료는 외부 캐시에 두기를 권합니다. 재현에 필요한 근거를 남기면서 제품 소스를 복제하지 않습니다.
