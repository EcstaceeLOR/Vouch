const MESSAGES: Record<string, string> = {
  NO_FEE_MONEY: 'This wallet has no test BNB for the network fee. Get some from a BSC testnet faucet, then try again.',
  NOT_ENOUGH_USDC: 'You don’t have enough confidential USDC. Get more on your account page, or settle a smaller amount.',
  TRANSACTION_REVERTED: 'The network rejected the transaction, so nothing changed. Try again.',
  NO_CIPHERTEXT: 'Zama’s service hasn’t finished processing this yet. Wait a few seconds and try again.',
  SIGNING_REJECTED: 'You cancelled the request in your wallet. Try again when you’re ready.',
  NOT_ENTITLED: 'This wallet isn’t allowed to read that amount.',
  RPC_RATE_LIMITED: 'The network is busy. Wait a few seconds and try again.',
  CHAIN_MISMATCH: 'Your wallet is on a different network. Switch to BSC testnet and try again.',
  WALLET_ACCOUNT_CHANGED: 'You switched accounts during the request. Try again with this account.',
  RELAYER_REQUEST_FAILED: 'Zama’s encryption service didn’t respond. Wait a moment and try again.',
};

/** Problems recognised by name: reasons the contract can refuse, and network trouble. */
const REFUSALS: Record<string, string> = {
  InvalidFriend: 'You can’t vouch for yourself. Enter someone else’s address.',
  InvalidRoute: 'That route doesn’t work any more. Look for a route again.',
  NotConnected: 'Two people on this route aren’t connected. Look for a route again.',
  TooManyAttempts: 'You’ve used all your payment attempts for now. You get more within a day.',
  HttpRequestError: 'The network didn’t answer. Check your internet connection and try again.',
  TimeoutError: 'The network took too long to answer. Check your internet connection and try again.',
  InsufficientFundsError: 'This wallet doesn’t have enough test BNB for the network fee.',
};

/** Turns wallet and SDK errors into something a person can act on. */
export function explain(error: unknown): string {
  for (let e = error, depth = 0; e && typeof e === 'object' && depth < 6; e = (e as { cause?: unknown }).cause, depth++) {
    const { code, name, data } = e as { code?: unknown; name?: string; data?: { errorName?: string } };
    const refusal = REFUSALS[data?.errorName ?? ''] ?? REFUSALS[name ?? ''];
    if (refusal) return refusal;
    if (code === 4001) return MESSAGES.SIGNING_REJECTED!;
    if (code === -32002) return 'Your wallet already has a request open. Open the wallet to finish it.';
    if (typeof code === 'string' && MESSAGES[code]) return MESSAGES[code];
  }
  console.error(error);
  return 'Something went wrong. Check your connection and try again.';
}
