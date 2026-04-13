import { useState } from 'react'
import { useTasks } from '../hooks/useTasks'

function isToday(dateStr) {
  if (!dateStr) return false
  const d = new Date(dateStr)
  const today = new Date()
  return d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
}

function isOverdue(dateStr, completed) {
  if (!dateStr || completed) return false
  return new Date(dateStr).getTime() < Date.now()
}

export default function Tasks() {
  const { tasks, addTask, updateTask, deleteTask } = useTasks()
  const [filter, setFilter] = useState('All')
  const [newText, setNewText] = useState('')
  const [newDue, setNewDue] = useState('')
  const [editId, setEditId] = useState(null)
  const [editText, setEditText] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)

  const filtered = tasks.filter(t => {
    if (filter === 'Today') return isToday(t.dueDate) && !t.completed
    if (filter === 'Completed') return t.completed
    return true
  })

  const incomplete = filtered.filter(t => !t.completed)
  const completed = filtered.filter(t => t.completed)

  function handleAdd(e) {
    e.preventDefault()
    if (!newText.trim()) return
    addTask(newText.trim(), newDue || null)
    setNewText('')
    setNewDue('')
  }

  const pill = (label) => ({
    padding: '6px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: '500',
    background: filter === label ? '#3182ce' : '#edf2f7',
    color: filter === label ? '#fff' : '#4a5568',
    marginRight: '8px',
  })

  const inputStyle = { padding: '8px 12px', border: '1px solid #cbd5e0', borderRadius: '6px', fontSize: '14px' }

  return (
    <div>
      <div style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700' }}>Tasks</h1>
        <div style={{ marginTop: '12px' }}>
          {['All', 'Today', 'Completed'].map(f => (
            <button key={f} style={pill(f)} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {/* Add task form */}
      <form onSubmit={handleAdd} style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <input
          style={{ ...inputStyle, width: '100%' }}
          placeholder="New task..."
          value={newText}
          onChange={e => setNewText(e.target.value)}
        />
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="datetime-local"
            style={{ ...inputStyle, flex: 1 }}
            value={newDue}
            onChange={e => setNewDue(e.target.value)}
          />
          <button type="submit" style={{ background: '#3182ce', color: '#fff', padding: '8px 16px', borderRadius: '6px', fontSize: '14px' }}>
            Add
          </button>
        </div>
      </form>

      {/* Task list */}
      <div style={{ padding: '16px' }}>
        {incomplete.map(t => (
          <div key={t.id} style={{
            display: 'flex', alignItems: 'flex-start', gap: '10px',
            padding: '12px', background: '#fff', borderRadius: '8px', marginBottom: '8px',
            border: `1px solid ${isOverdue(t.dueDate, t.completed) ? '#fc8181' : '#e2e8f0'}`,
          }}>
            <input
              type="checkbox"
              checked={t.completed}
              onChange={() => updateTask(t.id, { completed: !t.completed })}
              style={{ marginTop: '2px', width: '16px', height: '16px' }}
            />
            <div style={{ flex: 1 }}>
              {editId === t.id ? (
                <input
                  style={{ ...inputStyle, width: '100%' }}
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onBlur={() => { updateTask(t.id, { text: editText }); setEditId(null) }}
                  onKeyDown={e => e.key === 'Enter' && (updateTask(t.id, { text: editText }), setEditId(null))}
                  autoFocus
                />
              ) : (
                <p
                  style={{ fontSize: '15px', cursor: 'text' }}
                  onClick={() => { setEditId(t.id); setEditText(t.text) }}
                >
                  {t.text}
                </p>
              )}
              {t.dueDate && (
                <p style={{ fontSize: '12px', color: isOverdue(t.dueDate, t.completed) ? '#e53e3e' : '#a0aec0', marginTop: '4px' }}>
                  {isOverdue(t.dueDate, t.completed) ? '⚠ Overdue · ' : ''}
                  {new Date(t.dueDate).toLocaleString()}
                </p>
              )}
            </div>
            <button onClick={() => deleteTask(t.id)} style={{ color: '#e53e3e', fontSize: '18px', padding: '0 4px' }} aria-label={`Delete task: ${t.text}`}>×</button>
          </div>
        ))}

        {/* Completed section */}
        {completed.length > 0 && (
          <>
            <button
              onClick={() => setShowCompleted(p => !p)}
              style={{ fontSize: '13px', color: '#a0aec0', marginBottom: '8px' }}
            >
              {showCompleted ? '▼' : '▶'} Completed ({completed.length})
            </button>
            {showCompleted && completed.map(t => (
              <div key={t.id} style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                padding: '12px', background: '#f7fafc', borderRadius: '8px', marginBottom: '8px',
                border: '1px solid #e2e8f0', opacity: 0.7,
              }}>
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={() => updateTask(t.id, { completed: false })}
                  style={{ width: '16px', height: '16px' }}
                />
                <p style={{ flex: 1, fontSize: '15px', textDecoration: 'line-through', color: '#a0aec0' }}>{t.text}</p>
                <button onClick={() => deleteTask(t.id)} style={{ color: '#e53e3e', fontSize: '18px' }} aria-label={`Delete task: ${t.text}`}>×</button>
              </div>
            ))}
          </>
        )}

        {filtered.length === 0 && (
          <p style={{ textAlign: 'center', color: '#a0aec0', marginTop: '32px' }}>No tasks here.</p>
        )}
      </div>
    </div>
  )
}
