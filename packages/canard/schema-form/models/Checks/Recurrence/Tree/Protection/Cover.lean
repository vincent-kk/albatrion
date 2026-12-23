import Wave.Algebra.Value.Protection.Nested
import Checks.Recurrence.Tree.Protection.Settlement

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Protection
open Wave.StepWave.Integrated (Channel active)
open Wave.Algebra.Value.Observation (probe)
variable {N X I J : Type} {C : Channel N} (m : Model N X I J C)
    (x : Raw N) (s : State N X I J C) (d : Interior)

-- x is a proof witness for supplied information, not a runtime copy.
def covered : Prop :=
  let addr := m.addr s.shape
  let keys := (m.frame s.shape).keys
  (∃ k ∈ keys, s.held k = true ∧ addr k = []) ∧
    ∀ k ∈ keys, s.held k = true →
      mask s d k = support (read? x (addr k)).join

theorem local_restore (ok : covered m x s d) (kept : Keeps x s.root)
    (k : String) (mem : k ∈ (m.frame s.shape).keys) (mark : s.held k = true) :
    ∃ v, (read? x (m.addr s.shape k)).join = some v ∧
      ∀ tree, restoreOne m s d tree k =
        modify tree (m.addr s.shape k) (Wave.Algebra.Value.Protection.fill (some v)) := by
  have eq := ok.2 k mem mark
  have has : support (read? x (m.addr s.shape k)).join [] = true := (congrFun eq []).symm.trans mark
  cases hit : (read? x (m.addr s.shape k)).join with
  | none => rw [hit] at has; contradiction
  | some v =>
    refine ⟨v,rfl,fun tree => ?_⟩
    have actual := kept (m.addr s.shape k) (by simp [support, hit])
    unfold probe at actual
    rw [hit] at actual
    have rewrite := fun y => nested_recover x y _ _ _ kept hit
    rw [hit] at eq
    unfold restoreOne
    dsimp only
    rw [ite_eq_left mark, eq]
    cases h : (read? s.root (m.addr s.shape k)).join with
    | none => rw [h] at actual; contradiction
    | some w =>
      have same : mix (support (some v)) (some w) = Wave.Algebra.Value.Protection.fill (some v) := by
        funext y
        rw [← h]
        exact rewrite y
      simp only [same]

-- Remove any number of duplicate restorations before and after the
-- protected root. No restriction is placed on the proposal order.
theorem once (ok : covered m x s d) (kept : Keeps x s.root) (ws : List (Change N)) :
    combine m s d ws = Wave.Algebra.Value.Protection.fill x (applyAll s.root ws) := by
  let keys := (m.frame s.shape).keys
  let f := restoreOne m s d
  have pre (ks : List String) (ys : Raw N) (inc : ∀ k ∈ ks, k ∈ keys) :
      Wave.Algebra.Value.Protection.fill x (ks.foldl f ys) =
        Wave.Algebra.Value.Protection.fill x ys := by
    induction ks generalizing ys with
    | nil => rfl
    | cons k ks ih =>
      rw [List.foldl_cons, ih _ (fun j mem => inc j (.tail _ mem))]
      cases h : s.held k with
      | false => simp [f, restoreOne, h]
      | true =>
        obtain ⟨v, hit, localEq⟩ := local_restore m x s d ok kept k (inc k (.head _)) h
        unfold f
        rw [localEq, earlier _ _ _ _ hit]
  have post (ks : List String) (ys : Raw N) (inc : ∀ k ∈ ks, k ∈ keys) :
      ks.foldl f (Wave.Algebra.Value.Protection.fill x ys) =
        Wave.Algebra.Value.Protection.fill x ys := by
    induction ks with
    | nil => rfl
    | cons k ks ih =>
      rw [List.foldl_cons]
      have same : f (Wave.Algebra.Value.Protection.fill x ys) k =
          Wave.Algebra.Value.Protection.fill x ys := by
        cases h : s.held k with
        | false => simp [f, restoreOne, h]
        | true =>
          obtain ⟨v, hit, localEq⟩ := local_restore m x s d ok kept k (inc k (.head _)) h
          unfold f
          rw [localEq, later _ _ _ _ hit]
      rw [same]
      exact ih (fun j mem => inc j (.tail _ mem))
  obtain ⟨k, mem, mark, root⟩ := ok.1
  obtain ⟨v, hit, localEq⟩ := local_restore m x s d ok kept k mem mark
  rw [root] at hit localEq
  change x = some v at hit
  have here (ys : Raw N) : f ys k = Wave.Algebra.Value.Protection.fill x ys := by
    unfold f
    rw [localEq, hit]
    rfl
  obtain ⟨ls, rs, eq⟩ := List.append_of_mem mem
  change keys.foldl f (applyAll s.root ws) = _
  change keys = _ at eq
  rw [eq, List.foldl_append, List.foldl_cons, here]
  rw [post rs _ (by intro j h; rw [eq]; simp [h]), pre ls _ (by intro j h; rw [eq]; simp [h])]

