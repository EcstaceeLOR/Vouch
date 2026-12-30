<p align="center"><img src="web/public/icon-180.png" alt="" width="84"></p>
<h1 align="center">Vouch</h1>
<p align="center"><strong>Pay through people who trust you. The amounts stay encrypted.</strong></p>

<p align="center">
  <a href="https://vouch-credit.netlify.app"><strong>Open the live app</strong></a> ·
  <a href="https://youtu.be/CptSn3XVn-E"><strong>Watch the demo (2 min 5 s)</strong></a> ·
  <a href="https://youtu.be/88uaY-HktWw"><strong>Watch the pitch (2 min 19 s)</strong></a> ·
  <a href="https://x.com/dems_thepenlord/status/2138001949073305994">Read the X thread</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="docs/EVIDENCE.md">See the transactions</a> ·
  <a href="docs/PRIVACY.md">Privacy model</a>
</p>

<p align="center">
  <a href="https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml"><img src="https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml/badge.svg" alt="Contract tests"></a>
  <a href="https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml"><img src="https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml/badge.svg" alt="Web app tests"></a>
</p>

**Vouch lets you buy from someone you've never met, on the word of a friend.** You vouch for people you know, up to a limit only you can see. They can then pay strangers through a chain of friends that leads to the seller. Nobody locks up a deposit, and no money moves until friends settle up.

A smart contract checks every limit, but it never sees a number. The limits, debts and amounts stay encrypted the whole time, using Zama's fully homomorphic encryption (FHE).

