import { parseAbi } from 'viem';

/** The parts of contracts/contracts/Vouch.sol that the app uses. Encrypted values travel as 32-byte handles. */
export const vouchAbi = parseAbi([
  'struct Payment { address payer; address payee; uint64 at; uint8 hops; bytes32 amount; bytes32 ok; }',
  'function vouch(address friend, bytes32 encryptedLimit, bytes proof)',
  'function pay(address[] route, bytes32 encryptedAmount, bytes proof) returns (uint256 id)',
  'function forgive(address debtor, bytes32 encryptedAmount, bytes proof)',
  'function limitOf(address voucher, address friend) view returns (bytes32)',
  'function debtOf(address debtor, address creditor) view returns (bytes32)',
  'function getPayment(uint256 id) view returns (Payment)',
  'function paymentCount() view returns (uint256)',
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
