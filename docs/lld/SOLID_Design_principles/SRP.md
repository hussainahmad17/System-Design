# The Single Responsibility Principle (SRP) states that a class should manage a single feature and have a single reason to change.

- Suppose we have a Product class that has a one-to-many relationship with another class called "Cart". The Cart class calculates product prices, generates invoices, and saves cart products in the database.
- This violates SRP because the Cart class has many features: it calculates prices, generates invoices, and does database operations.
- Now we have to apply SRP.
- To apply SRP, we can create multiple classes that have a "has-a" relationship with the main class, which is the "Cart" class here.
- We create two more classes: "Cart_invoice" and "Cart_storage".
- Now the main class manages only a single feature, which is calculating prices, and each of the other two classes also has a single feature to manage.
- Now our code and classes follow SRP.
