# The Liskov Substitution Principle (LSP) states that if code works with a parent class object, it should still work correctly when we replace it with a child class object.

- A child class should keep everything the parent class promises. It can add new features, but it should not remove or break the parent's features.
- Example: a `Vehicle` class has `getWheels()` and `hasEngine()`. `Car` extends `Vehicle`, and both methods work.
- Now `Bicycle` extends `Vehicle`, but a bicycle has no engine. So `hasEngine()` returns `null` or throws an error.
- Any code that calls `vehicle.hasEngine()` on every vehicle now breaks when it gets a `Bicycle`. This violates LSP, because `Bicycle` narrows down the parent's features.
- Fix: keep only the common features in the parent class, and move the extra feature into a new class in between.
  - `Vehicle` has only `getWheels()`.
  - `EngineVehicle` extends `Vehicle` and adds `hasEngine()`.
  - `Car` extends `EngineVehicle`, and `Bicycle` extends `Vehicle`.
- Now every child class can safely replace its parent, and our code follows LSP.

## Adding new classes safely (how LSP supports OCP)

- Suppose we have two functions that are already written and tested:
  - `printWheels(vehicle: Vehicle)` calls `vehicle.getWheels()`.
  - `startEngine(vehicle: EngineVehicle)` calls `vehicle.hasEngine()`.
- Now we want to add a `Truck` and a (kick) `Scooter`.
  - `Truck` has an engine, so it extends `EngineVehicle`.
  - `Scooter` has no engine, so it extends `Vehicle`.
- We pass a `Truck` to both functions, and they work. We pass a `Scooter` to `printWheels()`, and it works.
- We cannot pass a `Scooter` to `startEngine()`, because it is not an `EngineVehicle`. So the bug from the `Bicycle` example cannot happen.
- We did not change `Vehicle`, `EngineVehicle`, `printWheels()`, or `startEngine()`. We only added two new classes.
- This is OCP: the code is open for extension (new classes) and closed for modification (old code stays the same).
- LSP is what makes this safe. Because every child class keeps the parent's promises, old code works with new classes without any `if (vehicle instanceof Scooter)` checks.
