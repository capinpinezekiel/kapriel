/* Business logic layer: owns every collection, talks to the PHP/MySQL API, and enforces system rules. */
class KaprielSystem {
  #menu = []; #customers = []; #staff = []; #orders = []; #payments = [];
  #ready = false;

  get menu() { return [...this.#menu]; }
  get customers() { return [...this.#customers]; }
  get staff() { return [...this.#staff]; }
  get orders() { return [...this.#orders]; }
  get payments() { return [...this.#payments]; }
  get ready() { return this.#ready; }

  findDish(id) { return this.#menu.find(m => m.id === id); }
  findCustomer(id) { return this.#customers.find(c => c.id === id); }
  findOrder(id) { return this.#orders.find(o => o.id === id); }
  findStaff(id) { return this.#staff.find(s => s.id === id); }

  /* Load everything from MySQL via the PHP bootstrap endpoint. */
  async load() {
    const data = await api('bootstrap.php');
    this.#menu = data.menu.map(m =>
      new FoodItem(m.id, m.name, m.price, m.description, m.category, m.available)
    );
    this.#staff = data.staff.map(s =>
      new Staff(s.id, s.name, s.contact, s.role)
    );
    this.#customers = data.customers.map(c =>
      new Customer(c.id, c.name, c.contact)
    );

    // Build a quick lookup for menu items (may include snapshot prices from old orders)
    const dishById = Object.fromEntries(this.#menu.map(m => [m.id, m]));

    this.#orders = data.orders.map(o => {
      const customer = this.findCustomer(o.customer.id) ||
        new Customer(o.customer.id, o.customer.name, o.customer.contact);
      const order = new Order(o.id, customer);

      const lines = (o.lines || []).map(l => {
        // Prefer live menu item; fall back to a temporary FoodItem from snapshot
        let item = dishById[l.item.id];
        if (!item) {
          item = new FoodItem(
            l.item.id, l.item.name, l.item.price,
            l.item.description || '', l.item.category || 'Other',
            l.item.available !== false
          );
        }
        return { item, qty: l.qty };
      });

      let payment = null;
      if (o.payment) {
        payment = o.payment.method === 'Cash'
          ? new CashPayment(o.payment.id, o.payment.amount, o.payment.tendered)
          : new GCashPayment(o.payment.id, o.payment.amount, o.payment.reference);
      }

      const staff = o.staff ? this.findStaff(o.staff.id) : null;
      order._hydrate({
        status: o.status,
        date: o.date,
        staff,
        lines,
        payment,
      });
      customer.addOrder(order);
      return order;
    });

    this.#payments = data.payments.map(p => {
      if (p.method === 'Cash') return new CashPayment(p.id, p.amount, p.tendered);
      return new GCashPayment(p.id, p.amount, p.reference);
    });

    this.#ready = true;
    return this;
  }

  /* ── Menu ─────────────────────────────────────────────────────────────── */
  async addDish(name, price, description, category) {
    const data = await api('menu.php', {
      method: 'POST',
      body: { name, price: Number(price), description, category },
    });
    const m = data.item;
    const dish = new FoodItem(m.id, m.name, m.price, m.description, m.category, m.available);
    this.#menu.push(dish);
    return dish;
  }

  async updateDish(dish) {
    await api(`menu.php?id=${encodeURIComponent(dish.id)}`, {
      method: 'PUT',
      body: {
        name: dish.name,
        price: dish.price,
        description: dish.description,
        category: dish.category,
        available: dish.available,
      },
    });
    return dish;
  }

  async toggleAvailability(dish) {
    dish.setAvailable(!dish.available);
    await this.updateDish(dish);
    return dish;
  }

  /* ── Customers ────────────────────────────────────────────────────────── */
  async registerCustomer(name, contact) {
    const data = await api('customers.php', {
      method: 'POST',
      body: { name, contact },
    });
    const c = data.customer;
    const customer = new Customer(c.id, c.name, c.contact);
    this.#customers.push(customer);
    return customer;
  }

  /* ── Orders ───────────────────────────────────────────────────────────── */
  startOrder(customer) {
    // Draft order stays in memory until placeOrder is called
    return new Order('DRAFT', customer);
  }

  async placeOrder(order, staff) {
    if (!order.lines.length) throw new Error('Add at least one dish before placing the order.');
    if (this.#orders.includes(order)) throw new Error('This order was already placed.');

    const data = await api('orders.php', {
      method: 'POST',
      body: {
        customer_id: order.customer.id,
        staff_id: staff ? staff.id : null,
        lines: order.lines.map(l => ({ item_id: l.item.id, qty: l.qty })),
      },
    });

    const o = data.order;
    // Rebuild as a proper Order instance with the real ID from DB
    const real = new Order(o.id, order.customer);
    real.assignStaff(staff);
    for (const l of order.lines) real.addItem(l.item, l.qty);
    // Status is already Pending from constructor
    this.#orders.unshift(real);
    order.customer.addOrder(real);
    return real;
  }

  async startProcessing(order) {
    await api(`orders.php?id=${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      body: { action: 'start' },
    });
    order.startProcessing();
    return order;
  }

  async cancelOrder(order) {
    await api(`orders.php?id=${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      body: { action: 'cancel' },
    });
    order.cancel();
    return order;
  }

  /* ── Payments ─────────────────────────────────────────────────────────── */
  /* POLYMORPHISM: pay() is still called on a Payment subclass without checking type. */
  async pay(order, method, value) {
    if (!this.#orders.includes(order)) throw new Error('Order not found.');

    // Client-side validation first (same rules as before) so UX stays snappy
    const tempId = 'TEMP';
    const payment = method === 'cash'
      ? new CashPayment(tempId, order.total(), value)
      : new GCashPayment(tempId, order.total(), value);
    const local = payment.pay();
    if (!local.ok) return local;

    // Persist to MySQL
    const data = await api('payments.php', {
      method: 'POST',
      body: { order_id: order.id, method, value },
    });
    if (!data.ok) return { ok: false, msg: data.msg || data.error };

    const p = data.payment;
    const realPayment = method === 'cash'
      ? new CashPayment(p.id, p.amount, p.tendered)
      : new GCashPayment(p.id, p.amount, p.reference);

    order.settle(realPayment);
    this.#payments.unshift(realPayment);
    return { ok: true, msg: data.msg, payment: realPayment };
  }

  totalSales() {
    return this.#payments.reduce((s, p) => s + p.amount, 0);
  }
  openOrders() {
    return this.#orders.filter(o => o.isOpen());
  }
  salesByMethod() {
    const out = {};
    this.#payments.forEach(p => {
      out[p.getMethod()] = (out[p.getMethod()] || 0) + p.amount;
    });
    return out;
  }
}
