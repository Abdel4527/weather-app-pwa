import { NavLink } from 'react-router-dom'

export default function BottomNav() {
  const linkStyle = ({ isActive }) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '8px 0',
    textDecoration: 'none',
    color: isActive ? '#3182ce' : '#718096',
    fontSize: '12px',
    gap: '4px',
  })

  return (
    <nav style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      height: '60px',
      background: '#fff',
      borderTop: '1px solid #e2e8f0',
      display: 'flex',
      zIndex: 100,
    }}>
      <NavLink to="/" end style={linkStyle}>
        <span style={{ fontSize: '20px' }}>🌤</span>
        <span>Dashboard</span>
      </NavLink>
      <NavLink to="/tasks" style={linkStyle}>
        <span style={{ fontSize: '20px' }}>✅</span>
        <span>Tasks</span>
      </NavLink>
      <NavLink to="/settings" style={linkStyle}>
        <span style={{ fontSize: '20px' }}>⚙️</span>
        <span>Settings</span>
      </NavLink>
    </nav>
  )
}
