# SuperMart Billing System

React + Vite supermarket billing app with cart management, barcode entry, printable invoice, recent bills, and Supabase support.

## Features

- Product search and quick add to cart
- Barcode entry for manual scan input
- Quantity edit, remove, discount, and tax
- Print-ready bill preview
- Recent bills saved in browser and optionally Supabase

## Setup

1. Install dependencies
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Supabase URL and anon key.
3. Run the SQL in `supabase/schema.sql` inside the Supabase SQL editor.
4. Start the app
   ```bash
   npm run dev
   ```

## Supabase

The app reads from `products` and stores bill data in `bills` and `bill_items`.

If Supabase env vars are missing, the app still works with local browser storage.