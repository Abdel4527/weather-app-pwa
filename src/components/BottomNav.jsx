import { NavLink } from 'react-router-dom'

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

export default function BottomNav() {
  return (
    <nav
      aria-label="Main navigation"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '60px',
        background: '#fff',
        borderTop: '1px solid #e2e8f0',
        zIndex: 100,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div style={{ display: 'flex', width: '100%', maxWidth: '480px' }}>
        <NavLink to="/" end style={linkStyle}>
          <span aria-hidden="true" style={{ fontSize: '20px' }}>🌤</span>
          <span>Dashboard</span>
        </NavLink>
        <NavLink to="/tasks" style={linkStyle}>
          <span aria-hidden="true" style={{ fontSize: '20px' }}>✅</span>
          <span>Tasks</span>
        </NavLink>
        <NavLink to="/settings" style={linkStyle}>
          <span aria-hidden="true" style={{ fontSize: '20px' }}>⚙️</span>
          <span>Settings</span>
        </NavLink>
      </div>
    </nav>
  )
}
