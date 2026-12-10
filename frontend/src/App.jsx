import { useEffect, useState } from 'react';

const API = 'http://localhost:5000/api';

const empty = { name: '', email: '', phone: '', department: '', designation: '', salary: '', joining_date: '' };

// [field name, label, input type]
const fields = [
  ['name', 'Name'], ['email', 'Email', 'email'], ['phone', 'Phone'],
  ['department', 'Department'], ['designation', 'Designation'],
  ['salary', 'Salary'], ['joining_date', 'Joining Date', 'date'],
];

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [login, setLogin] = useState({ username: '', password: '' });
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [msg, setMsg] = useState('');

  // One helper for all API calls: adds the JSON header and the token
  async function call(path, method = 'GET', body) {
    const res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (res.status === 401 && token) logout();
    return { ok: res.ok, data };
  }

  function logout() {
    localStorage.removeItem('token');
    setToken('');
    setEmployees([]);
    setForm(empty);
    setEditId(null);
    setMsg('');
  }

  // LOGIN
  async function handleLogin(e) {
    e.preventDefault();
    try {
      const r = await call('/admin/login', 'POST', login);
      if (!r.ok) return setMsg('Error: ' + r.data.message);
      localStorage.setItem('token', r.data.token);
      setToken(r.data.token);
      setMsg('');
    } catch {
      setMsg('Error: Cannot connect to server');
    }
  }

  // READ
  async function loadEmployees() {
    try {
      const r = await call('/employees');
      if (r.ok) setEmployees(r.data);
    } catch {
      setMsg('Error: Cannot connect to server');
    }
  }

  useEffect(() => {
    if (token) loadEmployees();
  }, [token]);

  // Phone: digits only (max 10). Salary: digits and one decimal point only.
  function handleChange(e) {
    let { name, value } = e.target;
    if (name === 'phone') value = value.replace(/\D/g, '').slice(0, 10);
    if (name === 'salary') value = value.replace(/[^0-9.]/g, '').replace(/^(\d{0,8}\.?\d{0,2}).*$/, '$1');
    setForm({ ...form, [name]: value });
  }

  // CREATE or UPDATE
  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const r = await call(editId ? '/employees/' + editId : '/employees', editId ? 'PUT' : 'POST', form);
      setMsg(r.ok ? r.data.message : 'Error: ' + r.data.message);
      if (r.ok) {
        cancelEdit();
        loadEmployees();
      }
    } catch {
      setMsg('Error: Cannot connect to server');
    }
  }

  function startEdit(emp) {
    setEditId(emp.id);
    setMsg('');
    setForm({ ...emp, phone: emp.phone || '' });
    window.scrollTo(0, 0);
  }

  function cancelEdit() {
    setEditId(null);
    setForm(empty);
  }

  // DELETE
  async function handleDelete(emp) {
    if (!window.confirm('Delete ' + emp.name + '?')) return;
    try {
      const r = await call('/employees/' + emp.id, 'DELETE');
      setMsg(r.ok ? r.data.message : 'Error: ' + r.data.message);
      loadEmployees();
    } catch {
      setMsg('Error: Cannot connect to server');
    }
  }

  const message = msg && <p className={msg.startsWith('Error') ? 'msg bad' : 'msg good'}>{msg}</p>;

  // ---------- LOGIN PAGE ----------
  if (!token) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="login-icon">🔐</div>
          <h1>Admin Login</h1>
          <p>Sign in to manage employee records</p>

          <label>Username</label>
          <input value={login.username} required
            onChange={(e) => setLogin({ ...login, username: e.target.value })} />

          <label>Password</label>
          <input type="password" value={login.password} required
            onChange={(e) => setLogin({ ...login, password: e.target.value })} />

          {message}
          <button type="submit">Login</button>
        </form>
      </div>
    );
  }

  // ---------- DASHBOARD ----------
  return (
    <div className="container">
      <header className="topbar">
        <div>
          <h1>Employee Directory System</h1>
          <p>Admin Dashboard</p>
        </div>
        <button onClick={logout}>Logout</button>
      </header>

      {message}

      <form onSubmit={handleSubmit}>
        <h2>{editId ? 'Edit Employee' : 'Add Employee'}</h2>
        {fields.map(([name, label, type = 'text']) => (
          <div className="field" key={name}>
            <label>{label}</label>
            <input
              type={type}
              name={name}
              value={form[name]}
              onChange={handleChange}
              required={name !== 'phone'}
              pattern={name === 'phone' ? '[0-9]{10}' : undefined}
              title={name === 'phone' ? 'Enter exactly 10 digits' : undefined}
              inputMode={name === 'phone' || name === 'salary' ? 'decimal' : undefined}
            />
          </div>
        ))}
        <button type="submit">{editId ? 'Update Employee' : 'Add Employee'}</button>
        {editId && <button type="button" onClick={cancelEdit}>Cancel</button>}
      </form>

      <h2>All Employees</h2>
      {employees.length === 0 ? (
        <p>No employees yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Phone</th><th>Department</th>
                <th>Designation</th><th>Salary</th><th>Joined</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td>{emp.name}</td>
                  <td>{emp.email}</td>
                  <td>{emp.phone || '-'}</td>
                  <td>{emp.department}</td>
                  <td>{emp.designation}</td>
                  <td>{emp.salary}</td>
                  <td>{emp.joining_date}</td>
                  <td>
                    <button onClick={() => startEdit(emp)}>Edit</button>
                    <button className="del" onClick={() => handleDelete(emp)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}