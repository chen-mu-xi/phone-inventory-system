// ===== 类型定义 =====
import * as XLSX from 'xlsx';

type PhoneStatus = '入库' | '维修中' | '出库';

/** 前端使用的驼峰命名记录 */
interface PhoneRecord {
  id: string;
  model: string;
  serialNumber: string;
  status: PhoneStatus;
  entryTime: string;
  receiver: string;
  outboundTime: string;
  outboundPerson: string;
  notes: string;
}

/** 后端 API 返回的蛇形命名记录 */
interface PhoneRecordRow {
  id: string;
  model: string;
  serial_number: string;
  status: string;
  entry_time: string;
  receiver: string;
  outbound_time: string | null;
  outbound_person: string | null;
  notes: string | null;
}

interface FilterState {
  keyword: string;
  status: string;
}

// ===== 常量 =====
const ALL_STATUSES: PhoneStatus[] = ['入库', '维修中', '出库'];

// ===== API 工具 =====
function rowToRecord(row: PhoneRecordRow): PhoneRecord {
  return {
    id: row.id,
    model: row.model,
    serialNumber: row.serial_number,
    status: row.status as PhoneStatus,
    entryTime: row.entry_time,
    receiver: row.receiver,
    outboundTime: row.outbound_time || '',
    outboundPerson: row.outbound_person || '',
    notes: row.notes || '',
  };
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const json = await resp.json() as T;
  return json;
}

async function loadRecords(): Promise<PhoneRecord[]> {
  try {
    const res = await apiFetch<{ success: boolean; data?: PhoneRecordRow[]; error?: string }>('/api/phones');
    if (res.success && res.data) {
      return res.data.map(rowToRecord);
    }
    console.error('加载记录失败:', res.error);
    return [];
  } catch {
    console.error('网络错误，无法加载数据');
    return [];
  }
}

async function apiCreateRecord(data: Partial<PhoneRecord>): Promise<PhoneRecord | null> {
  try {
    const res = await apiFetch<{ success: boolean; data?: PhoneRecordRow; error?: string }>('/api/phones', {
      method: 'POST',
      body: JSON.stringify({
        model: data.model,
        serial_number: data.serialNumber,
        status: data.status,
        entry_time: data.entryTime,
        receiver: data.receiver,
        notes: data.notes,
      }),
    });
    if (res.success && res.data) return rowToRecord(res.data);
    console.error('创建失败:', res.error);
    return null;
  } catch {
    console.error('网络错误');
    return null;
  }
}

