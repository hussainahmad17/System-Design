# The Interface Segregation Principle (ISP) states that a class should not be forced to implement methods it does not use. Many small, focused interfaces are better than one large, general interface.

- Example: a `Machine` interface has `print()`, `scan()`, and `fax()`.
- `MultiFunctionPrinter` implements `Machine`, and all three methods work.
- Now `BasicPrinter` implements `Machine`, but it can only print. So `scan()` and `fax()` throw an error or do nothing.
- This violates ISP. `BasicPrinter` is forced to depend on methods it does not need, and any code that calls `scan()` on it breaks.
- Fix: split the large interface into small interfaces, one per ability.
  - `Printer` has only `print()`.
  - `Scanner` has only `scan()`.
  - `Fax` has only `fax()`.
- Each class implements only the interfaces it needs. A class can implement more than one interface.
  - `BasicPrinter` implements `Printer`.
  - `MultiFunctionPrinter` implements `Printer`, `Scanner`, and `Fax`.
- Now no class has empty or fake methods, and our code follows ISP.

## Why it matters

- Code that only prints asks for a `Printer`, not a whole `Machine`. For example, `printReport(p: Printer)`.
- If we change `Scanner` later, `BasicPrinter` and `printReport()` are not affected.
- Adding a new ability (for example `Copier`) means adding a new small interface. Old classes stay the same, which also supports OCP.
