import { useEffect, useMemo, useState } from 'react';
import { seedProducts } from './data';
import { hasSupabase, supabase } from './supabase';
import type { Bill, CartItem, Product } from './types';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function createInvoiceNo() {
  return `SM-${Date.now().toString().slice(-8)}`;
}

export default function App() {
  const [products, setProducts] = useState<Product[]>(seedProducts);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState('');
  const [barcode, setBarcode] = useState('');
  const [invoiceNo, setInvoiceNo] = useState(() => createInvoiceNo());
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [taxPercent, setTaxPercent] = useState(5);
  const [recentBills, setRecentBills] = useState<Bill[]>(() => readJSON<Bill[]>('sm-bills', []));
  const [status, setStatus] = useState('Ready');

  useEffect(() => {
    const savedProducts = readJSON<Product[]>('sm-products', seedProducts);
    if (savedProducts.length) {
      setProducts(savedProducts);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('sm-products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('sm-bills', JSON.stringify(recentBills));
  }, [recentBills]);

  useEffect(() => {
    let active = true;

    async function loadSupabaseData() {
      if (!hasSupabase || !supabase) return;

      const [productResult, billResult] = await Promise.all([
        supabase.from('products').select('*').order('name'),
        supabase.from('bills').select('*, bill_items (*)').order('created_at', { ascending: false }).limit(8),
      ]);

      if (!active) return;

      if (!productResult.error && productResult.data?.length) {
        setProducts(
          productResult.data.map((item) => ({
            id: item.id,
            name: item.name,
            barcode: item.barcode,
            category: item.category,
            price: Number(item.price),
            stock: Number(item.stock),
            unit: item.unit,
          })),
        );
      }

      if (!billResult.error && billResult.data?.length) {
        setRecentBills(
          billResult.data.map((bill: any) => ({
            id: bill.id,
            invoiceNo: bill.invoice_no,
            customerName: bill.customer_name,
            discountPercent: Number(bill.discount_percent),
            taxPercent: Number(bill.tax_percent),
            subtotal: Number(bill.subtotal),
            discountAmount: Number(bill.discount_amount),
            taxAmount: Number(bill.tax_amount),
            total: Number(bill.total),
            createdAt: bill.created_at,
            items: (bill.bill_items ?? []).map((entry: any) => ({
              productId: entry.product_id,
              name: entry.name,
              barcode: entry.barcode,
              price: Number(entry.price),
              quantity: Number(entry.quantity),
              unit: entry.unit,
            })),
          })),
        );
      }
    }

    loadSupabaseData();
    return () => {
      active = false;
    };
  }, []);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(query) ||
        product.barcode.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query),
    );
  }, [products, search]);

  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);
  const discountAmount = (subtotal * discountPercent) / 100;
  const taxableAmount = Math.max(subtotal - discountAmount, 0);
  const taxAmount = (taxableAmount * taxPercent) / 100;
  const total = taxableAmount + taxAmount;

  const addToCart = (product: Product, quantity = 1) => {
    setCart((current) => {
      const existing = current.find((item) => item.productId === product.id);
      if (existing) {
        return current.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );
      }

      return [
        ...current,
        {
          productId: product.id,
          name: product.name,
          barcode: product.barcode,
          price: product.price,
          quantity,
          unit: product.unit,
        },
      ];
    });
    setStatus(`${product.name} added to cart`);
  };

  const addByBarcode = () => {
    const code = barcode.trim();
    if (!code) return;
    const product = products.find((item) => item.barcode === code);
    if (!product) {
      setStatus('Barcode not found');
      return;
    }
    addToCart(product);
    setBarcode('');
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((current) => current.filter((item) => item.productId !== productId));
      return;
    }
    setCart((current) => current.map((item) => (item.productId === productId ? { ...item, quantity } : item)));
  };

  const removeItem = (productId: string) => {
    setCart((current) => current.filter((item) => item.productId !== productId));
  };

  const clearBill = () => {
    setCart([]);
    setDiscountPercent(0);
    setTaxPercent(5);
    setCustomerName('Walk-in Customer');
    setInvoiceNo(createInvoiceNo());
    setStatus('Bill cleared');
  };

  const saveBill = async () => {
    if (!cart.length) {
      setStatus('Cart is empty');
      return;
    }

    const bill: Bill = {
      id: crypto.randomUUID(),
      invoiceNo,
      customerName,
      discountPercent,
      taxPercent,
      subtotal,
      discountAmount,
      taxAmount,
      total,
      createdAt: new Date().toISOString(),
      items: cart,
    };

    setRecentBills((current) => [bill, ...current].slice(0, 8));
    setStatus(`Saved ${bill.invoiceNo}`);

    if (hasSupabase && supabase) {
      const billInsert = await supabase.from('bills').insert({
        id: bill.id,
        invoice_no: bill.invoiceNo,
        customer_name: bill.customerName,
        discount_percent: bill.discountPercent,
        tax_percent: bill.taxPercent,
        subtotal: bill.subtotal,
        discount_amount: bill.discountAmount,
        tax_amount: bill.taxAmount,
        total: bill.total,
        created_at: bill.createdAt,
      });

      if (!billInsert.error) {
        await supabase.from('bill_items').insert(
          bill.items.map((item) => ({
            bill_id: bill.id,
            product_id: item.productId,
            name: item.name,
            barcode: item.barcode,
            price: item.price,
            quantity: item.quantity,
            unit: item.unit,
          })),
        );
      }
    }

    clearBill();
  };

  const printBill = () => window.print();

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Supermarket Billing System</p>
          <h1>Fast billing, clean receipt, Supabase ready.</h1>
          <p className="subtitle">Search items, scan barcodes, manage cart, calculate tax and discount, and save bills locally or to Supabase.</p>
        </div>
        <div className="hero-stats">
          <div><span>Items</span><strong>{products.length}</strong></div>
          <div><span>Cart value</span><strong>{currency.format(total)}</strong></div>
          <div><span>Mode</span><strong>{hasSupabase ? 'Supabase' : 'Local'}</strong></div>
        </div>
      </header>

      <main className="layout">
        <section className="panel controls">
          <div className="panel-header">
            <h2>Billing Desk</h2>
            <p>{status}</p>
          </div>

          <div className="grid two-col">
            <label>
              Customer name
              <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} />
            </label>
            <label>
              Barcode
              <div className="inline-row">
                <input value={barcode} onChange={(event) => setBarcode(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && addByBarcode()} placeholder="Scan or type barcode" />
                <button onClick={addByBarcode}>Add</button>
              </div>
            </label>
          </div>

          <div className="grid two-col">
            <label>
              Discount %
              <input type="number" min="0" max="100" value={discountPercent} onChange={(event) => setDiscountPercent(Number(event.target.value))} />
            </label>
            <label>
              Tax %
              <input type="number" min="0" max="100" value={taxPercent} onChange={(event) => setTaxPercent(Number(event.target.value))} />
            </label>
          </div>

          <label>
            Search products
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, barcode, or category" />
          </label>

          <div className="product-grid">
            {visibleProducts.map((product) => (
              <button key={product.id} className="product-card" onClick={() => addToCart(product)}>
                <span>{product.category}</span>
                <strong>{product.name}</strong>
                <small>{product.barcode}</small>
                <em>{currency.format(product.price)} · Stock {product.stock}</em>
              </button>
            ))}
          </div>
        </section>

        <aside className="panel receipt">
          <div className="panel-header">
            <h2>Current Bill</h2>
            <div className="actions">
              <button className="ghost" onClick={printBill}>Print</button>
              <button className="ghost" onClick={clearBill}>Clear</button>
              <button onClick={saveBill}>Save Bill</button>
            </div>
          </div>

          <div className="receipt-card">
            <div className="receipt-top">
              <div>
                <h3>SuperMart</h3>
                <p>Invoice {invoiceNo}</p>
              </div>
              <div>
                <p>{formatDate(new Date().toISOString())}</p>
                <p>{customerName}</p>
              </div>
            </div>

            <div className="receipt-items">
              {cart.length === 0 ? (
                <p className="empty">Cart is empty. Add products from the left panel.</p>
              ) : (
                cart.map((item) => (
                  <article key={item.productId} className="cart-row">
                    <div>
                      <strong>{item.name}</strong>
                      <p>{item.barcode}</p>
                    </div>
                    <div className="qty-control">
                      <input type="number" min="1" value={item.quantity} onChange={(event) => updateQuantity(item.productId, Number(event.target.value))} />
                      <button className="ghost" onClick={() => removeItem(item.productId)}>Remove</button>
                    </div>
                    <strong>{currency.format(item.price * item.quantity)}</strong>
                  </article>
                ))
              )}
            </div>

            <div className="totals">
              <div><span>Subtotal</span><strong>{currency.format(subtotal)}</strong></div>
              <div><span>Discount</span><strong>- {currency.format(discountAmount)}</strong></div>
              <div><span>Tax</span><strong>{currency.format(taxAmount)}</strong></div>
              <div className="grand"><span>Total</span><strong>{currency.format(total)}</strong></div>
            </div>
          </div>
        </aside>
      </main>

      <section className="panel history">
        <div className="panel-header">
          <h2>Recent Bills</h2>
          <p>{hasSupabase ? 'Synced to Supabase when configured' : 'Saved locally in browser storage'}</p>
        </div>

        <div className="history-grid">
          {recentBills.length === 0 ? (
            <p className="empty">No bills saved yet.</p>
          ) : (
            recentBills.map((bill) => (
              <article key={bill.id} className="history-card">
                <div>
                  <strong>{bill.invoiceNo}</strong>
                  <p>{bill.customerName}</p>
                </div>
                <div>
                  <p>{formatDate(bill.createdAt)}</p>
                  <strong>{currency.format(bill.total)}</strong>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}