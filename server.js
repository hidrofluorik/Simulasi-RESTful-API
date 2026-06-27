const express = require('express');
const app = express();
app.use(express.json());

// ==========================================
// 1. MOCK DATABASE (Data Sementara di Memori)
// ==========================================
let marketplace_sku_mappings = [
  { marketplace_sku: 'FIT03', product_variant_id: 1, sku_quantity: 3 }
];

let product_variants = [
  { id: 1, sku: 'FIT-VAN' }
];


// Set 10 untuk test Success. Set 4 untuk test Failed (Stok habis).
let inventory_items = [
  { product_variant_id: 1, quantity: 10 } 
];

let orders = [];
let order_items = [];

// ==========================================
// 2. ENDPOINT WEBHOOK
// ==========================================
app.post('/api/webhooks/shopee/orders', (req, res) => {
  const { order_sn, warehouse_id, items } = req.body;
  let totalDeducted = 0;

  try {
    for (const item of items) {

      const mapping = marketplace_sku_mappings.find(m => m.marketplace_sku === item.marketplace_sku);
      if (!mapping) throw new Error(`Mapping not found for SKU: ${item.marketplace_sku}`);

      const totalPhysicalNeeded = mapping.sku_quantity * item.quantity;
      totalDeducted += totalPhysicalNeeded;

      const variant = product_variants.find(v => v.id === mapping.product_variant_id);
      const physicalSku = variant ? variant.sku : 'UNKNOWN';

      const inventory = inventory_items.find(i => i.product_variant_id === mapping.product_variant_id);
      if (!inventory) throw new Error(`Inventory record not found for variant ID: ${mapping.product_variant_id}`);

      if (inventory.quantity < totalPhysicalNeeded) {
        throw new Error(`Insufficient physical stock for variant ${physicalSku}. Requested: ${totalPhysicalNeeded}, Available: ${inventory.quantity}.`);
      }
    }

    for (const item of items) {
      const mapping = marketplace_sku_mappings.find(m => m.marketplace_sku === item.marketplace_sku);
      const totalPhysicalNeeded = mapping.sku_quantity * item.quantity;
      const inventory = inventory_items.find(i => i.product_variant_id === mapping.product_variant_id);

      inventory.quantity -= totalPhysicalNeeded;

      orders.push({ order_sn, status: 'processed' });
      order_items.push({ order_sn, product_variant_id: mapping.product_variant_id, quantity: totalPhysicalNeeded });
    }

    //response sukses
    return res.status(201).json({
      status: 'success',
      message: 'Order processed and stock deducted successfully.',
      data: {
        order_sn,
        total_physical_items_deducted: totalDeducted
      }
    });

  } catch (error) {
    //response error (Simulasi ROLLBACK)
    return res.status(422).json({
      status: 'error',
      message: error.message
    });
  }
});

// Jalankan server
app.listen(3000, () => {
  console.log('Server berjalan di http://localhost:3000');
  console.log('test via Thunder Client.');
});