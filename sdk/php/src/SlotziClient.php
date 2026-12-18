<?php
/**
 * Slotzi operator SDK for PHP 7.4+ (needs the curl and json extensions).
 *
 *   $slotzi = new \Slotzi\SlotziClient('https://rgs.slotzi.io', 'your-operator-id', getenv('SLOTZI_SECRET'));
 *   $s = $slotzi->createSession(['playerId' => '88123', 'gameId' => 'thunder-wheel', 'currency' => 'USDT']);
 *   header('Location: ' . $s['launchUrl']);
 *
 * Money is always integer micros: 1000000 = 1.00 of the currency (see Slotzi::toMicros).
 */

namespace Slotzi;

/** An error answered by the RGS; getCodeName() is the documented code (INSUFFICIENT_FUNDS, BAD_SIGNATURE…). */
class SlotziError extends \RuntimeException
{
    private string $codeName;
    private int $status;

    public function __construct(string $codeName, string $message, int $status)
    {
        parent::__construct($message, $status);
        $this->codeName = $codeName;
        $this->status = $status;
    }

    public function getCodeName(): string { return $this->codeName; }
    public function getStatus(): int { return $this->status; }
}

final class Slotzi
{
    public static function toMicros(float $amount): int { return (int) round($amount * 1000000); }
    public static function fromMicros(int $micros): float { return $micros / 1000000; }

    /** hex(HMAC_SHA256(secret, message)) */
    public static function hmac(string $secret, string $message): string { return hash_hmac('sha256', $message, $secret); }

    /**
     * Check a request Slotzi sent you (a webhook or a seamless-wallet call) and return its decoded body.
     * Pass the RAW body (file_get_contents('php://input')) and the request headers.
     * Throws SlotziError if the signature is wrong or the timestamp is stale.
     *
     * @param array<string,string> $headers e.g. getallheaders()
     */
    public static function verifySignature(string $secret, array $headers, string $rawBody, int $toleranceMs = 300000): array
    {
        $h = array_change_key_case($headers, CASE_LOWER);
        $ts = (string) ($h['x-timestamp'] ?? '');
        $sig = (string) ($h['x-signature'] ?? '');
        if ($ts === '' || $sig === '') throw new SlotziError('BAD_SIGNATURE', 'missing X-Timestamp or X-Signature', 401);
        if (abs((int) floor(microtime(true) * 1000) - (int) $ts) > $toleranceMs) throw new SlotziError('BAD_SIGNATURE', 'stale timestamp', 401);
        if (!hash_equals(self::hmac($secret, $ts . '.' . $rawBody), $sig)) throw new SlotziError('BAD_SIGNATURE', 'signature does not match', 401);
        $data = json_decode($rawBody, true);
        if (!is_array($data)) throw new SlotziError('BAD_REQUEST', 'body is not JSON', 400);
        return $data;
    }

    /** A webhook delivery: ['id' => 'wh_…', 'event' => 'round.settled', 'createdAt' => …, 'data' => [...]]. Use id to skip repeats. */
    public static function verifyWebhook(string $secret, array $headers, string $rawBody, int $toleranceMs = 300000): array
    {
        return self::verifySignature($secret, $headers, $rawBody, $toleranceMs);
    }

    /** A seamless-wallet call. Answer ['balance' => micros] or ['error' => 'INSUFFICIENT_FUNDS']. */
    public static function verifyWalletRequest(string $secret, array $headers, string $rawBody, int $toleranceMs = 300000): array
    {
        return self::verifySignature($secret, $headers, $rawBody, $toleranceMs);
    }
}

class SlotziClient
{
    private string $base;
    private string $operatorId;
    private string $secret;
    private int $timeout;

    public function __construct(string $baseUrl, string $operatorId, string $secret, int $timeoutSeconds = 15)
    {
        if ($baseUrl === '' || $operatorId === '' || $secret === '') throw new \InvalidArgumentException('SlotziClient needs baseUrl, operatorId and secret');
        $this->base = rtrim($baseUrl, '/');
        $this->operatorId = $operatorId;
        $this->secret = $secret;
        $this->timeout = $timeoutSeconds;
    }

