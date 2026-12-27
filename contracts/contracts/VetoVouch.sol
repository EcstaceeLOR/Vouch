// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @dev The only two calls VetoVouch needs from an ERC-7984 confidential token.
interface IConfidentialToken {
    function confidentialTransfer(address to, euint64 amount) external returns (euint64);
}

/// @title VetoVouch
/// @notice A credit network with hidden limits. People vouch for people they know, up to an
///         encrypted amount. A payment can then travel through a chain of those relationships.
///
/// Vocabulary
///   limit[voucher][friend]  the most `voucher` is willing to be owed by `friend`
///   owes[debtor][creditor]  what `debtor` currently owes `creditor`
///
/// What is public: addresses, who has vouched for whom, routes, and timing.
/// What is encrypted: limits, debts, payment amounts, and whether a payment went through.
contract VetoVouch is ZamaBscConfig {
    struct Payment {
        address payer;
        address payee;
        uint64 at;
        uint8 hops;
        euint64 amount; // what actually moved: zero if the payment was declined
        ebool ok;
    }

    struct Window {
        uint64 startedAt;
        uint32 used;
    }

    /// @notice Longest chain of relationships a payment can use.
    uint256 public constant MAX_HOPS = 4;

    /// @notice Limits and payments are capped at 2^60 units so encrypted sums can never wrap.
    uint64 public constant MAX_AMOUNT = uint64(1) << 60;

    /// @notice Length of the window used to slow down guessing of hidden limits.
    uint64 public constant ATTEMPT_WINDOW = 1 days;

    /// @notice Payment attempts each payer may make per window.
    uint32 public immutable maxAttempts;

    /// @notice Confidential stablecoin used to settle debts.
    IConfidentialToken public immutable token;

    mapping(address voucher => mapping(address friend => euint64)) private _limit;
    mapping(address debtor => mapping(address creditor => euint64)) private _owes;
    mapping(address voucher => mapping(address friend => bool)) public hasVouched;
    mapping(address voucher => address[]) private _vouchedFor;
    mapping(address friend => address[]) private _vouchedBy;
    mapping(address payer => Window) private _attempts;
    Payment[] private _payments;

    /// @dev Raising, lowering and vetoing all emit this same event, so they look identical.
    event Vouched(address indexed voucher, address indexed friend);
    event PaymentSent(uint256 indexed id, address indexed payer, address indexed payee, address[] route);
    event Settled(address indexed debtor, address indexed creditor);
    event Forgiven(address indexed creditor, address indexed debtor);

    error InvalidFriend();
    error InvalidRoute();
    error NotConnected(address from, address to);
    error TooManyAttempts(uint256 retryAt);
    error OnlyToken();
    error InvalidToken();

    constructor(address token_, uint32 maxAttempts_) {
        if (token_ == address(0)) revert InvalidToken();
        token = IConfidentialToken(token_);
        maxAttempts = maxAttempts_;
    }

    // ---------------------------------------------------------------- vouching

    /// @notice Set how much you are willing to be owed by `friend`. An encrypted zero is a veto:
    ///         no new credit, and nobody watching can tell it apart from a raise.
    ///         Existing debt is not erased by a veto.
    function vouch(address friend, externalEuint64 encryptedLimit, bytes calldata proof) external {
        if (friend == address(0) || friend == msg.sender) revert InvalidFriend();
        if (!hasVouched[msg.sender][friend] && !hasVouched[friend][msg.sender]) {
            _storeDebt(msg.sender, friend, _uniqueZero());
            _storeDebt(friend, msg.sender, _uniqueZero());
        }

        euint64 newLimit = FHE.min(FHE.fromExternal(encryptedLimit, proof), MAX_AMOUNT);
        _limit[msg.sender][friend] = newLimit;
        FHE.allowThis(newLimit);
        FHE.allow(newLimit, msg.sender);

        if (!hasVouched[msg.sender][friend]) {
            hasVouched[msg.sender][friend] = true;
            _vouchedFor[msg.sender].push(friend);
            _vouchedBy[friend].push(msg.sender);
        }
        emit Vouched(msg.sender, friend);
    }

    // ------------------------------------------------------------------ paying

    /// @notice Pay the last address in `route` through everyone before it.
    /// @dev Every hop is checked against state before anything is written, so a payment moves
    ///      along the whole route or not at all. The transaction succeeds either way; only the
    ///      payer and the payee can decrypt the outcome.
    function pay(
        address[] calldata route,
        externalEuint64 encryptedAmount,
        bytes calldata proof
    ) external returns (uint256 id) {
        _checkRoute(route);
        _countAttempt();

        euint64 amount = FHE.fromExternal(encryptedAmount, proof);
        ebool ok = FHE.le(amount, MAX_AMOUNT);

        address from = msg.sender;
        for (uint256 i = 0; i < route.length; i++) {
            address to = route[i];
            // `to` accepts new debt from `from` up to its limit, plus whatever it already owes back.
            euint64 room = FHE.add(_limit[to][from], _owes[to][from]);
            euint64 needed = FHE.add(_owes[from][to], amount);
            ok = FHE.and(ok, FHE.le(needed, room));
            from = to;
        }

        euint64 moved = FHE.select(ok, amount, FHE.asEuint64(0));

        from = msg.sender;
        for (uint256 i = 0; i < route.length; i++) {
            _addDebt(from, route[i], moved);
            from = route[i];
        }

        address payee = route[route.length - 1];
        FHE.allowThis(moved);
        FHE.allow(moved, msg.sender);
        FHE.allow(moved, payee);
        FHE.allowThis(ok);
        FHE.allow(ok, msg.sender);
        FHE.allow(ok, payee);

        id = _payments.length;
        _payments.push(Payment(msg.sender, payee, uint64(block.timestamp), uint8(route.length), moved, ok));
        emit PaymentSent(id, msg.sender, payee, route);
    }

    // ---------------------------------------------------------------- settling

    /// @notice Settle by calling `confidentialTransferAndCall` on the token with this contract as
    ///         the recipient and `abi.encode(creditor)` as the data. The creditor is paid
    ///         up to the debt, and anything extra goes straight back to the sender.
    function onConfidentialTransferReceived(
        address /* operator */,
        address from,
        euint64 amount,
        bytes calldata data
    ) external returns (ebool accepted) {
        if (msg.sender != address(token)) revert OnlyToken();
        address creditor = abi.decode(data, (address));
        _requireConnected(from, creditor);

        euint64 applied = _reduceDebt(from, creditor, amount);
        euint64 extra = FHE.sub(amount, applied);

        FHE.allowTransient(applied, address(token));
        token.confidentialTransfer(creditor, applied);
        FHE.allowTransient(extra, address(token));
        token.confidentialTransfer(from, extra);

        accepted = FHE.asEbool(true);
        FHE.allowTransient(accepted, msg.sender);
        emit Settled(from, creditor);
    }

    /// @notice Reduce what `debtor` owes you, for example after being paid in cash.
    function forgive(address debtor, externalEuint64 encryptedAmount, bytes calldata proof) external {
        _requireConnected(debtor, msg.sender);
        _reduceDebt(debtor, msg.sender, FHE.fromExternal(encryptedAmount, proof));
        emit Forgiven(msg.sender, debtor);
    }

    // ------------------------------------------------------------------- views

    /// @notice Encrypted limit. Only the voucher can decrypt it, not even the friend.
    function limitOf(address voucher, address friend) external view returns (euint64) {
        return _limit[voucher][friend];
    }

    /// @notice Encrypted debt. Only the debtor and the creditor can decrypt it.
    function debtOf(address debtor, address creditor) external view returns (euint64) {
        return _owes[debtor][creditor];
    }

    /// @notice Encrypted amount and outcome. Only the payer and the payee can decrypt them.
    function getPayment(uint256 id) external view returns (Payment memory) {
        return _payments[id];
    }

    function paymentCount() external view returns (uint256) {
        return _payments.length;
    }

    function vouchedFor(address voucher) external view returns (address[] memory) {
        return _vouchedFor[voucher];
    }

    function vouchedBy(address friend) external view returns (address[] memory) {
        return _vouchedBy[friend];
    }

    function attemptsLeft(address payer) external view returns (uint256) {
        Window memory w = _attempts[payer];
        if (block.timestamp >= w.startedAt + ATTEMPT_WINDOW) return maxAttempts;
        return maxAttempts - w.used;
    }

    // --------------------------------------------------------------- internals

    /// @dev Pays down what `to` owes `from` first, then records the rest as new debt.
    function _addDebt(address from, address to, euint64 amount) private {
        euint64 offset = FHE.min(amount, _owes[to][from]);
        _storeDebt(to, from, FHE.sub(_owes[to][from], offset));
        _storeDebt(from, to, FHE.add(_owes[from][to], FHE.sub(amount, offset)));
    }

    function _reduceDebt(address debtor, address creditor, euint64 amount) private returns (euint64 applied) {
        applied = FHE.min(amount, _owes[debtor][creditor]);
        _storeDebt(debtor, creditor, FHE.sub(_owes[debtor][creditor], applied));
    }

    /// @dev A ciphertext handle is derived from the operation and its inputs, and permissions attach
    ///      to the handle. If every debt started from the same zero, the first payment through a
    ///      route would give each hop the same handle, so people on one hop could decrypt another.
    ///      Starting each debt from its own random-derived zero keeps all later handles distinct.
    function _uniqueZero() private returns (euint64) {
        euint64 r = FHE.randEuint64();
        return FHE.sub(r, r);
    }

    function _storeDebt(address debtor, address creditor, euint64 value) private {
        _owes[debtor][creditor] = value;
        FHE.allowThis(value);
        FHE.allow(value, debtor);
        FHE.allow(value, creditor);
    }

    /// @dev Nobody may appear twice. A repeated hop would be checked against the same room twice
    ///      and could push a debt past its limit.
    function _checkRoute(address[] calldata route) private view {
        uint256 n = route.length;
        if (n == 0 || n > MAX_HOPS) revert InvalidRoute();
        address from = msg.sender;
        for (uint256 i = 0; i < n; i++) {
            address to = route[i];
            if (to == address(0) || to == msg.sender) revert InvalidRoute();
            for (uint256 j = 0; j < i; j++) {
                if (route[j] == to) revert InvalidRoute();
            }
            _requireConnected(from, to);
            from = to;
        }
    }

    function _requireConnected(address a, address b) private view {
        if (!hasVouched[a][b] && !hasVouched[b][a]) revert NotConnected(a, b);
    }

    function _countAttempt() private {
        Window storage w = _attempts[msg.sender];
        if (block.timestamp >= w.startedAt + ATTEMPT_WINDOW) {
            w.startedAt = uint64(block.timestamp);
            w.used = 0;
        }
        if (w.used >= maxAttempts) revert TooManyAttempts(w.startedAt + ATTEMPT_WINDOW);
        w.used++;
    }
}
