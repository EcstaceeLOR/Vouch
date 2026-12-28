import { isAddress, type Address } from 'viem';

/** Zama's official test token on BSC testnet: confidential USDC, used to settle debts. */
export const CUSDC: Address = '0xbD875FBC6048461f703691793049Da082CeF9e78';

/** The plain test USDC behind it. Anyone can mint some. */
export const USDC: Address = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC';

const configured: string | undefined = import.meta.env.VITE_VOUCH_ADDRESS;

/** The live contract, unless another address is set in the environment. */
export const VOUCH: Address =
  configured && isAddress(configured) ? configured : '0x8b4c428F742301c731155fa7f14a39fCa96C70ff';

const configuredReminders: string | undefined = import.meta.env.VITE_REMINDERS_ADDRESS;

/** Works next to Vouch: the dates people would like to be paid by, and their reminders. */
export const REMINDERS: Address =
  configuredReminders && isAddress(configuredReminders) ? configuredReminders : '0xb4c857353387560DbE5e63ad45fb507F931973DE';

export const RPC_URL: string = import.meta.env.VITE_BSC_TESTNET_RPC_URL || 'https://bsc-testnet.bnbchain.org';

/** Used when the first one doesn't answer. */
export const BACKUP_RPC_URL = 'https://bsc-testnet-rpc.publicnode.com';

export const EXPLORER = 'https://testnet.bscscan.com';