    /**
     * Any signed call. GET/DELETE sign the path and query; POST/PUT sign the JSON body.
     * @param array<string,mixed> $query
     * @param array<string,mixed>|null $body
     */
    public function request(string $method, string $path, array $query = [], ?array $body = null): array
    {
        $query = array_filter($query, fn ($v) => $v !== null && $v !== '');
        $target = $path . ($query ? '?' . http_build_query($query, '', '&', PHP_QUERY_RFC3986) : '');
        $bodyless = $method === 'GET' || $method === 'DELETE';
        $payload = $bodyless ? $target : json_encode($body === null || $body === [] ? new \stdClass() : $body, JSON_UNESCAPED_SLASHES);
        $ts = (string) (int) floor(microtime(true) * 1000);
        $ch = curl_init($this->base . $target);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $this->timeout,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'X-Operator-Id: ' . $this->operatorId,
                'X-Timestamp: ' . $ts,
                'X-Signature: ' . Slotzi::hmac($this->secret, $ts . '.' . $payload),
            ],
        ]);
        if (!$bodyless) curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
        $raw = curl_exec($ch);
        if ($raw === false) {
            $err = curl_error($ch);
            curl_close($ch);
            throw new SlotziError('NETWORK', $err, 0);
        }
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        $out = json_decode((string) $raw, true);
        if (!is_array($out)) $out = [];
        if ($status >= 400 || isset($out['error'])) throw new SlotziError((string) ($out['error'] ?? 'HTTP_' . $status), (string) ($out['message'] ?? $out['error'] ?? 'request failed'), $status);
        return $out;
    }

    // ------------------------------------------------------------ sessions and games

    /** ['playerId', 'gameId', 'currency', 'mode' => 'real'|'fun', 'lobbyUrl', 'country'] → ['sessionId', 'launchUrl', 'expiresAt'] */
    public function createSession(array $input): array { return $this->request('POST', '/v1/sessions', [], $input); }
    public function listGames(): array { return $this->request('GET', '/v1/games')['games']; }

    // ------------------------------------------------------------ PAR sheets

    /** ['generatedAt', 'games' => [[id, name, modes => [[mode, declaredRtp, rtp, hitRate, volatility, simulated, pass]]]]] */
    public function listPar(): array { return $this->request('GET', '/v1/par'); }

    /** one game's full PAR sheet, mode by mode */
    public function getPar(string $gameId): array { return $this->request('GET', '/v1/games/' . rawurlencode($gameId) . '/par')['par']; }

    // ------------------------------------------------------------ rounds

    /** ['round', 'replayUrl', 'verify'] */
    public function getRound(string $roundId): array { return $this->request('GET', '/v1/rounds/' . rawurlencode($roundId)); }
    public function playerRounds(string $playerId, int $limit = 50): array { return $this->request('GET', '/v1/players/' . rawurlencode($playerId) . '/rounds', ['limit' => $limit])['rounds']; }

    // ------------------------------------------------------------ reports and settlements

    public function dailyReport(string $from, string $to): array { return $this->request('GET', '/v1/reports/daily', ['from' => $from, 'to' => $to])['rows']; }

    /** ['settlements' => [...], 'next' => cursor, 'more' => bool]: store next and call again */
    public function settlementsSince(int $after = 0, int $limit = 500): array { return $this->request('GET', '/v1/settlements', ['after' => $after, 'limit' => $limit]); }

    /** every transaction of a UTC day (all pages) */
    public function transactionsForDay(string $day): array
    {
        $all = [];
        $offset = 0;
        while ($offset !== null) {
            $page = $this->request('GET', '/v1/transactions', ['day' => $day, 'offset' => $offset, 'limit' => 5000]);
            $all = array_merge($all, $page['transactions']);
            $offset = $page['next'];
        }
        return $all;
    }

    // ------------------------------------------------------------ reconciliation

    /** @param array<int,array{txId:string,type?:string,amount:int,currency?:string}> $transactions */
    public function sendReconciliation(string $day, array $transactions): array { return $this->request('POST', '/v1/reconciliation', [], ['day' => $day, 'transactions' => $transactions]); }
    public function getReconciliation(string $day): array { return $this->request('GET', '/v1/reconciliation', ['day' => $day]); }

    // ------------------------------------------------------------ free spins

    /** ['playerId', 'campaignId', 'gameIds' => [], 'currency', 'bet' (micros), 'count', 'expiresInDays', 'externalRef'] */
    public function grantFreeRounds(array $input): array { return $this->request('POST', '/v1/freerounds', [], $input)['grant']; }
    public function listFreeRounds(array $filter = []): array { return $this->request('GET', '/v1/freerounds', $filter)['grants']; }
    public function cancelFreeRounds(string $grantId): array { return $this->request('DELETE', '/v1/freerounds/' . rawurlencode($grantId))['grant']; }

    // booster packs: charge the player in your wallet before opening; credit the sell-back amount yourself
    public function listPacks(string $currency): array { return $this->request('GET', '/v1/packs', ['currency' => $currency])['packs']; }
    public function openPack(string $packId, string $playerId, string $currency, int $qty = 1): array { return $this->request('POST', '/v1/packs/' . rawurlencode($packId) . '/open', [], ['playerId' => $playerId, 'currency' => $currency, 'qty' => $qty])['opens']; }
    public function redeemPackPrize(string $openId, string $playerId): array { return $this->request('POST', '/v1/packs/prizes/' . rawurlencode($openId) . '/redeem', [], ['playerId' => $playerId]); }
    public function sellPackPrize(string $openId, string $playerId): int { return (int) $this->request('POST', '/v1/packs/prizes/' . rawurlencode($openId) . '/sell', [], ['playerId' => $playerId])['amount']; }

    // ------------------------------------------------------------ webhooks

    public function getWebhook(): ?array { return $this->request('GET', '/v1/webhook')['webhook']; }
    /** @param string[] $events event names, or ['*'] */
    public function setWebhook(string $url, array $events = ['*']): ?array { return $this->request('PUT', '/v1/webhook', [], ['url' => $url, 'events' => $events])['webhook']; }
    public function testWebhook(): array { return $this->request('POST', '/v1/webhook/test', [], [])['delivery']; }
    public function webhookDeliveries(int $limit = 100): array { return $this->request('GET', '/v1/webhook/deliveries', ['limit' => $limit])['deliveries']; }
    public function resendDelivery(string $deliveryId): array { return $this->request('POST', '/v1/webhook/deliveries/' . rawurlencode($deliveryId) . '/resend', [], [])['delivery']; }
}
