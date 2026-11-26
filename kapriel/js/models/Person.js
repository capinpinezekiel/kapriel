/* ABSTRACTION: Person is an abstract class. It cannot be created directly. */
class Person {
  #name;      // ENCAPSULATION: private fields
  #contact;
  constructor(name, contact = "") {
    if (new.target === Person) throw new TypeError("Person is abstract and cannot be instantiated.");
    const n = String(name ?? "").trim();
    if (!n) throw new Error("Name is required.");
    this.#name = n;
    this.#contact = String(contact).trim();
  }
  get name() { return this.#name; }
  get contact() { return this.#contact; }
  setContact(contact) { this.#contact = String(contact).trim(); }
  displayInfo() { throw new Error("displayInfo() must be implemented by a subclass."); }
}
