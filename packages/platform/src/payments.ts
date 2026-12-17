/**
 * How deposits arrive. Crypto is only credited once the network has confirmed it enough times
 * (each chain has its own count); a card once the bank has approved it. Until then a deposit is
 * pending and the balance doesn't move.
 */
export type Network = { id: string; name: string; min: string; conf: number; tag?: boolean };

export const COIN_NAME: Record<string, string> = { USDT: 'Tether', USDC: 'USD Coin', BTC: 'Bitcoin', ETH: 'Ethereum', LTC: 'Litecoin', SOL: 'Solana', DOGE: 'Dogecoin', BCH: 'Bitcoin Cash', XRP: 'XRP', TRX: 'TRON' };

export const NETWORKS: Record<string, Network[]> = {
  USDT: [
    { id: 'ETH', name: 'Ethereum (ERC20)', min: '10 USDT', conf: 12 },
    { id: 'TRX', name: 'Tron (TRC20)', min: '5 USDT', conf: 20 },
    { id: 'BSC', name: 'BNB Smart Chain (BEP20)', min: '5 USDT', conf: 15 },
    { id: 'SOL', name: 'Solana', min: '5 USDT', conf: 1 },
  ],
  USDC: [
    { id: 'ETH', name: 'Ethereum (ERC20)', min: '10 USDC', conf: 12 },
    { id: 'SOL', name: 'Solana', min: '5 USDC', conf: 1 },
    { id: 'BSC', name: 'BNB Smart Chain (BEP20)', min: '5 USDC', conf: 15 },
  ],
  BTC: [{ id: 'BTC', name: 'Bitcoin', min: '0.0001 BTC', conf: 1 }],
  ETH: [
    { id: 'ETH', name: 'Ethereum (ERC20)', min: '0.005 ETH', conf: 12 },
    { id: 'BASE', name: 'Base', min: '0.002 ETH', conf: 10 },
  ],
  LTC: [{ id: 'LTC', name: 'Litecoin', min: '0.01 LTC', conf: 3 }],
  SOL: [{ id: 'SOL', name: 'Solana', min: '0.05 SOL', conf: 1 }],
  DOGE: [{ id: 'DOGE', name: 'Dogecoin', min: '20 DOGE', conf: 6 }],
  BCH: [{ id: 'BCH', name: 'Bitcoin Cash', min: '0.005 BCH', conf: 3 }],
  XRP: [{ id: 'XRP', name: 'XRP Ledger', min: '5 XRP', conf: 1, tag: true }],
  TRX: [{ id: 'TRX', name: 'Tron (TRC20)', min: '20 TRX', conf: 20 }],
};

export const network = (coin: string, net: string) => NETWORKS[coin]?.find((n) => n.id === net);

/**
 * Test deposits (no cashier connected) play the real flow out on a timer, so the whole thing can be tried:
 * a card is approved by the bank after a few seconds; crypto gets its confirmations one by one,
 * the whole run taking about 20 seconds (a chain needing one confirmation takes about 8).
 */
export function testStepMs(method: 'crypto' | 'card', needed: number) {
  if (method === 'card') return 6_000;
  return Math.round(Math.min(8_000, Math.max(1_000, 20_000 / Math.max(1, needed))));
}
