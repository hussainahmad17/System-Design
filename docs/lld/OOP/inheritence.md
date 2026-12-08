# Inheritance lets a child class reuse the data and methods of a parent class.

- Before it, we wrote separate code for each entity, even when they shared a lot.
- Now we put the common data and functions in a parent class.
- A child class inherits them, so we don't write the same data and functions again.
- The child can add new features or override parent methods.
- It models an **"is-a"** relationship. Example: `Car` is a `Vehicle`.
- It helps avoid code duplication (DRY).
- Caution: deep inheritance chains make code tightly coupled. Prefer composition ("has-a") when "is-a" is not true.