![Vouch's home page: four overlapping circles show a payment passing from you, through friends, to a seller](docs/images/landing.webp)

| At a glance | |
| --- | --- |
| **What it is** | A private credit network for people who already buy and sell on trust |
| **What's new** | Credit without collateral, limits that are checked while still encrypted, and a way to stop trusting someone that nobody else can see |
| **What stays encrypted** | Every limit, debt, amount and deadline, and whether a payment was accepted |
| **Where it runs** | BSC testnet, with a [live app](https://vouch-credit.netlify.app) and [two verified contracts](#check-it-on-bscscan) |
| **Built for** | The Zama track of the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) |

**Contents:** [The problem](#the-problem) · [How it works](#how-vouch-solves-it) · [Inside the app](#inside-the-app) · [What stays private](#what-stays-private) · [Why Zama](#why-it-needs-zama) · [Guarantees](#what-the-contracts-guarantee) · [Transactions](#check-it-on-bscscan) · [Architecture](#architecture) · [Run it yourself](#run-it-yourself) · [Mainnet](#ready-for-mainnet) · [Limits](#what-to-know-before-trusting-it)

## The problem

You want a $50 bag from Kenny. Payday is Friday. Kenny doesn't know you, but your friend Maryam knows you both.

At a real market, Maryam says "I know them, they'll pay", and you walk away with the bag. Onchain, Maryam's word is worth nothing.

| What you could use today | Why it doesn't help |
| --- | --- |
| **Onchain loans** | Most ask you to lock up more than you borrow. If you had that, you would just pay. |
| **Pay-later apps** | A company decides if you can be trusted, and sees what you buy. |
| **Credit at the shop** | It works, but only with sellers who know you personally. |
| **Trust on a public blockchain** | Everyone can see who you trust, how much, and what you owe. |

### What this looks like for a small trader

*An example, not a real person.* Every Monday a trader takes $300 of stock on credit from a supplier who has known them for years. One Monday the supplier has nothing left. Another supplier two streets away has plenty, but has never met the trader and wants cash. The stall stays half empty all week.

The two suppliers have known each other for ten years. That trust was there all along, but nobody could use it.

**With Vouch,** the trader pays the second supplier through the first one. By evening the stall is full. The trader settles later with the supplier they already know, and no rival on the street can see what anyone owes.

## How Vouch solves it

<table>
  <tr>
    <td width="42%"><img src="docs/images/step-1.webp" alt="Vouching for Maryam with a limit of $200"></td>
    <td><h3>1. Vouch for a friend</h3>Choose the most they may ever owe you. Your browser encrypts the number before it leaves your device. Not even your friend can read it.</td>
  </tr>
  <tr>
    <td width="42%"><img src="docs/images/step-2.webp" alt="A $50 payment going from you, through Maryam, to Kenny"></td>
    <td><h3>2. Pay someone you've never met</h3>Vouch finds the way: Kenny trusts Maryam, and Maryam trusts you. If $50 fits both hidden limits, Maryam owes Kenny $50 and you owe Maryam $50. No money leaves your wallet.</td>
  </tr>
  <tr>
    <td width="42%"><img src="docs/images/step-3.webp" alt="The same two payments, seen twice. Kenny sees that one brought $5.00 and the other was declined. To everyone else both look the same, with the amounts covered"></td>
    <td><h3>3. Nobody else sees the amount</h3>The public can see who paid whom, and when. The amount is hidden, and so is the answer. In this picture one payment was declined, and only the people in it can tell which.</td>
  </tr>
  <tr>
    <td width="42%"><img src="docs/images/step-4.webp" alt="Collecting $30 from Maryam, who agreed to it in advance"></td>
    <td><h3>4. Get paid back</h3>Set a deadline that only the two of you can read, and send a reminder. A friend can also agree to automatic repayment. After the deadline, one tap collects it, never more than they agreed to.</td>
  </tr>
  <tr>
    <td width="42%"><img src="docs/images/step-5.webp" alt="Stopping vouching for someone, which nobody else can tell"></td>
    <td><h3>5. Stop whenever you like</h3>If trust breaks, set the limit to zero. New credit stops at once. Onchain it looks the same as raising the limit, so nobody can tell that you cut someone off.</td>
  </tr>
</table>

### What if nobody you know knows the seller?

<table>
  <tr>
    <td width="34%"><img src="docs/images/connect.png" alt="The Pay screen when nobody connects the buyer to the seller. It lists the vouches that would, each with an Ask button"></td>
    <td>
      Vouch looks up to four people deep, so you often don't need to know who connects you. If nobody does, you still have three ways to pay.<br><br>
      <strong>See who could connect you.</strong> The app names the exact vouch that would open the way, such as "Kenny vouches for Maryam", with a code to ask for it on the spot. When it happens, your screen updates by itself.<br><br>
      <strong>Use someone everybody knows.</strong> Markets have union leaders, cooperatives and big shops. If the sellers vouch for the cooperative and it vouches for its members, any member can buy from any of those sellers. The cooperative takes the risk: if a member doesn't pay, it still owes the seller.<br><br>
      <strong>Pay now.</strong> Send confidential USDC straight from your balance. Nobody has to vouch, nobody owes anything, and the amount is still hidden.
    </td>
  </tr>
</table>

## Inside the app

**Home** shows what you're owed, what you owe, and what to do next. One free signature opens all your numbers, and only on your device.

![The app's home screen: what you're owed, what you owe, what's due and to whom, your people with how much of each limit is used, and recent payments](docs/images/home.png)

**The same payments, seen by you and by everyone else.** The app shows both, so you always know what you're giving away. Names are saved only on your device, so other people see addresses instead.

![Four phone screens. Paying Kenny $50 through Maryam. Your own activity, with every amount. The public view of the same payments, with every amount covered. What one person owes you, with a deadline and automatic repayment](docs/images/screens.webp)

It also has payment links and QR codes, a request page that changes to "paid" by itself, receipts that are checked against the blockchain, a history that explains every debt, and a dark mode. It works on phones and computers.

## What stays private

| Information | Who can read it |
| --- | --- |
| A credit limit | Only the person who set it, not even the friend |
| A debt | The two people it's between |
| A payment's amount, and whether it was accepted | The payer, the seller and the people it passed through |
| How much was settled, collected or paid in cash | The two people it's between |
| How much someone paid from their balance | The payer and the seller |
| A deadline, and the most someone may collect | The two people it's between |
| Which limit stopped a declined payment | Nobody |
| Addresses, who vouches for whom, routes, who paid, settled with, reminded or collected from whom, and when | Everyone |

### Can you tell which is which?

One of these transactions cut someone off. The other trusted them again.

| | Transaction A | Transaction B |
| --- | --- | --- |
| Link | [`0xeba53ba0…b211c03e`](https://testnet.bscscan.com/tx/0xeba53ba02504413aeeded81289b69c8bed30d38ef94bba752ba64b25b211c03e) | [`0x0914f4a2…62141771`](https://testnet.bscscan.com/tx/0x0914f4a2747dc156632f6cf0f1dd5c385b873e8dc9ec6138089bd08a62141771) |
| Function | `vouch` | `vouch` |
| Event | `Vouched` | `Vouched` |
| Gas used | 325,019 | 325,019 |

Transaction A set the limit to zero. Only the person who sent it could know that.

Payments work the same way. On one route, [a declined payment](https://testnet.bscscan.com/tx/0x6273e44d2d6b019c322cc002463803ee5cc52fae6ff668e3ebbc6e27b6965119) used 1,419,971 gas and [an accepted one](https://testnet.bscscan.com/tx/0x82ad2e5a6a6089254d4f6026e0246778bd6f1bdbe29109bb6d4c0b85f5f92047) used 1,419,995. The difference of 24 comes from zero bytes in the random encrypted data.

## Why it needs Zama

The contract has to compare numbers that belong to different people who won't show them to each other. This is the heart of [`pay`](contracts/contracts/Vouch.sol):

```solidity
// For every hop. The amount, the limit and the answer are all encrypted.
euint64 room = FHE.add(_limit[to][from], _owes[to][from]);
euint64 needed = FHE.add(_owes[from][to], amount);
ok = FHE.and(ok, FHE.le(needed, room));

// Later: the full amount if every hop had room, or zero. The transaction succeeds either way.
euint64 moved = FHE.select(ok, amount, FHE.asEuint64(0));
```

**Why not zero-knowledge proofs alone?** Whoever makes a proof has to know every secret in it, and here nobody knows both limits. Vouch does use them for one job: every encrypted amount comes with a proof, made in the browser, that it's valid.

**What Zama is used for:** encrypted limits, debts, amounts, deadlines and answers in both contracts, permission for each person to read only their own numbers, and settling in Zama's confidential test USDC (ERC-7984).

## What the contracts guarantee

These rules are enforced onchain, not only in the app.

- **All or nothing.** Every hop is checked before any debt changes, so a payment can't stop halfway.
- **Nobody can owe you more than the limit you gave them.** That's the most you can lose on each person, even if several work together against you.
- **Strangers can't use you.** A payment passes through you only for someone you vouched for, or someone you've paid before and may still owe.
- **Settling can't be faked.** A debt falls only by what the token really moved, and anything extra goes straight back.
- **Nothing is collected without consent.** Collecting needs an agreement from the debtor, waits until the deadline has passed in every time zone, and never takes more than they agreed to or owe. They can stop it at any time before then.
- **Nobody is in charge.** The contracts have no owner, no pause switch and no upgrades, so nobody can change the rules or give themselves access, including us.

## Check it on BscScan

| Contract | Address | Source code |
| --- | --- | --- |
| **Vouch**: limits, debts, payments, settling and history | [`0xF6Cf21c30170542Af6e0D880c85084758A9a1344`](https://testnet.bscscan.com/address/0xF6Cf21c30170542Af6e0D880c85084758A9a1344) | [Verified, exact match](https://repo.sourcify.dev/97/0xF6Cf21c30170542Af6e0D880c85084758A9a1344) |
| **Repayments**: deadlines, reminders and automatic repayment | [`0xecFB1054002A80752613bba03A7371aBB9d003A5`](https://testnet.bscscan.com/address/0xecFB1054002A80752613bba03A7371aBB9d003A5) | [Verified, exact match](https://repo.sourcify.dev/97/0xecFB1054002A80752613bba03A7371aBB9d003A5) |
| **cUSDC**: Zama's confidential test USDC | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) | Made by Zama |

**The $50 bag, from start to finish.** Open any of these and look for the amount: it isn't there. The deadline was set in the past, so that the money could be collected the same day.

| Step | What happened | Transaction |
| ---: | --- | --- |
| 1 | Kenny vouches for Maryam | [`0x08be523f…ac435868`](https://testnet.bscscan.com/tx/0x08be523f37cb828354ad81056aece22287be267e1c5987d33e07a366ac435868) |
| 2 | Maryam vouches for you | [`0xbcdda6ed…45a292d1`](https://testnet.bscscan.com/tx/0xbcdda6edc90afc3fcad04bdedefe6056693d4002deafcb93838f28da45a292d1) |
| 3 | You pay Kenny $50 through Maryam | [`0x75f096dc…44b0170d`](https://testnet.bscscan.com/tx/0x75f096dcfb98dd8ddc2aa9383c42608b571d6f56779d08d427b6641744b0170d) |
| 4 | Kenny sets Maryam a deadline | [`0xe989cf63…3cf9b1bd`](https://testnet.bscscan.com/tx/0xe989cf636be69905c14816e2ae7f8ac43a21c85cee8616f8c03cfbfa3cf9b1bd) |
| 5 | Maryam agrees to repay automatically | [`0x48212b15…4ec67af5`](https://testnet.bscscan.com/tx/0x48212b153987259f3b2b66caaf3eade009ca10762621bf012301edcf4ec67af5) |
| 6 | Kenny collects the $50 | [`0x0cf9f3e2…f83a1a05`](https://testnet.bscscan.com/tx/0x0cf9f3e227a1dfa42855774e4be34c53d4f255e331f769846f4ac56bf83a1a05) |

**Everything else the app can do:**

| What happened | Transaction |
| --- | --- |
| Paid $20 straight from a balance, with no vouch and no debt | [`0xe9f5d6a8…fb4bfaeb`](https://testnet.bscscan.com/tx/0xe9f5d6a80b383f5721fb784405e7aded482400deaee4468a868134e4fb4bfaeb) |
| Tried to pay $150 with a $100 limit: declined, nothing moved | [`0x6273e44d…b6965119`](https://testnet.bscscan.com/tx/0x6273e44d2d6b019c322cc002463803ee5cc52fae6ff668e3ebbc6e27b6965119) |
| Settled a $50 debt in confidential USDC | [`0x10ffaa1e…64f1711f`](https://testnet.bscscan.com/tx/0x10ffaa1ed86bf5d7e21bfefb9bcb0227df473f22e458e649fbbce33564f1711f) |
| Recorded $5 paid back in cash | [`0x6e41f96a…be540f39`](https://testnet.bscscan.com/tx/0x6e41f96a47c3f6adc7ed2411fa08e93297248ee83a6ee831a96bd94ebe540f39) |
| Sent a reminder | [`0x5fbea48a…ab86d43c`](https://testnet.bscscan.com/tx/0x5fbea48aca99b9d092854a45a5e977d3e3f729fe079228eff05a8cd9ab86d43c) |
| Stopped vouching for someone | [`0xeba53ba0…b211c03e`](https://testnet.bscscan.com/tx/0xeba53ba02504413aeeded81289b69c8bed30d38ef94bba752ba64b25b211c03e) |

[The evidence page](docs/EVIDENCE.md) lists these and more, 63 in all, with full hashes, times and gas. It includes every transaction in the demo video, and the purchase filmed for the pitch video, which used an earlier version of the contracts.

These purchases were made between our own test accounts. The money isn't real, but the transactions are.

## Architecture

![How Vouch fits together. In your browser, the Vouch app finds a route, Zama's SDK encrypts what you type, and your wallet signs every change. On BSC testnet, Vouch.sol holds limits, debts, payments and history, Repayments.sol handles deadlines and collecting, and cUSDC is the stablecoin. Zama's network does the maths on encrypted numbers and opens a number only for wallets the contract allowed. Vouch has no server of its own.](docs/images/architecture.webp)

There is no backend and no database. The website is a set of static files, and everything that matters is in the contracts.

**What happens to one payment**

![One payment, step by step. Your browser encrypts $50, and Zama checks the encrypted amount and signs for it without seeing it. Your wallet sends the payment to Vouch.sol. The contract asks if it's inside Maryam's limit for you and Kenny's limit for Maryam, and gets an encrypted yes or no. Both debts are updated by $50 or by an encrypted zero, and the transaction succeeds either way. Everyone else sees who paid whom, but not the amount or the result. Zama opens each number only for the people the contract allowed.](docs/images/one-payment.webp)

**Who can do what**

| Who | Can | Cannot |
| --- | --- | --- |
| **The contracts** | Add, compare and store encrypted numbers | Read any of them, or be changed by anyone |
| **Zama's network** | Do the maths, and open a number for someone the contract allowed | Decrypt with one operator alone. The key is split between several, so enough of them would have to work together |
| **The website** | Show your numbers after you sign | Move anything without your wallet |
| **People in the middle** | See the amount that passed through them | See anyone else's limits or other debts |
| **Everyone else** | See who paid whom, and when | See an amount, a limit, a debt or a result |

**Where to look in the code**

| File or folder | What it does |
| --- | --- |
| [`contracts/contracts/Vouch.sol`](contracts/contracts/Vouch.sol) | The credit network: `vouch`, `pay`, settling, cash and history |
| [`contracts/contracts/Repayments.sol`](contracts/contracts/Repayments.sol) | `setDate`, `remind`, `agree` and `collect`. It can't change a debt itself, only send a debtor's money to Vouch |
| [`contracts/test/`](contracts/test) | Tests by topic. Start with [`privacy.test.ts`](contracts/test/privacy.test.ts) |
| [`web/src/zama/`](web/src/zama) | Encrypting and decrypting in the browser |
| [`web/src/vouch/`](web/src/vouch) | Finding routes, and talking to the contracts |
| [`web/src/app/`](web/src/app) | The app's screens |
| [`docs/PRIVACY.md`](docs/PRIVACY.md) | The full threat model, with [a bug our tests caught](docs/PRIVACY.md#a-bug-our-privacy-tests-caught) and [two gaps our own review found](docs/PRIVACY.md#two-gaps-our-own-review-found), all fixed |

## Run it yourself

### Try the live app

No installation. You need a browser wallet such as MetaMask with three accounts, and a little test BNB in each. It's free from [GHOST](https://ghostchain.io/faucet/bnb-testnet/), [Chainstack](https://faucet.chainstack.com/bnb-testnet-faucet) or [QuickNode](https://faucet.quicknode.com/binance-smart-chain/bnb-testnet), and 0.002 per account is plenty.

Open [vouch-credit.netlify.app](https://vouch-credit.netlify.app). Call the accounts Kenny, Maryam and You. To change account, switch in your wallet, or press **Use another account** on the Wallet page.

1. **As Kenny,** press **Vouch**, enter Maryam's address and $200.
2. **As Maryam,** vouch for your own address with $100.
3. **As Kenny,** press **Request**, enter $50 and copy the link.
4. **As You,** open the link and press **Pay $50.00**. No money leaves your wallet.
5. **As Kenny,** look at Home: Maryam owes you $50. Set a deadline or send a reminder.
6. **As Maryam,** press **Settle up**. The app gives you free test USDC if you need it.
7. **As anyone,** open **Activity** and press **Public view** to see what the rest of the world sees.

To try automatic repayment, set the deadline to today in step 5, and agree to it as Maryam instead of settling. Kenny can collect once the day has ended everywhere, at 12:00 UTC the next day. Maryam needs enough test USDC by then.

### Run the website on your computer

You need [Node.js 24](https://nodejs.org) or later. The website uses the live contracts, so there is nothing else to set up.

```sh
git clone https://github.com/EcstaceeLOR/Vouch.git
cd Vouch/web
npm install
npm run dev
```

Open http://localhost:5173 and follow the same steps as above. The first start can take a minute while it prepares its files.

### Run the tests

```sh
# The app: routes, history, deadlines, links and error messages
cd Vouch/web
npm test

# The contracts, on a local chain with Zama's encryption simulated. No wallet needed.
cd ../contracts
npm install --legacy-peer-deps
npm run build
npm test
```

There are 52 contract tests and 66 app tests, and all of them run on every push. They cover who can read what, declined payments, vetoes, settling, collecting and the cost of the longest route.

### Deploy your own copy

Use a wallet made only for testing. The first command keeps its private key in Hardhat's encrypted keystore, outside this project.

```sh
cd Vouch/contracts
npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY
npm run deploy:testnet -- --deployment-id my-copy
```

The `--deployment-id` matters. Without it, Hardhat finds our record in this project and has nothing new to deploy.

Then copy `web/.env.example` to `web/.env`, fill in the two addresses it prints, and start the website.

### If something goes wrong

| What you see | What to do |
| --- | --- |
| MetaMask warns about the live site | It does this for many addresses on free hosting such as `netlify.app`, before looking at the page. You can continue, or run the website on your computer. |
| The first payment is slow | Your browser downloads a few megabytes of encryption files once. After that it's faster. |
| "This wallet has no test BNB" | Use one of the faucets above. If one sends nothing, try the next. |
| "Nobody connects you to…" | That's correct until someone vouches. Ask for the vouch it suggests, or choose **Pay now**. |
| PowerShell says that scripts are disabled | Type `npm.cmd` and `npx.cmd` instead of `npm` and `npx`. |
| `npm install` reports a conflict in `contracts` | Add `--legacy-peer-deps`. OpenZeppelin's confidential contracts still ask for an older version of Zama's library. |

## Ready for mainnet?

| Area | Where it stands |
| --- | --- |
| ✅ **Fits Zama's limits** | The longest route, four hops, uses 5,093,032 of the 20,000,000 units of encrypted computing allowed per transaction. [A test](contracts/test/cost.test.ts) checks this on every push. |
| ✅ **Small fees** | A payment through one friend uses about 1.4 million gas, which cost 0.00014 test BNB. |
| ✅ **No admin keys** | There is nothing to hand over, and nothing to steal. |
| ✅ **Copes with network trouble** | The app tries again by itself, has a second server to fall back on, and starts encrypting before you press Pay. |
| ⬜ **Audit** | The contracts haven't been audited yet. |
| ⬜ **A real stablecoin** | Settling uses Zama's test cUSDC. Any ERC-7984 token can be set when deploying. |
| ⬜ **Guessing a limit** | Repeated payments can narrow down a hidden limit. A cap of 20 attempts a day slows this but doesn't stop it. |

**What comes next:** an audit, a daily cap that each person sets for the people they vouch for, a way to refuse vouches you didn't ask for, and hiding internet addresses with a mixnet such as Nym.

## What to know before trusting it

- **It runs on a test network and hasn't been audited.** Don't use it with real money.
- **Vouch can't force anyone to repay.** You can lose up to the limits you set, so only vouch for people you trust. If a payment passed through you and the payer never pays you back, you still owe the next person.
- **Amounts are hidden. Relationships are not.** Anyone who knows that an address is yours can see who you're connected to. A separate address for Vouch helps.
- **People in the middle see the amount that passes through them.** They would learn it anyway, because their own debts change by that much.
- **Repeated payments can narrow down a hidden limit.** Each payer gets 20 attempts a day, which slows this down but doesn't stop it.
- **You have to trust Zama's key holders, and the website you open.** If enough key holders worked together, they could decrypt everything. A fake copy of the website could read what you type, so check the address or run it yourself.

The [privacy and threat model](docs/PRIVACY.md) covers each of these in detail.

## License

[Apache 2.0](LICENSE)
