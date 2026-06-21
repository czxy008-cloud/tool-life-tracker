const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const initSqlJs = require('sql.js');

let db;
let mainWindow;

const DB_PATH = path.join(app.getPath('userData'), 'tool-life-tracker.db');
const WASM_PATH = path.join(__dirname, 'sql-wasm.wasm');

function saveDb() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function queryAll(sql, params) {
  const stmt = db.prepare(sql);
  if (params) stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function queryOne(sql, params) {
  const results = queryAll(sql, params);
  return results.length > 0 ? results[0] : null;
}

function runSql(sql, params) {
  db.run(sql, params);
  saveDb();
}

async function initDatabase() {
  const SQL = await initSqlJs({
    locateFile: () => WASM_PATH,
  });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS tools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      model TEXT NOT NULL,
      material TEXT NOT NULL,
      rated_life INTEGER NOT NULL,
      remaining_life INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool_id INTEGER NOT NULL,
      batch_no TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      used_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (tool_id) REFERENCES tools(id)
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS consumables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      spec TEXT DEFAULT '',
      stock INTEGER NOT NULL DEFAULT 0,
      unit TEXT DEFAULT '个',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS requisitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consumable_id INTEGER NOT NULL,
      applicant TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      approver TEXT DEFAULT '',
      approved_at TEXT DEFAULT '',
      reason TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (consumable_id) REFERENCES consumables(id)
    )
  `);
  saveDb();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.setMenuBarVisibility(false);
}

app.whenReady().then(async () => {
  await initDatabase();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  saveDb();
  if (db) db.close();
});

// ========== 刀具档案 IPC ==========

ipcMain.handle('tool:add', (event, tool) => {
  const { model, material, rated_life } = tool;
  runSql(
    'INSERT INTO tools (model, material, rated_life, remaining_life) VALUES (?, ?, ?, ?)',
    [model, material, rated_life, rated_life]
  );
  const row = queryOne('SELECT last_insert_rowid() as id');
  return { id: row.id, ...tool, remaining_life: rated_life, status: 'active' };
});

ipcMain.handle('tool:list', () => {
  return queryAll('SELECT * FROM tools ORDER BY id DESC');
});

ipcMain.handle('tool:update', (event, tool) => {
  const { id, model, material, rated_life } = tool;
  const existing = queryOne('SELECT * FROM tools WHERE id = ?', [id]);
  if (!existing) return null;
  const used = existing.rated_life - existing.remaining_life;
  const newRemaining = Math.max(0, rated_life - used);
  const newStatus = newRemaining === 0 ? 'locked' : existing.status;
  runSql(
    'UPDATE tools SET model = ?, material = ?, rated_life = ?, remaining_life = ?, status = ? WHERE id = ?',
    [model, material, rated_life, newRemaining, newStatus, id]
  );
  return { ...existing, model, material, rated_life, remaining_life: newRemaining, status: newStatus };
});

ipcMain.handle('tool:delete', (event, id) => {
  runSql('DELETE FROM usage_logs WHERE tool_id = ?', [id]);
  runSql('DELETE FROM tools WHERE id = ?', [id]);
  return { success: true };
});

// ========== 使用计数追踪 IPC ==========

ipcMain.handle('usage:record', (event, { tool_id, batch_no, quantity }) => {
  const tool = queryOne('SELECT * FROM tools WHERE id = ?', [tool_id]);
  if (!tool) return { error: '刀具不存在' };
  if (tool.status === 'locked') return { error: '刀具已锁定，请更换' };

  const newRemaining = Math.max(0, tool.remaining_life - quantity);
  const newStatus = newRemaining === 0 ? 'locked' : tool.status;

  runSql('UPDATE tools SET remaining_life = ?, status = ? WHERE id = ?', [newRemaining, newStatus, tool_id]);
  runSql('INSERT INTO usage_logs (tool_id, batch_no, quantity) VALUES (?, ?, ?)', [tool_id, batch_no, quantity]);

  return {
    id: tool.id,
    remaining_life: newRemaining,
    status: newStatus,
    warning: newRemaining > 0 && newRemaining <= tool.rated_life * 0.1,
  };
});

ipcMain.handle('usage:logs', (event, tool_id) => {
  return queryAll('SELECT * FROM usage_logs WHERE tool_id = ? ORDER BY used_at DESC', [tool_id]);
});

ipcMain.handle('tool:replace', (event, id) => {
  const tool = queryOne('SELECT * FROM tools WHERE id = ?', [id]);
  if (!tool) return { error: '刀具不存在' };
  runSql('UPDATE tools SET remaining_life = ?, status = ? WHERE id = ?', [tool.rated_life, 'active', id]);
  return { id, remaining_life: tool.rated_life, status: 'active' };
});

// ========== 耗材管理 IPC ==========

ipcMain.handle('consumable:add', (event, c) => {
  const { name, spec, stock, unit } = c;
  runSql(
    'INSERT INTO consumables (name, spec, stock, unit) VALUES (?, ?, ?, ?)',
    [name, spec || '', stock || 0, unit || '个']
  );
  const row = queryOne('SELECT last_insert_rowid() as id');
  return { id: row.id, name, spec: spec || '', stock: stock || 0, unit: unit || '个' };
});

ipcMain.handle('consumable:list', () => {
  return queryAll('SELECT * FROM consumables ORDER BY id DESC');
});

ipcMain.handle('consumable:update', (event, c) => {
  const { id, name, spec, stock, unit } = c;
  runSql(
    'UPDATE consumables SET name = ?, spec = ?, stock = ?, unit = ? WHERE id = ?',
    [name, spec, stock, unit, id]
  );
  return c;
});

ipcMain.handle('consumable:delete', (event, id) => {
  runSql('DELETE FROM requisitions WHERE consumable_id = ?', [id]);
  runSql('DELETE FROM consumables WHERE id = ?', [id]);
  return { success: true };
});

// ========== 申领流程 IPC ==========

ipcMain.handle('requisition:submit', (event, r) => {
  const { consumable_id, applicant, quantity, reason } = r;
  const consumable = queryOne('SELECT * FROM consumables WHERE id = ?', [consumable_id]);
  if (!consumable) return { error: '耗材不存在' };
  if (consumable.stock < quantity) return { error: '库存不足' };

  runSql(
    'INSERT INTO requisitions (consumable_id, applicant, quantity, reason) VALUES (?, ?, ?, ?)',
    [consumable_id, applicant, quantity, reason || '']
  );
  const row = queryOne('SELECT last_insert_rowid() as id');
  return {
    id: row.id,
    consumable_id,
    applicant,
    quantity,
    reason: reason || '',
    status: 'pending',
  };
});

ipcMain.handle('requisition:list', (event, status) => {
  if (status) {
    return queryAll('SELECT * FROM requisitions WHERE status = ? ORDER BY created_at DESC', [status]);
  }
  return queryAll('SELECT * FROM requisitions ORDER BY created_at DESC');
});

ipcMain.handle('requisition:approve', (event, { id, approver }) => {
  const req = queryOne('SELECT * FROM requisitions WHERE id = ?', [id]);
  if (!req) return { error: '申领单不存在' };
  if (req.status !== 'pending') return { error: '该申领单已处理' };

  const consumable = queryOne('SELECT * FROM consumables WHERE id = ?', [req.consumable_id]);
  if (!consumable) return { error: '耗材不存在' };
  if (consumable.stock < req.quantity) return { error: '库存不足，无法审批' };

  runSql(
    'UPDATE requisitions SET status = ?, approver = ?, approved_at = datetime("now", "localtime") WHERE id = ?',
    ['approved', approver, id]
  );
  runSql('UPDATE consumables SET stock = stock - ? WHERE id = ?', [req.quantity, req.consumable_id]);

  return { id, status: 'approved', approver };
});

ipcMain.handle('requisition:reject', (event, { id, approver }) => {
  const req = queryOne('SELECT * FROM requisitions WHERE id = ?', [id]);
  if (!req) return { error: '申领单不存在' };
  if (req.status !== 'pending') return { error: '该申领单已处理' };

  runSql(
    'UPDATE requisitions SET status = ?, approver = ?, approved_at = datetime("now", "localtime") WHERE id = ?',
    ['rejected', approver, id]
  );
  return { id, status: 'rejected', approver };
});

ipcMain.handle('requisition:getSlip', (event, id) => {
  const req = queryOne('SELECT * FROM requisitions WHERE id = ?', [id]);
  if (!req) return null;
  const consumable = queryOne('SELECT * FROM consumables WHERE id = ?', [req.consumable_id]);
  return {
    ...req,
    consumable_name: consumable ? consumable.name : '未知',
    consumable_spec: consumable ? consumable.spec : '',
  };
});
