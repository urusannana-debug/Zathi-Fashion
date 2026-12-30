export async function saveProduct(pool, product) {
  const {id,name,categoryId,categoryName,description='',price,images,variants,example=true,active=true} = product;
  if (![id,name,categoryId,categoryName].every(x => typeof x === 'string' && x.trim())) throw new Error('Data produk belum lengkap.');
  if (!Number.isSafeInteger(price) || price < 0 || !Array.isArray(images) || !images.length || !Array.isArray(variants) || !variants.length) {
    throw new Error('Harga, foto, atau varian tidak valid.');
  }
  if (variants.some(v => !v.id || !v.size || !v.color || !Number.isSafeInteger(v.stock) || v.stock < 0)) throw new Error('Varian tidak valid.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO zathi.categories (id,name) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name', [categoryId,categoryName]);
    await client.query(
      'INSERT INTO zathi.products (id,category_id,name,description,price,images,example,active) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8) ON CONFLICT (id) DO UPDATE SET category_id=EXCLUDED.category_id,name=EXCLUDED.name,description=EXCLUDED.description,price=EXCLUDED.price,images=EXCLUDED.images,example=EXCLUDED.example,active=EXCLUDED.active',
      [id,categoryId,name,description,price,JSON.stringify(images),example,active]
    );
    for (const v of variants) {
      await client.query(
        'INSERT INTO zathi.variants (id,product_id,size,color,stock) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO UPDATE SET size=EXCLUDED.size,color=EXCLUDED.color,stock=EXCLUDED.stock',
        [v.id,id,v.size,v.color,v.stock]
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateOrderStatus(pool, id, status) {
  if (!['Baru','Diproses','Dikirim','Selesai','Dibatalkan'].includes(status)) throw new Error('Status tidak valid.');
  const result = await pool.query('UPDATE zathi.orders SET status=$1 WHERE id=$2', [status,id]);
  if (!result.rowCount) throw new Error('Order tidak ditemukan.');
}
