export function calculateOrder(lines, variants, shippingFee) {
  if (!Array.isArray(lines) || !lines.length) throw new Error('Keranjang kosong.');
  if (!Number.isSafeInteger(shippingFee) || shippingFee < 0) throw new Error('Ongkir tidak tersedia.');
  const byId = new Map(variants.map(v => [v.id, v]));
  const quantities = new Map();
  for (const line of lines) {
    if (!line || typeof line.variantId !== 'string' || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) {
      throw new Error('Jumlah produk tidak valid.');
    }
    quantities.set(line.variantId, (quantities.get(line.variantId) || 0) + line.quantity);
  }
  const items = [];
  let subtotal = 0;
  for (const [id, quantity] of quantities) {
    const v = byId.get(id);
    if (!v || !v.active || !Number.isSafeInteger(v.price) || v.price <= 0) throw new Error('Produk tidak tersedia.');
    if (quantity > v.stock) throw new Error('Stok produk tidak mencukupi.');
    const amount = v.price * quantity;
    subtotal += amount;
    items.push({variantId:id, productId:v.productId, name:v.name, size:v.size, color:v.color, quantity, unitPrice:v.price, amount});
  }
  if (!Number.isSafeInteger(subtotal + shippingFee)) throw new Error('Total tidak valid.');
  return {items, subtotal, shipping:shippingFee, total:subtotal + shippingFee};
}
