export type Product = {
  id: string;
  name: string;
  barcode: string;
  category: string;
  price: number;
  stock: number;
  unit: string;
};

export type CartItem = {
  productId: string;
  name: string;
  barcode: string;
  price: number;
  quantity: number;
  unit: string;
};

export type Bill = {
  id: string;
  invoiceNo: string;
  customerName: string;
  discountPercent: number;
  taxPercent: number;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  createdAt: string;
  items: CartItem[];
};