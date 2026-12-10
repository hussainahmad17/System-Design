# The Dependency Inversion Principle (DIP) states that business logic should not depend directly on external tools (database, payment gateway, email service). Both should depend on an interface.

- High-level code: the business logic, for example `OrderService`.
- Low-level code: the tools it uses, for example `MySQLDatabase` or `StripePayment`.
- Example: `OrderService` creates `new MySQLDatabase()` inside itself and calls `save()`.
- This violates DIP. `OrderService` is tied to MySQL. To move to Postgres, we must edit and retest `OrderService`, even though the business rules did not change.
- Fix: put an interface between them.
  - `Database` is an interface with `save(order)`.
  - `OrderService` only knows `Database`. It never names MySQL.
  - `MySQLDatabase` and `PostgresDatabase` both implement `Database`.
- The tool is passed into `OrderService` from outside, usually in the constructor:
  - `new OrderService(new MySQLDatabase())`
  - This is called dependency injection.
- Now we can switch the database by changing one line where the objects are created. `OrderService` stays the same.

## Why it is called "inversion"

- Before: `OrderService` depends on `MySQLDatabase`.
- After: `MySQLDatabase` depends on the `Database` interface, which belongs to the business side.
- The direction of the dependency is flipped. The tool now follows the rules of the business logic, not the other way around.

## Why it matters

- Swap tools without touching business logic (MySQL to Postgres, Stripe to PayPal).
- Easy testing: pass a fake `Database` in tests, so no real database is needed.
- Adding a new tool means adding a new class, which also supports OCP.
