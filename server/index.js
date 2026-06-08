import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function loadLocalEnv() {
  const envPath = path.join(rootDir, ".env");

  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;

    const [key, ...valueParts] = trimmed.split("=");
    process.env[key] ??= valueParts.join("=").replace(/^["']|["']$/g, "");
  }
}

loadLocalEnv();

const app = express();
const port = Number(process.env.PORT || 3001);

app.post("/api/payments/webhook", express.raw({ type: "application/json" }), (request, response) => {
  // Add Stripe signature verification before using webhook data in production.
  console.log("Stripe webhook received:", request.headers["stripe-signature"] ? "signed" : "unsigned");
  response.json({ received: true });
});

app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true, service: "dlotrack" });
});

app.post("/api/payments/checkout", async (request, response) => {
  const {
    amountCents,
    currency = "usd",
    customerEmail,
    customerName,
    shipmentId,
    paymentMethod,
    boxCount,
    pickupAddress,
    deliveryAddress
  } = request.body ?? {};

  if (paymentMethod !== "card") {
    response.status(400).json({ error: "Stripe Checkout is only configured for card payments." });
    return;
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    response.status(500).json({ error: "STRIPE_SECRET_KEY is not configured on the server." });
    return;
  }

  if (!shipmentId || !customerEmail || !Number.isInteger(amountCents) || amountCents < 50) {
    response.status(400).json({ error: "Shipment ID, customer email, and an amount of at least $0.50 are required." });
    return;
  }

  const appUrl = process.env.APP_URL || `http://localhost:${port}`;
  const params = new URLSearchParams({
    mode: "payment",
    "payment_method_types[0]": "card",
    customer_email: customerEmail,
    client_reference_id: shipmentId,
    "line_items[0][price_data][currency]": currency,
    "line_items[0][price_data][product_data][name]": `Delivery shipment ${shipmentId}`,
    "line_items[0][price_data][product_data][description]": `${boxCount || 1} box delivery for ${customerName || "customer"}`,
    "line_items[0][price_data][unit_amount]": String(amountCents),
    "line_items[0][quantity]": "1",
    "metadata[shipmentId]": shipmentId,
    "metadata[customerName]": customerName || "",
    "metadata[boxCount]": String(boxCount || 1),
    "metadata[pickupAddress]": pickupAddress || "",
    "metadata[deliveryAddress]": deliveryAddress || "",
    success_url: `${appUrl}/?payment=success&shipment=${encodeURIComponent(shipmentId)}`,
    cancel_url: `${appUrl}/?payment=cancelled&shipment=${encodeURIComponent(shipmentId)}`
  });

  try {
    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: params
    });

    const data = await stripeResponse.json();

    if (!stripeResponse.ok) {
      response.status(stripeResponse.status).json({ error: data.error?.message || "Unable to create Stripe Checkout session." });
      return;
    }

    response.status(201).json({ id: data.id, url: data.url });
  } catch (error) {
    console.error(error);
    response.status(500).json({ error: "Unable to reach Stripe Checkout." });
  }
});

const distDir = path.join(rootDir, "dist");
app.use(express.static(distDir));

app.get("*", (request, response, next) => {
  if (request.path.startsWith("/api")) {
    next();
    return;
  }

  response.sendFile(path.join(distDir, "index.html"), (error) => {
    if (error) next();
  });
});

app.listen(port, () => {
  console.log(`DloTrack API listening on http://localhost:${port}`);
});
