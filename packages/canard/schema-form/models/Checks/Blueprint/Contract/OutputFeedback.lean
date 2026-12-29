import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.OutputChecks.Feedback
open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
open Services Scenario
local instance : DecidableEq Step := Schema.eqStep

-- Only the else branch changes the field's output policy. Neither the
-- stored value nor the set of fields needs to change for this cycle.
def doc := contract_json% r#"{
  "type":"object","properties":{"s":{"type":"string"}},
  "if":{"required":["s"]},
  "else":{"properties":{"s":{"options":{"omitEmpty":false}}}}
}"#
def input := contract_json% r#"{"s":""}"#
def script := contract_json% r#"{"initial":{"s":""},"watch":["s"],"steps":[]}"#
def plugged := {host with validator := some (fun d p =>
  match (d.index []).lookup p with
  | some (.obj [("required",.arr [.str "s"])]) => some fun r => (Value.fields r).has "s"
  | _ => none)}

def exampleRun := render (run plugged 2 4 doc script)
#eval IO.println exampleRun
#guard exampleRun == "error boot wave limit 4"
#guard settled (run plugged 2 4 doc
  (contract_json% r#"{"initial":{"s":"a"},"watch":["s"],"steps":[]}"#)) == some [["\"a\""]]

def layout (keep : Bool) : Layout Site :=
  let base := Site.direct [] []
  let child := Site.direct [.key "properties",.key "s"] [0,0]
  let alt := Site.direct [.key "else"] [2,1]
  let overrideSite := Site.direct [.key "else",.key "properties",.key "s"] [2,1,0,0]
  if keep then some [([],[base,alt]),([.key "s"],[child,overrideSite])]
  else some [([],[base]),([.key "s"],[child])]

def model : Model := (compile (withKeys plugged script) 2 doc).toOption.get (by decide +kernel)
def initial : State := (Commands.start model input).get (by decide +kernel)

-- A finite prefix of the same checked initial frame. Show the local
-- input and its contribution alongside the requests and fixed point test.
def rows : Nat → State → Nat → Table
  | 0,_,_ => []
  | n+1,t,i =>
    let p := [Step.key "s"]
    let m := model.attached t.2
    ["boot",toString i,cell showValue model t p,showValue (Engine.publicField model t p),
      changes (Tree.formulas m t.1.1),changes (Tree.injections m t.1.1),
      toString (model.stable t (model.frame t.1.1.shape).keys)] ::
        rows n (Memo.wave model t) (i+1)

def head := ["input","wave","#/s","published #/s","derived","inject","fixed"]
#eval IO.println (render (.ok (head :: head.map (fun _ => "---") :: rows 4 initial 0)))
#guard (rows 4 initial 0).map (fun r => r[3]?) ==
  [some "\"\"",some "undefined",some "\"\"",some "undefined"]

theorem first : initial.1.1.shape = layout true := by decide +kernel

theorem flip (b : Bool) :
    Tree.resolve (model.attached initial.2) (layout b) initial.1.1.root = layout (!b) := by
  cases b <;> decide +kernel

theorem names (b : Bool) : Schema.namesAt (layout (!b)) = Schema.namesAt (layout b) := by
  have same : Schema.namesAt (layout true) = Schema.namesAt (layout false) := by
    unfold Schema.namesAt
    congr 1
    funext p i
    simp only [Schema.atSite,layout,ite_true,Bool.false_eq_true,ite_false,Option.bind_some,List.lookup]
    split <;> first | rfl | split <;> rfl
  cases b
  · exact same
  · exact same.symm

theorem quiet (t : State) (b : Bool) (shape : t.1.1.shape = layout b) :
    model.requests t = [] := by
  let f := model.frame (layout b)
  have noneF : (f.keys.all fun k => (f.formula (layout b) k).isNone) = true := by
    unfold f
    cases b <;> decide +kernel
  have noneH : ((model.model.sources (layout b)).all fun k =>
      (f.handler (layout b) k).isNone) = true := by
    unfold f
    cases b <;> decide +kernel
  let m := model.attached t.2
  let s := t.1.1
  have fs : Tree.formulas m s = [] := by
    apply List.filterMap_eq_nil_iff.mpr
    intro k hk
    change k ∈ (model.frame t.1.1.shape).keys at hk
    rw [shape] at hk
    have off := Option.isNone_iff_eq_none.mp (List.all_eq_true.mp noneF k hk)
    change (Tree.evaluator m (layout b)).formula (layout b) k = none at off
    simp only [Integrated.ask,Integrated.evaluateDerived,Integrated.seenF,
      Integrated.formula,Tree.context,s,shape,off]
    simp [Integrated.onChange]
  have hs : (m.sources s.shape).flatMap (Tree.issued m s) = [] := by
    apply List.flatMap_eq_nil_iff.mpr
    intro k hk
    change k ∈ model.model.sources t.1.1.shape at hk
    rw [shape] at hk
    have off := Option.isNone_iff_eq_none.mp (List.all_eq_true.mp noneH k hk)
    change (Tree.evaluator m (layout b)).handler (layout b) k = none at off
    simp only [Tree.issued,Integrated.request,Integrated.seenH,
      Integrated.handler,Tree.context,s,shape,off]
    simp [Integrated.onChange,Tree.pending]
  change Tree.formulas m s ++ Tree.injections m s = []
  rw [Tree.injections,hs,Tree.routed,fs]; rfl

theorem noEntry (t : State) (b : Bool) (shape : t.1.1.shape = layout b) :
    Tree.enter (model.entryModel t.1.1.shape t.1.1.root t.1.1.root t.2) t.1.1 (layout (!b)) = [] := by
  have all : ((model.frame (layout (!b))).keys.all fun k =>
      Integrated.active (model.frame (layout b)) (layout b) k) = true := by
    cases b <;> decide +kernel
  apply List.filterMap_eq_nil_iff.mpr
  intro k hk
  have on := List.all_eq_true.mp all k hk
  unfold Tree.grant
  rw [shape]
  change Integrated.active ((model.entryModel (layout b) t.1.1.root t.1.1.root t.2).frame (layout b)) (layout b) k = true at on
  simp [on]

def holds (t : State) (b : Bool) :=
  t.1.1.shape = layout b ∧ t.1.1.root = initial.1.1.root ∧ t.2 = initial.2

theorem advance (t : State) (b : Bool) (h : holds t b)
    (apart : Activity.Extras.Nested.prune (Schema.namesAt t.1.1.shape) t.2 = t.2) :
    holds (model.wave t) (!b) := by
  obtain ⟨shape,root,xs⟩ := h
  have resolve : Tree.resolve (model.attached t.2) t.1.1.shape t.1.1.root = layout (!b) := by
    rw [xs,shape,root,flip]
  have same : Schema.namesAt (layout (!b)) = Schema.namesAt t.1.1.shape := by rw [shape,names]
  have stable : ∀ origin input data, model.rehome t.1.1.shape (layout (!b)) origin input data = data := by
    rw [shape]
    intro origin input data
    apply Program.unchanged_owners <;> cases b <;> decide +kernel
  have src : model.opened t.1.1.shape (layout (!b)) = [] := by
    rw [shape]
    cases b <;> decide +kernel
  have back : model.opened (layout (!b)) t.1.1.shape = [] := by
    rw [shape]
    cases b <;> decide +kernel
  rw [Program.wave,quiet t b shape,Program.empty]
  simp only [holds,Program.advance,Program.defaultBase,Tree.Protection.finishAt,Tree.completeAt,
    resolve,Program.openingPayloads,src,model.unchanged_source _ _ _ _ src,noEntry t b shape,
    List.isEmpty,ite_true,List.map_nil,List.foldl_nil,Frozen.quiet,Frozen.sameOwners,same,stable,apart,back,Program.intact]
  exact ⟨trivial,root,xs⟩

theorem start : Commands.start model input = some initial :=
  (Option.some_get (show (Commands.start model input).isSome = true by decide +kernel)).symm

theorem ready : Checked.ready model initial [] := by
  apply Transition.fresh model (Commands.snapshot model input) (some input.value) initial start
  rw [first]; rfl

theorem moving (t : State) (past : List String) (b : Bool)
    (h : holds t b) (ok : Checked.ready model t past) :
    model.stable t past = false ∧ model.checked t = some (model.wave t) ∧
      holds (model.wave t) (!b) := by
  have next := advance t b h ok.2.2.1
  have valid : model.checked t = some (model.wave t) := by
    simp only [Program.checked,next.1]
    cases b <;> rfl
  have moving : model.stable t past = false := by
    apply Bool.eq_false_iff.mpr
    intro stable
    have eq := (Checked.fixed model t past ok).mp stable
    rw [valid] at eq
    have diff := next.1
    rw [Option.some.inj eq,h.1] at diff
    exact (show layout b ≠ layout (!b) by cases b <;> decide) diff
  exact ⟨moving,valid,next⟩

-- Every finite search reaches its budget without hitting either a
-- fixed point or a structure error. The previous readings may vary.
theorem exhausted (budget : Nat) (t : State) (past : List String) (b : Bool)
    (h : holds t b) (ok : Checked.ready model t past) :
    Checked.search model t past budget = none := by
  induction budget generalizing t past b with
  | zero => simp [Checked.search,Bounded.search,Checked.stop,(moving t past b h ok).1]
  | succ n ih =>
    obtain ⟨moving,valid,next⟩ := moving t past b h ok
    unfold Checked.search
    rw [Bounded.search]
    simp only [Checked.stop,moving,Bool.false_eq_true,ite_false,Checked.step,valid,Option.map_some]
    exact ih _ _ _ next (Checked.next model t _ valid).2

theorem oscillation (i : Nat) :
    Checked.trace model (some (initial,[])) (i+1) ≠ Checked.trace model (some (initial,[])) i :=
  (Checked.exhausted model initial [] ready i).mp
    (exhausted i initial [] true ⟨first,rfl,rfl⟩ ready) i (Nat.le_refl i)

theorem failedBoot (budget : Nat) :
    Engine.attempt model (Commands.start model input) [] budget = none := by
  rw [start,Transition.attempt,ite_eq_left ready.2.2.2,Compact.outcome,
    exhausted budget initial [] true ⟨first,rfl,rfl⟩ ready]
  rfl

#print axioms first
#print axioms flip
#print axioms advance
#print axioms oscillation
#print axioms failedBoot

end Checks.Blueprint.Contract.OutputChecks.Feedback
