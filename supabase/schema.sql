create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  barcode text not null unique,
  category text not null,
  price numeric(12,2) not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  unit text not null default 'piece',
  created_at timestamptz not null default now()
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,
  customer_name text not null default 'Walk-in Customer',
  discount_percent numeric(5,2) not null default 0 check (discount_percent >= 0),
  tax_percent numeric(5,2) not null default 0 check (tax_percent >= 0),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  barcode text not null,
  price numeric(12,2) not null check (price >= 0),
  quantity integer not null check (quantity > 0),
  unit text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_bills_created_at on public.bills(created_at desc);
create index if not exists idx_bill_items_bill_id on public.bill_items(bill_id);

alter table public.products enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'products' and policyname = 'Public read products'
  ) then
    create policy "Public read products"
      on public.products
      for select
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'products' and policyname = 'Public manage products'
  ) then
    create policy "Public manage products"
      on public.products
      for all
      using (true)
      with check (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'bills' and policyname = 'Public read bills'
  ) then
    create policy "Public read bills"
      on public.bills
      for select
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'bills' and policyname = 'Public manage bills'
  ) then
    create policy "Public manage bills"
      on public.bills
      for all
      using (true)
      with check (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'bill_items' and policyname = 'Public read bill items'
  ) then
    create policy "Public read bill items"
      on public.bill_items
      for select
      using (true);
  end if;

  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'bill_items' and policyname = 'Public manage bill items'
  ) then
    create policy "Public manage bill items"
      on public.bill_items
      for all
      using (true)
      with check (true);
  end if;
end $$;

insert into public.products (name, barcode, category, price, stock, unit)
values
  ('Aashirvaad Atta 5kg', '890179', 'Groceries', 295, 18, 'bag'),
  ('Fortune Sunflower Oil 1L', '890601', 'Groceries', 162, 24, 'bottle'),
  ('Tata Salt 1kg', '890298', 'Groceries', 28, 64, 'pack'),
  ('Amul Milk 1L', '890103', 'Dairy', 62, 40, 'pack'),
  ('Basmati Rice 5kg', '890447', 'Groceries', 520, 12, 'bag'),
  ('Coca Cola 500ml', '890600', 'Beverages', 35, 50, 'bottle'),
  ('Britannia Marie Gold', '890106', 'Snacks', 30, 58, 'pack'),
  ('Clinic Plus Shampoo 180ml', '890402', 'Personal Care', 124, 22, 'bottle')
on conflict (barcode) do update
set
  name = excluded.name,
  category = excluded.category,
  price = excluded.price,
  stock = excluded.stock,
  unit = excluded.unit;