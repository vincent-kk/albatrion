import Checks.Recurrence.Integrated.Changing.Compatibility

namespace Wave.StepWave.Integrated.Changing.Decisions

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence

-- No old readings, identifiers, candidate list or callback outputs.
-- The two functions are false outside the current finite frame.
structure Packet (N X : Type) where
  raw : Fields N
  shape : X
  held : String → Bool
  fireF : String → Bool
  fireH : String → Bool
  same : Bool

variable {N X I J : Type} {C : Channel N} (g : X → Plan N X I J C)
    (s : Memory N X I J C) (p : Packet N X)

def reconstruct : Memory N X I J C :=
  {resume (g p.shape) p.raw p.shape with held := p.held}

def derived (k : String) :=
  let frame := g p.shape
  if p.fireF k then
    (seenF frame (reconstruct g p) k).bind fun c => (frame.expr k c.1).eval c.2
  else none

def inject (k : String) :=
  let frame := g p.shape
  if p.fireH k then
    (seenH frame (reconstruct g p) k).map fun c =>
      frame.body k c.1 c.2 (observed frame (reconstruct g p))
  else none

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def pack (ks : List String) : Packet N X :=
  let f := g s.shape
  let fireF := fun k => match seenF f s k with
    | none => false
    | some c => decide (s.lastF k ≠ some c) &&
        ((s.lastF k).isSome || (read f s.shape s.raw k).isNone)
  let fireH := fun k => match seenH f s k with
    | none => false
    | some c => decide (s.lastH k ≠ some c)
  let same := (f.keys ++ ks).all fun k =>
    decide (seenF f s k = s.lastF k ∧ seenH f s k = s.lastH k)
  ⟨s.raw, s.shape, s.held, fireF, fireH, same⟩

variable (ks : List String)

theorem finite (k : String) (out : k ∉ (g s.shape).keys) :
    (pack g s ks).fireF k = false ∧ (pack g s ks).fireH k = false := by
  obtain ⟨a, b⟩ := outside (g s.shape) s k out
  simp only [pack, a, b, and_self]

theorem replayF : derived g (pack g s ks) = ask (g s.shape) s := by
  funext k
  let f := g s.shape
  change (if (pack g s ks).fireF k then
    (seenF f s k).bind (fun c => (f.expr k c.1).eval c.2) else none) = ask f s k
  unfold f
  cases c : seenF (g s.shape) s k with
  | none => simp [pack, onChange, c, ask, evaluateDerived]
  | some v =>
    by_cases eq : s.lastF k = some v <;> simp [pack, onChange, ask, evaluateDerived, c, eq]
    split <;> rfl

theorem replayH : inject g (pack g s ks) = request (g s.shape) s := by
  funext k
  let f := g s.shape
  change (if (pack g s ks).fireH k then
    (seenH f s k).map (fun c => f.body k c.1 c.2 (observed f s)) else none) = request f s k
  unfold f
  cases c : seenH (g s.shape) s k with
  | none => simp [pack, onChange, c, request]
  | some v =>
    by_cases eq : s.lastH k = some v <;> simp [pack, onChange, request, c, eq]

def calculate : Memory N X I J C :=
  let keys := (g p.shape).keys
  let first := keys.foldl (fun fields k =>
    match derived g p k with
    | none => fields
    | some v => fields.write k (some (C.put v))) p.raw
  let proposed := keys.foldl (fun fields k =>
    match inject g p k with
    | none => fields
    | some writes => fields.overlay (flat writes)) first
  complete g (reconstruct g p) proposed

theorem exact_step : calculate g (pack g s ks) = step g s := by
  unfold calculate
  rw [replayF, replayH]
  rfl

theorem recover_fixed (fixed : step g s = s) :
    reconstruct g (pack g s ks) = s := by
  change {resume (g s.shape) s.raw s.shape with held := s.held} = s
  rw [(recovered s g fixed).1]

theorem agreement (ok : covered g s ks) :
    (pack g s ks).same = true ↔
      seenF (g s.shape) s = s.lastF ∧ seenH (g s.shape) s = s.lastH := by
  simp only [pack, List.all_eq_true, decide_eq_true_eq]
  constructor
  · intro all
    have each (k : String) :
        seenF (g s.shape) s k = s.lastF k ∧ seenH (g s.shape) s k = s.lastH k := by
      by_cases mem : k ∈ (g s.shape).keys ++ ks
      · exact all k mem
      simp only [List.mem_append, not_or] at mem
      obtain ⟨a, b⟩ := outside (g s.shape) s k mem.1
      obtain ⟨c, d⟩ := ok.2 k mem.2
      exact ⟨a.trans c.symm, b.trans d.symm⟩
    exact ⟨funext fun k => (each k).1, funext fun k => (each k).2⟩
  · rintro ⟨a, b⟩ k _
    rw [a, b]
    exact ⟨rfl, rfl⟩

theorem fixed_by_reading (ok : covered g s ks) :
    step g s = s ↔
      (g s.shape).resolve (read (g s.shape) s.shape s.raw) = s.shape ∧
      (pack g s ks).same = true := by
  rw [Changing.fixed, fixed_iff _ _ ok.1, agreement _ _ _ ok]

