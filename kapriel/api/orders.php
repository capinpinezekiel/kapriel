<?php
require_once __DIR__ . '/db.php';

$pdo = getPDO();
$method = $_SERVER['REQUEST_METHOD'];
$id = $_GET['id'] ?? null;
$action = $_GET['action'] ?? null; // start, cancel, etc.

try {
    // ── GET list or single order ──────────────────────────────────────────
    if ($method === 'GET') {
        if ($id) {
            $order = fetchOrder($pdo, $id);
            if (!$order) jsonError('Order not found', 404);
            jsonResponse(['ok' => true, 'order' => $order]);
        }

        $status = $_GET['status'] ?? null;
        $sql = 'SELECT o.*, c.name AS customer_name, s.name AS staff_name
                FROM orders o
                JOIN customers c ON c.id = o.customer_id
                LEFT JOIN staff s ON s.id = o.staff_id';
        $params = [];
        if ($status && $status !== 'All') {
            $sql .= ' WHERE o.status = ?';
            $params[] = $status;
        }
        $sql .= ' ORDER BY o.order_date DESC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $orders = [];
        foreach ($stmt->fetchAll() as $row) {
            $orders[] = fetchOrder($pdo, $row['id']); // full detail
        }
        jsonResponse(['ok' => true, 'orders' => $orders]);
    }

    // ── POST place a new order ────────────────────────────────────────────
    if ($method === 'POST') {
        $body = readJsonBody();
        $customerId = $body['customer_id'] ?? null;
        $staffId    = $body['staff_id'] ?? null;
        $lines      = $body['lines'] ?? [];

        if (!$customerId) jsonError('customer_id is required');
        if (empty($lines)) jsonError('Add at least one dish before placing the order.');

        // Validate customer & staff exist
        $c = $pdo->prepare('SELECT id FROM customers WHERE id = ?');
        $c->execute([$customerId]);
        if (!$c->fetch()) jsonError('Customer not found');

        if ($staffId) {
            $s = $pdo->prepare('SELECT id FROM staff WHERE id = ?');
            $s->execute([$staffId]);
            if (!$s->fetch()) jsonError('Staff not found');
        }

        // Generate next order ID: ORD-0001
        $max = $pdo->query(
            "SELECT MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)) AS n FROM orders"
        )->fetch();
        $next = (int)($max['n'] ?? 0) + 1;
        $orderId = 'ORD-' . str_pad($next, 4, '0', STR_PAD_LEFT);

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO orders (id, customer_id, staff_id, status, order_date)
                 VALUES (?, ?, ?, \'Pending\', NOW())'
            );
            $stmt->execute([$orderId, $customerId, $staffId]);

            $lineStmt = $pdo->prepare(
                'INSERT INTO order_items (order_id, item_id, quantity, unit_price)
                 VALUES (?, ?, ?, ?)'
            );
            $itemStmt = $pdo->prepare(
                'SELECT id, name, price, available FROM menu_items WHERE id = ?'
            );

            foreach ($lines as $line) {
                $itemId = $line['item_id'] ?? null;
                $qty    = (int)($line['qty'] ?? 0);
                if (!$itemId || $qty < 1) {
                    throw new Exception('Invalid order line');
                }
                $itemStmt->execute([$itemId]);
                $item = $itemStmt->fetch();
                if (!$item) throw new Exception("Dish $itemId not found");
                if (!(bool)$item['available']) {
                    throw new Exception($item['name'] . ' is sold out.');
                }
                $lineStmt->execute([$orderId, $itemId, $qty, $item['price']]);
            }

            $pdo->commit();
        } catch (Exception $e) {
            $pdo->rollBack();
            jsonError($e->getMessage());
        }

        jsonResponse(['ok' => true, 'order' => fetchOrder($pdo, $orderId)], 201);
    }

    // ── PATCH update status (start processing / cancel) ───────────────────
    if ($method === 'PATCH' || $method === 'PUT') {
        if (!$id) jsonError('Missing order id');
        $body = readJsonBody();
        $action = $body['action'] ?? $action;

        $order = fetchOrder($pdo, $id);
        if (!$order) jsonError('Order not found', 404);

        if ($action === 'start') {
            if ($order['status'] !== 'Pending') {
                jsonError('Only pending orders can be started.');
            }
            $pdo->prepare("UPDATE orders SET status = 'Processing' WHERE id = ?")
                ->execute([$id]);
        } elseif ($action === 'cancel') {
            if (!in_array($order['status'], ['Pending', 'Processing'], true)) {
                jsonError('This order can no longer be cancelled.');
            }
            $pdo->prepare("UPDATE orders SET status = 'Cancelled' WHERE id = ?")
                ->execute([$id]);
        } else {
            jsonError('Unknown action. Use "start" or "cancel".');
        }

        jsonResponse(['ok' => true, 'order' => fetchOrder($pdo, $id)]);
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    jsonError('Database error: ' . $e->getMessage(), 500);
}

/**
 * Fetch a full order with lines, customer, staff, and payment.
 */
function fetchOrder(PDO $pdo, string $id): ?array {
    $stmt = $pdo->prepare(
        'SELECT o.*, c.name AS customer_name, c.contact AS customer_contact,
                s.name AS staff_name, s.role AS staff_role
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         LEFT JOIN staff s ON s.id = o.staff_id
         WHERE o.id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) return null;

    // Lines
    $linesStmt = $pdo->prepare(
        'SELECT oi.item_id, oi.quantity, oi.unit_price,
                m.name, m.category, m.description, m.available
         FROM order_items oi
         JOIN menu_items m ON m.id = oi.item_id
         WHERE oi.order_id = ?'
    );
    $linesStmt->execute([$id]);
    $lines = [];
    $total = 0;
    foreach ($linesStmt->fetchAll() as $l) {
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

    // Payment
    $payStmt = $pdo->prepare('SELECT * FROM payments WHERE order_id = ?');
    $payStmt->execute([$id]);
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

    return [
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
