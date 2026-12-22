import Wave.StepWave.Form.Settlement.Transition

namespace Wave.StepWave.Form.Boundary

open Wave.Algebra.Value.Path
open Wave.StepWave.Tree
open Wave.StepWave.Integrated (Channel active)
open Transition (Frame)

variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)
    (s t : Frame N D I J C)

-- Readings, not a trace of writes. There is no event queue or clock.
def localRoot := (a.attached s.2).view s.1.1.shape s.1.1.root

def root := a.publicRoot s.1.1.shape (localRoot a s)

def live (p : Addr) := active (a.frame s.1.1.shape) s.1.1.shape (a.key p)

def source (p : Addr) :=
  if live a s p then (read? (localRoot a s) p).join else none

theorem agrees (p : Addr) (codec : a.addr (a.key p) = p) :
    let m := a.attached s.2
    Integrated.read (evaluator m s.1.1.shape) s.1.1.shape
      (context m s.1.1).raw (a.key p) = source a s p := by
  intro m
  unfold source
  split
  · rename_i on
    have h := at_field m s.1.1.shape s.1.1.root _ on
    change _ = (read? (localRoot a s) (a.addr (a.key p))).join at h
    rw [codec] at h
    exact h
  · rename_i off
    have no : active (evaluator m s.1.1.shape) s.1.1.shape (a.key p) = false :=
      Bool.eq_false_iff.mpr off
    rw [Integrated.read,no];rfl

-- A field can have a local reading while its published path is absent.
-- No active child can read an opaque extra at an unassigned address.
def publicField (p : Addr) :=
  (source a s p).bind fun _ => (read? (root a s) p).join

theorem observes (p : Addr) (codec : a.addr (a.key p) = p)
    (top : a.addr (a.key []) = []) (present : live a s [] = true) :
    let m := a.attached s.2
    Integrated.observed (evaluator m s.1.1.shape) (context m s.1.1) (a.key p) =
      C.take (publicField a s p) := by
  intro m
  have mem : a.key [] ∈ (m.frame s.1.1.shape).keys :=
    Integrated.member _ _ _ present
  have whole : (context m s.1.1).raw.read (a.key []) = localRoot a s := by
    change (snapshot m s.1.1.shape s.1.1.root).read _ = _
    rw [snapshot,Integrated.replace_at,ite_eq_left mem]
    change (read? (localRoot a s) (a.addr (a.key []))).join = _
    rw [top]; rfl
  unfold Integrated.observed
  change C.take (a.published s.1.1.shape (context m s.1.1).raw (a.addr (a.key p))
    (Integrated.read (evaluator m s.1.1.shape) s.1.1.shape (context m s.1.1).raw (a.key p))) = _
  rw [codec,agrees a s p codec,publicField]
  cases h : source a s p with
  | none => rfl
  | some v =>
    rw [Program.published,whole]
    cases policy : a.output with
    | some policy => rfl
    | none =>
      unfold source at h
      split at h
      · simp [root,Program.publicRoot,policy,h]
      · contradiction

#print axioms observes

-- A component receives child contributions before its own output options.
def field (p : Addr) :=
  match a.output with
  | none => source a s p
  | some policy => (source a s p).map (Output.assemble policy (a.sitesFor s.1.1.shape) p)

theorem presence (p : Addr) : (field a s p).isSome = (source a s p).isSome := by
  unfold field
  split <;> simp

#print axioms presence

theorem hidden (p : Addr) (off : live a s p = false) :
    field a s p = none := by simp [field,source,off]; split <;> rfl

