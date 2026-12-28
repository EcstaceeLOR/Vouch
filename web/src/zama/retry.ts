/** Retries while `wait` says the problem should pass by itself. */
export async function retry<T>(work: () => Promise<T>, attempts: number, pause: number, wait: (e: unknown) => boolean = () => true): Promise<T> {
  for (let left = attempts; ; left--) {
    try {
      return await work();
    } catch (e) {
      if (left <= 1 || !wait(e)) throw e;
      await new Promise((r) => setTimeout(r, pause));
    }
  }
}

const CONNECTION = new Set([
  'ENCRYPTION_FAILED', 'ENCRYPT_OFFLOAD_UNAVAILABLE', 'RELAYER_REQUEST_FAILED', 'RPC_RATE_LIMITED',
  'HttpRequestError', 'TimeoutError', 'TypeError', // Browsers report a failed download as a TypeError.
]);

/** Whether encrypting failed for a reason that another try can fix, rather than something the user must change. */
export function connectionTrouble(error: unknown): boolean {
  const { code, name } = (error ?? {}) as { code?: unknown; name?: string };
  return CONNECTION.has(String(code)) || CONNECTION.has(name ?? '');
}

/** Reasons to say no that stay the same however often you ask. */
const FINAL = new Set(['ContractFunctionRevertedError', 'ContractFunctionZeroDataError', 'InsufficientFundsError']);

/** Whether checking a transaction failed because of the network, rather than because the contract would refuse it. */
export function networkTrouble(error: unknown): boolean {
  for (let e = error as { name?: string; cause?: unknown } | undefined, depth = 0; e && depth < 8; e = e.cause as typeof e, depth++) {
    if (FINAL.has(e.name ?? '')) return false;
  }
  return true;
}
