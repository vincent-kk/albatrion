import Wave.Schema.Graph.Discriminator
import Checks.Schema.Graph.Nested

namespace Wave.Schema.Graph.Discriminator

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.Schema.Declarations

variable {N D I : Type} (ds : List D) (offer : D → Option I)
  (rule : Interpretation N) (allows : D → Value.Kind → Bool)

-- Host admission is a declaration of an address only. Use an outer
-- option so that an explicit keyword cancellation is still representable.
theorem admission (host : Bool) :
    let extended := (if host then [none] else []) ++ ds.map some
    (extended ≠ [] ↔ host = true ∨ ds ≠ []) ∧
    extended.filterMap (fun site => site.bind offer) = ds.filterMap offer ∧
    joint rule (fun site k => (site.map fun d => allows d k).getD true) extended =
      joint rule allows ds := by
  intro extended
  have offers : (ds.map some).filterMap (fun site => site.bind offer) = ds.filterMap offer := by
    induction ds with
    | nil => rfl
    | cons d ds ih => simp only [List.map_cons, List.filterMap_cons, Option.bind_some, ih]
  cases host <;> simp [extended, offers, joint, List.all_map, Function.comp_def]

-- A tag can be readable without any selected branch. Readability
-- still depends on the independently supplied interpretation.
theorem host_read (raw : Option (Value N)) (branch : Bool) :
    Lifecycle.observe rule (true || branch) raw = Field.read rule raw ∧
    Lifecycle.observe rule (false || branch) raw =
      (if branch then Field.read rule raw else none) := by
  cases branch <;> exact ⟨rfl, rfl⟩

-- A tag occurrence is owned by its enclosing object. A tag of the
-- same name at a different parent cannot enable this declaration.
theorem at_host (rules : List Step → Interpretation N) (shown : List Step → Bool)
    (root : Option (Value N)) (path : List Step) (key label : String)
    (n : Nat) (cut : ∀ q : List Step, q.length = n → shown q = false) :
    let view := Reading.compose rules shown [] root n
    let p := path ++ [.key key]
    let parent := Reading.inputAt rules shown [] root path
    let localParent := Lifecycle.observe (rules path) (shown path) parent
    (read? view p).join = some (.string label) ↔
      Lifecycle.observe (rules p) (shown p) ((Value.fields localParent).read key) =
        some (.string label) := by
  intro view p parent localParent
  have atTag := Reading.tag_at_cut rules shown [] root n p label cut
  rw [atTag]
  simp only [p, Reading.split_path, List.nil_append, Reading.inputAt, read?]
  rfl

-- Equal tags in the input and a change in child validity need not
-- change which branch fields are displayed.
theorem selectors_independent (left right : Bool) (value : Option String)
    (a b : String) (distinct : a ≠ b) :
    let first := decide (value = some a)
    let second := decide (value = some b)
    let validA := first && left
    let validB := second && right
    (first && second) = false ∧
      (validA != validB) = (validA || validB) ∧
      ((validA || validB) = true → first || second) := by
  intro first second validA validB
  have exclusive : first = true → second = false := by
    simp [first, second]
    intro h
    simp [h, distinct]
  cases x : first <;> cases y : second <;>
    simp [validA, validB, x, y] at exclusive ⊢

-- For a host object, an optional property constraint succeeds when
-- the key is absent. A required tag check must reject that case.
theorem missing_key (value : Option String) (label : String) :
    let property := value.all (· == label)
    let matchesTag := decide (value = some label)
    (value.isSome && property) = matchesTag ∧
      (property ≠ matchesTag ↔ value = none) := by
  cases value with
  | none => simp
  | some v => by_cases h : v = label <;> simp [h]

-- Two alternatives both require the same tag. They additionally
-- require x and y respectively. At that tag the displayed alternatives
-- are constant, but both validation predicates vary.
theorem two_matches :
    let choices := [false, true]
    let displayed := choices.filter (fun _ => true)
    let passing := fun x y : Bool => choices.filter (fun b => if b then y else x)
    displayed.length = 2 ∧
    (passing false false).length = 0 ∧ (passing true false).length = 1 ∧
    (passing true true).length = 2 ∧
    ¬ ∃ fromDisplay : List Bool → Bool, ∀ x y,
      fromDisplay displayed = decide ((passing x y).length = 1) := by
  intro choices displayed passing
  refine ⟨rfl, rfl, rfl, rfl, ?_⟩
  rintro ⟨f, h⟩
  have no : f displayed = false := h false false
  have yes : f displayed = true := h true false
  exact Bool.false_ne_true (no.symm.trans yes)

#print axioms two_matches
#print axioms admission
#print axioms host_read
#print axioms at_host
#print axioms selectors_independent
#print axioms missing_key

end Wave.Schema.Graph.Discriminator
