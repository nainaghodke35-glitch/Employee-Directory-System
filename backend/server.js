require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

// Database connection
const db = mysql.createPool({
  host: 'localhost',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  dateStrings: true,
});

// Check that the server is running: open http://localhost:5000 in the browser
app.get('/', (req, res) => res.send('Employee API is running'));

// ---------- ADMIN LOGIN ----------
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username !== process.env.ADMIN_USERNAME || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ message: 'Invalid username or password' });
  }
  const token = jwt.sign({ username }, process.env.JWT_SECRET, { expiresIn: '2h' });
  res.json({ message: 'Login successful', token });
});

// ---------- CHECK TOKEN (runs before every employee route) ----------
function verifyAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Please login again' });
  }
}
app.use('/api/employees', verifyAdmin);

// ---------- VALIDATION ----------
function check(e) {
  if (!e.name || !e.email || !e.department || !e.designation || !e.joining_date)
    return 'Please fill all required fields';
  if (!/^\S+@\S+\.\S+$/.test(e.email)) return 'Invalid email';
  if (e.phone && !/^[0-9]{10}$/.test(e.phone)) return 'Phone must be exactly 10 digits';
  if (!/^\d+(\.\d{1,2})?$/.test(String(e.salary))) return 'Salary must be a number';
  return null;
}

function fail(res, err) {
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email already exists' });
  console.error(err);
  res.status(500).json({ message: 'Server error' });
}

const values = (e) => [e.name, e.email, e.phone || null, e.department, e.designation, e.salary, e.joining_date];

// ---------- CRUD ----------
// READ
app.get('/api/employees', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM employees ORDER BY id DESC');
    res.json(rows);
  } catch (err) { fail(res, err); }
});

// CREATE
app.post('/api/employees', async (req, res) => {
  const error = check(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    await db.query(
      'INSERT INTO employees (name, email, phone, department, designation, salary, joining_date) VALUES (?,?,?,?,?,?,?)',
      values(req.body)
    );
    res.status(201).json({ message: 'Employee added' });
  } catch (err) { fail(res, err); }
});

// UPDATE
app.put('/api/employees/:id', async (req, res) => {
  const error = check(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    const [r] = await db.query(
      'UPDATE employees SET name=?, email=?, phone=?, department=?, designation=?, salary=?, joining_date=? WHERE id=?',
      [...values(req.body), req.params.id]
    );
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Employee not found' });
    res.json({ message: 'Employee updated' });
  } catch (err) { fail(res, err); }
});

// DELETE
app.delete('/api/employees/:id', async (req, res) => {
  try {
    const [r] = await db.query('DELETE FROM employees WHERE id=?', [req.params.id]);
    if (r.affectedRows === 0) return res.status(404).json({ message: 'Employee not found' });
    res.json({ message: 'Employee deleted' });
  } catch (err) { fail(res, err); }
});

app.listen(5000, () => console.log('Server running on http://localhost:5000'));