const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// ── DB Connection ──────────────────────────────────────────────────────────────
const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME     || 'hrdb',
  user:     process.env.DB_USER     || 'hruser',
  password: process.env.DB_PASSWORD || 'hrpassword',
});

// ── DB Init ────────────────────────────────────────────────────────────────────
async function initDB() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id     SERIAL PRIMARY KEY,
        name   VARCHAR(100) NOT NULL UNIQUE,
        budget NUMERIC(12,2)
      );

      CREATE TABLE IF NOT EXISTS employees (
        id            SERIAL PRIMARY KEY,
        first_name    VARCHAR(100) NOT NULL,
        last_name     VARCHAR(100) NOT NULL,
        email         VARCHAR(200) NOT NULL UNIQUE,
        phone         VARCHAR(30),
        role          VARCHAR(100),
        department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
        salary        NUMERIC(12,2),
        start_date    DATE,
        status        VARCHAR(20) DEFAULT 'active',
        avatar_color  VARCHAR(7) DEFAULT '#6366f1'
      );
    `);

    // Seed departments if empty
    const { rowCount } = await client.query('SELECT 1 FROM departments LIMIT 1');
    if (rowCount === 0) {
      await client.query(`
        INSERT INTO departments (name, budget) VALUES
          ('Engineering',  1200000),
          ('Product',       600000),
          ('Design',        400000),
          ('DevOps',        500000),
          ('HR',            300000),
          ('Sales',         800000);
      `);

      const deptRows = await client.query('SELECT id, name FROM departments');
      const depts = {};
      deptRows.rows.forEach(r => { depts[r.name] = r.id; });

      await client.query(`
        INSERT INTO employees (first_name, last_name, email, phone, role, department_id, salary, start_date, status, avatar_color) VALUES
          ('Arjun',   'Sharma',    'arjun.sharma@hrcorp.io',    '+91-9876543210', 'Senior SRE',          $1, 2200000, '2021-03-15', 'active', '#6366f1'),
          ('Priya',   'Reddy',     'priya.reddy@hrcorp.io',     '+91-9876543211', 'Platform Engineer',   $1, 1900000, '2022-07-01', 'active', '#8b5cf6'),
          ('Rahul',   'Mehta',     'rahul.mehta@hrcorp.io',     '+91-9876543212', 'DevOps Lead',         $1, 2500000, '2020-01-10', 'active', '#ec4899'),
          ('Sneha',   'Iyer',      'sneha.iyer@hrcorp.io',      '+91-9876543213', 'Backend Engineer',    $2, 1800000, '2022-11-20', 'active', '#f59e0b'),
          ('Vikram',  'Nair',      'vikram.nair@hrcorp.io',     '+91-9876543214', 'Product Manager',     $3, 2100000, '2021-06-05', 'active', '#10b981'),
          ('Ananya',  'Pillai',    'ananya.pillai@hrcorp.io',   '+91-9876543215', 'UX Designer',         $4, 1700000, '2023-01-15', 'active', '#3b82f6'),
          ('Karthik', 'Suresh',    'karthik.suresh@hrcorp.io',  '+91-9876543216', 'Cloud Architect',     $2, 2800000, '2019-08-22', 'active', '#ef4444'),
          ('Divya',   'Krishnan',  'divya.krishnan@hrcorp.io',  '+91-9876543217', 'HR Manager',          $5, 1600000, '2022-03-10', 'active', '#14b8a6'),
          ('Rohan',   'Gupta',     'rohan.gupta@hrcorp.io',     '+91-9876543218', 'Sales Lead',          $6, 1900000, '2021-09-01', 'active', '#f97316'),
          ('Meera',   'Joshi',     'meera.joshi@hrcorp.io',     '+91-9876543219', 'Full Stack Engineer',  $2, 1750000, '2023-04-17', 'active', '#a855f7');
      `, [depts['DevOps'], depts['Engineering'], depts['Product'], depts['Design'], depts['HR'], depts['Sales']]);
    }

    console.log('✅ Database initialized');
  } finally {
    client.release();
  }
}

// ── Health ─────────────────────────────────────────────────────────────────────
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', error: err.message });
  }
});

// ── Departments ────────────────────────────────────────────────────────────────
app.get('/api/departments', async (req, res) => {
  const { rows } = await pool.query(`
    SELECT d.*, COUNT(e.id) AS employee_count
    FROM departments d
    LEFT JOIN employees e ON e.department_id = d.id
    GROUP BY d.id ORDER BY d.name
  `);
  res.json(rows);
});

app.post('/api/departments', async (req, res) => {
  const { name, budget } = req.body;
  const { rows } = await pool.query(
    'INSERT INTO departments (name, budget) VALUES ($1, $2) RETURNING *',
    [name, budget]
  );
  res.status(201).json(rows[0]);
});

// ── Employees ──────────────────────────────────────────────────────────────────
app.get('/api/employees', async (req, res) => {
  const { search, department, status } = req.query;
  let query = `
    SELECT e.*, d.name AS department_name
    FROM employees e
    LEFT JOIN departments d ON d.id = e.department_id
    WHERE 1=1
  `;
  const params = [];
  if (search) {
    params.push(`%${search}%`);
    query += ` AND (e.first_name ILIKE $${params.length} OR e.last_name ILIKE $${params.length} OR e.email ILIKE $${params.length} OR e.role ILIKE $${params.length})`;
  }
  if (department) {
    params.push(department);
    query += ` AND e.department_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    query += ` AND e.status = $${params.length}`;
  }
  query += ' ORDER BY e.first_name, e.last_name';
  const { rows } = await pool.query(query, params);
  res.json(rows);
});