theorem initial_cover
    (root : ∃ k ∈ (m.frame s.shape).keys, s.held k = true ∧ m.addr s.shape k = [])
    (shown : ∀ k ∈ (m.frame s.shape).keys, s.held k = true →
      support s.root (m.addr s.shape k) = true ∧
      support (m.view s.shape s.root) (m.addr s.shape k) = true) :
    covered m (original s.root (m.view s.shape s.root)) s (capture m s).2 := by
  refine ⟨root, ?_⟩
  intro k mem h
  have sub (p : Addr) :
      support (read? (original s.root (m.view s.shape s.root)) (m.addr s.shape k)).join p =
        (support s.root (m.addr s.shape k ++ p) &&
          support (m.view s.shape s.root) (m.addr s.shape k ++ p)) := by
    rw [← locations]
    unfold support
    rw [read_join_append]
  funext p
  rw [sub]
  cases p with
  | nil => simp [mask, h, (shown k mem h).1, (shown k mem h).2]
  | cons j p =>
    simp only [mask, capture, h, Bool.true_and, inside, support, read_join_append]

theorem unchanged_activity (tree : Raw N)
    (same : active (m.frame s.shape) s.shape =
      active (m.frame (resolve m s.shape tree)) (resolve m s.shape tree)) :
    finish m s d tree = (Tree.complete m s tree, d) ∧
    (Tree.complete m s tree).root = tree := by
  let y := resolve m s.shape tree
  have no : enter m s y = [] := by
    have off (k : String) : grant m s y k = none := by
      unfold grant
      rw [same]
      change (if !active (m.frame y) y k && active (m.frame y) y k then _ else _) = _
      cases active (m.frame y) y k <;> rfl
    simp [enter,off]
  have marks (view : Raw N) : advanceMarks m s d view y = d := by
    funext k a p
    simp [advanceMarks, ← show active (m.frame s.shape) s.shape = active (m.frame y) y from same]
  change enter m s (resolve m s.shape tree) = [] at no
  unfold y at marks
  simp only [finish, finishAt, marks, Tree.complete, Tree.completeAt, no]
  exact ⟨rfl,rfl⟩

theorem same_held (y : X) (valid : aligned m s)
    (same : active (m.frame s.shape) s.shape = active (m.frame y) y) :
    carry m s y = s.held := by
  funext k
  cases h : active (m.frame s.shape) s.shape k with
  | false => simp [carry,grant,← same,h,valid k h]
  | true => simp [carry,← same,h]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

