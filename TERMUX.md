# Run the live swap from Termux (Mehmet's steps)

One-time setup, about 5 minutes. The private key stays on your phone; it is
never sent to chat.

## 1. Create the testnet account (browser, once)

Open https://portal.hedera.com and sign up. The portal creates a Hedera
testnet account funded with test HBAR. On the dashboard, copy two values:

- your **Account ID** (looks like `0.0.1234567`)
- your **ECDSA private key** (DER encoded, starts with `3030...` or a
  64-character hex string)

Keep the key on the phone only.

## 2. In Termux, unpack and install (once)

```bash
cd ~/probly10
tar -xzf ~/downloads/ethglobal-hedera-agent.tar.gz
cd ethglobal-hedera-agent
npm install
npm test
```

## 3. Set your keys for this session (each new Termux session)

Replace the two values with yours. Type them in Termux only.

```bash
export HEDERA_ACCOUNT_ID=0.0.xxxxx
export HEDERA_OPERATOR_KEY=<your ECDSA testnet private key>
```

## 4. Dry run first (sends nothing)

```bash
node src/agent.js --amount 10
```

Read the decision. If it says "Decision: swap", continue.

## 5. Execute the swap

```bash
node src/agent.js --execute --amount 10
```

The output ends with a HashScan testnet link. Send that link back so the
submission can cite the transaction.

## Notes

- Testnet HBAR has no real value; the swap costs only test HBAR.
- If the agent decides to hold, nothing is sent. Run it again later or with
  a smaller `--amount`.
- If you see "HEDERA_OPERATOR_KEY is not set", repeat step 3 in the same
  Termux session.
