<?php
require_once __DIR__ . '/db.php';

$pdo = getPDO();
$method = $_SERVER['REQUEST_METHOD'];
$id = $_GET['id'] ?? null;

try {
    if ($method === 'GET') {
        if ($id) {
            $stmt = $pdo->prepare('SELECT * FROM customers WHERE id = ?');
            $stmt->execute([$id]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Customer not found', 404);

            // Attach order history (ids only + totals)
            $orders = $pdo->prepare(
                'SELECT o.id, o.status, o.order_date,
                        COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS total
                 FROM orders o
                 LEFT JOIN order_items oi ON oi.order_id = o.id
                 WHERE o.customer_id = ?
                 GROUP BY o.id
                 ORDER BY o.order_date DESC'
            );
            $orders->execute([$id]);
            $orderList = array_map(function ($o) {
                return [
                    'id'     => $o['id'],
                    'status' => $o['status'],
                    'date'   => $o['order_date'],
                    'total'  => (float)$o['total'],
                ];
            }, $orders->fetchAll());

            jsonResponse([
                'ok'       => true,
                'customer' => formatCustomer($row),
                'orders'   => $orderList,
            ]);
        }

        $stmt = $pdo->query('SELECT * FROM customers ORDER BY id');
        $customers = array_map('formatCustomer', $stmt->fetchAll());
        jsonResponse(['ok' => true, 'customers' => $customers]);
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $name = trim($body['name'] ?? '');
        $contact = trim($body['contact'] ?? '');

        if ($name === '') jsonError('Name is required.');

        // Next ID: C-001, C-002, ...
        $max = $pdo->query(
            "SELECT MAX(CAST(SUBSTRING(id, 3) AS UNSIGNED)) AS n FROM customers"
        )->fetch();
        $next = (int)($max['n'] ?? 0) + 1;
        $newId = 'C-' . str_pad($next, 3, '0', STR_PAD_LEFT);

        $stmt = $pdo->prepare(
            'INSERT INTO customers (id, name, contact) VALUES (?, ?, ?)'
        );
        $stmt->execute([$newId, $name, $contact]);

        $stmt = $pdo->prepare('SELECT * FROM customers WHERE id = ?');
        $stmt->execute([$newId]);
        jsonResponse(['ok' => true, 'customer' => formatCustomer($stmt->fetch())], 201);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        if (!$id) jsonError('Missing customer id');
        $body = readJsonBody();

        $fields = [];
        $params = [];
        if (isset($body['name'])) {
            $fields[] = 'name = ?';
            $params[] = trim($body['name']);
        }
        if (array_key_exists('contact', $body)) {
            $fields[] = 'contact = ?';
            $params[] = trim($body['contact'] ?? '');
        }
        if (empty($fields)) jsonError('No fields to update');

        $params[] = $id;
        $stmt = $pdo->prepare('UPDATE customers SET ' . implode(', ', $fields) . ' WHERE id = ?');
        $stmt->execute($params);

        $stmt = $pdo->prepare('SELECT * FROM customers WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) jsonError('Customer not found', 404);
        jsonResponse(['ok' => true, 'customer' => formatCustomer($row)]);
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}

function formatCustomer(array $row): array {
    return [
        'id'      => $row['id'],
        'name'    => $row['name'],
        'contact' => $row['contact'] ?? '',
    ];
}
