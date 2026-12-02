<?php
// sync.php – jedno společné úložiště stavu (body, coiny, hvězdičky) pro všechna zařízení
date_default_timezone_set('Europe/Prague');
$dir = __DIR__ . '/sync_data';
if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
$ht = $dir . '/.htaccess';
if (!file_exists($ht)) {
    @file_put_contents($ht,
        "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n" .
        "<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
}
$file = $dir . '/state.json';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $state = null;
    if (is_readable($file)) { $state = json_decode(file_get_contents($file), true); }
    echo json_encode(['today' => date('Y-n-j'), 'state' => $state], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input', false, null, 0, 100001);
    if (strlen($raw) > 100000) { http_response_code(413); echo '{"error":"too big"}'; exit; }
    $j = json_decode($raw, true);
    if (!is_array($j) || !isset($j['hist']) || !is_array($j['hist'])) {
        http_response_code(400); echo '{"error":"bad"}'; exit;
    }
    $clean = [
        'hist'   => $j['hist'],
        'adj'    => isset($j['adj']) && is_array($j['adj']) ? $j['adj'] : ['coins' => 0, 'stars' => 0],
        'played' => isset($j['played']) && is_array($j['played']) ? $j['played'] : null,
    ];
    file_put_contents($file, json_encode($clean, JSON_UNESCAPED_UNICODE), LOCK_EX);
    echo '{"ok":true}';
    exit;
}

http_response_code(405);
echo '{"error":"method"}';
