<?php
// Your webhook endpoint, e.g. https://casino.example/hooks/slotzi
require __DIR__ . '/../src/SlotziClient.php';

use Slotzi\{Slotzi, SlotziError};

try {
    $event = Slotzi::verifyWebhook(getenv('SLOTZI_SECRET'), getallheaders(), file_get_contents('php://input'));
} catch (SlotziError $e) {
    http_response_code(401);
    exit;
}

// $event['id'] is unique per delivery: skip it if you have processed it already
switch ($event['event']) {
    case 'round.settled':        /* $event['data']['win'], ['stake'], ['playerId'] … feed your dashboard */ break;
    case 'freerounds.used':      /* count the spin toward the player's bonus */ break;
    case 'freerounds.completed': /* apply your wagering rules to $event['data']['won'] */ break;
    case 'payment.review':       /* alert your payments team */ break;
}
http_response_code(200); // anything else is retried
