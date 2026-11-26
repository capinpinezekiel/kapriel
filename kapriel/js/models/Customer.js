/* INHERITANCE: Customer extends Person and adds an ID and order history. */
class Customer extends Person {
  #id;
  #orders = [];
  constructor(id, name, contact) {
    super(name, contact);
    this.#id = id;
  }
  get id() { return this.#id; }
  get orders() { return [...this.#orders]; }
  addOrder(order) { this.#orders.push(order); }
  totalSpent() {
    return this.#orders.filter(o => o.status === "Completed").reduce((s, o) => s + o.total(), 0);
  }
  /* POLYMORPHISM: same method name as Staff.displayInfo(), different output. */
  displayInfo() {
    return `Customer ${this.#id}: ${this.name}${this.contact ? ", " + this.contact : ""}`;
  }
}