app.get('/api/employees/:id', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT e.*, d.name AS department_name FROM employees e
     LEFT JOIN departments d ON d.id = e.department_id WHERE e.id = $1`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Employee not found' });
  res.json(rows[0]);
});

app.post('/api/employees', async (req, res) => {
  const { first_name, last_name, email, phone, role, department_id, salary, start_date, status, avatar_color } = req.body;
  const colors = ['#6366f1','#8b5cf6','#ec4899','#f59e0b','#10b981','#3b82f6','#ef4444','#14b8a6'];
  const color  = avatar_color || colors[Math.floor(Math.random() * colors.length)];
  const { rows } = await pool.query(
    `INSERT INTO employees (first_name, last_name, email, phone, role, department_id, salary, start_date, status, avatar_color)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [first_name, last_name, email, phone, role, department_id, salary, start_date, status || 'active', color]
  );
  res.status(201).json(rows[0]);
});

app.put('/api/employees/:id', async (req, res) => {
  const { first_name, last_name, email, phone, role, department_id, salary, start_date, status } = req.body;
  const { rows } = await pool.query(
    `UPDATE employees SET first_name=$1, last_name=$2, email=$3, phone=$4, role=$5,
     department_id=$6, salary=$7, start_date=$8, status=$9 WHERE id=$10 RETURNING *`,
    [first_name, last_name, email, phone, role, department_id, salary, start_date, status, req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Employee not found' });
  res.json(rows[0]);
});

app.delete('/api/employees/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM employees WHERE id = $1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Employee not found' });
  res.json({ message: 'Employee deleted' });
});

// ── Stats ──────────────────────────────────────────────────────────────────────
app.get('/api/stats', async (req, res) => {
  const [total, active, depts, avgSalary] = await Promise.all([
    pool.query('SELECT COUNT(*) FROM employees'),
    pool.query("SELECT COUNT(*) FROM employees WHERE status = 'active'"),
    pool.query('SELECT COUNT(*) FROM departments'),
    pool.query('SELECT AVG(salary) FROM employees'),
  ]);
  res.json({
    total_employees: parseInt(total.rows[0].count),
    active_employees: parseInt(active.rows[0].count),
    total_departments: parseInt(depts.rows[0].count),
    avg_salary: parseFloat(parseFloat(avgSalary.rows[0].avg || 0).toFixed(0)),
  });
});

// ── Boot ───────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
initDB().then(() => {
  app.listen(PORT, () => console.log(`🚀 API running on port ${PORT}`));
}).catch(err => {
  console.error('Failed to init DB:', err);
  process.exit(1);
});
