import { Router } from 'express';
import { getSupabaseClient } from '../src/storage/database/supabase-client';

const router = Router();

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
  created_at: string;
  updated_at: string | null;
}

// GET /api/phones - 查询所有手机记录
router.get('/api/phones', async (_req, res) => {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('phone_records')
      .select('id, model, serial_number, status, entry_time, receiver, outbound_time, outbound_person, notes, created_at')
      .order('created_at', { ascending: false });

    if (error) throw new Error(`查询失败: ${error.message}`);
    res.json({ success: true, data: data as PhoneRecordRow[] });
  } catch (err) {
    const message = err instanceof Error ? err.message : '查询失败';
    res.status(500).json({ success: false, error: message });
  }
});

// POST /api/phones - 新增手机记录
router.post('/api/phones', async (req, res) => {
  try {
    const { model, serial_number, status, entry_time, receiver, notes } = req.body;
    if (!model || !serial_number || !receiver) {
      res.status(400).json({ success: false, error: '型号、序列号、接收人为必填项' });
      return;
    }

    const client = getSupabaseClient();
    const { data, error } = await client
      .from('phone_records')
      .insert({
        model,
        serial_number,
        status: status || '入库',
        entry_time: entry_time || new Date().toISOString(),
        receiver,
        notes: notes || null,
      })
      .select('id, model, serial_number, status, entry_time, receiver, outbound_time, outbound_person, notes, created_at')
      .single();

    if (error) throw new Error(`入库失败: ${error.message}`);
    res.json({ success: true, data: data as PhoneRecordRow });
  } catch (err) {
    const message = err instanceof Error ? err.message : '入库失败';
    res.status(500).json({ success: false, error: message });
  }
});

// PUT /api/phones/:id - 更新手机记录
router.put('/api/phones/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { model, serial_number, status, entry_time, receiver, notes, outbound_time, outbound_person } = req.body;

    const client = getSupabaseClient();
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (model !== undefined) updateData.model = model;
    if (serial_number !== undefined) updateData.serial_number = serial_number;
    if (status !== undefined) updateData.status = status;
    if (entry_time !== undefined) updateData.entry_time = entry_time;
    if (receiver !== undefined) updateData.receiver = receiver;
    if (notes !== undefined) updateData.notes = notes;
    if (outbound_time !== undefined) updateData.outbound_time = outbound_time;
    if (outbound_person !== undefined) updateData.outbound_person = outbound_person;

    const { data, error } = await client
      .from('phone_records')
      .update(updateData)
      .eq('id', id)
      .select('id, model, serial_number, status, entry_time, receiver, outbound_time, outbound_person, notes, created_at')
      .single();

    if (error) throw new Error(`更新失败: ${error.message}`);
    if (!data) {
      res.status(404).json({ success: false, error: '记录不存在' });
      return;
    }
    res.json({ success: true, data: data as PhoneRecordRow });
  } catch (err) {
    const message = err instanceof Error ? err.message : '更新失败';
    res.status(500).json({ success: false, error: message });
  }
});

// DELETE /api/phones/:id - 删除手机记录
router.delete('/api/phones/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const client = getSupabaseClient();
    const { data, error } = await client
      .from('phone_records')
      .delete()
      .eq('id', id)
      .select('id')
      .single();

    if (error) throw new Error(`删除失败: ${error.message}`);
    if (!data) {
      res.status(404).json({ success: false, error: '记录不存在' });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : '删除失败';
    res.status(500).json({ success: false, error: message });
  }
});

// 健康检查接口
router.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    env: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

export default router;
