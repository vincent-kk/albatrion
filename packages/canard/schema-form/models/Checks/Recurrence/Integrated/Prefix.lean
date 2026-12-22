import Checks.Recurrence.Integrated.Basic

namespace Wave.StepWave.Integrated

variable {N X I J : Type} {C : Channel N}

-- Evaluation aid for finite printed prefixes only. Avoid recomputing
-- observations through nested object lookups. Cache no new information.
private def remember {A : Type} (k : String) (a : A) (f : String → A) (j : String) :=
  if j = k then a else f j

private theorem remember_eq {A : Type} (k : String) (f : String → A) :
    remember k (f k) f = f := by
  funext j
  by_cases h : j = k <;> simp [remember, h]

private def cache (s : Memory N X I J C) (k : String) : Memory N X I J C :=
  {s with raw := s.raw.write k (s.raw.read k), held := remember k (s.held k) s.held,
          lastF := remember k (s.lastF k) s.lastF, lastH := remember k (s.lastH k) s.lastH}

private theorem cache_eq (s : Memory N X I J C) (ks : List String) :
    ks.foldl cache s = s := by
  induction ks with
  | nil => rfl
  | cons k ks ih =>
    have eq : cache s k = s := by simp [cache, remember_eq]
    rw [List.foldl_cons, eq, ih]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
  (g : Plan N X I J C) (s : Memory N X I J C)

def cachedRun : Nat → Memory N X I J C
  | 0 => g.keys.foldl cache s
  | n+1 => g.keys.foldl cache (wave g (cachedRun n))

theorem cachedRun_eq (n : Nat) : cachedRun g s n = run g s n := by
  induction n with
  | zero => exact cache_eq _ _
  | succ n ih => rw [cachedRun, cache_eq, ih, run]

#print axioms remember_eq
#print axioms cache_eq
#print axioms cachedRun_eq

end Wave.StepWave.Integrated
