import Wave.Algebra.Object.Basic

namespace Wave.Algebra

/-- Only positions below the length are keys. The domain records which
    positions hold values. Separate fields allow recursive value types. -/
structure Array (X : Type v) where
  length : Nat
  domain : Object.Domain (Fin length)
  value : ∀ k, domain.has k = true → X

namespace Array

variable {X : Type v}

/-- View the same bindings as an object over exactly the permitted keys. -/
def fields (a : Array X) : Object (Fin a.length) X :=
  ⟨a.domain, a.value⟩

def ofObject (n : Nat) (o : Object (Fin n) X) : Array X :=
  ⟨n, o.toDomain, o.value⟩

def read (a : Array X) (k : Fin a.length) : Option X :=
  a.fields.read k

def write (a : Array X) (k : Fin a.length)
    (x : Option X) : Array X :=
  ofObject a.length (a.fields.write k x)

end Array
end Wave.Algebra
