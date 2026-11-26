<?php
require_once __DIR__ . '/db.php';

$pdo = getPDO();
$method = $_SERVER['REQUEST_METHOD'];

try {
    if ($method === 'GET') {
        $stmt = $pdo->query('SELECT * FROM staff ORDER BY id');
        $staff = array_map(function ($row) {
            return [
                'id'      => $row['id'],
                'name'    => $row['name'],
                'contact' => $row['contact'] ?? '',
                'role'    => $row['role'],
            ];
        }, $stmt->fetchAll());
        jsonResponse(['ok' => true, 'staff' => $staff]);
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}
