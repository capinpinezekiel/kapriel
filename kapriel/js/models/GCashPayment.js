/* POLYMORPHISM: GCashPayment answers the same pay() call by validating a reference number. */
class GCashPayment extends Payment {
  #reference;
  constructor(id, amount, reference) {
    super(id, amount);
    this.#reference = String(reference ?? "").trim();
  }
  get reference() { return this.#reference; }
  getMethod() { return "GCash"; }
  pay() {
    if (!/^[A-Za-z0-9]{6,}$/.test(this.#reference))
      return {ok: false, msg: "Enter a GCash reference number (at least 6 letters or digits)."};
    return {ok: true, msg: `GCash payment recorded. Reference ${this.#reference}.`};
  }
  getPaymentDetails() { return `Reference ${this.#reference}`; }
}
