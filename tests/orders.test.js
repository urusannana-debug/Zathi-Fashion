import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateOrder} from '../server/pricing.js';
import {placeOrder} from '../server/orders.js';

const variant = {id:'v1',productId:'p1',name:'Outer',size:'M',color:'Hitam',price:289000,stock:4,active:true};
test('total dan ongkir dihitung dari data backend', () => {
  const result = calculateOrder([{variantId:'v1',quantity:2}], [variant], 15000);
  assert.equal(result.subtotal,578000);
  assert.equal(result.total,593000);
  assert.equal(result.items[0].size,'M');
});
test('baris varian yang sama dijumlahkan', () => {
  const result = calculateOrder([{variantId:'v1',quantity:1},{variantId:'v1',quantity:2}], [variant], 0);
  assert.equal(result.items.length,1);
  assert.equal(result.items[0].quantity,3);
});
test('stok, varian dan jumlah yang tidak tersedia ditolak', () => {
  assert.throws(() => calculateOrder([{variantId:'v1',quantity:5}],[variant],15000), /Stok/);
  assert.throws(() => calculateOrder([{variantId:'lain',quantity:1}],[variant],15000), /Produk/);
  assert.throws(() => calculateOrder([{variantId:'v1',quantity:0}],[variant],15000), /Jumlah/);
});
function fakePool() {
  const queries=[];
  const client={
    async query(sql,params) {
      queries.push({sql,params});
      if(sql.includes('FROM zathi.shipping_rates'))return {rows:[{fee:15000}]};
      if(sql.includes('FOR UPDATE'))return {rows:[{id:'v1',product_id:'p1',name:'Outer',size:'M',color:'Hitam',price:289000,stock:4,active:true}]};
      return {rows:[]};
    },
    release() {}
  };
  return {queries,async connect(){return client;}};
}
test('checkout demo menyimpan order dan mengurangi stok', async () => {
  const pool=fakePool();
  const order=await placeOrder(pool,{address:{name:'Pelanggan Demo',line:'Alamat Demo',region:'JAWA'},lines:[{variantId:'v1',quantity:2}]});
  assert.equal(order.total,593000);
  assert.ok(pool.queries.some(q=>q.sql.includes('INSERT INTO zathi.order_items')));
  assert.ok(pool.queries.some(q=>q.sql.includes('UPDATE zathi.variants')));
  assert.equal(pool.queries.at(-1).sql,'COMMIT');
});
test('checkout gagal membatalkan transaksi', async () => {
  const pool=fakePool();
  await assert.rejects(placeOrder(pool,{address:{name:'Demo',line:'Alamat Demo',region:'JAWA'},lines:[{variantId:'v1',quantity:8}]}),/Stok/);
  assert.equal(pool.queries.at(-1).sql,'ROLLBACK');
});
