import React, { useState, useEffect, useCallback } from 'react';

export default function Usage() {
  const [tools, setTools] = useState([]);
  const [selectedTool, setSelectedTool] = useState(null);
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState({ batch_no: '', quantity: '' });
  const [message, setMessage] = useState(null);

  const loadTools = useCallback(async () => {
    const list = await window.api.tool.list();
    setTools(list);
  }, []);

  useEffect(() => { loadTools(); }, [loadTools]);

  const handleSelectTool = async (tool) => {
    setSelectedTool(tool);
    const toolLogs = await window.api.usage.logs(tool.id);
    setLogs(toolLogs);
    setMessage(null);
  };

  const handleRecord = async (e) => {
    e.preventDefault();
    if (!selectedTool) return;
    const quantity = parseInt(form.quantity, 10);
    if (isNaN(quantity) || quantity <= 0) {
      setMessage({ type: 'error', text: '请输入有效的加工数量' });
      return;
    }

    const result = await window.api.usage.record({
      tool_id: selectedTool.id,
      batch_no: form.batch_no,
      quantity,
    });

    if (result.error) {
      setMessage({ type: 'error', text: result.error });
      return;
    }

    setMessage({
      type: result.status === 'locked' ? 'warning' : result.warning ? 'warning' : 'success',
      text: result.status === 'locked'
        ? '刀具已达到使用寿命，已强制锁定！请更换刀具后继续生产。'
        : result.warning
        ? `预警：剩余寿命仅 ${result.remaining_life} 次，低于额定寿命的10%，请尽快安排更换！`
        : `记录成功，剩余寿命 ${result.remaining_life} 次`,
    });

    setForm({ batch_no: '', quantity: '' });
    loadTools();
    const updatedTool = (await window.api.tool.list()).find(t => t.id === selectedTool.id);
    setSelectedTool(updatedTool);
    const toolLogs = await window.api.usage.logs(selectedTool.id);
    setLogs(toolLogs);
  };

  const handleReplace = async () => {
    if (!selectedTool) return;
    await window.api.tool.replace(selectedTool.id);
    setMessage({ type: 'success', text: '刀具已更换，寿命已重置为额定值' });
    loadTools();
    const updatedTool = (await window.api.tool.list()).find(t => t.id === selectedTool.id);
    setSelectedTool(updatedTool);
    const toolLogs = await window.api.usage.logs(selectedTool.id);
    setLogs(toolLogs);
  };

  const getStatusInfo = (tool) => {
    if (!tool) return { label: '', className: '' };
    if (tool.status === 'locked' || tool.remaining_life === 0) return { label: '已锁定 - 请更换', className: 'badge-locked' };
    const ratio = tool.remaining_life / tool.rated_life;
    if (ratio <= 0.1) return { label: '低寿命预警', className: 'badge-warning' };
    return { label: '正常', className: 'badge-active' };
  };

  const getProgressClass = (tool) => {
    if (!tool) return 'progress-normal';
    const ratio = tool.remaining_life / tool.rated_life;
    if (ratio <= 0) return 'progress-danger';
    if (ratio <= 0.1) return 'progress-warning';
    return 'progress-normal';
  };

  const isLocked = selectedTool && (selectedTool.status === 'locked' || selectedTool.remaining_life === 0);

  return (
    <div>
      <div className="page-header">
        <h2>使用计数追踪</h2>
        <p>记录批次加工数据，自动追踪刀具剩余寿命</p>
      </div>

      <div style={{ display: 'flex', gap: 20 }}>
        <div style={{ flex: 1 }}>
          <div className="card">
            <div className="card-title">选择刀具</div>
            {tools.length === 0 ? (
              <div className="empty-state"><p>暂无刀具，请先在"刀具档案"中录入</p></div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>型号</th>
                    <th>材质</th>
                    <th>剩余/额定</th>
                    <th>状态</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tools.map((tool) => {
                    const status = getStatusInfo(tool);
                    const isSelected = selectedTool && selectedTool.id === tool.id;
                    return (
                      <tr
                        key={tool.id}
                        style={{ cursor: 'pointer', background: isSelected ? 'rgba(79,195,247,0.08)' : undefined }}
                        onClick={() => handleSelectTool(tool)}
                      >
                        <td>{tool.model}</td>
                        <td>{tool.material}</td>
                        <td>{tool.remaining_life}/{tool.rated_life}</td>
                        <td><span className={`badge ${status.className}`}>{status.label}</span></td>
                        <td>
                          <button className="btn btn-sm btn-primary" onClick={(e) => { e.stopPropagation(); handleSelectTool(tool); }}>
                            选择
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div style={{ flex: 1 }}>
          {selectedTool ? (
            <>
              <div className={`card${isLocked ? '' : (selectedTool.remaining_life / selectedTool.rated_life <= 0.1 ? ' row-warning-card' : '')}`}
                style={isLocked ? { border: '1px solid var(--danger)' } : (selectedTool.remaining_life / selectedTool.rated_life <= 0.1 ? { border: '1px solid var(--warning)' } : {})}>
                <div className="card-title">
                  <span>刀具详情 - {selectedTool.model}</span>
                  <span className={`badge ${getStatusInfo(selectedTool).className}`}>
                    {getStatusInfo(selectedTool).label}
                  </span>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>寿命进度</span>
                    <span>
                      {selectedTool.remaining_life} / {selectedTool.rated_life} 次
                      ({((selectedTool.remaining_life / selectedTool.rated_life) * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="progress-bar" style={{ height: 12 }}>
                    <div
                      className={`progress-bar-fill ${getProgressClass(selectedTool)}`}
                      style={{ width: `${(selectedTool.remaining_life / selectedTool.rated_life) * 100}%` }}
                    />
                  </div>
                </div>

                {isLocked && (
                  <div style={{
                    background: 'var(--locked-bg)',
                    border: '1px solid rgba(239,83,80,0.3)',
                    borderRadius: 6,
                    padding: 12,
                    marginBottom: 16,
                    fontSize: 13,
                    color: 'var(--danger)',
                  }}>
                    此刀具已达到使用寿命上限，已被强制锁定。请更换刀具后才能继续记录。
                  </div>
                )}

                {!isLocked && selectedTool.remaining_life / selectedTool.rated_life <= 0.1 && (
                  <div style={{
                    background: 'var(--warning-bg)',
                    border: '1px solid rgba(255,183,77,0.3)',
                    borderRadius: 6,
                    padding: 12,
                    marginBottom: 16,
                    fontSize: 13,
                    color: 'var(--warning)',
                  }}>
                    黄色预警：剩余寿命低于10%，请尽快安排更换！
                  </div>
                )}

                <form onSubmit={handleRecord}>
                  <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                    <div className="form-group">
                      <label>批次号</label>
                      <input
                        required
                        placeholder="例：B20260621-01"
                        value={form.batch_no}
                        onChange={(e) => setForm({ ...form, batch_no: e.target.value })}
                        disabled={isLocked}
                      />
                    </div>
                    <div className="form-group">
                      <label>加工数量</label>
                      <input
                        required
                        type="number"
                        min="1"
                        placeholder="本批次加工件数"
                        value={form.quantity}
                        onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                        disabled={isLocked}
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: 12 }} className="btn-group">
                    <button type="submit" className="btn btn-primary" disabled={isLocked}>
                      提交记录
                    </button>
                    {isLocked && (
                      <button type="button" className="btn btn-success" onClick={handleReplace}>
                        更换刀具（重置寿命）
                      </button>
                    )}
                  </div>
                </form>

                {message && (
                  <div style={{
                    marginTop: 12,
                    padding: 10,
                    borderRadius: 6,
                    fontSize: 13,
                    background: message.type === 'error' ? 'var(--locked-bg)' : message.type === 'warning' ? 'var(--warning-bg)' : 'var(--success-bg)',
                    color: message.type === 'error' ? 'var(--danger)' : message.type === 'warning' ? 'var(--warning)' : 'var(--success)',
                    border: `1px solid ${message.type === 'error' ? 'rgba(239,83,80,0.3)' : message.type === 'warning' ? 'rgba(255,183,77,0.3)' : 'rgba(102,187,106,0.3)'}`,
                  }}>
                    {message.text}
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-title">使用记录</div>
                {logs.length === 0 ? (
                  <div className="empty-state"><p>暂无使用记录</p></div>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>批次号</th>
                        <th>加工数量</th>
                        <th>记录时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.map((log) => (
                        <tr key={log.id}>
                          <td>{log.batch_no}</td>
                          <td>{log.quantity}</td>
                          <td>{log.used_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          ) : (
            <div className="card">
              <div className="empty-state">
                <p>请从左侧选择一把刀具开始追踪</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
