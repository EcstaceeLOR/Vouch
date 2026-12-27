// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @dev Local tests only. On BSC testnet VetoVouch uses the official cUSDCMock.
contract TestToken is ERC7984, ZamaBscConfig {
    constructor() ERC7984("Test Confidential USD", "tcUSD", "") {}

    function mint(address to, uint64 amount) external {
        _mint(to, FHE.asEuint64(amount));
    }
}
