import Checks.Recurrence.Tree.Protection.Basic
import Checks.Schema.Field
import Wave.Schema.Graph.Reading

open Wave.StepWave

namespace Checks.Scenes.AddressProtection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (numeric observed request)

abbrev Full := Frame Nat Unit Empty Unit (numeric Nat)

def location (k : String) : Addr := [.key k]

def address (city : String) (country : Option String) : Value Nat :=
  .object ((Object.empty.write "city" (some (.string city))).write "country" (country.map Value.string))

def input (suppliedKR : Bool) : Raw Nat :=
  some (.object (Object.empty.write "address"
    (some (address "Seoul" (if suppliedKR then some "KR" else none)))))

def rule (k : String) : Interpretation Nat :=
  if k == "stage" then Checks.Schema.Field.numeric
  else {allows := fun t => decide (t = .object), fallback := fun _ => none}

-- The handler uses only its numeric source. The destination is a
-- single terminal object with no independent city or country field.
def model : Model Nat Unit Empty Unit (numeric Nat) where
  frame _ := {
    keys := ["stage", "address"]
    initialRule := rule
    resolve := fun _ => ()
    rule := fun _ => rule
    live := fun _ _ => true
    fallback := fun _ _ => none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "stage" then some () else none
    body := fun _ _ v _ =>
      let entry := ("address",some (address "Busan" (some (if v.isNone then "KR" else "JP"))))
      if v.isNone then [("stage",some (.number 1)),entry] else [entry] }
  addr _ := location
  view _ v := Wave.Schema.Graph.Reading.compose
    (fun p => match p with | [.key k] => rule k | _ => Wave.Schema.Interpretation.accept Nat)
    (fun _ => true) [] v 1
  permits _ _ j := j == "stage" || j == "address"
  protect _ _ _ := true

def begin (suppliedKR : Bool) := capture model (start model () (input suppliedKR))
def run (suppliedKR : Bool) := Protection.trace model (begin suppliedKR)
def cell (t : Full) (k : String) :=
  (read? (model.view () t.1.root) [.key "address", .key k]).join

def stable (t : Full) : Bool :=
  let f := evaluator model ()
  let c := context model t.1
  (f.keys ++ f.keys).all fun k =>
    decide (Wave.StepWave.Integrated.seenF f c k = t.1.lastF k ∧
      Wave.StepWave.Integrated.seenH f c k = t.1.lastH k)

theorem verified (suppliedKR : Bool) (n : Nat) :
    stable (run suppliedKR n) = true ↔ run suppliedKR (n+1) = run suppliedKR n := by
  let t := run suppliedKR n
  have ok : aligned model t.1 := by
    unfold t
    cases n with
    | zero => exact initial _ _ _
    | succ i => exact Protection.after model (run suppliedKR i).1 (run suppliedKR i).2 _
  have past : ∀ k, k ∉ (model.frame ()).keys → t.1.lastF k = none ∧ t.1.lastH k = none := by
    unfold t
    cases n with
    | zero => exact fun _ _ => ⟨rfl,rfl⟩
    | succ i => exact next_cover model (run suppliedKR i).1
  change stable t = true ↔ Protection.step model (t.1,t.2) = (t.1,t.2)
  rw [fixed _ _ _ ok]
  exact test _ _ ok _ past true (iff_of_true rfl rfl)

theorem first_fixed (suppliedKR : Bool) :
    run suppliedKR 1 ≠ run suppliedKR 0 ∧ run suppliedKR 2 ≠ run suppliedKR 1 ∧ run suppliedKR 3 = run suppliedKR 2 := by
  rw [ne_eq, ne_eq, ← verified suppliedKR 0, ← verified suppliedKR 1, ← verified suppliedKR 2]
  cases suppliedKR <;> exact ⟨by intro e; contradiction, by intro e; contradiction, rfl⟩

theorem results :
    cell (run false 1) "country" = some (.string "KR") ∧
    cell (run true 1) "country" = some (.string "KR") ∧
    cell (run false 2) "country" = some (.string "JP") ∧
    cell (run true 2) "country" = some (.string "KR") ∧
    cell (run false 2) "city" = some (.string "Seoul") ∧
    cell (run true 2) "city" = some (.string "Seoul") := by
  exact ⟨rfl, rfl, rfl, rfl, rfl, rfl⟩

def supplied (b : Bool) := (Object.empty.write "city" (some (Value.string (Number := Nat) "Seoul"))).write
    "country" (if b then some (.string "KR") else none)
def outgoing : Raw Nat := some (address "Busan" (some "KR"))
def actual (b : Bool) :=
  Wave.Algebra.Value.Protection.mix
    (mask (begin b).1 (begin b).2 "address") (some (.object (supplied b))) outgoing

theorem assembled (b : Bool) :
    (run b 1).1.root = some (.object
      ((((Value.fields (input b)).write "stage" (some (.number 1))).write "address" outgoing).write
        "address" (actual b))) := by
  cases b <;> rfl

