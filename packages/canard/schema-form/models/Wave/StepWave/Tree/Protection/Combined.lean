import Wave.Algebra.Value.Protection.Routes
import Wave.StepWave.Tree.Protection.Joint
import Wave.StepWave.Activity.NestedExtras

namespace Wave.StepWave.Tree.Protection.Combined

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Integrated (Channel seenF seenH)
open Wave.Algebra.Value.Protection
open Wave.Algebra.Value.Observation (probe)
open Wave.StepWave.Activity.Extras (idempotent)
open Wave.StepWave.Activity.Extras.Nested (Names Data view prune)

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (t : Frame N X I J C)

-- A strict ancestor appears in a claim only as a route. An array's
-- length is protected exactly when some owner supplies the array itself.
def lock (keys : List String) : Mask := fun p =>
  keys.any fun k => decide ((m.addr t.1.shape k).length ≤ p.length) && support (Joint.claim m t k) p

def combine (keys : List String) (proposal : Raw N) :=
  fill (Routes.adapt (lock m t keys) (Joint.join m t keys) proposal) proposal

theorem order (a b : List String) (same : ∀ k, k ∈ a ↔ k ∈ b) (proposal : Raw N) :
    combine m t a proposal = combine m t b proposal := by
  have eq : lock m t a = lock m t b := by
    funext p
    apply Bool.eq_iff_iff.mpr
    simp only [lock,List.any_eq_true,same]
  unfold combine
  rw [eq, Joint.order _ _ _ _ same]

theorem quiet (keys : List String) : combine m t keys t.1.root = t.1.root := by
  have fits : Keeps (Joint.join m t keys) t.1.root :=
    (batch_lub _ _ _ (Joint.compatible m t keys)).mpr (Joint.compatible m t keys)
  rw [combine, Routes.unchanged _ _ _ fits]
  exact (exact_iff _ _).mpr fits

theorem owner (keys : List String) (proposal : Raw N) (k : String) (mem : k ∈ keys) :
    let p := m.addr t.1.shape k
    Keeps (read? (Joint.claim m t k) p).join (read? (combine m t keys proposal) p).join := by
  intro p q hit
  have supplied : support (Joint.claim m t k) (p ++ q) = true := by
    unfold support
    rw [read_join_append]
    exact hit
  have on : lock m t keys (p ++ q) = true := by
    apply List.any_eq_true.mpr
    exact ⟨k,mem,by simp [supplied,p]⟩
  have h := Joint.compatible m t keys
  have keeps : Keeps (Joint.claim m t k) (Joint.join m t keys) :=
    (batch_lub _ _ _ h).mp (refl _) _ (List.mem_map.mpr ⟨k,mem,rfl⟩)
  have eq := keeps _ supplied
  have present : support (Joint.join m t keys) (p ++ q) = true :=
    (has_label _ _).mpr (by rw [eq]; exact (has_label _ _).mp supplied)
  have result := (Routes.protect _ _ proposal _ on present).trans eq
  unfold probe at result
  rw [read_join_append,read_join_append] at result
  exact result

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def step :=
  let writes := formulas m t.1 ++ injections m t.1
  finish m t.1 t.2 (combine m t (m.frame t.1.shape).keys (applyAll t.1.root writes))

-- The only invariant on the input is that inactive fields are unmarked.
theorem equilibrium (ok : aligned m t.1) :
    step m t = t ↔ resolve m t.1.shape t.1.root = t.1.shape ∧
      seenF (evaluator m t.1.shape) (context m t.1) = t.1.lastF ∧
      seenH (evaluator m t.1.shape) (context m t.1) = t.1.lastH := by
  let put := fun ws => combine m t (m.frame t.1.shape).keys (applyAll t.1.root ws)
  let v := put (formulas m t.1 ++ injections m t.1)
  have cmp := fixed_using m t.1 ok put (quiet m t _)
  change finish m t.1 t.2 v = t ↔ _
  rw [← cmp]
  constructor
  · intro h
    have same : resolve m t.1.shape v = t.1.shape := congrArg (fun u => u.1.shape) h
    rw [stationary _ _ _ _ same] at h
    exact congrArg Prod.fst h
  · intro h
    rw [stationary _ _ _ _ (congrArg State.shape h), h]

-- The caller supplies the visible direct names and sufficient depth at
-- each shape. The tree model supplies the interpreted field-only view.
variable (names : X → Names) (depth : X → Nat)

def attach (xs : Data N) : Model N X I J C :=
  {m with view := fun x raw => view (names x) xs [] (m.view x raw) (depth x)}

abbrev Full (N X I J : Type) (C : Channel N) := Frame N X I J C × Data N

variable (u : Full N X I J C)

def wave : Full N X I J C :=
  let next := step (attach m names depth u.2) u.1
  (next,prune (names next.1.shape) u.2)

theorem ready :
    let y := wave m names depth u
    prune (names y.1.1.shape) y.2 = y.2 := by
  intro y
  exact Activity.Extras.Nested.prune_twice _ _

theorem observations (apart : prune (names u.1.1.shape) u.2 = u.2)
    (ok : aligned m u.1.1) :
    let a := attach m names depth u.2
    let s := u.1.1
    wave m names depth u = u ↔ resolve a s.shape s.root = s.shape ∧
      seenF (evaluator a s.shape) (context a s) = s.lastF ∧
      seenH (evaluator a s.shape) (context a s) = s.lastH := by
  intro a s
  rw [← equilibrium a u.1 ok]
  constructor
  · intro eq
    exact congrArg Prod.fst eq
  · intro eq
    unfold a at eq
    simp only [wave,eq,apart]

#print axioms order
#print axioms quiet
#print axioms owner
#print axioms equilibrium
#print axioms ready
#print axioms observations

end Wave.StepWave.Tree.Protection.Combined
