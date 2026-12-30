# Evidence

Every action below was sent through the Vouch app on BSC testnet (chain 97), on December 28 and 29, 2026. Times, results and gas were read back from the network.

These are our own test accounts and the money isn't real, but the transactions are. Amounts are written here so that you can follow the story. Onchain you'll find only encrypted values.

## Check one yourself

1. Open a payment, such as [the $50 bag](https://testnet.bscscan.com/tx/0x75f096dcfb98dd8ddc2aa9383c42608b571d6f56779d08d427b6641744b0170d).
2. Look at **Input Data**. You'll find the people on the route, one 32-byte encrypted value, and its proof.
3. Look at **Logs**. The event names the payer, the seller and the route. It has no amount, and it doesn't say whether the payment was accepted.

## The live contracts

| Contract | Address | Deployed in |
| --- | --- | --- |
| Vouch | [`0xF6Cf21c30170542Af6e0D880c85084758A9a1344`](https://testnet.bscscan.com/address/0xF6Cf21c30170542Af6e0D880c85084758A9a1344) | [`0x2a945b89db79d4693c11c456eee699f5b5f9a7ff31e417df75c194bc3126fddd`](https://testnet.bscscan.com/tx/0x2a945b89db79d4693c11c456eee699f5b5f9a7ff31e417df75c194bc3126fddd) |
| Repayments | [`0xecFB1054002A80752613bba03A7371aBB9d003A5`](https://testnet.bscscan.com/address/0xecFB1054002A80752613bba03A7371aBB9d003A5) | [`0x33403936b7ea3575abc88edfd390e7b79d066af3810bda08cd142b363c4c9216`](https://testnet.bscscan.com/tx/0x33403936b7ea3575abc88edfd390e7b79d066af3810bda08cd142b363c4c9216) |

Both are verified on Sourcify as exact matches: [Vouch](https://repo.sourcify.dev/97/0xF6Cf21c30170542Af6e0D880c85084758A9a1344), [Repayments](https://repo.sourcify.dev/97/0xecFB1054002A80752613bba03A7371aBB9d003A5).

### The $50 bag, from start to finish

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;29,&nbsp;20:30 | Kenny vouches for Maryam, up to a hidden limit | 728,139 | [`0x08be523f37cb828354ad81056aece22287be267e1c5987d33e07a366ac435868`](https://testnet.bscscan.com/tx/0x08be523f37cb828354ad81056aece22287be267e1c5987d33e07a366ac435868) |
| Dec&nbsp;29,&nbsp;20:30 | Maryam vouches for Ecstacee, up to a hidden limit | 728,147 | [`0xbcdda6edc90afc3fcad04bdedefe6056693d4002deafcb93838f28da45a292d1`](https://testnet.bscscan.com/tx/0xbcdda6edc90afc3fcad04bdedefe6056693d4002deafcb93838f28da45a292d1) |
| Dec&nbsp;29,&nbsp;20:31 | Ecstacee pays Kenny $50 through Maryam | 1,536,995 | [`0x75f096dcfb98dd8ddc2aa9383c42608b571d6f56779d08d427b6641744b0170d`](https://testnet.bscscan.com/tx/0x75f096dcfb98dd8ddc2aa9383c42608b571d6f56779d08d427b6641744b0170d) |
| Dec&nbsp;29,&nbsp;20:35 | Kenny asks Maryam to pay by a hidden date | 363,975 | [`0xe989cf636be69905c14816e2ae7f8ac43a21c85cee8616f8c03cfbfa3cf9b1bd`](https://testnet.bscscan.com/tx/0xe989cf636be69905c14816e2ae7f8ac43a21c85cee8616f8c03cfbfa3cf9b1bd) |
| Dec&nbsp;29,&nbsp;20:35 | Kenny reminds Maryam | 34,432 | [`0x5fbea48aca99b9d092854a45a5e977d3e3f729fe079228eff05a8cd9ab86d43c`](https://testnet.bscscan.com/tx/0x5fbea48aca99b9d092854a45a5e977d3e3f729fe079228eff05a8cd9ab86d43c) |
| Dec&nbsp;29,&nbsp;20:36 | Maryam agrees to repay automatically | 390,922 | [`0x48212b153987259f3b2b66caaf3eade009ca10762621bf012301edcf4ec67af5`](https://testnet.bscscan.com/tx/0x48212b153987259f3b2b66caaf3eade009ca10762621bf012301edcf4ec67af5) |
| Dec&nbsp;29,&nbsp;20:38 | Kenny collects the $50 from Maryam | 2,177,065 | [`0x0cf9f3e227a1dfa42855774e4be34c53d4f255e331f769846f4ac56bf83a1a05`](https://testnet.bscscan.com/tx/0x0cf9f3e227a1dfa42855774e4be34c53d4f255e331f769846f4ac56bf83a1a05) |

The app's clock was moved back when Kenny set the deadline, so that it had already passed and the money could be collected the same day. The contract used its own clock, as always.

### Everything else

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;29,&nbsp;20:36 | Ecstacee settles $50 with Maryam in confidential USDC | 1,938,530 | [`0x10ffaa1ed86bf5d7e21bfefb9bcb0227df473f22e458e649fbbce33564f1711f`](https://testnet.bscscan.com/tx/0x10ffaa1ed86bf5d7e21bfefb9bcb0227df473f22e458e649fbbce33564f1711f) |
| Dec&nbsp;29,&nbsp;20:41 | Maryam stops vouching for Ecstacee | 325,019 | [`0xeba53ba02504413aeeded81289b69c8bed30d38ef94bba752ba64b25b211c03e`](https://testnet.bscscan.com/tx/0xeba53ba02504413aeeded81289b69c8bed30d38ef94bba752ba64b25b211c03e) |
| Dec&nbsp;29,&nbsp;20:41 | Maryam vouches for Ecstacee again | 325,019 | [`0x0914f4a2747dc156632f6cf0f1dd5c385b873e8dc9ec6138089bd08a62141771`](https://testnet.bscscan.com/tx/0x0914f4a2747dc156632f6cf0f1dd5c385b873e8dc9ec6138089bd08a62141771) |
| Dec&nbsp;29,&nbsp;20:42 | Ecstacee tries to pay $150, over the limit: declined | 1,419,971 | [`0x6273e44d2d6b019c322cc002463803ee5cc52fae6ff668e3ebbc6e27b6965119`](https://testnet.bscscan.com/tx/0x6273e44d2d6b019c322cc002463803ee5cc52fae6ff668e3ebbc6e27b6965119) |
| Dec&nbsp;29,&nbsp;20:43 | Ecstacee pays $5 on the same route: accepted | 1,437,033 | [`0x26eca20a8ded4323c1a2c8d2ab64049930183ce8640bc2ed71e79383650fce0f`](https://testnet.bscscan.com/tx/0x26eca20a8ded4323c1a2c8d2ab64049930183ce8640bc2ed71e79383650fce0f) |
| Dec&nbsp;29,&nbsp;20:44 | Maryam records that Ecstacee paid the $5 in cash | 618,820 | [`0x6e41f96a47c3f6adc7ed2411fa08e93297248ee83a6ee831a96bd94ebe540f39`](https://testnet.bscscan.com/tx/0x6e41f96a47c3f6adc7ed2411fa08e93297248ee83a6ee831a96bd94ebe540f39) |
| Dec&nbsp;29,&nbsp;20:45 | Kenny records that Maryam paid the $5 in cash | 618,796 | [`0xab2a1b46ff1ec7c0f38f4e10297148a5f55337a6c118e26735bceef4331d59dd`](https://testnet.bscscan.com/tx/0xab2a1b46ff1ec7c0f38f4e10297148a5f55337a6c118e26735bceef4331d59dd) |
| Dec&nbsp;29,&nbsp;20:46 | Ecstacee pays $5 on the same route again: accepted | 1,419,995 | [`0x82ad2e5a6a6089254d4f6026e0246778bd6f1bdbe29109bb6d4c0b85f5f92047`](https://testnet.bscscan.com/tx/0x82ad2e5a6a6089254d4f6026e0246778bd6f1bdbe29109bb6d4c0b85f5f92047) |

What to compare:

- **Stopping and starting look the same.** Maryam stopped vouching in [`0xeba53ba0…`](https://testnet.bscscan.com/tx/0xeba53ba02504413aeeded81289b69c8bed30d38ef94bba752ba64b25b211c03e) and started again in [`0x0914f4a2…`](https://testnet.bscscan.com/tx/0x0914f4a2747dc156632f6cf0f1dd5c385b873e8dc9ec6138089bd08a62141771). Both called `vouch` and sent one `Vouched` event. Each used 325,019 gas.
- **Declined and accepted look the same.** The $150 payment in [`0x6273e44d…`](https://testnet.bscscan.com/tx/0x6273e44d2d6b019c322cc002463803ee5cc52fae6ff668e3ebbc6e27b6965119) was declined and used 1,419,971 gas. The $5 payment in [`0x82ad2e5a…`](https://testnet.bscscan.com/tx/0x82ad2e5a6a6089254d4f6026e0246778bd6f1bdbe29109bb6d4c0b85f5f92047) was accepted and used 1,419,995. The difference of 24 comes from zero bytes in the random encrypted data, which cost less to send.
- **Fees follow public history, not the result.** The $5 payment in [`0x26eca20a…`](https://testnet.bscscan.com/tx/0x26eca20a8ded4323c1a2c8d2ab64049930183ce8640bc2ed71e79383650fce0f) used 17,062 more gas than the declined one. It was the fifth record in Maryam's history, and the contract keeps four records in each storage slot, so it had to open a new slot. Anyone can already count those records, and a declined payment would have opened the slot too.

## The demo video

[The demo video](https://youtu.be/CptSn3XVn-E) shows the app on the live contracts. These are the transactions you see in it.

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;29,&nbsp;22:59 | Kenny vouches for Maryam, up to a hidden limit | 728,151 | [`0xf3c75866a69b487c3962ed5b994b1adedd49f88550ddfccca990110c80126565`](https://testnet.bscscan.com/tx/0xf3c75866a69b487c3962ed5b994b1adedd49f88550ddfccca990110c80126565) |
| Dec&nbsp;29,&nbsp;23:12 | Maryam vouches for you, up to a hidden limit | 728,163 | [`0xf04448813fc775659e65b45e3d9140c4542dc94f428e1cd924d441972f23cfad`](https://testnet.bscscan.com/tx/0xf04448813fc775659e65b45e3d9140c4542dc94f428e1cd924d441972f23cfad) |
| Dec&nbsp;29,&nbsp;23:14 | You pay Kenny $50 through Maryam | 1,579,571 | [`0x9d2c7a85344e00f87cf12465ba4377d04099b7981d82b6607fbc634240e8c13e`](https://testnet.bscscan.com/tx/0x9d2c7a85344e00f87cf12465ba4377d04099b7981d82b6607fbc634240e8c13e) |
| Dec&nbsp;29,&nbsp;23:24 | Kenny asks Maryam to pay by a hidden date | 363,963 | [`0xc5606e01b98d5eefd335230a9114edcc80da110983f8a5f32bcf46acfbbabbd5`](https://testnet.bscscan.com/tx/0xc5606e01b98d5eefd335230a9114edcc80da110983f8a5f32bcf46acfbbabbd5) |
| Dec&nbsp;29,&nbsp;23:27 | Maryam lets the repayments contract move their confidential USDC, once | 51,198 | [`0x46e42184664acc88151448fcf2b6add0b1e0ed81fab7ccc860d7564ee16845d9`](https://testnet.bscscan.com/tx/0x46e42184664acc88151448fcf2b6add0b1e0ed81fab7ccc860d7564ee16845d9) |
| Dec&nbsp;29,&nbsp;23:27 | Maryam agrees to repay automatically | 390,922 | [`0xdaaf0354ac4a601e27887b3fc6fac4a0bdcbc8e81bf4e19eb5456fcd9b9f2f20`](https://testnet.bscscan.com/tx/0xdaaf0354ac4a601e27887b3fc6fac4a0bdcbc8e81bf4e19eb5456fcd9b9f2f20) |
| Dec&nbsp;29,&nbsp;23:32 | You mint test USDC | 52,575 | [`0x0c3fc6dd1cc45e68a1830259b6868bd7c764b7b3b65c5718496323285869eb36`](https://testnet.bscscan.com/tx/0x0c3fc6dd1cc45e68a1830259b6868bd7c764b7b3b65c5718496323285869eb36) |
| Dec&nbsp;29,&nbsp;23:32 | You let the confidential USDC contract take it | 46,892 | [`0x33557eb296b08ff93ef71f787444a730f500a17ec0845be0b76df4a78bb2e109`](https://testnet.bscscan.com/tx/0x33557eb296b08ff93ef71f787444a730f500a17ec0845be0b76df4a78bb2e109) |
| Dec&nbsp;29,&nbsp;23:32 | You turn test USDC into confidential USDC | 374,961 | [`0xad94590ea1221b37b1348cfa96479917289c08d026cb0270cbfb0bed01bbca6f`](https://testnet.bscscan.com/tx/0xad94590ea1221b37b1348cfa96479917289c08d026cb0270cbfb0bed01bbca6f) |
| Dec&nbsp;29,&nbsp;23:33 | You settle $50 with Maryam in confidential USDC | 1,904,318 | [`0x466d9c648e9e2d8d8336f734eb2792ba8b64f9b503cbc9445b51fb1cb6b38b55`](https://testnet.bscscan.com/tx/0x466d9c648e9e2d8d8336f734eb2792ba8b64f9b503cbc9445b51fb1cb6b38b55) |
| Dec&nbsp;29,&nbsp;23:35 | Kenny collects the $50 from Maryam | 2,185,390 | [`0x73561131e52672a3f181837596cf4604bb42b1b26874d9f31cfbba626f4c8604`](https://testnet.bscscan.com/tx/0x73561131e52672a3f181837596cf4604bb42b1b26874d9f31cfbba626f4c8604) |
| Dec&nbsp;29,&nbsp;23:46 | You try to pay $150, over the limit: declined | 1,419,995 | [`0xc390678e0c312d76d97ac137328a711ee2a9bb83d8fce49f58a3b57a0a8f1f18`](https://testnet.bscscan.com/tx/0xc390678e0c312d76d97ac137328a711ee2a9bb83d8fce49f58a3b57a0a8f1f18) |
| Dec&nbsp;29,&nbsp;23:49 | Maryam stops vouching for you | 325,019 | [`0x8b26e84bbafbd63000826479889d19de604c6c2e5e744beea9bb3f7c10715409`](https://testnet.bscscan.com/tx/0x8b26e84bbafbd63000826479889d19de604c6c2e5e744beea9bb3f7c10715409) |
| Dec&nbsp;29,&nbsp;23:51 | Maryam vouches for you again | 325,019 | [`0xc2ff3bc1366b976386ed2a80cf0e38d285efa41bbf01af4b7dfd76381149257a`](https://testnet.bscscan.com/tx/0xc2ff3bc1366b976386ed2a80cf0e38d285efa41bbf01af4b7dfd76381149257a) |

We filmed Maryam's vouch twice, and the video uses the second one. The clock of Kenny's phone was moved back when she set the deadline, so that she could collect the same day.

## Earlier contracts

[The pitch video](https://youtu.be/88uaY-HktWw) was filmed on an earlier version. We replaced it after [our own review found two privacy gaps](PRIVACY.md#two-gaps-our-own-review-found). The app works the same way, and these transactions are still there to check.

| Contract | Address | Deployed in |
| --- | --- | --- |
| Vouch, earlier | [`0x8b4c428F742301c731155fa7f14a39fCa96C70ff`](https://testnet.bscscan.com/address/0x8b4c428F742301c731155fa7f14a39fCa96C70ff) | [`0xeeb03a8caf42d8c106d4757e5f2c4b903654f3d31fc17164906baae5499ddeb6`](https://testnet.bscscan.com/tx/0xeeb03a8caf42d8c106d4757e5f2c4b903654f3d31fc17164906baae5499ddeb6) |
| Repayments, earlier | [`0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05`](https://testnet.bscscan.com/address/0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05) | [`0xa1c5704114982684943694974915fa81fd01c5e04b3303c1affddb7c3c31a2a9`](https://testnet.bscscan.com/tx/0xa1c5704114982684943694974915fa81fd01c5e04b3303c1affddb7c3c31a2a9) |

### The purchase in the pitch video

| Time (UTC) | What happened | Gas | Transaction |
| --- | --- | ---: | --- |
| Dec&nbsp;29,&nbsp;08:12 | Kenny vouches for Maryam, up to a hidden limit | 728,163 | [`0xf7d4fe60c2e48c8f2ce8f1384c4f6aea3e8611b59278c768a17eeaa366955e30`](https://testnet.bscscan.com/tx/0xf7d4fe60c2e48c8f2ce8f1384c4f6aea3e8611b59278c768a17eeaa366955e30) |
| Dec&nbsp;29,&nbsp;08:19 | Maryam vouches for you, up to a hidden limit | 728,139 | [`0x35955bbc49da36fdc69d65493b296c148b6f872b7730dc84969f8397fdd0cad2`](https://testnet.bscscan.com/tx/0x35955bbc49da36fdc69d65493b296c148b6f872b7730dc84969f8397fdd0cad2) |
| Dec&nbsp;29,&nbsp;08:21 | You pay Kenny $50 through Maryam | 1,505,839 | [`0x4b40061f29aed3ad46a8fd24bc2647849f35ef24f1494e714188aecf9f08fa33`](https://testnet.bscscan.com/tx/0x4b40061f29aed3ad46a8fd24bc2647849f35ef24f1494e714188aecf9f08fa33) |
| Dec&nbsp;29,&nbsp;08:22 | Kenny asks Maryam to pay by a hidden date | 363,975 | [`0xe69c5143563a6dd6f518235aa7f82aa03f851ebd8a3ae9a41887f27a9e4c21a1`](https://testnet.bscscan.com/tx/0xe69c5143563a6dd6f518235aa7f82aa03f851ebd8a3ae9a41887f27a9e4c21a1) |
| Dec&nbsp;29,&nbsp;08:24 | Maryam agrees to repay automatically | 390,934 | [`0xa02aea82ccfbba3b8c179ec790dfd89c3a74edd5dc54df216e19c009d4b8bf09`](https://testnet.bscscan.com/tx/0xa02aea82ccfbba3b8c179ec790dfd89c3a74edd5dc54df216e19c009d4b8bf09) |
| Dec&nbsp;29,&nbsp;08:28 | Kenny collects the $50 from Maryam | 2,168,037 | [`0x9e6b2dac0991a7ea858df679a69ddbc47b9d0ab5f44f1b50d802f520746ab846`](https://testnet.bscscan.com/tx/0x9e6b2dac0991a7ea858df679a69ddbc47b9d0ab5f44f1b50d802f520746ab846) |

The deadline was set in the past here too, for filming.

### A test of every action on the live site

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

### The first full run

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
| 1 | 1,484,032 | 958,000 |
| 2 | 2,687,032 | 983,000 |
| 3 | 3,890,032 | 1,008,000 |
| 4 | 5,093,032 | 1,033,000 |

[`cost.test.ts`](../contracts/test/cost.test.ts) measures this on every push. The limits were read from Zama's contract on BSC testnet.
