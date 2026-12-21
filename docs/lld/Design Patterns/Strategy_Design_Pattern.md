# Strategy Design Pattern

- The Strategy Design Pattern says we should separate the parts of a class that change (behaviors/algorithms) from the parts that stay the same.
- Each behavior goes into its own class, and we can swap one behavior for another at runtime.

# Problem

- Suppose we have one parent class "Robot", and it has methods like walk(), eat(), and fly().
- Now five child classes inherit from this parent class.
- Two of them, robotA and robotB, are flying robots and need fly(). That is fine, because they inherit fly() from the parent.
- The other three are non-flying robots and don't need fly(). But they still inherit it, so they will fly if someone creates their object and calls fly().
- If we override fly() in each child to fix this, the same code gets copied into many classes.
- This is the problem.

# Solution

- We separate the changing logic (algorithms) from the main class and put it behind abstract classes (or interfaces). The main class now has a "Has-a" relationship (composition) with these interfaces.
- Concrete classes inherit from these abstract classes and define their own logic.
- The main class can now change its behavior by holding a different concrete object, even at runtime.

# Code Example

```java
// 1. Abstract Parent Class (the strategy)
abstract class PaymentStrategy {
    abstract void pay(int amount);
}

// 2. Child Classes (concrete strategies)
class CardPayment extends PaymentStrategy {
    void pay(int amount) {
        System.out.println("Paid " + amount + " via Card");
    }
}

class JazzCashPayment extends PaymentStrategy {
    void pay(int amount) {
        System.out.println("Paid " + amount + " via JazzCash");
    }
}

class CashOnDelivery extends PaymentStrategy {
    void pay(int amount) {
        System.out.println("Pay " + amount + " in cash");
    }
}

// 3. Main Context Class
class Checkout {
    // This line holds the reference to the PaymentStrategy object
    private PaymentStrategy strategy;

    // Constructor receives a child object and saves its reference
    public Checkout(PaymentStrategy strategy) {
        this.strategy = strategy;
    }

    // Lets us swap the strategy at runtime
    public void setStrategy(PaymentStrategy strategy) {
        this.strategy = strategy;
    }

    // Calls pay() on whichever child object is currently referenced
    public void processOrder(int amount) {
        this.strategy.pay(amount);
    }
}

// 4. Running the Code
public class Main {
    public static void main(String[] args) {
        // Create a child object
        PaymentStrategy myPayment = new JazzCashPayment();

        // Pass its reference into Checkout
        Checkout checkout = new Checkout(myPayment);

        // Checkout uses the saved reference to run JazzCashPayment.pay()
        checkout.processOrder(1000);

        // Swap to a different strategy without changing Checkout
        checkout.setStrategy(new CardPayment());
        checkout.processOrder(500);
    }
}
```
