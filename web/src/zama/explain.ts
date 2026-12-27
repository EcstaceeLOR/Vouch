const MESSAGES: Record<string, string> = {
  SIGNING_REJECTED: 'You cancelled the request in your wallet. Try again when you’re ready.',
  NOT_ENTITLED: 'This wallet isn’t allowed to read that amount.',
  RPC_RATE_LIMITED: 'The network is busy. Wait a few seconds and try again.',
  CHAIN_MISMATCH: 'Your wallet is on a different network. Switch to BSC testnet and try again.',
  WALLET_ACCOUNT_CHANGED: 'You switched accounts during the request. Try again with this account.',
  RELAYER_REQUEST_FAILED: 'Zama’s encryption service didn’t respond. Wait a moment and try again.',
};

/** Turns wallet and SDK errors into something a person can act on. */
export function explain(error: unknown): string {
  for (let e = error, depth = 0; e && typeof e === 'object' && depth < 6; e = (e as { cause?: unknown }).cause, depth++) {
    const code = (e as { code?: unknown }).code;
    if (code === 4001) return MESSAGES.SIGNING_REJECTED!;
    if (code === -32002) return 'Your wallet already has a request open. Open the wallet to finish it.';
    if (typeof code === 'string' && MESSAGES[code]) return MESSAGES[code];
  }
  console.error(error);
  return 'Something went wrong. Check your connection and try again.';
}
