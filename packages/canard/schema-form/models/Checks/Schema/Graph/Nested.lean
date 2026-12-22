import Checks.Schema.Declarations.Guards
import Wave.Schema.Graph.ReadBound

namespace Wave.Schema.Graph.Nested

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.Schema.Declarations

variable {D I N : Type} (parts : List Step → List D)
  (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → parts (p ++ [.key n]) = [])
  (sources : List Step → D → List (List Step))
  (test : D → List (Option (Value N)) → Bool)

-- Each occurrence resolves references in its own coordinates. The
-- reader distinguishes a field source from data in a parent's view.
def eligible (snapshot : List Step → Option (Value N)) (p : List Step) (d : D) : Bool :=
  test d ((sources p d).map snapshot)

theorem locality (left right : List Step → Option (Value N)) (p : List Step)
    (agree : ∀ d ∈ parts p, ∀ q ∈ sources p d, left q = right q) :
    (parts p).filter (eligible sources test left p) =
      (parts p).filter (eligible sources test right p) := by
  apply List.filter_congr
  intro d mem
  exact congrArg (test d) (List.map_congr_left (agree d mem))

theorem support (ok : List Step → D → Bool)
    (finite : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → parts (p ++ [.key n]) = []) :
    ∀ p, ∃ ns : List String, ∀ n, n ∉ ns →
      (parts (p ++ [.key n])).filter (ok (p ++ [.key n])) = [] := by
  intro p
  obtain ⟨ns, outside⟩ := finite p
  exact ⟨ns, fun n absent => by rw [outside n absent]; rfl⟩

-- Parent conditions do not have to be reevaluated using an already
-- modified object. The path quantifier ranges over all non-root prefixes.
theorem at_path (root : Option (Value N)) (snapshot : List Step → Option (Value N)) (p : List Step) :
    let ok := eligible sources test snapshot
    let sites := fun q => (parts q).filter (ok q)
    let children := project root sites (support parts ok names)
    follow children [] p = some p ↔ read? root p ≠ none ∧
      ∀ a k b, p = a ++ k :: b →
        ∃ d ∈ parts (a ++ [k]), ok (a ++ [k]) d = true := by
  intro ok sites children
  rw [projected_path]
  simp [sites, List.filter_eq_nil_iff]

theorem keyword (root : Option (Value N)) (snapshot : List Step → Option (Value N)) (p : List Step)
    (offer : D → Option I) (i : I) :
    let ok := eligible sources test snapshot
    let sites := fun q => (parts q).filter (ok q)
    let children := project root sites (support parts ok names)
    let field := follow children [] p
    (field.bind fun q => ((sites q).filterMap offer).getLast?) = some i ↔
      (read? root p ≠ none ∧ ∀ a k b, p = a ++ k :: b →
        ∃ d ∈ parts (a ++ [k]), ok (a ++ [k]) d = true) ∧
      ∃ xs d ys, parts p = xs ++ d :: ys ∧ ok p d = true ∧ offer d = some i ∧
        ∀ e ∈ ys, ok p e = true → offer e = none := by
  intro ok sites children field
  have path := at_path parts names sources test root snapshot p
  have last := guarded_last (ok p) offer (parts p) i
  constructor
  · intro someId
    obtain ⟨q, reaches, selected⟩ := Option.bind_eq_some_iff.mp someId
    have eq := ((projected_path root sites (support parts ok names) p q).mp reaches).1
    subst q
    exact ⟨path.mp reaches, last.mp selected⟩
  · rintro ⟨live, selected⟩
    exact Option.bind_eq_some_iff.mpr ⟨p, path.mpr live, last.mpr selected⟩

-- The incoming finite structure fixes one complete snapshot for all
-- tests and path lengths, including tests depending on their own output.
theorem one_snapshot {E : Type} (prior proposed : Option (Value N))
    (old : List Step → List E)
    (keys : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → old (p ++ [.key n]) = [])
    (finite : FiniteBelow (project prior old keys) [])
    (rule : List Step → Interpretation N) :
    let visible := fun p => (follow (project prior old keys) [] p).isSome
    let view := Reading.compose rule visible [] proposed
    ∃ n : Nat, ∀ extra p,
      (parts p).filter (eligible sources test (fun q => (read? (view (n + extra)) q).join) p) =
        (parts p).filter (eligible sources test (fun q => (read? (view n) q).join) p) := by
  intro visible view
  obtain ⟨n, fixed⟩ := Reading.uniform rule prior old keys finite
  exact ⟨n, fun extra p => by unfold view visible; rw [fixed]⟩

#print axioms locality
#print axioms support
#print axioms at_path
#print axioms keyword
#print axioms one_snapshot

end Wave.Schema.Graph.Nested
