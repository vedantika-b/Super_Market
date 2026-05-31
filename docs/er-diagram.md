# ER Diagram

```mermaid
erDiagram
  PRODUCTS {
    uuid id PK
    text name
    text barcode UK
    text category
    numeric price
    integer stock
    text unit
    timestamptz created_at
  }

  BILLS {
    uuid id PK
    text invoice_no UK
    text customer_name
    numeric discount_percent
    numeric tax_percent
    numeric subtotal
    numeric discount_amount
    numeric tax_amount
    numeric total
    timestamptz created_at
  }

  BILL_ITEMS {
    uuid id PK
    uuid bill_id FK
    uuid product_id FK
    text name
    text barcode
    numeric price
    integer quantity
    text unit
    timestamptz created_at
  }

  BILLS ||--o{ BILL_ITEMS : contains
  PRODUCTS ||--o{ BILL_ITEMS : referenced_by
```