# Polymorphism means a method with the same name behaves differently depending on the object or the arguments.

- **Method overriding (runtime polymorphism):** the same method is defined in parent and child classes, and each behaves differently.
- The method that runs is decided at runtime, based on the actual object type.
- Example: `Shape s = new Circle(); s.draw();` calls `Circle.draw()`.
- **Method overloading (compile-time polymorphism):** the same method name in the same class with different parameters.
- Note: Python and JavaScript do not support true overloading; Java and C++ do.
- Benefit: we can add new classes without changing the code that calls them.
