<?php
require_once __DIR__ . '/db.php';

$pdo = getPDO();
$method = $_SERVER['REQUEST_METHOD'];

try {
    // ── GET all payments + summary ────────────────────────────────────────
    if ($method === 'GET') {
        $stmt = $pdo->query(
            'SELECT p.*, o.customer_id, c.name AS customer_name
             FROM payments p
             JOIN orders o ON o.id = p.order_id
             JOIN customers c ON c.id = o.customer_id
             ORDER BY p.paid_at DESC'
        );
        $payments = [];
        $byMethod = [];
        $totalSales = 0;
        foreach ($stmt->fetchAll() as $row) {
            $amt = (float)$row['amount'];
            $totalSales += $amt;
            $methodName = $row['method'];
            $byMethod[$methodName] = ($byMethod[$methodName] ?? 0) + $amt;

            $payments[] = [
                'id'            => $row['id'],
                'order_id'      => $row['order_id'],
                'amount'        => $amt,
                'method'        => $methodName,
                'tendered'      => $row['tendered'] !== null ? (float)$row['tendered'] : null,
                'change'        => $row['change_amt'] !== null ? (float)$row['change_amt'] : null,
                'reference'     => $row['reference'],
                'date'          => $row['paid_at'],
                'customer_name' => $row['customer_name'],
            ];
        }
        jsonResponse([
            'ok'          => true,
            'payments'    => $payments,
            'totalSales'  => $totalSales,
            'byMethod'    => $byMethod,
        ]);
    }

    // ── POST create payment (settle an order) ─────────────────────────────
    if ($method === 'POST') {
        $body = readJsonBody();
        $orderId = $body['order_id'] ?? null;
        $methodName = strtolower(trim($body['method'] ?? '')); // cash | gcash
        $value = $body['value'] ?? null; // tendered amount or GCash reference

        if (!$orderId) jsonError('order_id is required');
        if (!in_array($methodName, ['cash', 'gcash'], true)) {
            jsonError('method must be "cash" or "gcash"');
        }

        // Load order + lines to compute total
        $orderStmt = $pdo->prepare(
            'SELECT o.*, COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS total
             FROM orders o
             LEFT JOIN order_items oi ON oi.order_id = o.id
             WHERE o.id = ?
             GROUP BY o.id'
        );
        $orderStmt->execute([$orderId]);
        $order = $orderStmt->fetch();
        if (!$order) jsonError('Order not found', 404);

        if (!in_array($order['status'], ['Pending', 'Processing'], true)) {
            jsonError('This order is already closed.');
        }

        // Already paid?
        $exist = $pdo->prepare('SELECT id FROM payments WHERE order_id = ?');
        $exist->execute([$orderId]);
        if ($exist->fetch()) jsonError('Order already has a payment.');

        $total = (float)$order['total'];
        if ($total <= 0) jsonError('Order has no items.');

        // Generate payment ID: PAY-0001
        $max = $pdo->query(
            "SELECT MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)) AS n FROM payments"
        )->fetch();
        $next = (int)($max['n'] ?? 0) + 1;
        $payId = 'PAY-' . str_pad($next, 4, '0', STR_PAD_LEFT);

        $tendered = null;
        $change = null;
        $reference = null;
        $msg = '';

        if ($methodName === 'cash') {
            $tendered = (float)$value;
            if ($tendered < $total) {
                jsonResponse([
                    'ok'  => false,
                    'msg' => 'Insufficient amount. Tendered ₱' . number_format($tendered, 2)
                           . ' is less than total ₱' . number_format($total, 2) . '.',
                ]);
            }
            $change = round($tendered - $total, 2);
            $msg = $change > 0
                ? 'Payment received. Change: ₱' . number_format($change, 2)
                : 'Exact payment received. Thank you!';
        } else {
            // GCash – value is reference number
            $reference = trim((string)$value);
            if ($reference === '') {
                jsonResponse(['ok' => false, 'msg' => 'GCash reference number is required.']);
            }
            $msg = 'GCash payment recorded (Ref: ' . $reference . '). Thank you!';
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO payments
                   (id, order_id, amount, method, tendered, change_amt, reference, paid_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, NOW())'
            );
            $stmt->execute([
                $payId,
                $orderId,
                $total,
                $methodName === 'cash' ? 'Cash' : 'GCash',
                $tendered,
                $change,
                $reference,
            ]);

            $pdo->prepare("UPDATE orders SET status = 'Completed' WHERE id = ?")
                ->execute([$orderId]);

            $pdo->commit();
        } catch (Exception $e) {
            $pdo->rollBack();
            jsonError($e->getMessage(), 500);
        }

        jsonResponse([
            'ok'      => true,
            'msg'     => $msg,
            'payment' => [
                'id'        => $payId,
                'order_id'  => $orderId,
                'amount'    => $total,
                'method'    => $methodName === 'cash' ? 'Cash' : 'GCash',
                'tendered'  => $tendered,
                'change'    => $change,
                'reference' => $reference,
            ],
        ], 201);
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    jsonError('Database error: ' . $e->getMessage(), 500);
}
