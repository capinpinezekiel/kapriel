/* Order connects a Customer, the Staff who processed it, the ordered items and one Payment. */
class Order {
  static STATUSES = Object.freeze(["Pending", "Processing", "Completed", "Cancelled"]);
  #id;
  #customer;
  #staff = null;
  #lines = new Map();       // item id -> {item, qty}
  #status = "Pending";
  #date = new Date();
  #payment = null;
  constructor(id, customer) {
    this.#id = id;
    this.#customer = customer;
  }
  get id() { return this.#id; }
  get customer() { return this.#customer; }
  get staff() { return this.#staff; }
  get status() { return this.#status; }
  get date() { return this.#date; }
  get payment() { return this.#payment; }
  get lines() {
    return [...this.#lines.values()].map(l => ({item: l.item, qty: l.qty, subtotal: l.item.subtotal(l.qty)}));
  }
  get itemCount() { return this.lines.reduce((n, l) => n + l.qty, 0); }

  #assertPending() {
    if (this.#status !== "Pending") throw new Error("Only pending orders can be changed.");
  }
  setCustomer(customer) { this.#assertPending(); this.#customer = customer; }
  assignStaff(staff) { this.#staff = staff; }
  addItem(item, qty = 1) {
    this.#assertPending();
    if (!item.available) throw new Error(`${item.name} is sold out.`);
    if (!Number.isInteger(qty) || qty < 1) throw new Error("Quantity must be a whole number of 1 or more.");
    const line = this.#lines.get(item.id);
    this.#lines.set(item.id, {item, qty: (line ? line.qty : 0) + qty});
  }
  setQuantity(itemId, qty) {
    this.#assertPending();
    const line = this.#lines.get(itemId);
    if (!line) return;
    if (qty <= 0) this.#lines.delete(itemId); else line.qty = qty;
  }
  clear() { this.#assertPending(); this.#lines.clear(); }
  total() { return this.lines.reduce((s, l) => s + l.subtotal, 0); }
  isOpen() { return this.#status === "Pending" || this.#status === "Processing"; }

  startProcessing() {
    if (this.#status !== "Pending") throw new Error("Only pending orders can be started.");
    this.#status = "Processing";
  }
  cancel() {
    if (!this.isOpen()) throw new Error("This order can no longer be cancelled.");
    this.#status = "Cancelled";
  }
  settle(payment) {
    if (!this.isOpen()) throw new Error("This order is already closed.");
    if (Math.abs(payment.amount - this.total()) > 0.005) throw new Error("Payment amount does not match the order total.");
    this.#payment = payment;
    this.#status = "Completed";
  }

  /* Used when hydrating an order from the database (bypass pending checks). */
  _hydrate({ status, date, staff, lines, payment }) {
    if (status) this.#status = status;
    if (date) this.#date = date instanceof Date ? date : new Date(date);
    if (staff) this.#staff = staff;
    if (lines) {
      this.#lines.clear();
      for (const l of lines) {
        this.#lines.set(l.item.id, { item: l.item, qty: l.qty });
      }
    }
    if (payment) this.#payment = payment;
  }
}
