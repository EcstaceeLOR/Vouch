# Privacy and threat model

What Vouch hides, what it doesn't, who you have to trust, and how each claim can be checked.

## The secret worth protecting

A credit limit says how much one person trusts another. Shown publicly, it embarrasses friends, tells rivals who a trader depends on, and makes cutting someone off a public event. Vouch lets a contract act on those numbers without anyone else learning them.

## What is hidden

| Information | Who can decrypt it |
|---|---|
| A credit limit | The person who set it. Not the friend it is for |
| A debt | The debtor and the creditor |
| A payment's amount and result | The payer, the payee and the people it passed through |
| Which limit stopped a declined payment | Nobody |
| Whether a limit change was a raise, a cut or a veto | The person who made it |
| How much a settlement paid, or how much of a debt was written down | The debtor and the creditor |
| The date someone would like to be paid by | The debtor and the creditor |
| The most a creditor may collect, and how much they did | The debtor and the creditor |

## What is public

- Every address, and who has vouched for whom.
- The route and time of every payment.
- Who settled with whom, or wrote down whose debt, and when.
- Who set someone a date to pay by, or reminded them, and when.
- Who agreed that whom may collect from them, who stopped that, and who tried to collect, and when. The first time, the token also shows that you let the repayments contract move your confidential USDC.
- How much USDC someone turns into confidential USDC. What they do with it afterwards is hidden.

**This is the biggest limit of the design.** Vouch hides amounts, not relationships. Anyone who can link an address to a person can see that person's connections. Using a separate address for Vouch helps.

## What people can still work out

**People in the middle of a route see the amount and the result.** They would learn both anyway, because their own two debts change by that amount. So the contract lets them read the payment, and the app can show them where a debt came from.

**A payer can narrow down a hidden limit.** Each payment answers one yes-or-no question: is there enough room on the whole route? Each payer gets 20 attempts per day, which slows guessing but doesn't stop it, since 20 well-chosen guesses can get close to the number. Three things make it less useful:

- It measures the room left at the tightest point of the route, not one person's limit.
- Every accepted guess creates a real debt, which also changes the answer to the next guess.
- Every attempt is public, so a burst of them is easy to notice.

**A friend can notice a veto.** Their payments start being declined. They can't tell which person on the route caused it, unless the route has only one.

**A reminder hints that there is a debt.** The amount and the date stay hidden, but people rarely remind someone who owes them nothing. It also suggests that an earlier payment wasn't declined. The app offers a message to send privately instead, which nobody else sees. Agreeing to a collection hints at a debt in the same way.

**A creditor can learn something about a balance.** If you let someone collect and you don't have that much, nothing moves, and they can tell. By trying smaller amounts they could work out roughly what you have. That only covers balances below what you agreed to, and each try that works really takes the money.

**Changes are visible, even though their content isn't.** Everyone sees that Bola updated Chidi's limit. Nobody else can tell which way.

## How the design protects people

