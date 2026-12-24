import Checks.Blueprint.WriteRoute
import Checks.Blueprint.InjectRoute

namespace Checks.Blueprint.WriteRouteForm

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.WriteRoute
open Checks.Blueprint.InjectRoute (input addr incoming program)
open Checks.Blueprint.InjectOrder (Site Frame)

-- The same source, payloads and syntax are used on both sides.
-- Unlike the comparison in InjectRoute, there is no preselected child.
def parent : List Token := [.fixed (.key "p")]
def child : List Token := parent ++ [.numeric 0]
def writes (s : String) : List (Request Nat) :=
  [(s,parent,some incoming),(s,child,some (.number 2))]

abbrev a := program incoming

def permit (x : Layout Site) : Permit := fun s p => a.permits x s (a.key p)

-- No premise about the original root, original type or current field list.
-- Both typed destinations are permitted by the declaration in this scene.
theorem emitted (x : Layout Site) (s : String) (root : Tree.Raw Nat) :
    resolved (permit x) root (writes s) =
      [(addr "p",some incoming),(addr "slot",some (.number 2))] := by
  have hit := afterParent root (addr "p") _ (some incoming)
    (show read? root (addr "p") = some ((Value.fields root).read "p") from rfl) [.numeric 0]
  change route (write root (addr "p") (some incoming)) child = addr "slot" at hit
  have first : resolve (permit x) root (s,parent,some incoming) =
      some (addr "p",some incoming) := rfl
  have second : resolve (permit x) (write root (addr "p") (some incoming))
      (s,child,some (.number 2)) = some (addr "slot",some (.number 2)) := by
    simp only [resolve,hit]
    rfl
  simp only [writes,resolved,first,second]

-- Read each callback from the shared context. An empty return and a
-- skipped call both produce zero entries. Only routing uses the accumulator.
def requests (t : Frame) (s : String) : List (Request Nat) :=
  let m := a.attached t.2
  let state := t.1.1
  let f := Tree.evaluator m state.shape
  let c := Tree.context m state
  let fired := Integrated.onChange (c.lastH s) (Integrated.seenH f c s) fun current =>
    some (if current.2 == some 1 then writes s else [])
  fired.getD []

theorem one (t : Frame) (s : String) (r : Tree.Raw Nat) :
    let m := a.attached t.2
    let state := t.1.1
    let f := Tree.evaluator m state.shape
    let output := match Integrated.request f (Tree.context m state) s with
      | none => []
      | some batch => Tree.dispatch m state.shape s batch
    resolved (permit state.shape) r (requests t s) = output := by
  intro m state f output
  let c := Tree.context m state
  unfold output requests Integrated.request Integrated.onChange
  dsimp only
  cases h : Integrated.seenH f c s with
  | none => rfl
  | some current =>
    by_cases prior : c.lastH s = some current
    · simp only [Option.bind_some]
      rw [ite_eq_left prior,ite_eq_left prior]
      rfl
    · simp only [Option.bind_some]
      rw [ite_eq_right prior,ite_eq_right prior]
      have body : f.body s current.1 current.2 (Integrated.observed f c) =
          if current.2 == some 1 then [("p",some incoming),("slot",some (.number 2))] else [] :=
        rfl
      rw [body]
      split
      · simp only [Option.getD_some]
        rw [emitted]
        rfl
      · rfl

def translated (t : Frame) :=
  let m := a.attached t.2
  let s := t.1.1
  let r := Tree.applyAll s.root (Tree.formulas m s)
  Tree.formulas m s ++ (m.frame s.shape).keys.flatMap fun k =>
    resolved (permit s.shape) r (requests t k)

theorem sameRequests (t : Frame) : translated t = a.requests t := by
  let m := a.attached t.2
  let state := t.1.1
  let f := Tree.evaluator m state.shape
  let send := fun s => match Integrated.request f (Tree.context m state) s with
    | none => []
    | some batch => Tree.dispatch m state.shape s batch
  have old (ks : List String) (r : Tree.Raw Nat) :
      ks.flatMap send = Tree.routed m state.shape r (ks.flatMap (Tree.issued m state)) := by
    induction ks generalizing r with
    | nil => rfl
    | cons k ks ih =>
      rw [List.flatMap_cons,List.flatMap_cons,Tree.routed_append,← ih]
      congr 1
      unfold send Tree.issued f
      cases Integrated.request (Tree.evaluator m state.shape) (Tree.context m state) k with
      | none => rfl
      | some batch => exact (Tree.bound m state.shape k batch (fun _ _ => rfl) r).symm
  have eq : (m.frame state.shape).keys.flatMap send = Tree.injections m state := old _ _
  let r := Tree.applyAll state.root (Tree.formulas m state)
  have group : (fun k => resolved (permit state.shape) r (requests t k)) = send :=
    funext fun k => one t k r
  exact congrArg (Tree.formulas m state ++ ·)
    ((congrArg (List.flatMap · (m.frame state.shape).keys) group).trans eq)

def proposal (t : Frame) :=
  let m := a.attached t.2
  let data := a.distribute t (translated t)
  let tree := Tree.Protection.Combined.combine m t.1 (m.frame t.1.1.shape).keys data.1
  (a.proposal t (translated t) tree data.2).1

theorem sameProposal (t : Frame) : proposal t = a.proposed t := by
  simp only [proposal,sameRequests,Program.proposed,Program.stage,Program.components]

theorem sameWave (t : Frame) : a.commit t (translated t) = a.wave t := by
  rw [sameRequests]
  rfl

-- A permission for the old object key alone cannot cover an array write.
theorem permission :
    let nameOnly : Permit := fun _ p => (a.key p) != "slot"
    let request : Request Nat := ("source",child,some (.number 2))
    let updated := write input (addr "p") (some incoming)
    resolve nameOnly input request = some (addr "name",some (.number 2)) ∧
    resolve nameOnly updated request = none ∧
    run nameOnly input (writes "source") = updated :=
  ⟨rfl,rfl,rfl⟩

#print axioms emitted
#print axioms one
#print axioms sameRequests
#print axioms sameProposal
#print axioms sameWave
#print axioms permission

end Checks.Blueprint.WriteRouteForm
