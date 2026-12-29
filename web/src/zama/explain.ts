const MESSAGES: Record<string, string> = {
  NO_FEE_MONEY: 'This wallet has no test BNB for the network fee. Get some from a BSC testnet faucet, then try again.',
  NOT_ENOUGH_USDC: 'You don’t have enough confidential USDC. Add more on the Wallet page, or send a smaller amount.',
  NOT_A_PERSON: 'That address belongs to a contract, not to a person. Nothing was sent.',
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
  TooSoon: 'You reminded them less than a day ago. Wait until tomorrow to send another.',
  NeverVouched: 'You can only ask someone you’ve vouched for.',
  DateChanged: 'The date changed while this was open, so nothing was agreed. Close this and check the new date.',
  NotAgreed: 'This agreement has ended, so nothing was collected. They can agree again on their side.',
  HttpRequestError: 'The network didn’t answer. Check your internet connection and try again.',
  TimeoutError: 'The network took too long to answer. Check your internet connection and try again.',
  ChainMismatchError: 'Your wallet is on a different network. Switch to BSC testnet and try again.',
  WaitForTransactionReceiptTimeoutError: 'This was sent, but the network is slow to confirm it. Check Activity before you try again.',
  InsufficientFundsError: 'This wallet doesn’t have enough test BNB for the network fee. Get some from a BSC testnet faucet, then try again.',
};

/** Wallets answer with these numbers. */
const WALLET: Record<number, string> = {
  4001: MESSAGES.SIGNING_REJECTED!,
  4100: 'Your wallet hasn’t given Vouch access to this account. Disconnect on the Wallet page, then connect again and choose this account.',
  4900: 'Your wallet lost its connection to the network. Open your wallet, check that it’s working, and try again.',
  4901: 'Your wallet lost its connection to the network. Open your wallet, check that it’s working, and try again.',
  [-32002]: 'Your wallet already has a request open. Open the wallet to finish it.',
  [-32003]: 'The network turned this away before it was sent, so nothing changed. Wait a moment and try again.',
  [-32603]: 'Your wallet couldn’t send this. Open your wallet, check that it’s working, and try again.',
};

/** Only used when nothing underneath gives a better reason. */
const NOT_ENCRYPTED = 'The amount couldn’t be encrypted on this device. Nothing was sent. Close other tabs to free up memory, then try again.';
const LAST_RESORT: Record<string, string> = {
  ENCRYPTION_FAILED: NOT_ENCRYPTED,
  ENCRYPT_OFFLOAD_UNAVAILABLE: NOT_ENCRYPTED,
  DECRYPTION_FAILED: 'Zama’s service couldn’t open your numbers just now. Wait a moment and try again.',
  SIGNING_FAILED: 'Your wallet couldn’t sign the request. Open your wallet, then try again.',
};

const UNKNOWN = 'Something went wrong. Try again. If it keeps happening, copy the details and report it.';

interface Trouble {
  code?: unknown;
  name?: string;
  message?: string;
  shortMessage?: string;
  data?: { errorName?: string };
}

/** An error and everything that caused it, outermost first. */
function chain(error: unknown): Trouble[] {
  const all: Trouble[] = [];
  for (let e = error; e && typeof e === 'object' && all.length < 8; e = (e as { cause?: unknown }).cause) all.push(e as Trouble);
  return all;
}

function known({ code, name, message = '', data }: Trouble): string | undefined {
  const refusal = REFUSALS[data?.errorName ?? ''] ?? REFUSALS[name ?? ''];
  if (refusal) return refusal;
  // Wallets often wrap this in a number that only means something failed.
  if (/insufficient funds|exceeds the balance of the account/i.test(message)) return REFUSALS.InsufficientFundsError;
  if (typeof code === 'number' && WALLET[code]) return WALLET[code];
  if (typeof code === 'string' && MESSAGES[code]) return MESSAGES[code];
  if (/out of memory|could not allocate|memory access/i.test(message)) return 'This device ran out of memory. Close some tabs or apps, then try again.';
  if (name === 'TypeError' && /module/i.test(message)) return 'Part of Vouch didn’t load. Reload the page and try again.';
  if (name === 'TypeError' && /fetch|network/i.test(message)) return REFUSALS.HttpRequestError;
}

const details = new Map<string, string>();

/** What the browser reported behind a message, for a person to pass on. Amounts are never part of it. */
export const detailsOf = (text: string) => details.get(text);

/** Turns wallet and SDK errors into something a person can act on. */
export function explain(error: unknown): string {
  const causes = chain(error);
  const clear = causes.map(known).find(Boolean);
  if (clear === MESSAGES.SIGNING_REJECTED) return clear!;
  const text = clear ?? causes.map((c) => LAST_RESORT[String(c.code)]).find(Boolean) ?? UNKNOWN;
  console.error(error);
  if (causes.length && (!clear || Object.values(WALLET).includes(clear))) {
    details.set(text, causes.map((c) => [c.name, c.code, (c.shortMessage ?? c.message ?? '').split('\n')[0]!.slice(0, 200)].filter(Boolean).join(' ')).join(' < '));
  }
  return text;
}
