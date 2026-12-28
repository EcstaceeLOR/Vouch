// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @dev The parts of Vouch this contract reads.
interface IVouch {
    enum Kind {
        Payment,
        Settlement,
        Cash
    }

    struct Entry {
        Kind kind;
        uint64 at;
        address[] people;
        euint64 amount;
        ebool ok;
    }

    function token() external view returns (address);
    function hasVouched(address voucher, address friend) external view returns (bool);
    function entryCount() external view returns (uint256);
    function historyLength(address person) external view returns (uint256);
    function historyOf(
        address person,
        uint256 start,
        uint256 end
    ) external view returns (uint256[] memory ids, Entry[] memory entries);
}

/// @dev The parts of an ERC-7984 confidential token needed to collect with the holder's permission.
interface IOperatedToken {
    function isOperator(address holder, address operator) external view returns (bool);
    function confidentialTransferFromAndCall(
        address from,
        address to,
        euint64 amount,
        bytes calldata data
    ) external returns (euint64);
}

/// @title Repayments
/// @notice Dates to pay by, reminders, and repayment that someone agreed to in advance. It works next to Vouch.
///
/// Automatic repayment works like a direct debit. The debtor lets this contract move their confidential USDC, and agrees
/// with one creditor on a date and a most. After that date, that creditor can collect what they're owed. The debtor can
/// stop it at any time, and nothing is guaranteed: the money has to be there.
///
/// The money can only go to Vouch, which pays the creditor up to the debt and sends anything extra straight back.
///
/// What is public: who asked, agreed with, or collected from whom, and when.
/// What is encrypted: dates, the most that may be collected, and how much was.
contract Repayments is ZamaBscConfig {
    /// @dev What a creditor last asked a debtor for. The app decides whether it still matters, because the debt it was
    ///      about may have been paid since, and nobody else can know that.
    struct Ask {
        euint64 payBy; // a day, counted from January 1, 1970. Zero means the date was removed
        uint64 dateSetAt;
        uint64 remindedAt;
    }

    struct Agreement {
        euint64 most; // the most that may still be collected
        euint64 payBy; // the date as it was when they agreed
        uint64 agreedAt; // zero if there is no agreement
        uint64 since; // how long the debtor's history was by then
    }

    struct AgreementView {
        euint64 most;
        euint64 payBy;
        uint64 agreedAt;
        bool active; // whether `collect` would be accepted, apart from the date
    }

    /// @notice How long to wait before reminding the same person again.
    uint64 public constant REMIND_EVERY = 1 days;

    /// @notice A day is over once it has ended everywhere on Earth, 12 hours after it ends in UTC.
    uint64 public constant LAST_TIME_ZONE = 12 hours;

    IVouch public immutable vouch;
    IOperatedToken public immutable token;

    mapping(address creditor => mapping(address debtor => Ask)) private _asks;
    mapping(address debtor => mapping(address creditor => Agreement)) private _agreements;
    mapping(uint256 entryId => bool) private _collected;

    /// @dev Setting, changing and removing a date all emit this same event, so they look identical.
    event DateSet(address indexed creditor, address indexed debtor);
    event Reminded(address indexed creditor, address indexed debtor);
    event Agreed(address indexed debtor, address indexed creditor);
    event Stopped(address indexed debtor, address indexed creditor);
    /// @dev Emitted whether or not anything moved. Only the two people can read how much did.
    event Collected(uint256 indexed entryId, address indexed debtor, address indexed creditor);

    error InvalidVouch();
    error NeverVouched(address creditor, address debtor);
    error TooSoon(uint256 retryAt);
    error DateChanged();
    error NotAgreed(address debtor, address creditor);

    constructor(address vouch_) {
        if (vouch_ == address(0)) revert InvalidVouch();
        vouch = IVouch(vouch_);
        token = IOperatedToken(vouch.token());
    }

    // ------------------------------------------------------------------ asking

    /// @notice Set the day you'd like `debtor` to pay you by. An encrypted zero removes it.
    function setDate(address debtor, externalEuint64 encryptedDay, bytes calldata proof) external {
        _requireVouched(debtor);
        euint64 payBy = FHE.fromExternal(encryptedDay, proof);
        _share(payBy, msg.sender, debtor);
        Ask storage ask = _asks[msg.sender][debtor];
        ask.payBy = payBy;
        ask.dateSetAt = uint64(block.timestamp);
        emit DateSet(msg.sender, debtor);
    }

    /// @notice Remind `debtor` that you'd like to be paid. Once a day at most.
    function remind(address debtor) external {
        _requireVouched(debtor);
        Ask storage ask = _asks[msg.sender][debtor];
        if (ask.remindedAt != 0 && block.timestamp < ask.remindedAt + REMIND_EVERY) {
            revert TooSoon(ask.remindedAt + REMIND_EVERY);
        }
        ask.remindedAt = uint64(block.timestamp);
        emit Reminded(msg.sender, debtor);
    }

    // ---------------------------------------------------- automatic repayment

    /// @notice Let `creditor` collect up to an encrypted amount after the date they asked for. This contract also has to
    ///         be your operator on the token. Agreeing again replaces the old agreement.
    /// @param payBy The date you were shown. If it has changed since, this fails instead of agreeing to another date.
    function agree(address creditor, euint64 payBy, externalEuint64 encryptedMost, bytes calldata proof) external {
        Ask storage ask = _asks[creditor][msg.sender];
        if (ask.dateSetAt == 0 || euint64.unwrap(ask.payBy) != euint64.unwrap(payBy)) revert DateChanged();
        euint64 most = FHE.fromExternal(encryptedMost, proof);
        _share(most, msg.sender, creditor);
        _agreements[msg.sender][creditor] = Agreement({
            most: most,
            payBy: payBy,
            agreedAt: uint64(block.timestamp),
            since: uint64(vouch.historyLength(msg.sender))
        });
        emit Agreed(msg.sender, creditor);
    }

    /// @notice End your agreement with `creditor`.
    function stop(address creditor) external {
        if (_agreements[msg.sender][creditor].agreedAt == 0) revert NotAgreed(msg.sender, creditor);
        delete _agreements[msg.sender][creditor];
        emit Stopped(msg.sender, creditor);
    }

    /// @notice Collect what `debtor` owes you, if they agreed and the date has passed.
    /// @dev Too early, or without enough money there, the transaction succeeds and moves nothing. Otherwise everyone
    ///      could learn the date or the debtor's balance from it.
    function collect(address debtor, externalEuint64 encryptedAmount, bytes calldata proof) external {
        if (!_active(debtor, msg.sender)) revert NotAgreed(debtor, msg.sender);
        Agreement storage agreement = _agreements[debtor][msg.sender];

        // Both dates have to pass. The creditor can put it off after the debtor agreed, but never bring it forward.
        uint64 today = uint64((block.timestamp - LAST_TIME_ZONE) / 1 days);
        ebool due = FHE.and(FHE.lt(agreement.payBy, today), FHE.lt(_asks[msg.sender][debtor].payBy, today));
        euint64 amount = FHE.min(FHE.fromExternal(encryptedAmount, proof), agreement.most);
        amount = FHE.select(due, amount, FHE.asEuint64(0));

        uint256 entryId = vouch.entryCount();
        _collected[entryId] = true;
        FHE.allowTransient(amount, address(token));
        euint64 moved = token.confidentialTransferFromAndCall(debtor, address(vouch), amount, abi.encode(msg.sender));

        euint64 most = FHE.sub(agreement.most, moved);
        _share(most, debtor, msg.sender);
        agreement.most = most;
        emit Collected(entryId, debtor, msg.sender);
    }

    // ------------------------------------------------------------------- views

    /// @notice Everything between `person` and each of `others`: what each side asked the other for, and which side
    ///         agreed to automatic repayment.
    function between(
        address person,
        address[] calldata others
    )
        external
        view
        returns (
            Ask[] memory theyAsked,
            Ask[] memory personAsked,
            AgreementView[] memory theyAgreed,
            AgreementView[] memory personAgreed
        )
    {
        theyAsked = new Ask[](others.length);
        personAsked = new Ask[](others.length);
        theyAgreed = new AgreementView[](others.length);
        personAgreed = new AgreementView[](others.length);
        for (uint256 i = 0; i < others.length; i++) {
            theyAsked[i] = _asks[others[i]][person];
            personAsked[i] = _asks[person][others[i]];
            theyAgreed[i] = _view(others[i], person);
            personAgreed[i] = _view(person, others[i]);
        }
    }

    /// @notice Which settlements in Vouch's history were collected here, instead of being sent by the debtor.
    function wereCollected(uint256[] calldata entryIds) external view returns (bool[] memory collected) {
        collected = new bool[](entryIds.length);
        for (uint256 i = 0; i < entryIds.length; i++) collected[i] = _collected[entryIds[i]];
    }

    // --------------------------------------------------------------- internals

    /// @dev Lets two people read a value. This contract keeps permission too, because Zama's service only opens a value
    ///      for a contract that may use it.
    function _share(euint64 value, address a, address b) private {
        FHE.allowThis(value);
        FHE.allow(value, a);
        FHE.allow(value, b);
    }

    /// @dev Only someone who vouched for you can ever be owed by you, so nobody else gets to ask.
    function _requireVouched(address debtor) private view {
        if (!vouch.hasVouched(msg.sender, debtor)) revert NeverVouched(msg.sender, debtor);
    }

    function _view(address debtor, address creditor) private view returns (AgreementView memory) {
        Agreement storage a = _agreements[debtor][creditor];
        return AgreementView(a.most, a.payBy, a.agreedAt, _active(debtor, creditor));
    }

    /// @dev An agreement is about the debt at that time, and this contract can't read amounts. It can see what kind of
    ///      things happened since:
    ///      - The debt only went down: whatever is left is part of what they agreed to.
    ///      - The debt only went up: all of it is still owed, and `most` leaves out what was added.
    ///      - Both: the old debt may be paid and this may be a new one, so the debtor has to agree again.
    function _active(address debtor, address creditor) private view returns (bool) {
        Agreement storage a = _agreements[debtor][creditor];
        if (a.agreedAt == 0 || !token.isOperator(debtor, address(this))) return false;
        (, IVouch.Entry[] memory entries) = vouch.historyOf(debtor, a.since, type(uint256).max);
        bool up;
        bool down;
        for (uint256 i = 0; i < entries.length; i++) {
            address[] memory people = entries[i].people;
            bool payment = entries[i].kind == IVouch.Kind.Payment;
            for (uint256 j = 0; j + 1 < people.length; j++) {
                if (people[j] == debtor && people[j + 1] == creditor) {
                    if (payment) up = true;
                    else down = true;
                } else if (payment && people[j] == creditor && people[j + 1] == debtor) {
                    down = true;
                }
            }
        }
        return !(up && down);
    }
}
