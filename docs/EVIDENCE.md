# Evidence

Every action below was sent through the Vouch app on BSC testnet (chain 97), on December 28 and 29, 2026. Times, results and gas were read back from the network.

These are our own test accounts and the money isn't real, but the transactions are. Amounts are written here so that you can follow the story. Onchain you'll find only encrypted values.

## Check one yourself

1. Open a payment, such as [the $50 bag](https://testnet.bscscan.com/tx/0x4b40061f29aed3ad46a8fd24bc2647849f35ef24f1494e714188aecf9f08fa33).
2. Look at **Input Data**. You'll find the people on the route, one 32-byte encrypted value, and its proof.
3. Look at **Logs**. The event names the payer, the seller and the route. It has no amount, and it doesn't say whether the payment was accepted.

## The contracts

| Contract | Address | Deployed in |
| --- | --- | --- |
| Vouch | [`0x8b4c428F742301c731155fa7f14a39fCa96C70ff`](https://testnet.bscscan.com/address/0x8b4c428F742301c731155fa7f14a39fCa96C70ff) | [`0xeeb03a8caf42d8c106d4757e5f2c4b903654f3d31fc17164906baae5499ddeb6`](https://testnet.bscscan.com/tx/0xeeb03a8caf42d8c106d4757e5f2c4b903654f3d31fc17164906baae5499ddeb6) |
| Repayments | [`0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05`](https://testnet.bscscan.com/address/0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05) | [`0xa1c5704114982684943694974915fa81fd01c5e04b3303c1affddb7c3c31a2a9`](https://testnet.bscscan.com/tx/0xa1c5704114982684943694974915fa81fd01c5e04b3303c1affddb7c3c31a2a9) |

Both are verified on Sourcify as exact matches: [Vouch](https://repo.sourcify.dev/97/0x8b4c428F742301c731155fa7f14a39fCa96C70ff), [Repayments](https://repo.sourcify.dev/97/0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05).

## The $50 bag in the demo video

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;29,&nbsp;08:12 | Kenny vouches for Maryam, up to a hidden limit | 728,163 | [`0xf7d4fe60c2e48c8f2ce8f1384c4f6aea3e8611b59278c768a17eeaa366955e30`](https://testnet.bscscan.com/tx/0xf7d4fe60c2e48c8f2ce8f1384c4f6aea3e8611b59278c768a17eeaa366955e30) |
| Dec&nbsp;29,&nbsp;08:19 | Maryam vouches for you, up to a hidden limit | 728,139 | [`0x35955bbc49da36fdc69d65493b296c148b6f872b7730dc84969f8397fdd0cad2`](https://testnet.bscscan.com/tx/0x35955bbc49da36fdc69d65493b296c148b6f872b7730dc84969f8397fdd0cad2) |
| Dec&nbsp;29,&nbsp;08:21 | You pay Kenny $50 through Maryam | 1,505,839 | [`0x4b40061f29aed3ad46a8fd24bc2647849f35ef24f1494e714188aecf9f08fa33`](https://testnet.bscscan.com/tx/0x4b40061f29aed3ad46a8fd24bc2647849f35ef24f1494e714188aecf9f08fa33) |
| Dec&nbsp;29,&nbsp;08:22 | Kenny asks Maryam to pay by a hidden date | 363,975 | [`0xe69c5143563a6dd6f518235aa7f82aa03f851ebd8a3ae9a41887f27a9e4c21a1`](https://testnet.bscscan.com/tx/0xe69c5143563a6dd6f518235aa7f82aa03f851ebd8a3ae9a41887f27a9e4c21a1) |
| Dec&nbsp;29,&nbsp;08:24 | Maryam agrees to repay automatically | 390,934 | [`0xa02aea82ccfbba3b8c179ec790dfd89c3a74edd5dc54df216e19c009d4b8bf09`](https://testnet.bscscan.com/tx/0xa02aea82ccfbba3b8c179ec790dfd89c3a74edd5dc54df216e19c009d4b8bf09) |
| Dec&nbsp;29,&nbsp;08:28 | Kenny collects the $50 from Maryam | 2,168,037 | [`0x9e6b2dac0991a7ea858df679a69ddbc47b9d0ab5f44f1b50d802f520746ab846`](https://testnet.bscscan.com/tx/0x9e6b2dac0991a7ea858df679a69ddbc47b9d0ab5f44f1b50d802f520746ab846) |

The app's clock was moved back for step 4, so that the deadline had already passed and the collection could be filmed the same day. The contract used its own clock, as always.

## Every other action, on the live site

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;29,&nbsp;14:32 | Pay now: $20 straight from Kenny's balance to a seller | 581,914 | [`0xe9f5d6a80b383f5721fb784405e7aded482400deaee4468a868134e4fb4bfaeb`](https://testnet.bscscan.com/tx/0xe9f5d6a80b383f5721fb784405e7aded482400deaee4468a868134e4fb4bfaeb) |
| Dec&nbsp;29,&nbsp;14:36 | Pay later: $30 to Kenny through Maryam | 1,386,051 | [`0x53f808ae974895a5e8c7849bbe26286b1856099dfceef2d770af61ca8c4499e8`](https://testnet.bscscan.com/tx/0x53f808ae974895a5e8c7849bbe26286b1856099dfceef2d770af61ca8c4499e8) |
| Dec&nbsp;29,&nbsp;14:37 | Kenny asks Maryam to pay by a hidden date | 329,775 | [`0x465a163a134cc3e9bb7184a0349e85a7398ef62f027c9f0b645adba13f5129e4`](https://testnet.bscscan.com/tx/0x465a163a134cc3e9bb7184a0349e85a7398ef62f027c9f0b645adba13f5129e4) |
| Dec&nbsp;29,&nbsp;14:38 | Kenny reminds Maryam | 34,432 | [`0xb3d23f8a8f11b69763ccd4311922a964ee24868bb165e52e0c9863b4007573f2`](https://testnet.bscscan.com/tx/0xb3d23f8a8f11b69763ccd4311922a964ee24868bb165e52e0c9863b4007573f2) |
| Dec&nbsp;29,&nbsp;14:40 | Ecstacee settles $80 with Maryam in confidential USDC | 1,878,907 | [`0x9fdca4584edb5c7c57b40b91315d3cfb0fdf39b43e53922cd82a55fa1345522c`](https://testnet.bscscan.com/tx/0x9fdca4584edb5c7c57b40b91315d3cfb0fdf39b43e53922cd82a55fa1345522c) |
| Dec&nbsp;29,&nbsp;14:45 | Maryam stops vouching for Ecstacee | 325,031 | [`0x049f7ccaabc34a760c1773c983c7e829d14a414da88cc4ac38b7483e477b97af`](https://testnet.bscscan.com/tx/0x049f7ccaabc34a760c1773c983c7e829d14a414da88cc4ac38b7483e477b97af) |
| Dec&nbsp;29,&nbsp;14:47 | Kenny collects the $30 Maryam agreed to | 2,179,017 | [`0xe784dd6d3c7bd16cb044683cb06f2a9f0995a32dcf5efb6d3d3aa6ff992349e1`](https://testnet.bscscan.com/tx/0xe784dd6d3c7bd16cb044683cb06f2a9f0995a32dcf5efb6d3d3aa6ff992349e1) |
| Dec&nbsp;29,&nbsp;14:50 | Maryam vouches for Ecstacee again | 325,031 | [`0x611cc70ed823eebecaa6158a07b80700590026c33c0c07428f1e91281a8e2e52`](https://testnet.bscscan.com/tx/0x611cc70ed823eebecaa6158a07b80700590026c33c0c07428f1e91281a8e2e52) |
| Dec&nbsp;29,&nbsp;14:52 | Ecstacee tries to pay $150, over the limit: declined | 1,403,101 | [`0xc7a11e20dcb0b95763336bce03787d7911611740090b71d76a3a40dfcc01656c`](https://testnet.bscscan.com/tx/0xc7a11e20dcb0b95763336bce03787d7911611740090b71d76a3a40dfcc01656c) |
| Dec&nbsp;29,&nbsp;14:58 | Ecstacee pays $5 on the same route: accepted | 1,403,113 | [`0xaa5193a906fc0b1a4ccb90f97df337409159c5ca9eeacbf91b4622b3c592181f`](https://testnet.bscscan.com/tx/0xaa5193a906fc0b1a4ccb90f97df337409159c5ca9eeacbf91b4622b3c592181f) |
| Dec&nbsp;29,&nbsp;14:59 | Maryam records that Ecstacee paid the $5 in cash | 601,770 | [`0xf68d02485bc4dd3f62134e6f15f78c5e8aab8e4a51c941c4bef775a18b34d8dd`](https://testnet.bscscan.com/tx/0xf68d02485bc4dd3f62134e6f15f78c5e8aab8e4a51c941c4bef775a18b34d8dd) |
| Dec&nbsp;29,&nbsp;15:02 | Ecstacee pays Kenny $40 through Maryam | 1,403,089 | [`0x27b4fae67512c2f1e3dac13c8e1475a5270c32afe9b9d6b50fc1f88145b67f69`](https://testnet.bscscan.com/tx/0x27b4fae67512c2f1e3dac13c8e1475a5270c32afe9b9d6b50fc1f88145b67f69) |

What to compare:

- **Stopping and starting look the same.** Maryam stopped vouching in `0x049f7cca…` and started again in `0x611cc70e…`. Both called `vouch`, sent one `Vouched` event and used 325,031 gas.
- **Declined and accepted look the same.** The $150 payment in `0xc7a11e20…` was declined and used 1,403,101 gas. The $5 payment in `0xaa5193a9…` was accepted and used 1,403,113. The difference of 12 is one zero byte in the random encrypted data, which costs less to send.
- **The deadline** in `0x465a163a…` was also set with the app's clock moved back.

## The first full run

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;28,&nbsp;13:09 | Ada vouches for Bola, up to a hidden limit | 728,163 | [`0xd07d5b46bdce33f85ef7ce7fb43e608627aef369b85470b1c65d062148ba5636`](https://testnet.bscscan.com/tx/0xd07d5b46bdce33f85ef7ce7fb43e608627aef369b85470b1c65d062148ba5636) |
| Dec&nbsp;28,&nbsp;13:10 | Bola vouches for Chidi | 728,163 | [`0x0069a1fafb11242fb8aeec84f543f7ff819557d15f878bbe7b6da1f15305953f`](https://testnet.bscscan.com/tx/0x0069a1fafb11242fb8aeec84f543f7ff819557d15f878bbe7b6da1f15305953f) |
| Dec&nbsp;28,&nbsp;13:11 | Chidi pays Ada through Bola: accepted | 1,463,227 | [`0x9aa1e8ae96c199dcfb560f90dfe6048c0ca661043f415afd504e4e094576608d`](https://testnet.bscscan.com/tx/0x9aa1e8ae96c199dcfb560f90dfe6048c0ca661043f415afd504e4e094576608d) |
| Dec&nbsp;28,&nbsp;13:15 | Bola vetoes Chidi | 325,031 | [`0x3299ef04d0ab29f7fdaef3a91b6ca938377a60e3a6ded67e12dd95a97c249d15`](https://testnet.bscscan.com/tx/0x3299ef04d0ab29f7fdaef3a91b6ca938377a60e3a6ded67e12dd95a97c249d15) |
| Dec&nbsp;28,&nbsp;13:29 | Chidi tries to pay again: declined | 1,386,063 | [`0x34d51f98994c584c97b2370373401495713cd8c849a84f2cb1083a2200fc4faf`](https://testnet.bscscan.com/tx/0x34d51f98994c584c97b2370373401495713cd8c849a84f2cb1083a2200fc4faf) |
| Dec&nbsp;28,&nbsp;13:32 | Chidi pays on the same route again: accepted | 1,386,051 | [`0x68ba989dfbb4ceac38bbae5b0c08fa0639e208d9df336fc0bed341f5132a6af9`](https://testnet.bscscan.com/tx/0x68ba989dfbb4ceac38bbae5b0c08fa0639e208d9df336fc0bed341f5132a6af9) |
| Dec&nbsp;28,&nbsp;13:35 | Chidi settles with Bola in confidential USDC | 1,938,408 | [`0x9ba1782d4489e7d331beb1b0863fefaa6a1cd34aa40648c95aed7665c53b0748`](https://testnet.bscscan.com/tx/0x9ba1782d4489e7d331beb1b0863fefaa6a1cd34aa40648c95aed7665c53b0748) |
| Dec&nbsp;28,&nbsp;13:36 | Bola records that Chidi also paid some in cash | 601,746 | [`0xdb894ed59453119cc4262fac1f455491995c973573696d1d6a28907a20856d06`](https://testnet.bscscan.com/tx/0xdb894ed59453119cc4262fac1f455491995c973573696d1d6a28907a20856d06) |
| Dec&nbsp;28,&nbsp;22:43 | Chidi pays Bola on credit | 961,943 | [`0xc3f40db4e59f7c89195c1fa91c5cf19f376a3b8cf0f06c1dc7e8f9e200ba6e3a`](https://testnet.bscscan.com/tx/0xc3f40db4e59f7c89195c1fa91c5cf19f376a3b8cf0f06c1dc7e8f9e200ba6e3a) |
| Dec&nbsp;28,&nbsp;22:44 | Bola asks to be paid by a hidden date | 363,939 | [`0xa02ef5d7bf08f919cc29c45f9dfe09fe4af0490f9dc218ae97b878f826ec9ec3`](https://testnet.bscscan.com/tx/0xa02ef5d7bf08f919cc29c45f9dfe09fe4af0490f9dc218ae97b878f826ec9ec3) |
| Dec&nbsp;28,&nbsp;22:48 | Chidi agrees that Bola can collect it | 336,822 | [`0xad6a2d739ae05b9dbf2a3d69573183677b25e5324a0e57f149a1fe1b5fbf5b00`](https://testnet.bscscan.com/tx/0xad6a2d739ae05b9dbf2a3d69573183677b25e5324a0e57f149a1fe1b5fbf5b00) |
| Dec&nbsp;28,&nbsp;22:52 | The date has passed, so Bola collects the debt | 2,159,686 | [`0xdca253e88597f19069c9f0a3dc907a5f17ae5013d8d7b029a395b34fbeaf168c`](https://testnet.bscscan.com/tx/0xdca253e88597f19069c9f0a3dc907a5f17ae5013d8d7b029a395b34fbeaf168c) |

## What a payment costs to compute

Zama limits how much encrypted computing one transaction can do, measured in HCU. Four hops is the longest route Vouch allows.

| Hops | Total HCU (limit 20,000,000) | HCU in sequence (limit 5,000,000) |
| ---: | ---: | ---: |
| 1 | 1,377,032 | 934,000 |
| 2 | 2,580,032 | 959,000 |
| 3 | 3,783,032 | 984,000 |
| 4 | 4,986,032 | 1,009,000 |

[`cost.test.ts`](../contracts/test/cost.test.ts) measures this on every push. The limits were read from Zama's contract on BSC testnet.
