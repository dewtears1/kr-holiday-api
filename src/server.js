// Korean holiday & business-day API, paid per call with USDC on Base (x402).
// Setup follows the CDP x402 seller quickstart (docs.cdp.coinbase.com/x402/quickstart-for-sellers).
import express from "express";
import { createX402Server } from "@coinbase/cdp-sdk/x402";
import { paymentMiddlewareFromHTTPServer } from "@x402/express";
import { describe, parseDate, holidaysOf, addBusinessDays, businessDaysBetween, InputError, YEARS } from "./calendar.js";

const payTo = process.env.X402_PAY_TO;
if (!payTo) throw new Error("Set X402_PAY_TO to the address that should receive payments");
const ENV = process.env.X402_ENV === "development" ? "development" : "production";
const NETWORK = ENV === "production" ? "eip155:8453" : "eip155:84532"; // Base mainnet / Base Sepolia
const PORT = Number(process.env.PORT || 8402);

// One table drives validation, pricing, docs and handlers.
const ROUTES = {
  "/v1/holidays": {
    price: "$0.01",
    description: "All Korean public holidays (incl. substitute holidays) for a year. Query: year=2026|2027",
    example: "/v1/holidays?year=2027",
    run: (q) => holidaysOf(q.year),
  },
  "/v1/is-business-day": {
    price: "$0.002",
    description: "Whether a date is a Korean business day, with weekday and holiday name. Query: date=YYYY-MM-DD",
    example: "/v1/is-business-day?date=2027-02-09",
    run: (q) => describe(parseDate(q.date)),
  },
  "/v1/add-business-days": {
    price: "$0.002",
    description: "Date that is N Korean business days after (or before, if negative) a date. Query: date, days",
    example: "/v1/add-business-days?date=2027-02-05&days=3",
    run: (q) => addBusinessDays(q.date, q.days),
  },
  "/v1/business-days-between": {
    price: "$0.002",
    description: "Number of Korean business days from start to end, inclusive. Query: start, end",
    example: "/v1/business-days-between?start=2027-02-01&end=2027-02-28",
    run: (q) => businessDaysBetween(q.start, q.end),
  },
};

const app = express();
app.disable("x-powered-by");

// Free: discovery document so agents can see what is sold and for how much.
app.get("/", (_req, res) => {
  res.json({
    name: "Korean Holiday & Business-Day API",
    payment: { protocol: "x402", network: NETWORK, asset: "USDC", pay_to: payTo },
    coverage_years: YEARS,
    timezone: "Asia/Seoul (dates are calendar dates, no time component)",
    weekend: ["Sat", "Sun"],
    source: "우주항공청 월력요항 (official Korean calendar data) + designated election holidays",
    endpoints: Object.entries(ROUTES).map(([path, r]) => ({ method: "GET", path, price: r.price, description: r.description, example: r.example })),
  });
});
app.get("/health", (_req, res) => res.json({ ok: true }));

// Validate input BEFORE the payment step, so a bad request never costs the caller anything.
app.use((req, res, next) => {
  const r = req.method === "GET" && ROUTES[req.path];
  if (!r) return next();
  try {
    res.locals.result = r.run(req.query);
    next();
  } catch (e) {
    if (e instanceof InputError) return res.status(400).json({ error: e.message, example: r.example });
    next(e);
  }
});

const server = await createX402Server({
  environment: ENV,
  payToConfig: { type: "address", evm: payTo },
  routes: Object.fromEntries(
    Object.entries(ROUTES).map(([path, r]) => [`GET ${path}`, { price: r.price, networks: [NETWORK], description: r.description }]),
  ),
});
app.use(paymentMiddlewareFromHTTPServer(server));

for (const path of Object.keys(ROUTES)) app.get(path, (_req, res) => res.json(res.locals.result));

app.use((req, res) => res.status(404).json({ error: "not found", see: "/" }));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "internal error" });
});

app.listen(PORT, () => console.log(`KR holiday API on :${PORT} · ${NETWORK} · paying to ${server.payToEvmAddress}`));
