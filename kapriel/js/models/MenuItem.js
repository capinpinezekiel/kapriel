/* A general item that can be ordered. */
class MenuItem {
  #id;
  #name;
  #price;
  #description;
  constructor(id, name, price, description = "") {
    this.#id = id;
    this.setName(name);
    this.setPrice(price);
    this.setDescription(description);
  }
  get id() { return this.#id; }
  get name() { return this.#name; }
  get price() { return this.#price; }
  get description() { return this.#description; }
  setName(name) {
    const n = String(name ?? "").trim();
    if (!n) throw new Error("Dish name is required.");
    this.#name = n;
  }
  setPrice(price) {   // ENCAPSULATION: the price rule is enforced here
    const p = Number(price);
    if (!Number.isFinite(p) || p <= 0) throw new Error("Price must be greater than zero.");
    this.#price = Math.round(p * 100) / 100;
  }
  setDescription(text) { this.#description = String(text ?? "").trim(); }
  subtotal(quantity) { return this.#price * quantity; }
}
