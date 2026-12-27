import { isAddress, type Address } from 'viem';

/** Zama's official test token on BSC testnet: confidential USDC, used to settle debts. */
export const CUSDC: Address = '0xbD875FBC6048461f703691793049Da082CeF9e78';

const configured: string | undefined = import.meta.env.VITE_VETOVOUCH_ADDRESS;

/** Null until the contract is deployed and its address is set in the environment. */
export const VETOVOUCH: Address | null = configured && isAddress(configured) ? configured : null;

export const RPC_URL: string = import.meta.env.VITE_BSC_TESTNET_RPC_URL || 'https://bsc-testnet.bnbchain.org';
