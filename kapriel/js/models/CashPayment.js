/* POLYMORPHISM: CashPayment answers pay() by checking the amount received. */
class CashPayment extends Payment {
  #tendered;
  constructor(id, amount, tendered) {
    super(id, amount);
    this.#tendered = Number(tendered) || 0;
  }
  get tendered() { return this.#tendered; }
  get change() { return Math.max(0, this.#tendered - this.amount); }
  getMethod() { return "Cash"; }
  pay() {
    if (this.#tendered <= 0) return {ok: false, msg: "Enter the cash amount received."};
    if (this.#tendered + 0.001 < this.amount)
      return {ok: false, msg: `Cash received is short by ${peso(this.amount - this.#tendered)}.`};
    return {ok: true, msg: `Cash accepted. Change due: ${peso(this.change)}.`};
  }
  getPaymentDetails() { return `Received ${peso(this.#tendered)}, change ${peso(this.change)}`; }
}
