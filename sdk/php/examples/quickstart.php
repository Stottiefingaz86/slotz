<?php
// php examples/quickstart.php   (set SLOTZI_URL, SLOTZI_OPERATOR, SLOTZI_SECRET)
require __DIR__ . '/../src/SlotziClient.php';

use Slotzi\{SlotziClient, Slotzi, SlotziError};

$slotzi = new SlotziClient(getenv('SLOTZI_URL'), getenv('SLOTZI_OPERATOR'), getenv('SLOTZI_SECRET'));

// 1. what can I offer?
foreach ($slotzi->listGames() as $g) echo "{$g['id']}  {$g['name']}  RTP " . ($g['rtp'] * 100) . "%\n";

// 2. launch a game for a player (open launchUrl in an iframe or a new tab)
$s = $slotzi->createSession(['playerId' => '88123', 'gameId' => 'thunder-wheel', 'currency' => 'USDT', 'lobbyUrl' => 'https://casino.example/lobby']);
echo "play: {$s['launchUrl']}\n";

// 3. give 20 free spins at $1 (safe to retry thanks to externalRef)
$grant = $slotzi->grantFreeRounds(['playerId' => '88123', 'campaignId' => 'welcome-dec', 'gameIds' => ['thunder-wheel'], 'currency' => 'USDT',
    'bet' => Slotzi::toMicros(1), 'count' => 20, 'expiresInDays' => 7, 'externalRef' => 'crm-55120']);
echo "free spins: {$grant['id']} ({$grant['total']} spins)\n";

// 4. follow every bet, win and refund as it happens: keep $cursor in your database
$cursor = 0;
do {
    $page = $slotzi->settlementsSince($cursor);
    foreach ($page['settlements'] as $st) echo "{$st['type']} {$st['amount']} {$st['currency']} for {$st['playerId']}\n";
    $cursor = $page['next'];
} while ($page['more']);

// errors carry the RGS code
try {
    $slotzi->getRound('rnd_does_not_exist');
} catch (SlotziError $e) {
    echo "error {$e->getCodeName()}: {$e->getMessage()}\n";
}