theorem next (ok : covered m x s d) (kept : Keeps x s.root)
    (valid : aligned m s)
    (stable : let y := (step m (s,d)).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y) :
    let t := step m (s,d)
    covered m x t.1 t.2 ∧ Keeps x t.1.root := by
  intro t
  let ws := formulas m s ++ injections m s
  let r := combine m s d ws
  have same : active (m.frame s.shape) s.shape = active (m.frame t.1.shape) t.1.shape := stable.1
  have addr : m.addr s.shape = m.addr t.1.shape := stable.2
  obtain ⟨ready,raw⟩ := unchanged_activity m s d r same
  have held : t.1.held = s.held := same_held m s _ valid same
  have on (k : String) (h : s.held k = true) : active (m.frame s.shape) s.shape k = true := by
    cases eq : active (m.frame s.shape) s.shape k with
    | true => rfl
    | false => rw [valid k eq] at h; contradiction
  constructor
  · have marks (k : String) : mask t.1 t.2 k = mask s d k := by
      funext p
      cases p with
      | nil => exact congrFun held k
      | cons => unfold t step; rw [ready]; rfl
    simp only [covered, ← addr, held, marks]
    constructor
    · obtain ⟨k,_,h,atRoot⟩ := ok.1
      have hit := on k h
      rw [same] at hit
      exact ⟨k,Wave.StepWave.Integrated.member _ _ _ hit,h,atRoot⟩
    · exact fun k _ h => ok.2 k (Wave.StepWave.Integrated.member _ _ _ (on k h)) h
  · have eq : t.1.root = r := (congrArg (fun z => z.1.root) ready).trans raw
    rw [eq, show r = Wave.Algebra.Value.Protection.fill x (applyAll s.root ws)
      from once m x s d ok kept ws]
    exact retains _ _

theorem through (ok : covered m x s d) (kept : Keeps x s.root)
    (valid : aligned m s) (n : Nat)
    (stable : ∀ i ≤ n,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y) :
    let t := trace m (s,d) n
    covered m x t.1 t.2 ∧ Keeps x t.1.root := by
  induction n with
  | zero => exact ⟨ok,kept⟩
  | succ n ih =>
    obtain ⟨cover,still⟩ := ih (fun i le => stable i (by omega))
    have prior : aligned m (trace m (s,d) n).1 := by
      cases n with
      | zero => exact valid
      | succ i => exact valid_next _ _
    exact next _ _ _ _ cover still prior
      ⟨(stable n (by omega)).1.symm.trans (stable (n+1) (by omega)).1,
        (stable n (by omega)).2.symm.trans (stable (n+1) (by omega)).2⟩

-- Run the same expressions and structural evaluation with just one
-- internal mask for the entire protected root. No descendant list
-- or extra copy of the receiving values is passed between waves.
def rootTrace (positions : Mask) : Nat → State N X I J C
  | 0 => s
  | n+1 =>
    let t := rootTrace positions n
    Tree.complete m t (mix positions t.root
      (applyAll t.root (formulas m t ++ injections m t)))

theorem replay (ok : covered m x s d) (kept : Keeps x s.root)
    (valid : aligned m s) (n : Nat)
    (stable : ∀ i ≤ n,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y) :
    rootTrace m s (support x) n = (trace m (s,d) n).1 := by
  induction n with
  | zero => rfl
  | succ n ih =>
    have past : ∀ i ≤ n,
      let y := (trace m (s,d) i).1.shape
      active (m.frame s.shape) s.shape = active (m.frame y) y ∧ m.addr s.shape = m.addr y := fun i h => stable i (by omega)
    obtain ⟨covers,keeps⟩ := through m x s d ok kept valid n past
    let t := trace m (s,d) n
    let ws := formulas m t.1 ++ injections m t.1
    have same : active (m.frame t.1.shape) t.1.shape =
        active (m.frame (step m t).1.shape) (step m t).1.shape :=
      (past n (by omega)).1.symm.trans (stable (n+1) (by omega)).1
    rw [rootTrace, ih past]
    change Tree.complete m t.1 (mix (support x) t.1.root (applyAll t.1.root ws)) =
      (finish m t.1 t.2 (combine m t.1 t.2 ws)).1
    rw [(unchanged_activity m t.1 t.2 (combine m t.1 t.2 ws) same).1,
      once _ _ _ _ covers keeps, recover _ _ _ keeps]

#print axioms local_restore
#print axioms once
#print axioms initial_cover
#print axioms unchanged_activity
#print axioms same_held
#print axioms next
#print axioms through
#print axioms replay

end Wave.StepWave.Tree.Protection
