import React, { useState, useEffect, useCallback } from 'react';

const EMPTY_FORM = { model: '', material: '', rated_life: '' };

export default function Tools() {
  const [tools, setTools] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const loadTools = useCallback(async () => {
    const list = await window.api.tool.list();
    setTools(list);
  }, []);

  useEffect(() => { loadTools(); }, [loadTools]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = { ...form, rated_life: parseInt(form.rated_life, 10) };
    if (editing) {
      await window.api.tool.update({ ...data, id: editing.id });
    } else {
      await window.api.tool.add(data);
    }
    setForm(EMPTY_FORM);
    setEditing(null);
    setShowForm(false);
    loadTools();
  };

  const handleEdit = (tool) => {
    setForm({ model: tool.model, material: tool.material, rated_life: String(tool.rated_life) });
    setEditing(tool);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    await window.api.tool.delete(id);
    loadTools();
  };

  const handleReplace = async (id) => {
    await window.api.tool.replace(id);
    loadTools();
  };

  const getStatusBadge = (tool) => {
    const ratio = tool.remaining_life / tool.rated_life;
    if (tool.status === 'locked' || tool.remaining_life === 0) return <span className="badge badge-locked">已锁定</span>;
    if (ratio <= 0.1) return <span className="badge badge-warning">低寿命预警</span>;
    return <span className="badge badge-active">正常</span>;
  };

  const getProgressClass = (tool) => {
    const ratio = tool.remaining_life / tool.rated_life;
    if (ratio <= 0) return 'progress-danger';
    if (ratio <= 0.1) return 'progress-warning';
    return 'progress-normal';
  };

  const getRowClass = (tool) => {
    if (tool.status === 'locked' || tool.remaining_life === 0) return 'row-locked';
    const ratio = tool.remaining_life / tool.rated_life;
    if (ratio <= 0.1) return 'row-warning';
    return '';
  };

  const totalTools = tools.length;
  const warningTools = tools.filter(t => t.remaining_life > 0 && t.remaining_life / t.rated_life <= 0.1).length;
  const lockedTools = tools.filter(t => t.status === 'locked' || t.remaining_life === 0).length;
  const activeTools = totalTools - warningTools - lockedTools;

  return (
    <div>
      <div className="page-header">
        <h2>刀具档案管理</h2>
        <p>管理车间刀具型号、材质与额定使用寿命</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">刀具总数</div>
          <div className="stat-value accent">{totalTools}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">正常使用</div>
          <div className="stat-value success">{activeTools}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">低寿命预警</div>
          <div className="stat-value warning">{warningTools}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已锁定</div>
          <div className="stat-value danger">{lockedTools}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>刀具列表</span>
          <button className="btn btn-primary" onClick={() => { setShowForm(!showForm); setEditing(null); setForm(EMPTY_FORM); }}>
            {showForm ? '收起' : '+ 新增刀具'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} style={{ marginBottom: 20 }}>
            <div className="form-grid">
              <div className="form-group">
                <label>刀具型号</label>
                <input
                  required
                  placeholder="例：T10 carbide drill"
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>适用材质</label>
                <input
                  required
                  placeholder="例：铝合金 / 不锈钢"
                  value={form.material}
                  onChange={(e) => setForm({ ...form, material: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>额定使用寿命（次）</label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="例：5000"
                  value={form.rated_life}
                  onChange={(e) => setForm({ ...form, rated_life: e.target.value })}
                />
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

        {tools.length === 0 ? (
          <div className="empty-state"><p>暂无刀具记录，点击"新增刀具"开始录入</p></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>型号</th>
                <th>适用材质</th>
                <th>额定寿命</th>
                <th>剩余寿命</th>
                <th>寿命进度</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {tools.map((tool) => {
                const ratio = tool.rated_life > 0 ? (tool.remaining_life / tool.rated_life) * 100 : 0;
                return (
                  <tr key={tool.id} className={getRowClass(tool)}>
                    <td>{tool.id}</td>
                    <td>{tool.model}</td>
                    <td>{tool.material}</td>
                    <td>{tool.rated_life}</td>
                    <td>{tool.remaining_life}</td>
                    <td style={{ minWidth: 120 }}>
                      <div className="progress-bar">
                        <div
                          className={`progress-bar-fill ${getProgressClass(tool)}`}
                          style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }}
                        />
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{ratio.toFixed(1)}%</span>
                    </td>
                    <td>{getStatusBadge(tool)}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-sm btn-primary" onClick={() => handleEdit(tool)}>编辑</button>
                        {(tool.status === 'locked' || tool.remaining_life === 0) && (
                          <button className="btn btn-sm btn-success" onClick={() => handleReplace(tool.id)}>换新</button>
                        )}
                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(tool.id)}>删除</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
