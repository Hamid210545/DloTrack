# DloTrack

A bilingual English and Haitian Creole logistics app for booking parcel deliveries, collecting pickup and delivery details, generating printable QR labels per box, and starting Stripe Checkout for card payments.

## What it does

- Book a shipment with customer, pickup, delivery, parcel, and driver-note details
- Toggle between English and Haitian Creole copy
- Upload parcel photos for dispatcher reference
- Generate one unique QR label for every shipment box
- Print package labels for pickup and tracking
- Start Stripe Checkout for credit and debit card payments
- Keep CashApp and Zelle available as manual payment options

## Run locally

```bash
npm install
npm run dev
```

Frontend:
- `http://localhost:5173`

Backend API:
- `http://localhost:3001/api`

## Stripe setup

Create a local `.env` file using `.env.example`:

```env
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
APP_URL=http://localhost:5173
```

Restart `npm run dev` after changing environment variables.

## Build

```bash
npm run build
```

## Start the API server

```bash
npm run start
```

## Notes

The webhook route is reserved for Stripe events. Add full Stripe signature verification before using webhook-driven payment status updates in production.
