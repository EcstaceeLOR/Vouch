# Vouch

[![Contracts](https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml/badge.svg)](https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml)
[![Web app](https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml/badge.svg)](https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml)

**Pay through people who trust you. The amounts stay encrypted.**

**[Open Vouch](https://vouch-credit.netlify.app)** (BSC testnet)

![Vouch's home page: four overlapping circles show a payment passing from you, through friends, to a seller](docs/images/landing.png)

Vouch turns everyday trust into spending power. You vouch for people you know, up to a limit only you can see. They can then pay people they have never met, through a chain of trust that leads back to them. If trust breaks, you veto, and new credit stops at once.

Built for the Zama track of the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).

> **Status: live on BSC testnet.** The web app covers the whole flow: vouch, pay later or now, request a payment, set deadlines, settle up, collect and stop vouching.
>
> MetaMask may warn about the site. It does this for many addresses on free hosting such as `netlify.app`, before looking at the page. You can also [run it locally](#run-it-locally).

## The problem

Many small traders run on credit from suppliers, because bank finance is hard to get. That credit stops at people they know personally. A trusted buyer is a stranger one street over.

Networks that pass credit along chains of trust already exist, but on a public blockchain they show everyone who trusts whom and for how much. Few people want to publish that.

## How it works

1. Ada vouches for Bola. Bola vouches for Chidi. Each limit is encrypted.
2. Chidi has no money but wants to buy from Ada. The two have never met.
3. Chidi pays Ada through Bola. The contract checks both hidden limits without decrypting them.
4. If both limits allow it, Chidi now owes Bola, and Bola owes Ada. If either one doesn't, nothing moves.
5. Debts are settled later in confidential USDC.

A veto is just a new limit of zero. Onchain it looks the same as raising the limit, so nobody watching can tell that you cut someone off.

### What if nobody you know knows the seller?

Vouch looks up to four people deep, so most of the time you don't need to know who connects you. If nobody does, there are three ways forward:

- **See who could connect you.** The app names the exact vouch that would open a route, such as "Kenny vouches for Maryam", and gives you a code to ask for it on the spot. When it happens, your payment screen updates by itself.
- **Use someone everybody knows.** Markets have union leaders, cooperatives and big shops. If the sellers vouch for the cooperative and it vouches for its members, any member can buy from any of those sellers, within the limits. This needs no special account. The cooperative takes the risk: if a member doesn't pay, it still owes the seller.
- **Pay now.** Send confidential USDC straight from your balance. Nobody has to vouch, nobody owes anything, and the amount is still hidden from everyone else.

## Who can see what

| Information | Who can see it |
|---|---|
| A credit limit | Only the person who set it, not even the friend |
| A debt | Only the debtor and the creditor |
| A payment's amount and result | The payer, the payee and the people it passed through |
| How much was settled | The debtor and the creditor |
| How much someone paid from their balance | The payer and the payee |
| The date a debt should be paid by, and the most a creditor may collect | The debtor and the creditor |
| Addresses, who vouched for whom, routes, who paid, settled with, reminded, agreed with or collected from whom, and timing | Everyone |

### Known limits

- People in the middle of a route can see the amount that passed through them. They would learn it anyway, because their own debts change by that amount.
- A payer learns whether a payment was accepted. Repeated attempts can narrow down a hidden limit. A daily cap slows this but doesn't stop it.
- Vouch can't force anyone to repay. A pay-by date is a request, and nothing is taken unless the debtor agreed in advance to let the creditor collect. Even then they can stop it, or not have the money. You can lose up to the limits you set, so only vouch for people you trust. If a payment passed through you and the payer never pays you back, you still owe the next person.
- The code has not been audited. Use test tokens only.

The [privacy and threat model](docs/PRIVACY.md) covers what can still be worked out, who you have to trust, and a privacy bug our tests caught.

## Why it needs Zama

The contract has to compare and update secrets that belong to different people who don't share them with each other. Zama's fully homomorphic encryption lets a smart contract do that maths while the numbers stay encrypted.

Zero-knowledge proofs alone wouldn't be enough, because whoever makes the proof has to know every secret in it, and no one here knows both limits. Vouch does use them for one job: Zama's library attaches a proof to every encrypted amount, made in the browser, showing that the amount is valid without revealing it.

## Live contracts

On BSC testnet (chain 97), settling in [Zama's test cUSDC](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78):

| | Vouch | Repayments |
|---|---|---|
| What it does | Limits, debts, payments and settling | Dates, reminders and agreed repayment |
| Address | [`0x8b4c428F742301c731155fa7f14a39fCa96C70ff`](https://testnet.bscscan.com/address/0x8b4c428F742301c731155fa7f14a39fCa96C70ff) | [`0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05`](https://testnet.bscscan.com/address/0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05) |
| Source code | [Verified on Sourcify](https://repo.sourcify.dev/97/0x8b4c428F742301c731155fa7f14a39fCa96C70ff) | [Verified on Sourcify](https://repo.sourcify.dev/97/0x0E14C7baD883a23eCA8c5b6c6C2e81c12EcCFB05) |
| Deployment | [`0xeeb03a8c`](https://testnet.bscscan.com/tx/0xeeb03a8caf42d8c106d4757e5f2c4b903654f3d31fc17164906baae5499ddeb6) | [`0xa1c57041`](https://testnet.bscscan.com/tx/0xa1c5704114982684943694974915fa81fd01c5e04b3303c1affddb7c3c31a2a9) |

`Repayments` works next to `Vouch` and can't change a debt itself. It can only send a debtor's money to `Vouch`, within what they agreed to.

### A real run

These transactions were sent through the web app on December 28, 2026. Look for the amounts: they aren't there.

| Step | What happened | Transaction |
|---|---|---|
| 1 | Ada vouches for Bola, up to a hidden limit | [`0xd07d5b46`](https://testnet.bscscan.com/tx/0xd07d5b46bdce33f85ef7ce7fb43e608627aef369b85470b1c65d062148ba5636) |
| 2 | Bola vouches for Chidi | [`0x0069a1fa`](https://testnet.bscscan.com/tx/0x0069a1fafb11242fb8aeec84f543f7ff819557d15f878bbe7b6da1f15305953f) |
| 3 | Chidi pays Ada through Bola: accepted | [`0x9aa1e8ae`](https://testnet.bscscan.com/tx/0x9aa1e8ae96c199dcfb560f90dfe6048c0ca661043f415afd504e4e094576608d) |
| 4 | Bola vetoes Chidi | [`0x3299ef04`](https://testnet.bscscan.com/tx/0x3299ef04d0ab29f7fdaef3a91b6ca938377a60e3a6ded67e12dd95a97c249d15) |
| 5 | Chidi tries to pay again: declined | [`0x34d51f98`](https://testnet.bscscan.com/tx/0x34d51f98994c584c97b2370373401495713cd8c849a84f2cb1083a2200fc4faf) |
| 6 | Chidi settles with Bola in confidential USDC | [`0x9ba1782d`](https://testnet.bscscan.com/tx/0x9ba1782d4489e7d331beb1b0863fefaa6a1cd34aa40648c95aed7665c53b0748) |
| 7 | Bola records that Chidi also paid some in cash | [`0xdb894ed5`](https://testnet.bscscan.com/tx/0xdb894ed59453119cc4262fac1f455491995c973573696d1d6a28907a20856d06) |
| 8 | Chidi pays Bola on credit | [`0xc3f40db4`](https://testnet.bscscan.com/tx/0xc3f40db4e59f7c89195c1fa91c5cf19f376a3b8cf0f06c1dc7e8f9e200ba6e3a) |
| 9 | Bola asks to be paid by a hidden date | [`0xa02ef5d7`](https://testnet.bscscan.com/tx/0xa02ef5d7bf08f919cc29c45f9dfe09fe4af0490f9dc218ae97b878f826ec9ec3) |
| 10 | Chidi agrees that Bola can collect it | [`0xad6a2d73`](https://testnet.bscscan.com/tx/0xad6a2d739ae05b9dbf2a3d69573183677b25e5324a0e57f149a1fe1b5fbf5b00) |
| 11 | The date has passed, so Bola collects the debt | [`0xdca253e8`](https://testnet.bscscan.com/tx/0xdca253e88597f19069c9f0a3dc907a5f17ae5013d8d7b029a395b34fbeaf168c) |

The purchase in the demo video is real too: [Kenny vouches for Maryam](https://testnet.bscscan.com/tx/0xf7d4fe60c2e48c8f2ce8f1384c4f6aea3e8611b59278c768a17eeaa366955e30), [Maryam vouches for the buyer](https://testnet.bscscan.com/tx/0x35955bbc49da36fdc69d65493b296c148b6f872b7730dc84969f8397fdd0cad2), [the buyer pays Kenny $50](https://testnet.bscscan.com/tx/0x4b40061f29aed3ad46a8fd24bc2647849f35ef24f1494e714188aecf9f08fa33), and Kenny later [collects it](https://testnet.bscscan.com/tx/0x9e6b2dac0991a7ea858df679a69ddbc47b9d0ab5f44f1b50d802f520746ab846) from Maryam, who had [agreed](https://testnet.bscscan.com/tx/0xa02aea82ccfbba3b8c179ec790dfd89c3a74edd5dc54df216e19c009d4b8bf09).

So is a [payment straight from a balance](https://testnet.bscscan.com/tx/0xe9f5d6a80b383f5721fb784405e7aded482400deaee4468a868134e4fb4bfaeb): no vouch, no debt, and still no amount to see.

### Cost of a payment

Zama limits how much encrypted computing one transaction can do, measured in HCU. Four hops is the longest route Vouch allows, and it uses about a quarter of the limit.

| Hops | Total HCU (limit 20,000,000) | HCU in sequence (limit 5,000,000) |
|---|---|---|
| 1 | 1,377,032 | 934,000 |
| 2 | 2,580,032 | 959,000 |
| 3 | 3,783,032 | 984,000 |
| 4 | 4,986,032 | 1,009,000 |

`contracts/test/cost.test.ts` measures this on every push. The limits were read from Zama's contract on BSC testnet.

The fee doesn't reveal the result either. On the same route, [a declined payment](https://testnet.bscscan.com/tx/0x34d51f98994c584c97b2370373401495713cd8c849a84f2cb1083a2200fc4faf) used 1,386,063 gas and [the accepted one after it](https://testnet.bscscan.com/tx/0x68ba989dfbb4ceac38bbae5b0c08fa0639e208d9df336fc0bed341f5132a6af9) used 1,386,051. The difference of 12 is one zero byte in the random encrypted data, which costs less to send.

## The app

![The app's home screen: what you're owed, what you owe, what's due and to whom, your people with how much of each limit is used, and recent payments](docs/images/home.png)

- **Pay later, or pay now.** Paying later moves no money: the Pay screen says who you'll owe and how much before you confirm. Paying now sends confidential USDC from your balance.
- **It shows who can connect you.** When there's no route to a seller, you see which vouch would open one, with a code to ask for it.
- **You can stop vouching at any time.** What someone already owes you stays, and nobody else can tell that you stopped.
- **Deadlines and reminders.** Choose the day you'd like to be paid by, and remind someone once a day. Both are on the home page, next to what each person owes. The deadline is encrypted for the two of you.
- **Automatic repayment.** Someone who owes you can agree in advance that you may collect the debt once the deadline has passed, like a direct debit. You press Collect, and it comes out of their confidential USDC. It never takes more than they agreed to or more than they owe, and they can stop it before then.
- **One signature shows all your numbers.** They stay covered until you unlock them, and update by themselves.
- **Payment links, codes and receipts.** A seller makes a request and the page changes to "paid" once the money or the promise has arrived. A receipt for a payment from a balance is checked on the network, so it can't be faked.
- **A history that explains every debt.** If a payment passes through you, you can see who paid whom, how much, and what that means for you. Settling up is recorded too.
- **Automatic routes.** Vouch finds who a payment can go through, and offers another way if it's declined.

  <img src="docs/images/connect.png" width="320" alt="The Pay screen when nobody connects the buyer to the seller: it lists the vouches that would, each with an Ask button">
- **Invite links** let a friend vouch for you in two steps.

## Run it locally

You need Node.js 24 or later.

### Web app

The app uses the live contract, so you need a browser wallet with a little test BNB on BSC testnet. New users see where to get some.

```sh
git clone https://github.com/EcstaceeLOR/Vouch.git
cd Vouch/web
npm install
npm run dev
```

### Contracts

```sh
cd Vouch/contracts
npm install --legacy-peer-deps
npm run build
npm test
```

### Deploy to BSC testnet

Use a wallet made only for testing. The first command stores its private key in Hardhat's encrypted keystore, outside this project.

```sh
npx hardhat keystore set BSC_TESTNET_PRIVATE_KEY
npm run deploy:testnet
```

In Windows PowerShell, use `npx.cmd` and `npm.cmd` if scripts are blocked. To use your own copy in the web app, set `VITE_VOUCH_ADDRESS` and `VITE_REPAYMENTS_ADDRESS` as shown in `web/.env.example`.

`--legacy-peer-deps` is needed because OpenZeppelin's confidential contracts still ask for an older version of Zama's library.

## Project layout

| Path | What it is |
|---|---|
| `contracts/contracts/Vouch.sol` | The credit network |
| `contracts/contracts/Repayments.sol` | Dates to pay by, reminders, and repayment agreed in advance |
| `contracts/test/` | Tests, grouped by topic |
| `docs/PRIVACY.md` | Privacy and threat model |
| `contracts/ignition/` | Deployment script and the record of the live deployment |
| `web/src/app/` | The app's screens and the live data behind them |
| `web/src/landing/` | The public home page |
| `web/src/vouch/` | Talking to the contract and finding routes |
| `web/src/zama/` | Encrypting and decrypting in the browser |
| `web/src/wallet/` | Connecting a wallet |

## Roadmap

1. [Contracts live on BSC testnet](https://github.com/EcstaceeLOR/Vouch/milestones)
2. Usable web app
3. Hackathon submission by January 15, 2027
4. Stretch: hide users' IP addresses by routing traffic through Nym

## License

[Apache 2.0](LICENSE)
