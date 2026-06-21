import React, { useState, useEffect, useCallback } from 'react';

const EMPTY_REQ_FORM = { consumable_id: '', applicant: '', quantity: '', reason: '' };

export default function Requisitions() {
  const [requisitions, setRequisitions] = useState([]);
  const [consumables, setConsumables] = useState([]);
  const [tab, setTab] = useState('all');
  const [reqForm, setReqForm] = useState(EMPTY_REQ_FORM);
  const [showReqForm, setShowReqForm] = useState(false);
  const [slipModal, setSlipModal] = useState(null);
  const [approverModal, setApproverModal] = useState(null);
  const [approverName, setApproverName] = useState('');

  const loadData = useCallback(async () => {
    const status = tab === 'all' ? null : tab;
    const reqs = await window.api.requisition.list(status);
    setRequisitions(reqs);
    const cList = await window.api.consumable.list();
    setConsumables(cList);
  }, [tab]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSubmitReq = async (e) => {
    e.preventDefault();
    const result = await window.api.requisition.submit({
      consumable_id: parseInt(reqForm.consumable_id, 10),
      applicant: reqForm.applicant,
      quantity: parseInt(reqForm.quantity, 10),
      reason: reqForm.reason,
    });
    if (result.error) {
      alert(result.error);
      return;
    }
    setReqForm(EMPTY_REQ_FORM);
    setShowReqForm(false);
    loadData();
  };

  const handleApprove = async () => {
    if (!approverName.trim()) return;
    const result = await window.api.requisition.approve({
      id: approverModal.id,
      approver: approverName,
    });
    if (result.error) {
      alert(result.error);
      return;
    }
    setApproverModal(null);
    setApproverName('');
    loadData();
  };

  const handleReject = async () => {
    if (!approverName.trim()) return;
    const result = await window.api.requisition.reject({
      id: approverModal.id,
      approver: approverName,
    });
    if (result.error) {
      alert(result.error);
      return;
    }
    setApproverModal(null);
    setApproverName('');
    loadData();
  };

  const handleViewSlip = async (id) => {
    const slip = await window.api.requisition.getSlip(id);
    setSlipModal(slip);
  };

  const getConsumableName = (id) => {
    const c = consumables.find(x => x.id === id);
    return c ? `${c.name}${c.spec ? '(' + c.spec + ')' : ''}` : `耗材#${id}`;
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending': return <span className="badge badge-pending">待审批</span>;
      case 'approved': return <span className="badge badge-approved">已通过</span>;
      case 'rejected': return <span className="badge badge-rejected">已驳回</span>;
      default: return null;
    }
  };

  const pendingCount = requisitions.filter(r => r.status === 'pending').length;
  const approvedCount = requisitions.filter(r => r.status === 'approved').length;
  const rejectedCount = requisitions.filter(r => r.status === 'rejected').length;

  return (
    <div>
      <div className="page-header">
        <h2>耗材申领审批</h2>
        <p>员工提交耗材申领请求，班组长审批后自动更新库存</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">待审批</div>
          <div className="stat-value warning">{pendingCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已通过</div>
          <div className="stat-value success">{approvedCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已驳回</div>
          <div className="stat-value danger">{rejectedCount}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>申领管理</span>
          <button className="btn btn-primary" onClick={() => setShowReqForm(!showReqForm)}>
            {showReqForm ? '收起' : '+ 新建申领'}
          </button>
        </div>

        {showReqForm && (
          <form onSubmit={handleSubmitReq} style={{ marginBottom: 20 }}>
            <div className="form-grid">
              <div className="form-group">
                <label>选择耗材</label>
                <select
                  required
                  value={reqForm.consumable_id}
                  onChange={(e) => setReqForm({ ...reqForm, consumable_id: e.target.value })}
                >
                  <option value="">-- 请选择 --</option>
                  {consumables.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}{c.spec ? `(${c.spec})` : ''} - 库存: {c.stock}{c.unit}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>申领人</label>
                <input
                  required
                  placeholder="姓名"
                  value={reqForm.applicant}
                  onChange={(e) => setReqForm({ ...reqForm, applicant: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>申领数量</label>
                <input
                  required
                  type="number"
                  min="1"
                  placeholder="数量"
                  value={reqForm.quantity}
                  onChange={(e) => setReqForm({ ...reqForm, quantity: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>申领原因</label>
                <input
                  placeholder="可选"
                  value={reqForm.reason}
                  onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })}
                />
              </div>
            </div>
            <div style={{ marginTop: 16 }} className="btn-group">
              <button type="submit" className="btn btn-primary">提交申领</button>
              <button type="button" className="btn" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }} onClick={() => { setShowReqForm(false); setReqForm(EMPTY_REQ_FORM); }}>
                取消
              </button>
            </div>
          </form>
        )}

        <div className="tabs">
          <button className={`tab${tab === 'all' ? ' active' : ''}`} onClick={() => setTab('all')}>
            全部
          </button>
          <button className={`tab${tab === 'pending' ? ' active' : ''}`} onClick={() => setTab('pending')}>
            待审批
          </button>
          <button className={`tab${tab === 'approved' ? ' active' : ''}`} onClick={() => setTab('approved')}>
            已通过
          </button>
          <button className={`tab${tab === 'rejected' ? ' active' : ''}`} onClick={() => setTab('rejected')}>
            已驳回
          </button>
        </div>

        {requisitions.length === 0 ? (
          <div className="empty-state"><p>暂无申领记录</p></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>单号</th>
                <th>耗材</th>
                <th>申领人</th>
                <th>数量</th>
                <th>原因</th>
                <th>状态</th>
                <th>审批人</th>
                <th>申领时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {requisitions.map((r) => (
                <tr key={r.id}>
                  <td>REQ-{String(r.id).padStart(4, '0')}</td>
                  <td>{getConsumableName(r.consumable_id)}</td>
                  <td>{r.applicant}</td>
                  <td>{r.quantity}</td>
                  <td>{r.reason || '-'}</td>
                  <td>{getStatusBadge(r.status)}</td>
                  <td>{r.approver || '-'}</td>
                  <td>{r.created_at}</td>
                  <td>
                    <div className="btn-group">
                      {r.status === 'pending' && (
                        <button className="btn btn-sm btn-success" onClick={() => { setApproverModal(r); setApproverName(''); }}>
                          审批
                        </button>
                      )}
                      {r.status === 'approved' && (
                        <button className="btn btn-sm btn-primary" onClick={() => handleViewSlip(r.id)}>
                          领用单
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {approverModal && (
        <div className="modal-overlay" onClick={() => setApproverModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">审批申领单 REQ-{String(approverModal.id).padStart(4, '0')}</div>
            <div style={{ marginBottom: 12, fontSize: 13, color: 'var(--text-secondary)' }}>
              <p>耗材：{getConsumableName(approverModal.consumable_id)}</p>
              <p>申领人：{approverModal.applicant}</p>
              <p>数量：{approverModal.quantity}</p>
              {approverModal.reason && <p>原因：{approverModal.reason}</p>}
            </div>
            <div className="form-group">
              <label>审批人姓名</label>
              <input
                required
                placeholder="请输入班组长姓名"
                value={approverName}
                onChange={(e) => setApproverName(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-danger" onClick={handleReject} disabled={!approverName.trim()}>
                驳回
              </button>
              <button className="btn btn-success" onClick={handleApprove} disabled={!approverName.trim()}>
                通过
              </button>
              <button className="btn" style={{ background: 'var(--bg-input)', color: 'var(--text-secondary)' }} onClick={() => setApproverModal(null)}>
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {slipModal && (
        <div className="modal-overlay" onClick={() => setSlipModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">领用单据</div>
            <div className="slip">
              <div className="slip-header">
                <h3>耗材领用单</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>单号：REQ-{String(slipModal.id).padStart(4, '0')}</p>
              </div>
              <div className="slip-row">
                <span className="slip-label">耗材名称</span>
                <span className="slip-value">{slipModal.consumable_name}</span>
              </div>
              <div className="slip-row">
                <span className="slip-label">规格</span>
                <span className="slip-value">{slipModal.consumable_spec || '-'}</span>
              </div>
              <div className="slip-row">
                <span className="slip-label">领用数量</span>
                <span className="slip-value">{slipModal.quantity}</span>
              </div>
              <div className="slip-row">
                <span className="slip-label">申领人</span>
                <span className="slip-value">{slipModal.applicant}</span>
              </div>
              <div className="slip-row">
                <span className="slip-label">审批人</span>
                <span className="slip-value">{slipModal.approver}</span>
              </div>
              <div className="slip-row">
                <span className="slip-label">审批时间</span>
                <span className="slip-value">{slipModal.approved_at}</span>
              </div>
              <div className="slip-row">
                <span className="slip-label">申领原因</span>
                <span className="slip-value">{slipModal.reason || '-'}</span>
              </div>
              <div style={{ marginTop: 20, borderTop: '1px dashed var(--border)', paddingTop: 12, display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>领用人签字：____________</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>审批人签字：____________</span>
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setSlipModal(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