theorem same_address : actual false = actual true := by
  have obj (b : Bool) : actual b = some (.object (Value.fields (actual b))) := by
    cases b <;> rfl
  rw [obj false, obj true]
  apply congrArg some
  apply congrArg Value.object
  apply Object.ext
  intro k
  by_cases a : k = "city"
  · subst k; rfl
  by_cases c : k = "country"
  · subst k; rfl
  have read (b : Bool) : (Value.fields (actual b)).read k = none := by
    let mark := mask (begin b).1 (begin b).2 "address"
    have on : mark [] = true := rfl
    change Wave.Algebra.Value.Protection.child (actual b) (.key k) = none
    rw [actual, Wave.Algebra.Value.Protection.object _ _ _ _ on]
    simp [supplied, outgoing, address, Value.fields, Object.read_write_at, a, c]
  rw [read, read]

theorem same_root : (run false 1).1.root = (run true 1).1.root := by
  rw [assembled, assembled, same_address]
  apply congrArg some
  apply congrArg Value.object
  apply Object.ext
  intro k
  by_cases h : k = "address" <;> simp [Object.read_write_at, h, input, Value.fields]

abbrev Bare := State Nat Unit Empty Unit (numeric Nat)

theorem same_state (s t : Bare) (raw : s.root = t.root)
    (eq : ∀ k, s.held k = t.held k ∧ s.lastF k = t.lastF k ∧ s.lastH k = t.lastH k) : s = t := by
  change State.mk s.root () s.held s.lastF s.lastH = State.mk t.root () t.held t.lastF t.lastH
  rw [raw, funext fun k => (eq k).1, funext fun k => (eq k).2.1, funext fun k => (eq k).2.2]

theorem outside (b : Bool) (k : String) (mem : k ∉ (model.frame ()).keys) :
    (run b 1).1.held k = false ∧ (run b 1).1.lastF k = none ∧ (run b 1).1.lastH k = none := by
  have off : Wave.StepWave.Integrated.active (model.frame ()) () k = false := by
    simp [Wave.StepWave.Integrated.active, mem]
  exact ⟨Protection.after model (begin b).1 (begin b).2 _ k off,
    next_cover model (begin b).1 k mem⟩

def common : Bare :=
  ⟨(run true 1).1.root, (), fun k => k == "address", fun _ => none,
    fun k => if k == "stage" then some ((), none) else none⟩

theorem canonical (b : Bool) : (run b 1).1 = common := by
  apply same_state
  · cases b
    · exact same_root
    · rfl
  intro k
  by_cases mem : k ∈ (model.frame ()).keys
  · change k ∈ ["stage","address"] at mem
    simp at mem
    rcases mem with rfl | rfl <;> cases b <;> exact ⟨rfl,rfl,rfl⟩
  obtain ⟨a,c,d⟩ := outside b k mem
  change k ∉ ["stage","address"] at mem
  simp at mem
  simp [common, a, c, d, mem.1, mem.2]

theorem indistinguishable : (run false 1).1 = (run true 1).1 :=
  (canonical false).trans (canonical true).symm

theorem necessary :
    ¬∃ predict : Bare → Raw Nat, ∀ b, predict (run b 1).1 = cell (run b 2) "country" := by
  rintro ⟨predict, same⟩
  have kr := same true
  have jp := same false
  rw [canonical, results.2.2.1] at jp
  rw [canonical, results.2.2.2.1] at kr
  have eq := jp.symm.trans kr
  simp at eq

-- Recapturing marks from the updated tree accidentally promotes
-- the first computed country to a protected input.
theorem stale :
    cell (Protection.step model (capture model (run false 1).1)) "country" =
      some (.string "KR") ∧ cell (run false 2) "country" = some (.string "JP") :=
  ⟨rfl, results.2.2.1⟩

#print axioms verified
#print axioms first_fixed
#print axioms results
#print axioms assembled
#print axioms same_address
#print axioms same_root
#print axioms same_state
#print axioms outside
#print axioms canonical
#print axioms indistinguishable
#print axioms necessary
#print axioms stale

def showText (v : Raw Nat) := match v with
  | some (.string s) => s
  | _ => "undefined"

def columns (s : Full) : List String :=
  let read := fun k => showText (cell s k)
  let stage := observed (evaluator model ()) (context model s.1) "stage"
  let call := request (evaluator model ()) (context model s.1) "stage"
  let send := match call with
    | none => "-"
    | some batch =>
      let obj := Value.fields (batch.lookup "address").join
      let part := fun k => showText (obj.read k)
      part "city" ++ "/" ++ part "country"
  let sendStage := match (call.bind (fun b => b.lookup "stage")).join with
    | some (.number n) => toString n
    | _ => "-"
  [(stage.map toString).getD "undefined", read "city" ++ "/" ++ read "country",
    toString (s.2 "address" (.key "country") []), sendStage, send, toString (stable s)]

#eval IO.println <| Id.run do
  let line := fun cols => "| " ++ String.intercalate " | " cols ++ " |"
  let head := ["wave", "A stage", "A address", "A held country", "A write stage", "A write address",
    "A fixed", "B stage", "B address", "B held country", "B write stage", "B write address", "B fixed"]
  let row := fun n => line ([toString n] ++ columns (run false n) ++ columns (run true n))
  return String.intercalate "\n" ([line head, line (head.map fun _ => "---")] ++ (List.range 3).map row)

end Checks.Scenes.AddressProtection
