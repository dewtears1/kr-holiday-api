// One real x402 test purchase on Agent Trust Search (trust.llorm.com), paid
// from the test wallet (TEST_WALLET_KEY). Uses /precheck: 20 free calls a day,
// then $0.002 each. Calls it until a 402 comes back, then pays exactly once.
// Refuses any price above MAX_ATOMIC.
import { wrapFetchWithPaymentFromConfig, decodePaymentResponseHeader } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";

const TARGET = "https://kr-holiday-api.onrender.com/v1/holidays?year=2027";
const URL = "https://trust.llorm.com/api/trust/v1/precheck?max_price_usd=0.05&url=" + encodeURIComponent(TARGET);
const MAX_ATOMIC = 10_000n; // 0.01 USDC (6 decimals)

let key = (process.env.TEST_WALLET_KEY || "").trim();
if (!key) throw new Error("TEST_WALLET_KEY secret is missing");
if (!key.startsWith("0x")) key = "0x" + key;
const account = privateKeyToAccount(key);
console.log("buyer", account.address);

const selector = (_v, reqs) => {
  const ok = reqs.find((r) => BigInt(r.amount ?? r.maxAmountRequired ?? "999999999999") <= MAX_ATOMIC);
  if (!ok) throw new Error("refusing payment: " + JSON.stringify(reqs));
  console.log("paying", JSON.stringify(ok));
  return ok;
};
const scheme = new ExactEvmScheme(account);
const pay = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [
    { network: "eip155:8453", client: scheme },
    { network: "base", client: scheme, x402Version: 1 },
  ],
  paymentRequirementsSelector: selector,
});

for (let i = 1; i <= 25; i++) {
  const r = await fetch(URL);
  console.log(`free call ${i}: HTTP ${r.status}`);
  if (r.status !== 402) { await r.text(); continue; }
  console.log("402 body", (await r.text()).slice(0, 800));
  const res = await pay(URL);
  const text = await res.text();
  console.log(`paid call: HTTP ${res.status}`);
  console.log(text.slice(0, 1200));
  const ph = res.headers.get("PAYMENT-RESPONSE") || res.headers.get("X-PAYMENT-RESPONSE");
  if (ph) console.log("payment response", JSON.stringify(decodePaymentResponseHeader(ph)));
  process.exit(res.ok ? 0 : 1);
}
console.log("never got a 402 within 25 calls");
process.exit(1);
