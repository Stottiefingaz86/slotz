<?php
// Seamless wallet: Slotzi calls POST {your walletUrl}/balance | /debit | /credit | /rollback, signed.
// Route all four here, e.g. https://casino.example/slotzi-wallet/debit → wallet.php?op=debit
require __DIR__ . '/../src/SlotziClient.php';

use Slotzi\{Slotzi, SlotziError};

header('Content-Type: application/json');
try {
    $r = Slotzi::verifyWalletRequest(getenv('SLOTZI_SECRET'), getallheaders(), file_get_contents('php://input'));
} catch (SlotziError $e) {
    http_response_code(401);
    echo json_encode(['error' => 'BAD_SIGNATURE']);
    exit;
}
$op = $_GET['op'] ?? basename(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

// Rules: amounts are micros; the same txId must never move money twice (store it with a unique index);
// a rollback of a bet you never saw just answers the balance.
switch ($op) {
    case 'balance':  $balance = wallet_balance($r['playerId'], $r['currency']); break;
    case 'debit':    $balance = wallet_debit($r['playerId'], $r['currency'], $r['amount'], $r['txId']); break;   // return null if funds are short
    case 'credit':   $balance = wallet_credit($r['playerId'], $r['currency'], $r['amount'], $r['txId'], $r['promo'] ?? null); break;
    case 'rollback': $balance = wallet_refund($r['playerId'], $r['currency'], $r['amount'], $r['txId'], $r['refTxId']); break;
    default: http_response_code(404); exit;
}
echo json_encode($balance === null ? ['error' => 'INSUFFICIENT_FUNDS'] : ['balance' => $balance]);
