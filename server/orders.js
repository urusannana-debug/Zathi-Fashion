import {randomUUID} from 'node:crypto';
import {calculateOrder} from './pricing.js';

export async function placeOrder(pool, input, userId) {
  const name = String(input?.address?.name || '').trim();
  const address = String(input?.address?.line || '').trim();
  const region = String(input?.address?.region || '');
  const phone = String(input?.phone || '').trim();
  const choice = String(input?.payment || '');
  if (!/^\+?[0-9 -]{8,20}$/.test(phone)) throw new Error('Nomor telepon tidak valid.');
  if (!name || name.length > 100 || !address || address.length > 500 || !region) throw new Error('Alamat belum lengkap.');
  if (!Array.isArray(input.lines) || input.lines.length > 100) throw new Error('Keranjang tidak valid.');
  const ids = input.lines.map(x => x?.variantId).filter(x => typeof x === 'string');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const rate = await client.query('SELECT fee FROM zathi.shipping_rates WHERE code = $1', [region]);
    if (!rate.rows.length) throw new Error('Wilayah pengiriman tidak tersedia.');
    const rows = await client.query(
      'SELECT v.id, v.product_id, v.size, v.color, v.stock, p.name, p.price, p.active FROM zathi.variants v JOIN zathi.products p ON p.id = v.product_id WHERE v.id = ANY($1::text[]) ORDER BY v.id FOR UPDATE OF v',
      [ids]
    );
    const variants = rows.rows.map(v => ({...v, productId:v.product_id, price:Number(v.price)}));
    const amounts = calculateOrder(input.lines, variants, Number(rate.rows[0].fee));
    let payment = 'COD';
    if (choice !== 'cod') {
      const m = await client.query('SELECT type, label, account_number FROM zathi.payment_methods WHERE id::text = $1', [choice]);
      if (!m.rows.length) throw new Error('Metode pembayaran tidak tersedia.');
      const {type, label, account_number} = m.rows[0];
      payment = type === 'qris' ? 'QRIS: ' + label : 'Transfer bank: ' + label + ' ' + account_number;
    }
    const id = 'ZT-' + randomUUID();
    await client.query(
      'INSERT INTO zathi.orders (id, recipient, address_line, region, subtotal, shipping, total, payment, status, user_id, phone) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
      [id, name, address, region, amounts.subtotal, amounts.shipping, amounts.total, payment, 'Baru', userId, phone]
    );
    for (const item of amounts.items) {
      await client.query(
        'INSERT INTO zathi.order_items (order_id, product_id, variant_id, name, size, color, quantity, unit_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id,item.productId,item.variantId,item.name,item.size,item.color,item.quantity,item.unitPrice]
      );
      await client.query('UPDATE zathi.variants SET stock = stock - $1 WHERE id = $2', [item.quantity,item.variantId]);
    }
    await client.query('COMMIT');
    return {id, status:'Baru', payment, ...amounts};
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
