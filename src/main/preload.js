const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  tool: {
    add: (tool) => ipcRenderer.invoke('tool:add', tool),
    list: () => ipcRenderer.invoke('tool:list'),
    update: (tool) => ipcRenderer.invoke('tool:update', tool),
    delete: (id) => ipcRenderer.invoke('tool:delete', id),
    replace: (id) => ipcRenderer.invoke('tool:replace', id),
  },
  usage: {
    record: (data) => ipcRenderer.invoke('usage:record', data),
    logs: (toolId) => ipcRenderer.invoke('usage:logs', toolId),
  },
  consumable: {
    add: (c) => ipcRenderer.invoke('consumable:add', c),
    list: () => ipcRenderer.invoke('consumable:list'),
    update: (c) => ipcRenderer.invoke('consumable:update', c),
    delete: (id) => ipcRenderer.invoke('consumable:delete', id),
  },
  requisition: {
    submit: (r) => ipcRenderer.invoke('requisition:submit', r),
    list: (status) => ipcRenderer.invoke('requisition:list', status),
    approve: (data) => ipcRenderer.invoke('requisition:approve', data),
    reject: (data) => ipcRenderer.invoke('requisition:reject', data),
    getSlip: (id) => ipcRenderer.invoke('requisition:getSlip', id),
  },
});
