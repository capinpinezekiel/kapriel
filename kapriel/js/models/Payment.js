/* ABSTRACTION: Payment is abstract. Subclasses must implement the three methods below. */
class Payment {
  #id;
  #amount;
  #date = new Date();
  constructor(id, amount) {
    if (new.target === Payment) throw new TypeError("Payment is abstract and cannot be instantiated.");
    this.#id = id;
    this.#amount = amount;
  }
  get id() { return this.#id; }
  get amount() { return this.#amount; }
  get date() { return this.#date; }
  getMethod() { throw new Error("getMethod() must be implemented by a subclass."); }
  pay() { throw new Error("pay() must be implemented by a subclass."); }
  getPaymentDetails() { throw new Error("getPaymentDetails() must be implemented by a subclass."); }
}
