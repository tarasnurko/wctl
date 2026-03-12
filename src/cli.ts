import "dotenv/config";
import { defineCommand, runMain } from "citty";
import balances from "./commands/balances.js";
import swap from "./commands/swap.js";
import bridge from "./commands/bridge.js";
import transfer from "./commands/transfer.js";
import quote from "./commands/quote.js";
import scan from "./commands/scan.js";

const main = defineCommand({
  meta: {
    name: "wctl",
    version: "0.1.0",
    description: "EVM Wallet Control CLI",
  },
  subCommands: {
    balances,
    scan,
    swap,
    bridge,
    transfer,
    quote,
  },
});

runMain(main);
