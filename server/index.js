const express = require('express');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = 3000;


// Allow frontend HTML/JS to read from this API without CORS blocks
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  next();
});

// PostgreSQL connection
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: '4th_project', 
  password: 'post', 
  port: 5432,
});

// Test route: get stores joined with their address coordinates
app.get('/api/stores', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT s.*, a.region, a.country, a.city, a.street, a.lat, a.lng
      FROM public."Store" s
      JOIN public."Address" a ON s."Address_id" = a."id"
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/stores/:id', async (req, res) => {
  try {
    const storeId = Number(req.params.id);

    if (!Number.isInteger(storeId) || storeId <= 0) {
      return res.status(400).json({ error: 'Invalid store id' });
    }

    const query = `SELECT s.*, a.region, a.country, a.city, a.street, a.lat, a.lng
      FROM public."Store" s LEFT JOIN public."Address" a ON s."Address_id" = s."id"
      WHERE s.id = $1`

      const result = await pool.query(query, [storeId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Store not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching store by id:', err);
    res.status(500).json({ error: 'Failed to load store' });
  }
});


// Products route with grouped media
app.get('/api/products', async (req, res) => {
  try {
    const query = `
      SELECT
        p.id,
        p.name,
        p.type,
        p.price,
        p.stock,
        p."Store_id",
        p."Address_id",
        p.created_at,
        s.name AS store_name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', m.id,
              'media_type', m.media_type,
              'media_url', m.media_url,
              'sort_order', m.sort_order,
              'created_at', m.created_at
            )
            ORDER BY m.sort_order ASC NULLS LAST, m.id ASC
          ) FILTER (WHERE m.id IS NOT NULL),
          '[]'
        ) AS media
      FROM public."Product" p
      LEFT JOIN public."Store" s ON s.id = p."Store_id"
      LEFT JOIN public."Media" m ON m."Product_id" = p.id
      GROUP BY p.id, s.name
      ORDER BY p.created_at DESC NULLS LAST, p.id DESC;
    `;

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: 'Failed to load products' });
  }
});


