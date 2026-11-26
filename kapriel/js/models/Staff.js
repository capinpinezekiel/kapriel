/* INHERITANCE: Staff extends Person and adds an ID and a role. */
class Staff extends Person {
  #id;
  #role;
  constructor(id, name, contact, role) {
    super(name, contact);
    this.#id = id;
    this.#role = role;
  }
  get id() { return this.#id; }
  get role() { return this.#role; }
  displayInfo() {
    return `Staff ${this.#id}: ${this.name}, ${this.#role}`;
  }
}
