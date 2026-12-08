# Encapsulation bundles data and the functions that work on it into one class, and controls who can access or change that data.

- We make the data `private` using access modifiers (`private`, `protected`, `public`).
- We expose getter and setter methods with validation, so data can only be read or changed in a valid way and the code does not break.
- Example: `setAge(-5)` is rejected, so the object never ends up in an invalid state.
- This protects data integrity (data always stays correct).
- We can change the internal code later without breaking the code that uses the class.