- **A declined payment looks like an accepted one.** The transaction succeeds either way, emits the same event and updates the same records. On one live route, [a declined payment](https://testnet.bscscan.com/tx/0x6273e44d2d6b019c322cc002463803ee5cc52fae6ff668e3ebbc6e27b6965119) used 1,419,971 gas and [an accepted one](https://testnet.bscscan.com/tx/0x82ad2e5a6a6089254d4f6026e0246778bd6f1bdbe29109bb6d4c0b85f5f92047) used 1,419,995. The difference of 24 comes from zero bytes in the random encrypted data. A payment's fee does depend on public things, such as the length of the route and how many payments its people have had.
- **A veto is a limit of zero.** It uses the same function and event as any other change.
- **All or nothing.** Every hop is checked before any debt changes, so a payment can't stop halfway.
- **Each debt has its own encrypted starting value.** See the next section.
- **Encrypted amounts are used once.** An encrypted value has a public fingerprint, so sending the same one twice would show that two amounts are equal. The web app never reuses one.
- **Amounts can't overflow.** Limits and payments are capped at 2^60 units.
- **Settling can't fake a repayment.** Debt falls only by what the token contract really moved. Anything extra goes back in the same transaction.
- **Collecting stays within what was agreed.** The repayments contract can only send a debtor's money to Vouch, to pay off the debt to the one creditor they chose. It waits until the date has ended everywhere, and checks the encrypted date and maximum itself. If the debt was paid and there's a new one, the debtor has to agree again.
- **A failed collection looks like any other.** Too early, or without enough money there, the transaction still succeeds and moves nothing, so nobody else learns the date or the balance.
- **No administrator.** The contracts have no owner, pause switch or upgrade path, so nobody can change the rules or grant themselves access.

## A bug our privacy tests caught

Permission to decrypt belongs to an encrypted value's fingerprint, and the same calculation on the same inputs gives the same fingerprint.

In an early version, every new debt started from the same encrypted zero. The first payment along a route then did the same calculation at each hop, so all the debts ended up sharing one fingerprint, and one set of permissions. Chidi could decrypt what Bola owed Ada.

Each debt now starts from its own random value minus itself: still zero, but unique. A test sends a payment along the longest route and checks that all eight debts are distinct and that each of the five people can read only their own.

## Two gaps our own review found

Anyone can vouch for anyone. An earlier version of the contract let a payment go in either direction along a vouch, so a stranger could vouch for you, uninvited, and then use you in a route. They could never move money or read an amount, but a payment of zero still answered yes or no. That caused two problems:

- **A veto could be noticed.** If Bola owed Ada money when Ada cut the limit, the stranger's payment of zero through Bola to Ada changed from accepted to declined.
- **An agreement could be cancelled.** Two payments of zero between a debtor and a creditor looked like an old debt being paid and a new one starting, so the debtor had to agree to automatic repayment again.

A route now needs each person to have vouched for the one before, or to have paid them earlier and so possibly owe them. A payment of zero is always accepted, so it never answers a question. Tests cover both.

## Paying now instead of later

Someone can also pay straight from their balance. This is an ordinary transfer of confidential USDC and doesn't go through Vouch's contracts. The payer and the payee can read the amount. Everyone can see the two addresses and the time, and that it wasn't a payment on credit.

The app finds these payments by asking a public server for transfers to or from your address, then saves them in your browser. That server only searches about the last hour, so a payee who was away longer needs the payer's receipt link to see it listed. The balance is right either way. The app accepts a receipt only if the network shows a transfer of the real token to that person, and it doesn't call the payment made until the amount has been decrypted.

When two people have no route between them, the app suggests which vouch would connect them. It works that out from who vouches for whom, which is already public, and suggests only people you know and the person you're paying.

## Who you have to trust

| Who | What for |
|---|---|
| Zama's network | It does the encrypted computing and holds the decryption key, split between several operators. If enough of them worked together, they could decrypt everything |
| The token | Settlement uses Zama's test version of confidential USDC |
| The website | It handles your numbers before they are encrypted. A tampered copy could steal them, so check the address or run it yourself |
| Your wallet and device | Anyone who controls your wallet can read what you can read |
| Network servers | BSC servers and Zama's service see your internet address and which encrypted values you ask about, but not the amounts. Vouch doesn't hide your internet address |

Permission to decrypt is a free signature, saved in your browser until it expires. **Lock** or **Disconnect** on the Wallet page removes it. Nicknames and payment notes also stay in your browser, because a public name would show who knows whom.

A payment link holds your address, the amount, and the name and note you add. An invite link holds your address and name. When you ask for someone else to be vouched for, the link holds their address, the name you use for them, and your own name. A receipt link holds only a transaction, and shows the amount only to the two people in it. These details come after the `#`, which browsers don't send to the website, but anyone who gets the link can read them.

## What Vouch can't prevent

- **Someone not repaying.** The contract records debts, but nothing is collected unless the debtor agreed to it in advance. They can still stop it, or move their money away first.
- **People working together against you.** If you vouch for Chidi, Chidi can spend that credit with a partner and never repay. You can lose up to the limit you set, never more.
- **Uninvited vouches.** Anyone can vouch for any address. That can't create a debt for you, but it can clutter your list, and that person can then add empty settlements to your history. They can't use you in a payment. They can also send you reminders, but the app only shows those from people you owe. You can hide them in the app. The app also follows only the first 40 connections in each direction, so a determined attacker could hide some routes.

## Check it yourself

| Claim | Where |
|---|---|
| Only the voucher can read a limit | `contracts/test/privacy.test.ts` |
| Outsiders can't read a payment, and nobody can read a debt between two other people | `contracts/test/privacy.test.ts` |
| Only the people in a line of history can read its amount | `contracts/test/history.test.ts` |
| Only the two people involved can read a pay-by date | `contracts/test/repayments.test.ts` |
| Nothing is collected before the date, beyond what was agreed, or after the debtor stopped it | `contracts/test/repayments.test.ts` |
| Debts on one route never share permissions | `contracts/test/privacy.test.ts` |
| Declined and accepted payments look the same | `contracts/test/privacy.test.ts`, and on BSC testnet: [accepted](https://testnet.bscscan.com/tx/0x68ba989dfbb4ceac38bbae5b0c08fa0639e208d9df336fc0bed341f5132a6af9), [declined](https://testnet.bscscan.com/tx/0x34d51f98994c584c97b2370373401495713cd8c849a84f2cb1083a2200fc4faf) |
| A veto looks like a raise | `contracts/test/veto.test.ts` |
| Overpaying a debt returns the extra | `contracts/test/settle.test.ts` |

## Before using real money

1. An independent audit of the contract.
2. Stronger protection against guessing, such as a daily cap set by each voucher or rounding limits to coarse steps.
3. A way to refuse uninvited vouches in the contract, not only hide them in the app.
4. Hiding relationships as well as amounts, which is an open research problem for this kind of network.
5. Hiding internet addresses, for example by sending traffic through a mixnet such as Nym.
