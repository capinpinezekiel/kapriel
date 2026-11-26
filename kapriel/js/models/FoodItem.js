/* INHERITANCE: FoodItem extends MenuItem with a category and availability. */
class FoodItem extends MenuItem {
  #category;
  #available;
  constructor(id, name, price, description, category, available = true) {
    super(id, name, price, description);
    this.setCategory(category);
    this.#available = !!available;
  }
  get category() { return this.#category; }
  get available() { return this.#available; }
  setCategory(category) {
    const c = String(category ?? "").trim();
    if (!c) throw new Error("Category is required.");
    this.#category = c;
  }
  setAvailable(value) { this.#available = !!value; }
}
