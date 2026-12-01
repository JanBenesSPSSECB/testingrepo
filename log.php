<?php
// log.php – záznam a výpis návštěv pro eliskovifor.fun
// 1) ZMĚŇ heslo níže na vlastní dlouhé heslo
const SECRET = 'ZMEN_MNE_NA_DLOUHE_HESLO';

$dir = __DIR__ . '/log_data';
if (!is_dir($dir)) { @mkdir($dir, 0755, true); }
$ht = $dir . '/.htaccess';
if (!file_exists($ht)) {
    @file_put_contents($ht,
        "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n" .
        "<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
}
$file = $dir . '/visits.jsonl';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $row = [
        'ts' => (int)(microtime(true) * 1000),
        'ip' => $_SERVER['REMOTE_ADDR'] ?? 'neznámá',
        'ua' => substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 200),
    ];
    @file_put_contents($file, json_encode($row, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
    echo '{"ok":true}';
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $key = $_GET['key'] ?? '';
    if (!hash_equals(SECRET, (string)$key)) {
        http_response_code(403);
        echo '{"error":"forbidden"}';
        exit;
    }
    $agg = [];
    if (is_readable($file)) {
        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $r = json_decode($line, true);
            if (!$r || !isset($r['ip'])) continue;
            $ip = $r['ip'];
            if (!isset($agg[$ip])) $agg[$ip] = ['ip' => $ip, 'count' => 0, 'last' => 0];
            $agg[$ip]['count']++;
            $agg[$ip]['last'] = max($agg[$ip]['last'], (int)$r['ts']);
        }
    }
    echo json_encode(array_values($agg), JSON_UNESCAPED_UNICODE);
    exit;
}

http_response_code(405);
echo '{"error":"method"}';
