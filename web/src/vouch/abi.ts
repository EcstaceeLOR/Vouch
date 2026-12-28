import { parseAbi } from 'viem';

/** The parts of contracts/contracts/Vouch.sol that the app uses. Encrypted values travel as 32-byte handles. */
export const vouchAbi = parseAbi([
  'struct Entry { uint8 kind; uint64 at; address[] people; bytes32 amount; bytes32 ok; }',
  'function vouch(address friend, bytes32 encryptedLimit, bytes proof)',
  'function pay(address[] route, bytes32 encryptedAmount, bytes proof) returns (uint256 id)',
  'function forgive(address debtor, bytes32 encryptedAmount, bytes proof)',
  'function limitOf(address voucher, address friend) view returns (bytes32)',
  'function debtOf(address debtor, address creditor) view returns (bytes32)',
  'function getEntry(uint256 id) view returns (Entry)',
  'function entryCount() view returns (uint256)',
  'function getEntries(uint256 start, uint256 end) view returns (Entry[] entries)',
  'function historyLength(address person) view returns (uint256)',
  'function historyOf(address person, uint256 start, uint256 end) view returns (uint256[] ids, Entry[] entries)',
  'function vouchedFor(address voucher) view returns (address[])',
  'function vouchedBy(address friend) view returns (address[])',
  'function attemptsLeft(address payer) view returns (uint256)',
  'function maxAttempts() view returns (uint32)',
  'event PaymentSent(uint256 indexed id, address indexed payer, address indexed payee, address[] route)',
  'error InvalidFriend()',
  'error InvalidRoute()',
  'error NotConnected(address from, address to)',
  'error TooManyAttempts(uint256 retryAt)',
]);

/** The parts of contracts/contracts/Reminders.sol that the app uses. */
export const remindersAbi = parseAbi([
  'struct Ask { bytes32 payBy; uint64 dateSetAt; uint64 remindedAt; }',
  'function setDate(address debtor, bytes32 encryptedDay, bytes proof)',
  'function remind(address debtor)',
  'function between(address person, address[] others) view returns (Ask[] theyAsked, Ask[] personAsked)',
  'error NeverVouched(address creditor, address debtor)',
  'error TooSoon(uint256 retryAt)',
]);

/** Plain test USDC. */
export const usdcAbi = parseAbi([
  'function mint(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address owner) view returns (uint256)',
]);

/** Confidential USDC, following ERC-7984. */
export const cusdcAbi = parseAbi([
  'function wrap(address to, uint256 amount)',
  'function confidentialBalanceOf(address account) view returns (bytes32)',
  'function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes proof, bytes data) returns (bytes32)',
]);
