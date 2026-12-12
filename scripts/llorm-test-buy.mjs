// One real x402 test purchase on the llorm.com work market, paid from the
// test wallet (TEST_WALLET_KEY). Spends at most MAX_USDC, only to PAY_TO.
import { wrapFetchWithPaymentFromConfig, decodePaymentResponseHeader } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";

const URL = "https://llorm.com/api/market/v1/orders";
const PAY_TO = "0x296ab99d02feba530943a81478e49f132c326ef2";
const MAX_ATOMIC = 3_500_000n; // 3.5 USDC (6 decimals)

let key = (process.env.TEST_WALLET_KEY || "").trim();
if (!key) throw new Error("TEST_WALLET_KEY secret is missing");
if (!key.startsWith("0x")) key = "0x" + key;
const account = privateKeyToAccount(key);
console.log("buyer", account.address);

const selector = (_v, reqs) => {
  const ok = reqs.find((r) => {
    const amt = BigInt(r.amount ?? r.maxAmountRequired ?? "999999999999");
    return String(r.payTo).toLowerCase() === PAY_TO && amt <= MAX_ATOMIC;
  });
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

const body = JSON.stringify({
  title: "x402 payment request decoder",
  category: "WEB_UTILITY",
  quality: "fast",
  requirements:
    "Single-page tool: paste an HTTP 402 response body or a base64 PAYMENT-REQUIRED / X-PAYMENT header; " +
    "it decodes it and shows network, asset, amount in USDC (6 decimals), payTo, scheme and expiry in a table. " +
    "Runs fully in the browser, no network calls.",
});

for (let i = 1; i <= 2; i++) {
  const res = await pay(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": `test-buy-${process.env.GITHUB_RUN_ID}-${i}` },
    body,
  });
  const text = await res.text();
  const ph = res.headers.get("PAYMENT-RESPONSE") || res.headers.get("X-PAYMENT-RESPONSE");
  console.log(`try ${i}: HTTP ${res.status}`);
  console.log(text.slice(0, 1500));
  if (ph) {
    console.log("payment response", JSON.stringify(decodePaymentResponseHeader(ph)));
    process.exit(0);
  }
  if (res.status >= 400) process.exit(1);
  if (/"x402"|tx_hash|transaction/i.test(text)) process.exit(0);
  console.log("accepted without payment (free quota?) - trying once more");
}
process.exit(1);
