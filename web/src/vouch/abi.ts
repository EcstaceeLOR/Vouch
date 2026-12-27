import { parseAbi } from 'viem';

/** The parts of contracts/contracts/Vouch.sol that the app uses. Encrypted values travel as 32-byte handles. */
export const vouchAbi = parseAbi([
  'struct Payment { address payer; address payee; uint64 at; uint8 hops; bytes32 amount; bytes32 ok; }',
  'function vouch(address friend, bytes32 encryptedLimit, bytes proof)',
  'function pay(address[] route, bytes32 encryptedAmount, bytes proof) returns (uint256 id)',
  'function limitOf(address voucher, address friend) view returns (bytes32)',
  'function debtOf(address debtor, address creditor) view returns (bytes32)',
  'function getPayment(uint256 id) view returns (Payment)',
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