section Search
variable [DecidableEq X]

def stop : Bool :=
  let f := g p.shape
  decide (f.resolve (read f p.shape p.raw) = p.shape) && p.same

theorem exact_stop (ok : covered g s ks) :
    stop g (pack g s ks) = true ↔ step g s = s := exact_check _ _ _ ok

def advance := pack g (calculate g p) (g p.shape).keys

omit [DecidableEq X] in
theorem advance_pack :
    advance g (pack g s ks) = pack g (step g s) (g s.shape).keys := by
  unfold advance
  rw [exact_step]
  rfl

def searchFromPacket (budget : Nat) :=
  (Bounded.search (fun t => advance g t) (fun t => stop g t) p budget).map (reconstruct g)

theorem search_eq (ok : covered g s ks) (budget : Nat) :
    searchFromPacket g (pack g s ks) budget = searchFrom g s ks budget := by
  induction budget generalizing s ks with
  | zero =>
    rw [searchFromPacket, searchFrom, Bounded.search, Bounded.search]
    by_cases fixed : step g s = s
    · rw [ite_eq_left ((exact_stop _ _ _ ok).mpr fixed),
        ite_eq_left ((exact_check _ _ _ ok).mpr fixed)]
      exact congrArg some (recover_fixed g s ks fixed)
    · rw [ite_eq_right (mt (exact_stop _ _ _ ok).mp fixed),
        ite_eq_right (mt (exact_check _ _ _ ok).mp fixed)]
      rfl
  | succ b ih =>
    rw [searchFromPacket, searchFrom, Bounded.search, Bounded.search]
    by_cases fixed : step g s = s
    · rw [ite_eq_left ((exact_stop _ _ _ ok).mpr fixed),
        ite_eq_left ((exact_check _ _ _ ok).mpr fixed)]
      exact congrArg some (recover_fixed g s ks fixed)
    · rw [ite_eq_right (mt (exact_stop _ _ _ ok).mp fixed),
        ite_eq_right (mt (exact_check _ _ _ ok).mp fixed)]
      change searchFromPacket g (advance g (pack g s ks)) b =
        searchFrom g (step g s) (g s.shape).keys b
      rw [advance_pack]
      exact ih _ _ (next_covered _ _)

end Search

-- A repeated packet cannot mask a nontrivial cycle in a valid run.
theorem packet_fixed (ok : covered g s ks) :
    advance g (pack g s ks) = pack g s ks ↔ step g s = s := by
  rw [advance_pack]
  constructor
  · intro eq
    have raw : (step g s).raw = s.raw := congrArg Packet.raw eq
    have shape : (step g s).shape = s.shape := congrArg Packet.shape eq
    have same : observation (g (step g s).shape) (step g s) = observation (g s.shape) s := by
      unfold observation seenF seenH observed
      rw [raw, shape]
    have next := (fixed_by_reading _ _ _ (next_covered g s)).mp (Changing.next_fixed g s same)
    apply (fixed_by_reading _ _ _ ok).mpr
    rw [← eq]
    rw [raw, shape] at next
    exact next
  · intro fixed
    have next := next_covered g s
    rw [fixed] at next ⊢
    have h : (pack g s (g s.shape).keys).same = (pack g s ks).same :=
      ((fixed_by_reading g s _ next).mp fixed).2.trans
        ((fixed_by_reading g s _ ok).mp fixed).2.symm
    unfold pack at h ⊢
    simp only at h ⊢
    rw [h]

def walk : Nat → Packet N X
  | 0 => p
  | n+1 => advance g (walk n)

theorem at_index (ok : covered g s ks) (n : Nat) :
    ∃ cover, covered g (trace g s n) cover ∧
      walk g (pack g s ks) n = pack g (trace g s n) cover := by
  induction n with
  | zero => exact ⟨ks, ok, rfl⟩
  | succ n ih =>
    obtain ⟨cover, _, same⟩ := ih
    refine ⟨_, next_covered g (trace g s n), ?_⟩
    rw [walk, same, advance_pack]
    rfl

theorem fixed_times (ok : covered g s ks) (n : Nat) :
    walk g (pack g s ks) (n+1) = walk g (pack g s ks) n ↔
      trace g s (n+1) = trace g s n := by
  obtain ⟨cover, ready, eq⟩ := at_index g s ks ok n
  rw [walk, eq, packet_fixed _ _ _ ready]
  rfl

theorem divergence (ok : covered g s ks) :
    Settlement.Diverges (walk g (pack g s ks)) ↔ Settlement.Diverges (trace g s) := by
  unfold Settlement.Diverges
  exact forall_congr' fun n => not_congr (fixed_times g s ks ok n)

#print axioms agreement
#print axioms fixed_by_reading
#print axioms at_index
#print axioms fixed_times
#print axioms divergence
#print axioms advance_pack
#print axioms search_eq
#print axioms packet_fixed
#print axioms finite
#print axioms replayF
#print axioms replayH
#print axioms exact_step
#print axioms recover_fixed
#print axioms exact_stop

end Wave.StepWave.Integrated.Changing.Decisions
