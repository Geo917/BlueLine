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




app.use(express.static(path.join(__dirname, '..')));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});