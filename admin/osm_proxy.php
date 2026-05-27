<?php
require_once __DIR__ . '/../config/auth.php';
requireRole('admin', 'pembimbing');

header('Content-Type: application/json');
$q = $_GET['q'] ?? '';

if (strlen(trim($q)) < 3) {
    echo json_encode([]);
    exit;
}

$url = 'https://nominatim.openstreetmap.org/search?format=json&q=' . urlencode($q) . '&limit=5&countrycodes=id';

// Nominatim requires a valid HTTP User-Agent.
$options = [
    'http' => [
        'method' => 'GET',
        'header' => "User-Agent: ELINAPKLTracker/1.0 (admin_elina@localhost)\r\n"
    ],
    'ssl' => [
        'verify_peer' => false,
        'verify_peer_name' => false,
    ]
];
$context = stream_context_create($options);
$response = @file_get_contents($url, false, $context);

if ($response === false) {
    http_response_code(500);
    echo json_encode(['error' => 'Failed to fetch from OpenStreetMap Nominatim API']);
} else {
    echo $response;
}
