// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.27;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @dev The only call Reminders needs from Vouch.
interface IVouch {
    function hasVouched(address voucher, address friend) external view returns (bool);
}

/// @title Reminders
/// @notice Lets someone who is owed say when they'd like to be paid, and send a reminder. It works next to Vouch and
///         can't change a debt or move money.
///
/// What is public: who asked whom, and when they asked.
/// What is encrypted: the date to pay by. Only the two people can read it.
contract Reminders is ZamaBscConfig {
    /// @dev What a creditor last asked a debtor for. The app decides whether it still matters, because the debt it was
    ///      about may have been paid since, and nobody else can know that.
    struct Ask {
        euint64 payBy; // a day, counted from January 1, 1970. Zero means the date was removed
        uint64 dateSetAt;
        uint64 remindedAt;
    }

    /// @notice How long to wait before reminding the same person again.
    uint64 public constant REMIND_EVERY = 1 days;

    IVouch public immutable vouch;

    mapping(address creditor => mapping(address debtor => Ask)) private _asks;

    /// @dev Setting, changing and removing a date all emit this same event, so they look identical.
    event DateSet(address indexed creditor, address indexed debtor);
    event Reminded(address indexed creditor, address indexed debtor);

    error InvalidVouch();
    error NeverVouched(address creditor, address debtor);
    error TooSoon(uint256 retryAt);

    constructor(address vouch_) {
        if (vouch_ == address(0)) revert InvalidVouch();
        vouch = IVouch(vouch_);
    }

    /// @notice Set the day you'd like `debtor` to pay you by. An encrypted zero removes it.
    function setDate(address debtor, externalEuint64 encryptedDay, bytes calldata proof) external {
        _requireVouched(debtor);
        euint64 payBy = FHE.fromExternal(encryptedDay, proof);
        FHE.allowThis(payBy); // Zama's service only opens a value for a contract that may use it too
        FHE.allow(payBy, msg.sender);
        FHE.allow(payBy, debtor);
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

    /// @notice What each of `others` asked `person` for, and what `person` asked each of them for.
    function between(
        address person,
        address[] calldata others
    ) external view returns (Ask[] memory theyAsked, Ask[] memory personAsked) {
        theyAsked = new Ask[](others.length);
        personAsked = new Ask[](others.length);
        for (uint256 i = 0; i < others.length; i++) {
            theyAsked[i] = _asks[others[i]][person];
            personAsked[i] = _asks[person][others[i]];
        }
    }

    /// @dev Only someone who vouched for you can ever be owed by you, so nobody else gets to ask.
    function _requireVouched(address debtor) private view {
        if (!vouch.hasVouched(msg.sender, debtor)) revert NeverVouched(msg.sender, debtor);
    }
}
