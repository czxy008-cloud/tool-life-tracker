import React, { useState, useEffect, useCallback } from 'react';

const EMPTY_FORM = { name: '', spec: '', stock: '', unit: '个' };

export default function Consumables() {
  const [consumables, setConsumables] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const loadConsumables = useCallback(async () => {
    const list = await window.api.consumable.list();
    setConsumables(list);
  }, []);

  useEffect(() => { loadConsumables(); }, [loadConsumables]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = { ...form, stock: parseInt(form.stock, 10) || 0 };
    if (editing) {
      await window.api.consumable.update({ ...data, id: editing.id });
    } else {
      await window.api.consumable.add(data);
    }
    setForm(EMPTY_FORM);
    setEditing(null);
    setShowForm(false);
    loadConsumables();
  };

  const handleEdit = (c) => {
    setForm({ name: c.name, spec: c.spec, stock: String(c.stock), unit: c.unit });
    setEditing(c);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    await window.api.consumable.delete(id);
    loadConsumables();
  };

  const totalItems = consumables.length;
  const totalStock = consumables.reduce((sum, c) => sum + c.stock, 0);
  const lowStockItems = consumables.filter(c => c.stock <= 10).length;

  return (
    <div>
      <div className="page-header">
        <h2>耗材管理</h2>
        <p>管理车间耗材库存，跟踪存量状态</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">耗材种类</div>
          <div className="stat-value accent">{totalItems}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">库存总量</div>
          <div className="stat-value success">{totalStock}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">低库存预警</div>
          <div className="stat-value warning">{lowStockItems}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>耗材列表</span>
          <button className="btn btn-primary" onClick={() => { setShowForm(!showForm); setEditing(null); setForm(EMPTY_FORM); }}>
            {showForm ? '收起' : '+ 新增耗材'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} style={{ marginBottom: 20 }}>
            <div className="form-grid">
              <div className="form-group">
                <label>耗材名称</label>
                <input
                  required
                  placeholder="例：切削液"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>规格</label>
                <input
                  placeholder="例：200L/桶"
                  value={form.spec}
                  onChange={(e) => setForm({ ...form, spec: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>库存数量</label>
                <input
                  required
                  type="number"
                  min="0"
                  placeholder="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>单位</label>
                <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                  <option value="个">个</option>
                  <option value="支">支</option>
                  <option value="把">把</option>
                  <option value="桶">桶</option>
                  <option value="瓶">瓶</option>
                  <option value="卷">卷</option>
                  <option value="包">包</option>
                  <option value="箱">箱</option>
                </select>
              </div>
            </div>
            <div style={{ marginTop: 16 }} className="btn-group">
              <button type="submit" className="btn btn-primary">
                {editing ? '更新' : '录入'}
              </button>
              <button type="button" className="btn" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }} onClick={() => { setShowForm(false); setEditing(null); setForm(EMPTY_FORM); }}>
                取消
              </button>
            </div>
          </form>
        )}

        {consumables.length === 0 ? (
          <div className="empty-state"><p>暂无耗材记录，点击"新增耗材"开始录入</p></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>名称</th>
                <th>规格</th>
                <th>库存</th>
                <th>单位</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {consumables.map((c) => (
                <tr key={c.id} className={c.stock <= 10 ? 'row-warning' : ''}>
                  <td>{c.id}</td>
                  <td>{c.name}</td>
                  <td>{c.spec || '-'}</td>
                  <td>{c.stock}</td>
                  <td>{c.unit}</td>
                  <td>
                    {c.stock <= 10 ? (
                      <span className="badge badge-warning">低库存</span>
                    ) : (
                      <span className="badge badge-active">正常</span>
                    )}
                  </td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-sm btn-primary" onClick={() => handleEdit(c)}>编辑</button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(c.id)}>删除</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
