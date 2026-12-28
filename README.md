# Vouch

[![Contracts](https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml/badge.svg)](https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml)
[![Web app](https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml/badge.svg)](https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml)

**Pay through people who trust you. The amounts stay encrypted.**

**[Open Vouch](https://vouch-credit.netlify.app)** (BSC testnet)

![Vouch's home page: four overlapping circles show a payment passing from you, through friends, to a seller](docs/images/landing.png)

Vouch turns everyday trust into spending power. You vouch for people you know, up to a limit only you can see. They can then pay people they have never met, through a chain of trust that leads back to them. If trust breaks, you veto, and new credit stops at once.

Built for the Zama track of the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).

> **Status: in development.** The contract is live on BSC testnet. The web app covers the whole flow: vouch, pay, request a payment, settle up and stop vouching. Progress is tracked in the [backlog](https://github.com/EcstaceeLOR/Vouch/issues).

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

## Who can see what

| Information | Who can see it |
|---|---|
| A credit limit | Only the person who set it, not even the friend |
| A debt | Only the debtor and the creditor |
| A payment's amount and result | The payer, the payee and the people it passed through |
| How much was settled | The debtor and the creditor |
| Addresses, who vouched for whom, routes, who settled with whom, and timing | Everyone |

### Known limits

- People in the middle of a route can see the amount that passed through them. They would learn it anyway, because their own debts change by that amount.
- A payer learns whether a payment was accepted. Repeated attempts can narrow down a hidden limit. A daily cap slows this but doesn't stop it.
- Vouch can't force anyone to repay. You can lose up to the limits you set, so only vouch for people you trust. If a payment passed through you and the payer never pays you back, you still owe the next person.
- The code has not been audited. Use test tokens only.

The [privacy and threat model](docs/PRIVACY.md) covers what can still be worked out, who you have to trust, and a privacy bug our tests caught.

## Why it needs Zama

The contract has to compare and update secrets that belong to different people who don't share them with each other. Zama's fully homomorphic encryption lets a smart contract do that maths while the numbers stay encrypted.

Zero-knowledge proofs alone wouldn't be enough, because whoever makes the proof has to know every secret in it, and no one here knows both limits. Vouch does use them for one job: Zama's library attaches a proof to every encrypted amount, made in the browser, showing that the amount is valid without revealing it.

## Live contract

| | |
|---|---|
| Network | BSC testnet (chain 97) |
| Address | [`0x3d2CC19d77d49016c54e28857908799e8B0dBFDc`](https://testnet.bscscan.com/address/0x3d2CC19d77d49016c54e28857908799e8B0dBFDc) |
| Source code | [Verified on Sourcify](https://repo.sourcify.dev/97/0x3d2CC19d77d49016c54e28857908799e8B0dBFDc) |
| Deployment | [`0xf5b0b42e…1089047cd1`](https://testnet.bscscan.com/tx/0xf5b0b42ea88c69d84d0652c03eb749d3f2b9ec0edeceee3005a22d1089047cd1) |
| Settles in | [Zama's test cUSDC](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |

### A real run

These transactions were sent through the web app on December 27, 2026. Look for the amounts: they aren't there.

| Step | What happened | Transaction |
|---|---|---|
| 1 | Ada vouches for Bola, up to a hidden limit | [`0xdc3eb21b`](https://testnet.bscscan.com/tx/0xdc3eb21b38904fbdf81ea4de5c65176e59bfab62697c018430370e146bea993c) |
| 2 | Bola vouches for Chidi | [`0x5b06cfc5`](https://testnet.bscscan.com/tx/0x5b06cfc5fc43d15bbd3583a3273cbe2bedac7389809d82f279afed5eff6cf904) |
| 3 | Chidi pays Ada through Bola: accepted | [`0x58b779b4`](https://testnet.bscscan.com/tx/0x58b779b42a657be754257340d2302684f0dbfcaace1d602f6b150dd1244a1695) |
| 4 | Bola vetoes Chidi | [`0x6ec68557`](https://testnet.bscscan.com/tx/0x6ec6855785e097706ba5037f82409fa545b8d095c0a9a67f188d1e9262e3e157) |
| 5 | Chidi tries to pay again: declined | [`0x6751961a`](https://testnet.bscscan.com/tx/0x6751961a3a78d6434692581209d82d376ea13187dd5577a19e7aab0a07e50169) |
| 6 | Chidi settles with Bola in confidential USDC | [`0x6e94c567`](https://testnet.bscscan.com/tx/0x6e94c56738dd75a5e10d9fa1535e5c928627b23e8894ed4b972b8f67342c3fd6) |

### Cost of a payment

Zama limits how much encrypted computing one transaction can do, measured in HCU. Four hops is the longest route Vouch allows, and it uses about a quarter of the limit.

| Hops | Total HCU (limit 20,000,000) | HCU in sequence (limit 5,000,000) |
|---|---|---|
| 1 | 1,377,032 | 934,000 |
| 2 | 2,580,032 | 959,000 |
| 3 | 3,783,032 | 984,000 |
| 4 | 4,986,032 | 1,009,000 |

`contracts/test/cost.test.ts` measures this on every push. The limits were read from Zama's contract on BSC testnet.

The fee doesn't reveal the result either: on the same route, [an accepted payment](https://testnet.bscscan.com/tx/0x298b60c5ff68b0c40f17ecca32ee50d9353896ac9a779554c52001e958e6e0bc) and [a declined one](https://testnet.bscscan.com/tx/0xa04cd00c35c21e6ca67debce44f71a15cdb0caa07149f5eac4ca7d52ea41a87f) both used exactly 895,728 gas.

## The app

![The app's home screen: what you're owed, what you owe, your people with how much of each limit is used, and recent payments](docs/images/home.png)

- **Paying moves no money.** The Pay screen says who you'll owe and how much before you confirm. You settle up later.
- **You can stop vouching at any time.** What someone already owes you stays, and nobody else can tell that you stopped.
- **One signature shows all your numbers.** They stay covered until you unlock them, and update by themselves.
- **Payment links and codes.** A seller makes a request and the page changes to "paid" once the payment is accepted.
- **A history that explains every debt.** If a payment passes through you, you can see who paid whom, how much, and what that means for you. Settling up is recorded too.
- **Automatic routes.** Vouch finds who a payment can go through, and offers another way if it's declined.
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

In Windows PowerShell, use `npx.cmd` and `npm.cmd` if scripts are blocked. To use your own copy in the web app, set `VITE_VOUCH_ADDRESS` as shown in `web/.env.example`.

`--legacy-peer-deps` is needed because OpenZeppelin's confidential contracts still ask for an older version of Zama's library.

## Project layout

| Path | What it is |
|---|---|
| `contracts/contracts/Vouch.sol` | The credit network |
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
