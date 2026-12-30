import pg from 'pg';

export function createPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum diisi.');
  return new pg.Pool({connectionString:process.env.DATABASE_URL});
}

export async function getCatalog(pool) {
  const [categories, products, variants, rates] = await Promise.all([
    pool.query('SELECT id, name FROM zathi.categories ORDER BY name'),
    pool.query('SELECT id, name, category_id, price, description, images, example FROM zathi.products WHERE active = true ORDER BY created_at DESC'),
    pool.query('SELECT id, product_id, size, color, stock FROM zathi.variants ORDER BY size, color'),
    pool.query('SELECT code, name, fee FROM zathi.shipping_rates ORDER BY name')
  ]);
  const categoryNames = new Map(categories.rows.map(c => [c.id, c.name]));
  return {
    categories:categories.rows,
    products:products.rows.map(p => ({
      id:p.id, name:p.name, category:categoryNames.get(p.category_id), price:Number(p.price),
      description:p.description, images:p.images, example:p.example,
      variants:variants.rows.filter(v => v.product_id === p.id).map(v => ({
        id:v.id, size:v.size, color:v.color, stock:v.stock
      })),
      stock:variants.rows.filter(v => v.product_id === p.id).reduce((sum,v) => sum + v.stock, 0)
    })),
    shippingRates:rates.rows
  };
}
