import React from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import Tools from './pages/Tools';
import Usage from './pages/Usage';
import Consumables from './pages/Consumables';
import Requisitions from './pages/Requisitions';

const NAV_ITEMS = [
  { to: '/', label: '刀具档案', icon: '🔧' },
  { to: '/usage', label: '使用追踪', icon: '📊' },
  { to: '/consumables', label: '耗材管理', icon: '📦' },
  { to: '/requisitions', label: '申领审批', icon: '📋' },
];

export default function App() {
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>刀具寿命管理</h1>
          <p>车间耗材申领系统</p>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Tools />} />
          <Route path="/usage" element={<Usage />} />
          <Route path="/consumables" element={<Consumables />} />
          <Route path="/requisitions" element={<Requisitions />} />
        </Routes>
      </main>
    </div>
  );
}
