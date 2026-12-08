# Abstraction hides the complexity of a system and shows only what is necessary.

- We define an abstract class (or an interface) with abstract methods. It says **what** to do, not **how**.
- A child class inherits it and implements those methods with the complex core logic.
- We cannot create an object of an abstract class, only of its child class.
- We create the child object and just call its methods.
- We don't need to know the complex core logic; we just call the methods.
- Abstraction vs encapsulation: abstraction hides **complexity** (design level), encapsulation hides **data** (code level).