async function apiUpdateRecord(id: string, data: Partial<PhoneRecord>): Promise<PhoneRecord | null> {
  try {
    const body: Record<string, unknown> = {};
    if (data.model !== undefined) body.model = data.model;
    if (data.serialNumber !== undefined) body.serial_number = data.serialNumber;
    if (data.status !== undefined) body.status = data.status;
    if (data.entryTime !== undefined) body.entry_time = data.entryTime;
    if (data.receiver !== undefined) body.receiver = data.receiver;
    if (data.notes !== undefined) body.notes = data.notes;
    if (data.outboundTime !== undefined) body.outbound_time = data.outboundTime;
    if (data.outboundPerson !== undefined) body.outbound_person = data.outboundPerson;

    const res = await apiFetch<{ success: boolean; data?: PhoneRecordRow; error?: string }>(`/api/phones/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    if (res.success && res.data) return rowToRecord(res.data);
    console.error('更新失败:', res.error);
    return null;
  } catch {
    console.error('网络错误');
    return null;
  }
}

async function apiDeleteRecord(id: string): Promise<boolean> {
  try {
    const res = await apiFetch<{ success: boolean; error?: string }>(`/api/phones/${id}`, {
      method: 'DELETE',
    });
    return res.success === true;
  } catch {
    console.error('网络错误');
    return false;
  }
}

function formatDateTime(isoStr: string): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function nowISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

// ===== Toast 通知 =====
function showToast(message: string, type: 'success' | 'error' | 'warning' = 'success'): void {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3000);
}

// ===== 全局状态 =====
let records: PhoneRecord[] = [];
let filter: FilterState = { keyword: '', status: '' };
let editingRecord: PhoneRecord | null = null;
let outboundRecord: PhoneRecord | null = null;
let deleteTargetId: string | null = null;
let globalEventsSetup = false;
let isLoading = false;

// ===== 过滤记录 =====
function getFilteredRecords(): PhoneRecord[] {
  return records.filter((r) => {
    const kw = filter.keyword.trim().toLowerCase();
    const matchKeyword =
      !kw ||
      r.model.toLowerCase().includes(kw) ||
      r.serialNumber.toLowerCase().includes(kw) ||
      r.receiver.toLowerCase().includes(kw) ||
      r.outboundPerson.toLowerCase().includes(kw) ||
      r.notes.toLowerCase().includes(kw);
    const matchStatus = !filter.status || r.status === filter.status;
    return matchKeyword && matchStatus;
  });
}

// ===== 统计 =====
function getStatusCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of ALL_STATUSES) counts[s] = 0;
  for (const r of records) {
    counts[r.status] = (counts[r.status] || 0) + 1;
  }
  counts['全部'] = records.length;
  return counts;
}

// ===== 渲染：统计卡片 =====
function renderStats(): string {
  const counts = getStatusCounts();
  const items = [
    { label: '全部', count: counts['全部'], color: 'bg-slate-500' },
    { label: '入库', count: counts['入库'], color: 'bg-blue-500' },
    { label: '维修中', count: counts['维修中'], color: 'bg-pink-500' },
    { label: '出库', count: counts['出库'], color: 'bg-slate-400' },
  ];
  return `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      ${items.map((it) => `
        <div class="bg-white rounded-xl p-3 shadow-sm border border-slate-100 text-center cursor-pointer hover:shadow-md transition-shadow"
             data-action="filter-status" data-status="${it.label === '全部' ? '' : it.label}">
          <div class="flex items-center justify-center gap-1.5 mb-1">
            <span class="w-2 h-2 rounded-full ${it.color}"></span>
            <span class="text-xs text-slate-500 font-medium">${it.label}</span>
          </div>
          <div class="text-xl font-bold text-slate-800">${it.count}</div>
        </div>
      `).join('')}
    </div>
  `;
}

// ===== 渲染：筛选栏 =====
function renderToolbar(): string {
  return `
    <div class="bg-white rounded-xl p-4 shadow-sm border border-slate-100 mb-4">
      <div class="flex flex-col sm:flex-row gap-3">
        <div class="flex-1 relative">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
          </svg>
          <input type="text" id="search-input" placeholder="搜索型号、序列号、接收人..."
                 value="${filter.keyword}"
                 class="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white" />
        </div>
        <select id="status-filter" class="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white min-w-[120px]">
          <option value="">全部状态</option>
          ${ALL_STATUSES.map((s) => `<option value="${s}" ${filter.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <button class="btn btn-primary" data-action="open-add-modal">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
          入库登记
        </button>
        <button class="btn btn-outline" data-action="export-excel">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
          </svg>
          导出Excel
        </button>
        <button class="btn btn-outline" data-action="sync-data" title="从云端同步最新数据">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
          </svg>
          同步
        </button>
      </div>
    </div>
  `;
}

// ===== 渲染：记录行 =====
function renderRecordRow(r: PhoneRecord): string {
  return `
    <tr class="table-row border-b border-slate-50 transition-colors">
      <td class="px-4 py-3 text-sm">
        <div class="font-medium text-slate-800">${escapeHtml(r.model)}</div>
      </td>
      <td class="px-4 py-3 text-sm">
        <code class="text-xs bg-slate-100 px-1.5 py-0.5 rounded font-mono">${escapeHtml(r.serialNumber)}</code>
      </td>
      <td class="px-4 py-3 text-sm">
        <span class="status-badge status-${r.status}">${r.status}</span>
      </td>
      <td class="px-4 py-3 text-sm text-slate-600">
        <div>${formatDateTime(r.entryTime)}</div>
        <div class="text-xs text-slate-400">${escapeHtml(r.receiver)}</div>
      </td>
      <td class="px-4 py-3 text-sm text-slate-600">
        ${r.outboundTime ? `<div>${formatDateTime(r.outboundTime)}</div><div class="text-xs text-slate-400">${escapeHtml(r.outboundPerson)}</div>` : '<span class="text-slate-300">-</span>'}
      </td>
      <td class="px-4 py-3 text-sm text-slate-500 max-w-[120px] truncate" title="${escapeHtml(r.notes)}">
        ${r.notes ? escapeHtml(r.notes) : '<span class="text-slate-300">-</span>'}
      </td>
      <td class="px-4 py-3 text-sm">
        <div class="flex items-center gap-1">
          ${r.status !== '出库' ? `
            <button class="btn-ghost rounded-md text-emerald-600 hover:bg-emerald-50" data-action="open-outbound-modal" data-id="${r.id}" title="出库">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
            </button>
          ` : ''}
          <button class="btn-ghost rounded-md text-blue-600 hover:bg-blue-50" data-action="open-edit-modal" data-id="${r.id}" title="编辑">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
          </button>
          <button class="btn-ghost rounded-md text-red-500 hover:bg-red-50" data-action="confirm-delete" data-id="${r.id}" title="删除">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `;
}

// ===== 渲染：记录表格 =====
function renderTable(): string {
  if (isLoading) {
    return `
      <div class="bg-white rounded-xl shadow-sm border border-slate-100 p-12 text-center">
        <div class="inline-block w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p class="text-slate-400 text-sm">正在加载数据...</p>
      </div>
    `;
  }
  const filtered = getFilteredRecords();
  if (filtered.length === 0) {
    return `
      <div class="bg-white rounded-xl shadow-sm border border-slate-100 p-12 text-center">
        <svg class="w-16 h-16 mx-auto text-slate-200 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
        </svg>
        <p class="text-slate-400 text-sm">${records.length === 0 ? '暂无入库记录，点击「入库登记」开始添加' : '没有匹配的记录'}</p>
      </div>
    `;
  }
  return `
    <div class="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-100">
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">型号</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">序列号</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">状态</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">入库</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">出库</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">备注</th>
              <th class="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">操作</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(renderRecordRow).join('')}
          </tbody>
        </table>
      </div>
      <div class="px-4 py-3 border-t border-slate-100 bg-slate-50 text-xs text-slate-400">
        共 ${filtered.length} 条记录${filter.keyword || filter.status ? ` (筛选自 ${records.length} 条)` : ''}
      </div>
    </div>
  `;
}

// ===== 渲染：模态框（不再使用 onclick="event.stopPropagation()"）=====
function renderAddEditModal(): string {
  const isEdit = editingRecord !== null;
  const r = editingRecord;
  const title = isEdit ? '编辑手机信息' : '入库登记';
  return `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="px-6 py-4 border-b border-slate-100">
          <h2 class="text-lg font-semibold text-slate-800">${title}</h2>
        </div>
        <form id="phone-form" class="p-6 space-y-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">手机型号 <span class="text-red-500">*</span></label>
            <input type="text" name="model" required placeholder="例如：iPhone 16 Pro Max"
                   value="${isEdit ? escapeAttr(r!.model) : ''}"
                   class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white" />
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">序列号 <span class="text-red-500">*</span></label>
            <input type="text" name="serialNumber" required placeholder="例如：FX3K9CH2N1"
                   value="${isEdit ? escapeAttr(r!.serialNumber) : ''}"
                   class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white font-mono" />
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">状态</label>
            <select name="status"
                    class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white">
              ${ALL_STATUSES.map((s) => `<option value="${s}" ${isEdit && r!.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">入库时间</label>
            <input type="datetime-local" name="entryTime"
                   value="${isEdit ? r!.entryTime : nowISO()}"
                   class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white" />
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">接收人 <span class="text-red-500">*</span></label>
            <input type="text" name="receiver" required placeholder="接收人姓名"
                   value="${isEdit ? escapeAttr(r!.receiver) : ''}"
                   class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white" />
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">备注</label>
            <textarea name="notes" rows="2" placeholder="可选备注信息"
                      class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white resize-none">${isEdit ? escapeHtml(r!.notes) : ''}</textarea>
          </div>
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" class="btn btn-outline" data-action="close-modal">取消</button>
            <button type="submit" class="btn btn-primary">${isEdit ? '保存修改' : '确认入库'}</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderOutboundModal(): string {
  if (!outboundRecord) return '';
  const r = outboundRecord;
  return `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="px-6 py-4 border-b border-slate-100">
          <h2 class="text-lg font-semibold text-slate-800">出库操作</h2>
        </div>
        <div class="p-6">
          <div class="bg-slate-50 rounded-lg p-4 mb-4 space-y-2">
            <div class="flex justify-between text-sm">
              <span class="text-slate-500">手机型号</span>
              <span class="font-medium">${escapeHtml(r.model)}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-slate-500">序列号</span>
              <code class="text-xs font-mono">${escapeHtml(r.serialNumber)}</code>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-slate-500">当前状态</span>
              <span class="status-badge status-${r.status}">${r.status}</span>
            </div>
          </div>
          <form id="outbound-form" class="space-y-4">
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">出库时间</label>
              <input type="datetime-local" name="outboundTime" value="${nowISO()}"
                     class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white" />
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">出库人 <span class="text-red-500">*</span></label>
              <input type="text" name="outboundPerson" required placeholder="出库经办人"
                     class="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white" />
            </div>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" class="btn btn-outline" data-action="close-modal">取消</button>
              <button type="submit" class="btn btn-success">确认出库</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;
}

function renderDeleteModal(): string {
  if (!deleteTargetId) return '';
  const r = records.find((rec) => rec.id === deleteTargetId);
  if (!r) return '';
  return `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="px-6 py-4 border-b border-slate-100">
          <h2 class="text-lg font-semibold text-slate-800">确认删除</h2>
        </div>
        <div class="p-6">
          <p class="text-sm text-slate-600 mb-2">确定要删除以下手机记录吗？此操作不可撤销。</p>
          <div class="bg-red-50 rounded-lg p-3 mb-4 text-sm">
            <div class="font-medium text-slate-800">${escapeHtml(r.model)}</div>
            <div class="text-slate-500 font-mono text-xs">${escapeHtml(r.serialNumber)}</div>
          </div>
          <div class="flex justify-end gap-3">
            <button class="btn btn-outline" data-action="close-modal">取消</button>
            <button class="btn btn-danger" data-action="do-delete" data-id="${r.id}">确认删除</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ===== HTML 转义 =====
function escapeHtml(str: string): string {
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return str.replace(/[&<>"']/g, (c) => map[c]);
}

function escapeAttr(str: string): string {
  return escapeHtml(str);
}

// ===== 主渲染 =====
function render(): void {
  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    <div class="min-h-screen">
      <div class="toast-container" id="toast-container"></div>
      
      <!-- Header -->
      <header class="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"/>
              </svg>
            </div>
            <div>
              <h1 class="text-lg font-bold text-slate-800">手机入库出库登记系统</h1>
              <p class="text-xs text-slate-400">云端同步 · 手机库存管理与出入库记录</p>
            </div>
          </div>
        </div>
      </header>

      <!-- Main Content -->
      <main class="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        ${renderStats()}
        ${renderToolbar()}
        ${renderTable()}
      </main>

      <!-- Modals -->
      <div id="modal-container"></div>
    </div>
  `;

  renderActiveModal();
}

function renderActiveModal(): void {
  const container = document.getElementById('modal-container');
  if (!container) return;

  if (outboundRecord) {
    container.innerHTML = renderOutboundModal();
    return;
  }
  if (deleteTargetId) {
    container.innerHTML = renderDeleteModal();
    return;
  }
  container.innerHTML = '';
}

// ===== 全局事件系统（只绑定一次）=====
function setupGlobalEvents(): void {
  if (globalEventsSetup) return;
  globalEventsSetup = true;

  // 统一 click 事件委托
  document.addEventListener('click', (e: MouseEvent) => {
    const target = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;

    // 如果点击了 modal-overlay 背景区域（不在 modal-content 内），关闭弹窗
    const overlay = (e.target as HTMLElement).closest('.modal-overlay');
    if (overlay && !(e.target as HTMLElement).closest('.modal-content')) {
      closeModal();
      return;
    }

    if (!target) return;

    const action = target.dataset.action;
    const id = target.dataset.id;

    switch (action) {
      case 'open-add-modal':
        editingRecord = null;
        openAddEditModal(null);
        break;
      case 'open-edit-modal':
        if (id) {
          const r = records.find((rec) => rec.id === id);
          if (r) openAddEditModal(r);
        }
        break;
      case 'open-outbound-modal':
        if (id) {
          const r = records.find((rec) => rec.id === id);
          if (r) openOutboundModal(r);
        }
        break;
      case 'confirm-delete':
        deleteTargetId = id || null;
        renderActiveModal();
        break;
      case 'do-delete':
        if (id) doDelete(id);
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'filter-status': {
        filter.status = target.dataset.status || '';
        const sf = document.getElementById('status-filter') as HTMLSelectElement | null;
        if (sf) sf.value = filter.status;
        renderTableOnly();
        break;
      }
      case 'export-excel':
        doExportExcel();
        break;
      case 'sync-data':
        doSync();
        break;
    }
  });

  // 统一 submit 事件委托
  document.addEventListener('submit', (e: Event) => {
    const form = e.target as HTMLFormElement;
    if (form.id === 'phone-form') {
      e.preventDefault();
      doAddEdit(form);
    } else if (form.id === 'outbound-form') {
      e.preventDefault();
      doOutbound(form);
    }
  });

  // 统一 input 事件委托（搜索框）
  document.addEventListener('input', (e: Event) => {
    if ((e.target as HTMLElement).id === 'search-input') {
      filter.keyword = (e.target as HTMLInputElement).value;
      renderTableOnly();
    }
  });

  // 统一 change 事件委托（状态下拉）
  document.addEventListener('change', (e: Event) => {
    if ((e.target as HTMLElement).id === 'status-filter') {
      filter.status = (e.target as HTMLSelectElement).value;
      renderTableOnly();
    }
  });
}

// ===== 模态框操作 =====
function openAddEditModal(record: PhoneRecord | null): void {
  editingRecord = record;
  const container = document.getElementById('modal-container');
  if (!container) return;
  container.innerHTML = renderAddEditModal();
}

function openOutboundModal(record: PhoneRecord): void {
  outboundRecord = record;
  renderActiveModal();
}

function closeModal(): void {
  editingRecord = null;
  outboundRecord = null;
  deleteTargetId = null;
  const container = document.getElementById('modal-container');
  if (container) container.innerHTML = '';
}

// ===== 只刷新表格部分（避免整体重渲染导致输入框失焦）=====
function renderTableOnly(): void {
  const main = document.querySelector('main');
  if (!main) return;
  const statsHtml = renderStats();
  const toolbarHtml = renderToolbar();
  const tableHtml = renderTable();
  main.innerHTML = statsHtml + toolbarHtml + tableHtml;
  // 恢复搜索框焦点
  const searchInput = document.getElementById('search-input') as HTMLInputElement | null;
  if (searchInput && filter.keyword) {
    searchInput.focus();
    searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
  }
}

// ===== 数据操作 =====
async function doAddEdit(form: HTMLFormElement): Promise<void> {
  const fd = new FormData(form);
  const model = (fd.get('model') as string).trim();
  const serialNumber = (fd.get('serialNumber') as string).trim();
  const status = (fd.get('status') as PhoneStatus) || '入库';
  const entryTime = (fd.get('entryTime') as string) || nowISO();
  const receiver = (fd.get('receiver') as string).trim();
  const notes = (fd.get('notes') as string).trim();

  if (!model || !serialNumber || !receiver) {
    showToast('请填写必填项', 'error');
    return;
  }

  if (editingRecord) {
    const updated = await apiUpdateRecord(editingRecord.id, {
      model, serialNumber, status, entryTime, receiver, notes,
    });
    if (updated) {
      const idx = records.findIndex((r) => r.id === editingRecord!.id);
      if (idx !== -1) records[idx] = updated;
      showToast('修改成功');
    } else {
      showToast('修改失败，请重试', 'error');
      return;
    }
  } else {
    const created = await apiCreateRecord({
      model, serialNumber, status, entryTime, receiver, notes,
    });
    if (created) {
      records.unshift(created);
      showToast('入库成功');
    } else {
      showToast('入库失败，请重试', 'error');
      return;
    }
  }

  closeModal();
  render();
}

async function doOutbound(form: HTMLFormElement): Promise<void> {
  if (!outboundRecord) return;
  const fd = new FormData(form);
  const outboundTime = (fd.get('outboundTime') as string) || nowISO();
  const outboundPerson = (fd.get('outboundPerson') as string).trim();

  if (!outboundPerson) {
    showToast('请填写出库人', 'error');
    return;
  }

  const updated = await apiUpdateRecord(outboundRecord.id, {
    status: '出库',
    outboundTime,
    outboundPerson,
  });

  if (updated) {
    const idx = records.findIndex((r) => r.id === outboundRecord!.id);
    if (idx !== -1) records[idx] = updated;
    showToast('出库成功');
  } else {
    showToast('出库失败，请重试', 'error');
    return;
  }

  closeModal();
  render();
}

async function doDelete(id: string): Promise<void> {
  const success = await apiDeleteRecord(id);
  if (success) {
    records = records.filter((r) => r.id !== id);
    showToast('已删除');
  } else {
    showToast('删除失败，请重试', 'error');
    return;
  }
  closeModal();
  render();
}

// ===== 同步数据 =====
async function doSync(): Promise<void> {
  isLoading = true;
  render();
  records = await loadRecords();
  isLoading = false;
  render();
  showToast('数据已同步');
}

// ===== Excel 导出 =====
function doExportExcel(): void {
  const filtered = getFilteredRecords();
  if (filtered.length === 0) {
    showToast('没有可导出的数据', 'warning');
    return;
  }

  const data = filtered.map((r, i) => ({
    '序号': i + 1,
    '手机型号': r.model,
    '序列号': r.serialNumber,
    '状态': r.status,
    '入库时间': formatDateTime(r.entryTime),
    '接收人': r.receiver,
    '出库时间': r.outboundTime ? formatDateTime(r.outboundTime) : '',
    '出库人': r.outboundPerson,
    '备注': r.notes,
  }));

  const ws = XLSX.utils.json_to_sheet(data);

  ws['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 20 },
    { wch: 10 },
    { wch: 20 },
    { wch: 10 },
    { wch: 20 },
    { wch: 10 },
    { wch: 20 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '手机库存记录');

  const pad = (n: number) => n.toString().padStart(2, '0');
  const now = new Date();
  const filename = `手机库存记录_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;

  XLSX.writeFile(wb, filename);
  showToast(`已导出 ${filtered.length} 条记录`);
}

// ===== 初始化 =====
export async function initApp(): Promise<void> {
  setupGlobalEvents();
  isLoading = true;
  render();
  records = await loadRecords();
  isLoading = false;
  render();
}
