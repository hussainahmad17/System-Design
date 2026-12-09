# The Open-Closed Principle (OCP) states that a class should be open for extension and closed for modification.

- Suppose we have a concrete class, and now we want to add a feature.
- According to OCP, we should not touch this class or modify its code.
- Instead, OCP says we should create an interface (an interface class) that only defines what it does. All the child classes inherit it, add the required feature, and define the complex logic.
- In this way, we add a new feature and still follow OCP.
