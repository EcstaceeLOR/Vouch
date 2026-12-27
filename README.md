# VetoVouch

[![Contracts](https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml/badge.svg)](https://github.com/EcstaceeLOR/Vouch/actions/workflows/contracts.yml)
[![Web app](https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml/badge.svg)](https://github.com/EcstaceeLOR/Vouch/actions/workflows/web.yml)

**Pay through people who trust you. Nobody sees how much.**

VetoVouch turns everyday trust into spending power. You vouch for people you know, up to a limit only you can see. They can then pay people they have never met, through a chain of trust that leads back to them. If trust breaks, you veto, and new credit stops at once.

Built for the Zama track of the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon).

> **Status: in development.** The contract and a guided demo work locally. Nothing is deployed yet. Progress is tracked in the [backlog](https://github.com/EcstaceeLOR/Vouch/issues).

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
| A payment's amount and result | The payer and the payee |
| Addresses, who vouched for whom, routes and timing | Everyone |

### Known limits

- People in the middle of a route can work out the amount that passed through them, because their own debts change by that amount.
- A payer learns whether a payment was accepted. Repeated attempts could narrow down a hidden limit, so attempts are capped per day.
- VetoVouch can't force anyone to repay. You can lose up to the limits you set, so only vouch for people you trust.
- The code has not been audited. Use test tokens only.

## Why it needs Zama

The contract has to compare and update secrets that belong to different people who don't share them with each other. Zama's fully homomorphic encryption lets a smart contract do that maths while the numbers stay encrypted.

## Run it locally

You need Node.js 24 or later.

### Web app

The guided demo works without a wallet or a deployed contract.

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

`--legacy-peer-deps` is needed because OpenZeppelin's confidential contracts still ask for an older version of Zama's library.

## Project layout

| Path | What it is |
|---|---|
| `contracts/contracts/VetoVouch.sol` | The credit network |
| `contracts/test/` | Tests, grouped by topic |
| `contracts/ignition/` | Deployment script |
| `web/src/demo/` | The guided demo and its rules, which copy the contract's |
| `web/src/zama/` | Encrypting and decrypting in the browser |
| `web/src/wallet/` | Connecting a wallet |

## Roadmap

1. [Contracts live on BSC testnet](https://github.com/EcstaceeLOR/Vouch/milestones)
2. Usable web app
3. Hackathon submission by January 15, 2027
4. Stretch: hide users' IP addresses by routing traffic through Nym

## License

[Apache 2.0](LICENSE)
