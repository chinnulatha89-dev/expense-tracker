import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import api from '../api/axios'

const COLORS = ['#4f46e5', '#16a34a', '#f59e0b', '#dc2626', '#0ea5e9', '#a855f7']

const empty = {
  title: '',
  amount: '',
  type: 'expense',
  category: '',
  date: new Date().toISOString().slice(0, 10),
  description: '',
}

const emptyFilters = { category: '', from: '', to: '' }

export default function Dashboard() {
  const [transactions, setTransactions] = useState([])
  const [summary, setSummary] = useState({
    income: 0,
    expenses: 0,
    balance: 0,
    byCategory: [],
  })
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [filters, setFilters] = useState(emptyFilters)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const load = async () => {
    try {
      const params = {}
      if (filters.category) params.category = filters.category
      if (filters.from) params.from = filters.from
      if (filters.to) params.to = filters.to

      const [list, sum] = await Promise.all([
        api.get('/transactions', { params }),
        api.get('/transactions/summary'),
      ])
      setTransactions(list.data)
      setSummary(sum.data)
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token')
        navigate('/login')
      } else {
        setError('Could not load data')
      }
    }
  }

  useEffect(() => {
    load()
  }, [filters])

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const payload = { ...form, amount: Number(form.amount) }
    try {
      if (editingId) {
        await api.put(`/transactions/${editingId}`, payload)
      } else {
        await api.post('/transactions', payload)
      }
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save transaction')
    }
  }

  const handleEdit = (t) => {
    setEditingId(t._id)
    setForm({
      title: t.title,
      amount: t.amount,
      type: t.type,
      category: t.category,
      date: t.date.slice(0, 10),
      description: t.description || '',
    })
    document.getElementById('txn-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm(empty)
  }

  const handleDelete = async (id) => {
    try {
      await api.delete(`/transactions/${id}`)
      if (id === editingId) cancelEdit()
      load()
    } catch {
      setError('Could not delete transaction')
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    navigate('/login')
  }

  return (
    <div className="container">
      <div className="header">
        <h1>Expense Tracker</h1>
        <button className="ghost" onClick={logout}>Logout</button>
      </div>

      <div className="cards">
        <div className="card">
          <div className="label">Income</div>
          <div className="value income">{summary.income}</div>
        </div>
        <div className="card">
          <div className="label">Expenses</div>
          <div className="value expense">{summary.expenses}</div>
        </div>
        <div className="card">
          <div className="label">Balance</div>
          <div className={`value ${summary.balance >= 0 ? 'income' : 'expense'}`}>
            {summary.balance}
          </div>
        </div>
      </div>

      {summary.byCategory.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3 style={{ marginTop: 0 }}>Spending by category</h3>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={summary.byCategory} dataKey="total" nameKey="_id" outerRadius={90} label>
                  {summary.byCategory.map((c, i) => (
                    <Cell key={c._id} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="list">
            {summary.byCategory.map((c) => (
              <li key={c._id}>
                <span>{c._id}</span>
                <span className="expense">{c.total}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {error && <p className="expense">{error}</p>}

      <form id="txn-form" className="card" onSubmit={handleSubmit}>
        <h3 className="full" style={{ margin: 0 }}>
          {editingId ? 'Edit transaction' : 'Add transaction'}
        </h3>
        <input name="title" placeholder="Title" value={form.title} onChange={handleChange} required />
        <input name="amount" type="number" min="0" step="0.01" placeholder="Amount" value={form.amount} onChange={handleChange} required />
        <select name="type" value={form.type} onChange={handleChange}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <input name="category" placeholder="Category" value={form.category} onChange={handleChange} required />
        <input name="date" type="date" value={form.date} onChange={handleChange} required />
        <input className="full" name="description" placeholder="Description (optional)" value={form.description} onChange={handleChange} />
        <button className="full" type="submit">
          {editingId ? 'Save changes' : 'Add'}
        </button>
        {editingId && (
          <button className="full ghost" type="button" onClick={cancelEdit}>
            Cancel
          </button>
        )}
      </form>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Transactions</h3>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <input
            placeholder="Category"
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          />
          <input
            type="date"
            title="From"
            value={filters.from}
            onChange={(e) => setFilters({ ...filters, from: e.target.value })}
          />
          <input
            type="date"
            title="To"
            value={filters.to}
            onChange={(e) => setFilters({ ...filters, to: e.target.value })}
          />
          <button
            className="ghost"
            type="button"
            onClick={() => setFilters(emptyFilters)}
          >
            Clear
          </button>
        </div>

        {transactions.length === 0 && <p className="meta">No transactions found.</p>}
        <ul className="list">
          {transactions.map((t) => (
            <li key={t._id}>
              <div>
                <div>{t.title}</div>
                <div className="meta">
                  {t.category} · {new Date(t.date).toLocaleDateString()}
                </div>
              </div>
              <div>
                <span className={t.type === 'income' ? 'income' : 'expense'}>
                  {t.type === 'income' ? '+' : '-'}{t.amount}
                </span>{' '}
                <button className="ghost" style={{ padding: '4px 8px' }} onClick={() => handleEdit(t)}>Edit</button>{' '}
                <button className="danger" onClick={() => handleDelete(t._id)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}