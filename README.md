# wctl

EVM wallet control CLI meant to be operated by AI. Not intended for direct human use.

## How It Works

You open [Claude Code](https://docs.anthropic.com/en/docs/claude-code) (or similar AI coding assistant) in this project directory and tell it what you want in plain English:

- *"swap all my USDT on BSC to USDC on Polygon"*
- *"check my balances across all chains"*
- *"bridge 5 USDC from Polygon to Ethereum"*
- *"transfer 0.1 ETH to 0xABC..."*

The AI reads the codebase, figures out the right command + arguments (chain IDs, token addresses, amounts), and executes it. You never need to run commands manually or look up token contracts — the AI handles all of that.

JSON output is designed for AI to parse and act on, not for human readability.

## Setup

```bash
npm install
cp .env.example .env
# fill in LIFI_API_KEY and ALCHEMY_API_KEY
```

## Accounts

Create `accounts.json` with private keys:

```json
["privkey1", "privkey2"]
```

Or named format:

```json
{
  "main": "privkey1",
  "trading": "privkey2"
}
```

Keys can be with or without `0x` prefix.

## Supported Chains

ethereum, arbitrum, optimism, base, polygon, bsc, avalanche

## Commands

### balances

Read token balances across wallets, chains, and tokens.

```bash
wctl balances --accounts accounts.json --chains polygon,base --tokens native,0x2791...4174
```

### scan

Scan all non-zero token balances via Alchemy.

```bash
wctl scan --accounts accounts.json --chains ethereum,polygon
```

### swap

Single-chain token swap via LI.FI.

```bash
wctl swap --accounts accounts.json --chain polygon --from native --to 0x2791...4174 --amount 1
wctl swap --accounts accounts.json --chain base --from 0x833...0913 --to native --amount max
wctl swap --accounts accounts.json --account-index 1 --chain bsc --from native --to 0x55d3...7955 --amount 0.5 --dry-run
```

### bridge

Cross-chain bridge + swap via LI.FI.

```bash
wctl bridge --accounts accounts.json --from-chain bsc --to-chain polygon --from-token 0x55d3...7955 --to-token 0x2791...4174 --amount max
wctl bridge --accounts accounts.json --from-chain polygon --to-chain ethereum --from-token 0x2791...4174 --to-token 0x2d1f...deee --amount 5 --dry-run
```

### transfer

Direct token transfer (native or ERC20).

```bash
wctl transfer --accounts accounts.json --chain ethereum --token native --to 0xRecipient --amount 0.1
wctl transfer --accounts accounts.json --chain polygon --token 0x2791...4174 --to 0xRecipient --amount max
```

### quote

Read-only LI.FI quote (no wallet needed).

```bash
wctl quote --from-chain polygon --to-chain ethereum --from-token 0x2791...4174 --to-token native --amount 10 --from-address 0xYourAddress
```

## Common Options

| Option | Description |
|---|---|
| `--accounts` | Path to JSON file with private keys |
| `--key` | Single private key directly |
| `--account-index` | Select account from file (0-based) |
| `--amount max` | Use full token balance |
| `--dry-run` | Get quote without executing |
| `--slippage` | Slippage tolerance (default: 0.005) |

## Output

All commands output JSON:

```json
{ "ok": true, "data": { ... } }
{ "ok": false, "error": { "code": "...", "message": "..." } }
```

## Dev

```bash
npm run dev -- swap --chain polygon ...   # run via tsx
npm run build                              # build with tsup
```
