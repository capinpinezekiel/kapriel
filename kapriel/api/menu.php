<?php
require_once __DIR__ . '/db.php';

$pdo = getPDO();
$method = $_SERVER['REQUEST_METHOD'];
$id = $_GET['id'] ?? null;

try {
    if ($method === 'GET') {
        if ($id) {
            $stmt = $pdo->prepare('SELECT * FROM menu_items WHERE id = ?');
            $stmt->execute([$id]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Dish not found', 404);
            jsonResponse(['ok' => true, 'item' => formatItem($row)]);
        }
        $stmt = $pdo->query('SELECT * FROM menu_items ORDER BY category, name');
        $items = array_map('formatItem', $stmt->fetchAll());
        jsonResponse(['ok' => true, 'items' => $items]);
    }

    if ($method === 'POST') {
        $body = readJsonBody();
        $name = trim($body['name'] ?? '');
        $price = (float)($body['price'] ?? 0);
        $description = trim($body['description'] ?? '');
        $category = trim($body['category'] ?? '');

        if ($name === '' || $price <= 0 || $category === '') {
            jsonError('Name, price and category are required.');
        }

        // Generate next ID: M01, M02, ...
        $max = $pdo->query("SELECT MAX(CAST(SUBSTRING(id, 2) AS UNSIGNED)) AS n FROM menu_items")->fetch();
        $next = (int)($max['n'] ?? 0) + 1;
        $newId = 'M' . str_pad($next, 2, '0', STR_PAD_LEFT);

        $stmt = $pdo->prepare(
            'INSERT INTO menu_items (id, name, price, description, category, available)
             VALUES (?, ?, ?, ?, ?, 1)'
        );
        $stmt->execute([$newId, $name, $price, $description, $category]);

        $stmt = $pdo->prepare('SELECT * FROM menu_items WHERE id = ?');
        $stmt->execute([$newId]);
        jsonResponse(['ok' => true, 'item' => formatItem($stmt->fetch())], 201);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        if (!$id) jsonError('Missing dish id');
        $body = readJsonBody();

        $fields = [];
        $params = [];

        if (isset($body['name'])) {
            $fields[] = 'name = ?';
            $params[] = trim($body['name']);
        }
        if (isset($body['price'])) {
            $fields[] = 'price = ?';
            $params[] = (float)$body['price'];
        }
        if (array_key_exists('description', $body)) {
            $fields[] = 'description = ?';
            $params[] = trim($body['description'] ?? '');
        }
        if (isset($body['category'])) {
            $fields[] = 'category = ?';
            $params[] = trim($body['category']);
        }
        if (array_key_exists('available', $body)) {
            $fields[] = 'available = ?';
            $params[] = $body['available'] ? 1 : 0;
        }

        if (empty($fields)) jsonError('No fields to update');

        $params[] = $id;
        $sql = 'UPDATE menu_items SET ' . implode(', ', $fields) . ' WHERE id = ?';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        if ($stmt->rowCount() === 0) {
            // could be no change or not found
            $check = $pdo->prepare('SELECT id FROM menu_items WHERE id = ?');
            $check->execute([$id]);
            if (!$check->fetch()) jsonError('Dish not found', 404);
        }

        $stmt = $pdo->prepare('SELECT * FROM menu_items WHERE id = ?');
        $stmt->execute([$id]);
        jsonResponse(['ok' => true, 'item' => formatItem($stmt->fetch())]);
    }

    if ($method === 'DELETE') {
        if (!$id) jsonError('Missing dish id');
        $stmt = $pdo->prepare('DELETE FROM menu_items WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) jsonError('Dish not found', 404);
        jsonResponse(['ok' => true, 'message' => 'Dish deleted']);
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}

function formatItem(array $row): array {
    return [
        'id'          => $row['id'],
        'name'        => $row['name'],
        'price'       => (float)$row['price'],
        'description' => $row['description'] ?? '',
        'category'    => $row['category'],
        'available'   => (bool)$row['available'],
    ];
}
