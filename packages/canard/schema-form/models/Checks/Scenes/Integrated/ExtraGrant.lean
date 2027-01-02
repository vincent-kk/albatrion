import Checks.Recurrence.Tree.Protection.Settlement
import Checks.Schema.Field

open Wave.StepWave

namespace Checks.Scenes.ExtraGrant

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree
open Wave.StepWave.Integrated (numeric active)

abbrev Full := Protection.Frame Nat Bool Empty Unit (numeric Nat)

def path (k : String) : Addr := [.key k]
def extra : Raw Nat := some (.number 7)
def initialData (split : Bool) : Raw Nat :=
  some (.object ((Object.empty.write "source" (some (.number 1))).write "y"
    (if split then none else extra)))

-- This input contains one parent-only extra, never supplied as a field.
-- There is a single change of branch. No read after a second exit is assumed.
def model (split : Bool) : Model Nat Bool Empty Unit (numeric Nat) where
  frame _ := {
    keys := ["source","on","y"]
    initialRule := fun _ => Checks.Schema.Field.numeric
    resolve := fun f => match f "on" with
      | some (.number n) => n == 1
      | _ => false
    rule := fun _ _ => Checks.Schema.Field.numeric
    live := fun b k => k != "y" || b
    fallback := fun _ k => if k == "y" then some (.number 3) else none
    formula := fun _ _ => none
    expr := fun _ i => nomatch i
    handler := fun _ k => if k == "source" then some () else none
    body := fun _ _ v _ => [("on",v.map Value.number)] }
  addr _ := path
  view b r := if split && !b then write r (path "y") extra else r
  permits _ _ j := j == "on"
  protect _ _ _ := true

def begin (b : Bool) := Protection.capture (model b) (start (model b) false (initialData b))
def next (b : Bool) := Protection.step (model b) (begin b)
def parent (b : Bool) (t : Full) :=
  (read? ((model b).view t.1.shape t.1.root) (path "y")).join

theorem prior :
    parent false (begin false) = extra ∧ parent true (begin true) = extra ∧
    ∀ b, active ((model b).frame false) false "y" = false ∧
      injections (model b) (begin b).1 = [(path "on",some (.number 1))] := by
  refine ⟨rfl,rfl,?_⟩
  intro b
  cases b <;> exact ⟨rfl,rfl⟩

theorem collision :
    parent false (next false) = extra ∧
    parent true (next true) = Lifecycle.start Checks.Schema.Field.numeric true
      (some (.number 3)) none ∧ parent true (next true) = some (.number 3) ∧
    ∀ b, (next b).1.shape = true ∧ (next b).1.held "y" = true := by
  refine ⟨rfl,rfl,rfl,?_⟩
  intro b
  cases b <;> exact ⟨rfl,rfl⟩

def stable (b : Bool) (t : Full) :=
  let m := model b
  let f := evaluator m t.1.shape
  let c := context m t.1
  (resolve m t.1.shape t.1.root == t.1.shape) && (f.keys ++ f.keys).all fun k =>
    decide (Wave.StepWave.Integrated.seenF f c k = t.1.lastF k ∧
      Wave.StepWave.Integrated.seenH f c k = t.1.lastH k)

theorem verified (b : Bool) (t : Full) (ok : aligned (model b) t.1)
    (past : ∀ k, k ∉ ((model b).frame t.1.shape).keys →
      t.1.lastF k = none ∧ t.1.lastH k = none) :
    stable b t = true ↔ Protection.step (model b) t = t :=
  Protection.test _ _ ok _ past _ beq_iff_eq

theorem first_fixed (b : Bool) :
    next b ≠ begin b ∧ Protection.step (model b) (next b) = next b := by
  have a := verified b (begin b) (initial _ _ _) (fun _ _ => ⟨rfl,rfl⟩)
  have z := verified b (next b) (Protection.valid_next _ _) (Protection.previous (model b) (begin b))
  constructor
  · intro eq
    have hit := a.mpr eq
    cases b <;> contradiction
  · apply z.mp
    cases b <;> rfl

-- Any readable value left in the field slot is taken as field input.
theorem admitted {N X I J : Type} {C : Wave.StepWave.Integrated.Channel N}
    (m : Model N X I J C) (s : State N X I J C) (y : X) (k : String)
    (off : active (m.frame s.shape) s.shape k = false)
    (on : active (m.frame y) y k = true)
    (readable : (Field.read ((m.frame y).rule y k)
      (read? s.root (m.addr y k)).join).isSome = true) :
    grant m s y k = (read? s.root (m.addr y k)).join := by
  have present : (Field.read ((m.frame y).rule y k)
      (read? s.root (m.addr y k)).join).isNone = false := by
    rw [← Option.not_isSome,readable]
    rfl
  simp [grant,off,on,Lifecycle.start,present,readable]

#print axioms admitted
#print axioms prior
#print axioms collision
#print axioms verified
#print axioms first_fixed

#eval IO.println <| Id.run do
  let row := fun cs => "| " ++ String.intercalate " | " cs ++ " |"
  let head := ["wave","A parent.y","A active y","A write on","A fixed",
    "B parent.y","B active y","B write on","B fixed"]
  let showN := fun (v : Raw Nat) => match v with
    | some (.number n) => toString n
    | _ => "-"
  let cells := fun b (t : Full) =>
    let req := (injections (model b) t.1).head?.bind Prod.snd
    [showN (parent b t), toString (active ((model b).frame t.1.shape) t.1.shape "y"),
      showN req, toString (stable b t)]
  let line := fun i (s : Bool → Full) => row ([i] ++ cells false (s false) ++ cells true (s true))
  return String.intercalate "\n" [row head, row (head.map fun _ => "---"), line "0" begin, line "1" next]

end Checks.Scenes.ExtraGrant