// Single product detail with media, store, and pickup address
app.get('/api/products/:id', async (req, res) => {
  try {
    const productId = Number(req.params.id);

    // Reject non-integer or non-positive IDs before hitting PostgreSQL
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product id' });
    }

    const query = `
      SELECT
        p.id,
        p.name,
        p.type,
        p.price,
        p.stock,
        p."Store_id",
        p."Address_id",
        p.created_at,
        s.name AS store_name,
        COALESCE(pa.lat, sa.lat) AS lat,
        COALESCE(pa.lng, sa.lng) AS lng,
        COALESCE(pa.city, sa.city) AS city,
        COALESCE(pa.street, sa.street) AS street,
        COALESCE(
          json_agg(
            json_build_object(
              'id', m.id,
              'media_type', m.media_type,
              'media_url', m.media_url,
              'sort_order', m.sort_order,
              'created_at', m.created_at
            )
            ORDER BY m.sort_order ASC NULLS LAST, m.id ASC
          ) FILTER (WHERE m.id IS NOT NULL),
          '[]'
        ) AS media
      FROM public."Product" p
      LEFT JOIN public."Store" s ON s.id = p."Store_id"
      LEFT JOIN public."Address" pa ON pa.id = p."Address_id"
      LEFT JOIN public."Address" sa ON sa.id = s."Address_id"
      LEFT JOIN public."Media" m ON m."Product_id" = p.id
      WHERE p.id = $1
      GROUP BY
        p.id,
        s.name,
        pa.lat, pa.lng, pa.city, pa.street,
        sa.lat, sa.lng, sa.city, sa.street;
    `;

    const result = await pool.query(query, [productId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching product by id:', err);
    res.status(500).json({ error: 'Failed to load product' });
  }
});

// Orders route
const ordersBaseQuery = `
  SELECT
    o.id,
    o.date,
    o."User_id",
    u."Fname" AS buyer_fname,
    u."Lname" AS buyer_lname,
    o.total_price,
    o.status,
    o."Address_id",
    a.city,
    a.street,
    a.lat,
    a.lng,
    o."User_courier_id",
    o.created_at,
    COALESCE(
      json_agg(
        json_build_object(
          'id', i.id,
          'product_id', i."Product_id",
          'product_name', p.name,
          'product_type', p.type,
          'unit_price', i.unit_price,
          'quantity', i.quantity
        )
        ORDER BY i.id ASC
      ) FILTER (WHERE i.id IS NOT NULL),
      '[]'
    ) AS items
  FROM public."Order" o
  JOIN public."User" u ON u.id = o."User_id"
  JOIN public."Address" a ON a.id = o."Address_id"
  LEFT JOIN public."Item" i ON i."Order_id" = o.id
  LEFT JOIN public."Product" p ON p.id = i."Product_id"
`;

// GET all orders (optional ?userId= or ?status= filters)
app.get('/api/orders', async (req, res) => {
  try {
    const conditions = [];
    const values = [];

    if (req.query.userId !== undefined) {
      const userId = Number(req.query.userId);
      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: 'Invalid userId query parameter' });
      }
      values.push(userId);
      conditions.push(`o."User_id" = $${values.length}`);
    }

    if (req.query.status) {
      values.push(String(req.query.status).trim());
      conditions.push(`o.status = $${values.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `
      ${ordersBaseQuery}
      ${whereClause}
      GROUP BY
        o.id, o.date, o."User_id", u."Fname", u."Lname",
        o.total_price, o.status, o."Address_id",
        a.city, a.street, a.lat, a.lng,
        o."User_courier_id", o.created_at
      ORDER BY o.id DESC
    `;

    const result = await pool.query(query, values);
    return res.json(result.rows);
  } catch (err) {
    if (err.code === '22P02') {
      return res.status(400).json({ error: 'Invalid input syntax' });
    }
    console.error('Error fetching orders:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET single order by ID
app.get('/api/orders/:id', async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID' });
    }

    const query = `
      ${ordersBaseQuery}
      WHERE o.id = $1
      GROUP BY
        o.id, o.date, o."User_id", u."Fname", u."Lname",
        o.total_price, o.status, o."Address_id",
        a.city, a.street, a.lat, a.lng,
        o."User_courier_id", o.created_at
    `;

    const result = await pool.query(query, [orderId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '22P02') {
      return res.status(400).json({ error: 'Invalid input syntax' });
    }
    console.error('Error fetching order:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Users route
app.get('/api/users', async (req, res) => {
  try {
    const query = `
      SELECT
        u.id,
        u."Fname",
        u."Lname"
      FROM public."User"u ,public."Store" s where u.id = s."User_id"
    `;

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Failed to load users' });
  }
});


app.use(express.json());
app.post('/api/products', async (req, res) => {
  try {
    const {
      name,
      type = null,
      price,
      stock = 0,
      Store_id,
      Address_id = null,
    } = req.body;

    // Validate required fields and types
    if (typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'Valid product name is required' });
    }

    const numericPrice = Number(price);
    if (typeof price === 'boolean' || price === '' || price === null || Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: 'Price must be a non-negative number' });
    }

    const numericStock = Number(stock);
    if (typeof stock === 'boolean' || !Number.isInteger(numericStock) || numericStock < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer' });
    }

    const storeId = Number(Store_id);
    if (!Number.isInteger(storeId) || storeId <= 0) {
      return res.status(400).json({ error: 'Valid Store_id is required' });
    }

    let addressId = null;
    if (Address_id !== null && Address_id !== undefined && Address_id !== '') {
      addressId = Number(Address_id);
      if (!Number.isInteger(addressId) || addressId <= 0) {
        return res.status(400).json({ error: 'Address_id must be a positive integer' });
      }
    }

    const cleanType =
      typeof type === 'string' && type.trim().length > 0 ? type.trim() : null;

    const query = `
      INSERT INTO public."Product"
        (name, type, price, stock, public."Store_id", public."Address_id")
      VALUES
        ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;

    const values = [
      name.trim(),
      cleanType,
      numericPrice,
      numericStock,
      storeId,
      addressId,
    ];

    const result = await pool.query(query, values);
    res.status(201).json(result.rows[0]);
  
  } catch (err) {
    // 23503 = foreign_key_violation (e.g., Store_id or Address_id doesn't exist)
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Referenced Store_id or Address_id does not exist' });
    }

    // 23505 = unique_violation (e.g., duplicate product name)
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A product with that ID already exists' });
    }
    
    // 22P02 = invalid_text_representation
    if (err.code === '22P02') {
      return res.status(400).json({ error: 'Invalid input syntax' });
    }

    console.error('Error creating product:', err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});


app.use(express.static(path.join(__dirname, '..')));



app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});