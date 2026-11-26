<?php
/**
 * Returns all data needed to hydrate the frontend KaprielSystem on page load.
 */
require_once __DIR__ . '/db.php';

$pdo = getPDO();

try {
    // Menu
    $menu = array_map(function ($row) {
        return [
            'id'          => $row['id'],
            'name'        => $row['name'],
            'price'       => (float)$row['price'],
            'description' => $row['description'] ?? '',
            'category'    => $row['category'],
            'available'   => (bool)$row['available'],
        ];
    }, $pdo->query('SELECT * FROM menu_items ORDER BY category, name')->fetchAll());

    // Customers
    $customers = array_map(function ($row) {
        return [
            'id'      => $row['id'],
            'name'    => $row['name'],
            'contact' => $row['contact'] ?? '',
        ];
    }, $pdo->query('SELECT * FROM customers ORDER BY id')->fetchAll());

    // Staff
    $staff = array_map(function ($row) {
        return [
            'id'      => $row['id'],
            'name'    => $row['name'],
            'contact' => $row['contact'] ?? '',
            'role'    => $row['role'],
        ];
    }, $pdo->query('SELECT * FROM staff ORDER BY id')->fetchAll());

    // Orders (with lines + payment) – reuse logic by including orders.php helpers is messy,
    // so we do a compact version here.
    $orderRows = $pdo->query(
        'SELECT o.*, c.name AS customer_name, c.contact AS customer_contact,
                s.name AS staff_name, s.role AS staff_role
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         LEFT JOIN staff s ON s.id = o.staff_id
         ORDER BY o.order_date DESC'
    )->fetchAll();

    $orders = [];
    $lineStmt = $pdo->prepare(
        'SELECT oi.item_id, oi.quantity, oi.unit_price, m.name, m.category, m.description, m.available
         FROM order_items oi JOIN menu_items m ON m.id = oi.item_id WHERE oi.order_id = ?'
    );
    $payStmt = $pdo->prepare('SELECT * FROM payments WHERE order_id = ?');

    foreach ($orderRows as $row) {
        $lineStmt->execute([$row['id']]);
        $lines = [];
        $total = 0;
        foreach ($lineStmt->fetchAll() as $l) {
            $sub = (float)$l['unit_price'] * (int)$l['quantity'];
            $total += $sub;
            $lines[] = [
                'item' => [
                    'id'          => $l['item_id'],
                    'name'        => $l['name'],
                    'price'       => (float)$l['unit_price'],
                    'category'    => $l['category'],
                    'description' => $l['description'] ?? '',
                    'available'   => (bool)$l['available'],
                ],
                'qty'      => (int)$l['quantity'],
                'subtotal' => $sub,
            ];
        }

        $payStmt->execute([$row['id']]);
        $pay = $payStmt->fetch();
        $payment = null;
        if ($pay) {
            $payment = [
                'id'        => $pay['id'],
                'amount'    => (float)$pay['amount'],
                'method'    => $pay['method'],
                'tendered'  => $pay['tendered'] !== null ? (float)$pay['tendered'] : null,
                'change'    => $pay['change_amt'] !== null ? (float)$pay['change_amt'] : null,
                'reference' => $pay['reference'],
                'date'      => $pay['paid_at'],
            ];
        }

        $orders[] = [
            'id'       => $row['id'],
            'status'   => $row['status'],
            'date'     => $row['order_date'],
            'customer' => [
                'id'      => $row['customer_id'],
                'name'    => $row['customer_name'],
                'contact' => $row['customer_contact'] ?? '',
            ],
            'staff'    => $row['staff_id'] ? [
                'id'   => $row['staff_id'],
                'name' => $row['staff_name'],
                'role' => $row['staff_role'],
            ] : null,
            'lines'    => $lines,
            'total'    => $total,
            'payment'  => $payment,
        ];
    }

    // Payments summary
    $payRows = $pdo->query('SELECT * FROM payments ORDER BY paid_at DESC')->fetchAll();
    $payments = [];
    $totalSales = 0;
    $byMethod = [];
    foreach ($payRows as $row) {
        $amt = (float)$row['amount'];
        $totalSales += $amt;
        $m = $row['method'];
        $byMethod[$m] = ($byMethod[$m] ?? 0) + $amt;
        $payments[] = [
            'id'        => $row['id'],
            'order_id'  => $row['order_id'],
            'amount'    => $amt,
            'method'    => $m,
            'tendered'  => $row['tendered'] !== null ? (float)$row['tendered'] : null,
            'change'    => $row['change_amt'] !== null ? (float)$row['change_amt'] : null,
            'reference' => $row['reference'],
            'date'      => $row['paid_at'],
        ];
    }

    jsonResponse([
        'ok'         => true,
        'menu'       => $menu,
        'customers'  => $customers,
        'staff'      => $staff,
        'orders'     => $orders,
        'payments'   => $payments,
        'totalSales' => $totalSales,
        'byMethod'   => $byMethod,
    ]);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}