-- Publicly reading an unassigned position through a live parent
-- neither exposes a frozen original nor creates a field at that path.
theorem parent_slot (p : Addr) (rows : Rows N) (i : Fin rows.length) (n : Nat)
    (on : live a s p = true)
    (path : Activity.Extras.Nested.route (Schema.namesAt s.1.1.shape) [] p)
    (depth : Schema.depthOf s.1.1.shape = n + 1 + p.length)
    (parent : (read? (a.model.view s.1.1.shape s.1.1.root) p).join =
      some (.array rows))
    (absent : Schema.atSite s.1.1.shape (p ++ [.index i.val]) = none)
    (codec : a.addr (a.key (p ++ [.index i.val])) = p ++ [.index i.val]) :
    (read? (field a s p) [.index i.val]).join = s.2.slot p i.val ∧
    field a s (p ++ [.index i.val]) = none := by
  constructor
  · have free : a.sitesFor s.1.1.shape (p ++ [.index i.val]) = [] := by
      cases h : s.1.1.shape with
      | none => simp [live,active,Program.frame,Schema.pathsOf,h] at on
      | some ds => rw [Program.sitesFor,← h,absent]; rfl
    rw [field,source,ite_eq_left on]
    let x := s.1.1.shape
    let r := a.model.view x s.1.1.root
    have eq : (read? (localRoot a s) p).join =
        Activity.Extras.Nested.view (Schema.namesAt x) s.2 p (read? r p).join (n+1) := by
      change (read? (Activity.Extras.Nested.view (Schema.namesAt x) s.2 [] r
        (Schema.depthOf s.1.1.shape)) p).join = _
      rw [depth,Activity.Extras.Nested.lookup _ _ _ _ _ _ path,List.nil_append]
    rw [eq]
    change (read? r p).join = _ at parent
    rw [parent]
    have result := Activity.Extras.Nested.at_slot (Schema.namesAt x) s.2 p n rows i
      (congrArg Option.isSome absent)
    cases a.output with
    | none => exact result
    | some policy =>
      change (read? (some (Output.assemble policy _ p (.array _))) _).join = _
      rw [Output.free_slot _ _ _ _ _ free]
      exact result
  · apply hidden
    simp [live,active,Program.frame,codec,absent]

#print axioms parent_slot

-- Before omission, differences propagate along a live chain. An input
-- change need not change its contribution to the parent.
theorem ancestor (p q : Addr)
    (parents : live a s p = true ∧ live a t p = true)
    (children : live a s (p ++ q) = true ∧ live a t (p ++ q) = true)
    (changed : source a s (p ++ q) ≠ source a t (p ++ q)) :
    source a s p ≠ source a t p := by
  simp only [source,parents.1,parents.2,children.1,children.2,ite_true] at *
  exact changed_at_prefix _ _ _ _ changed

-- Any fixed local check factors through the local reading.
theorem unchanged {R : Type} (check : Raw N → R) (p : Addr)
    (same : field a s p = field a t p) :
    check (field a s p) = check (field a t p) := congrArg check same

theorem validation {R : Type} (check : Raw N → R) (same : root a s = root a t) :
    check (root a s) = check (root a t) := congrArg check same

#print axioms validation

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] [DecidableEq D]

theorem endpoints (prior : a.checked s = some s) (c : ObjectRoute.Command N)
    (budget : Nat) (done : Transition.edit a budget s c = some (some t))
    (p : Addr) :
    a.checked t = some t ∧
    ∀ m ≥ budget, ∀ u, Transition.edit a m s c = some (some u) ∧
      (field a s p ≠ field a u p) ↔ (u = t ∧ field a s p ≠ field a t p) := by
  refine ⟨Transition.edited a budget s c prior t done,?_⟩
  intro m le u
  have atM : Transition.edit a m s c = some (some t) :=
    Transition.persistent a _ _ budget _ done m le
  rw [atM]
  simp only [Option.some.injEq,eq_comm (a := t)]
  constructor
  · rintro ⟨rfl,h⟩; exact ⟨rfl,h⟩
  · rintro ⟨rfl,h⟩; exact ⟨rfl,h⟩

#print axioms agrees
#print axioms hidden
#print axioms ancestor
#print axioms unchanged
#print axioms endpoints
end Wave.StepWave.Form.Boundary
