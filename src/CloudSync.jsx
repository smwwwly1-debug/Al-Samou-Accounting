import { db } from './db.js';

const SUPABASE_URL = 'https://mpowpsockhnuvownzoub.supabase.co';
const SUPABASE_KEY = 'sb_publishable_dCdpzGGUgrOjhNnhApr6Ug_72WLhdHw';
const SESSION_KEY = 'samou-cloud-session';
const COMPANY_KEY = 'samou-cloud-company';

function readSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}
function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
async function request(path, { method = 'GET', body, token, headers = {} } = {}) {
  const response = await fetch(SUPABASE_URL + path, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...headers
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(data?.msg || data?.message || data?.error_description || data?.hint || data?.details || 'فشل الاتصال بالخادم (' + response.status + ')');
  return data;
}
async function activeSession() {
  let session = readSession();
  if (!session?.access_token) return null;
  if (session.expires_at && session.expires_at < Date.now() + 60000 && session.refresh_token) {
    const refreshed = await request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: { refresh_token: session.refresh_token }
    });
    session = { ...refreshed, expires_at: Date.now() + (refreshed.expires_in || 3600) * 1000 };
    saveSession(session);
  }
  return session;
}
async function companyId(token) {
  const rows = await request('/rest/v1/company_members?select=company_id&limit=1', { token });
  const id = rows?.[0]?.company_id;
  if (!id) throw new Error('لم يتم إنشاء مؤسسة لهذا الحساب. سجّل الخروج وأنشئ حساباً جديداً أو تواصل مع الدعم.');
  localStorage.setItem(COMPANY_KEY, id);
  return id;
}
async function syncCloud(token, company) {
  const tables = db.tables.map(t => t.name);
  let uploaded = 0, downloaded = 0;
  for (const tableName of tables) {
    const localRows = await db.table(tableName).toArray();
    for (let i = 0; i < localRows.length; i += 150) {
      const batch = localRows.slice(i, i + 150).map(row => ({
        company_id: company,
        table_name: tableName,
        record_id: String(row.id ?? row.key ?? ''),
        payload: row
      })).filter(row => row.record_id);
      if (!batch.length) continue;
      await request('/rest/v1/cloud_records?on_conflict=company_id%2Ctable_name%2Crecord_id', {
        method: 'POST', token, body: batch,
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
      });
      uploaded += batch.length;
    }
  }
  const remote = await request('/rest/v1/cloud_records?select=table_name,record_id,payload&limit=10000', { token });
  for (const row of remote || []) {
    if (!tables.includes(row.table_name) || !row.payload || typeof row.payload !== 'object') continue;
    await db.table(row.table_name).put(row.payload);
    downloaded++;
  }
  return { uploaded, downloaded };
}

import React, { useEffect, useState } from 'react';

export default function CloudSync() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState(readSession);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [company, setCompany] = useState(localStorage.getItem(COMPANY_KEY) || '');

  useEffect(() => {
    activeSession().then(s => { setSession(s); }).catch(e => setMessage(e.message));
  }, []);

  async function authenticate(e, mode) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = mode === 'signup'
        ? await request('/auth/v1/signup', { method: 'POST', body: { email, password } })
        : await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
      if (!result?.access_token) {
        setMessage('تم إنشاء الحساب. إذا كان تأكيد البريد مفعّلاً، افتح رسالة التأكيد ثم سجّل الدخول.');
      } else {
        const next = { ...result, expires_at: Date.now() + (result.expires_in || 3600) * 1000 };
        saveSession(next); setSession(next);
        const id = await companyId(next.access_token); setCompany(id);
        setMessage('تم تسجيل الدخول وربط المؤسسة.');
      }
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function sync() {
    setBusy(true); setMessage('');
    try {
      const current = await activeSession();
      if (!current) throw new Error('سجّل الدخول أولاً.');
      setSession(current);
      const id = await companyId(current.access_token); setCompany(id);
      const result = await syncCloud(current.access_token, id);
      setMessage('اكتملت المزامنة. رُفع ' + result.uploaded + ' سجل، واستُعيد/دُمج ' + result.downloaded + ' سجل.');
    } catch (error) { setMessage('تعذرت المزامنة: ' + error.message); }
    finally { setBusy(false); }
  }
  function logout() {
    const current = readSession();
    if (current?.access_token) request('/auth/v1/logout', { method: 'POST', token: current.access_token }).catch(() => {});
    localStorage.removeItem(SESSION_KEY); localStorage.removeItem(COMPANY_KEY);
    setSession(null); setCompany(''); setMessage('تم تسجيل الخروج. بيانات هذا الجهاز لم تُحذف.');
  }

  return <section className="panel">
    <h3>الخادم المركزي والمزامنة السحابية</h3>
    <p className="muted">سجّل بالحساب نفسه على جهازك الجديد ثم نفّذ المزامنة لاستعادة بيانات المؤسسة. لا تُحذف البيانات المحلية أثناء المزامنة.</p>
    {session ? <>
      <p>الحساب المتصل: <b>{session.user?.email || email}</b></p>
      <p className="muted">معرّف المؤسسة: {company || 'سيُنشأ عند أول مزامنة'}</p>
      <div className="actions">
        <button className="primary" disabled={busy} onClick={sync}>{busy ? 'جارٍ التنفيذ...' : 'مزامنة ونسخ احتياطي سحابي'}</button>
        <button className="secondary" disabled={busy} onClick={logout}>تسجيل الخروج</button>
      </div>
    </> : <form className="adv-form" onSubmit={e => authenticate(e, 'login')}>
      <label className="field">البريد الإلكتروني<input type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label className="field">كلمة المرور<input type="password" minLength="6" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      <div className="actions">
        <button className="primary" disabled={busy}>تسجيل الدخول</button>
        <button type="button" className="secondary" disabled={busy} onClick={e => authenticate(e, 'signup')}>إنشاء حساب جديد</button>
      </div>
    </form>}
    {message && <div className="notice" role="status">{message}</div>}
    <small className="muted">نسخة تجريبية: اختبرها ببيانات غير حقيقية فقط. احتفظ بملف النسخة الاحتياطية المحلي أيضاً. صلاحيات الوصول مفروضة على مستوى قاعدة البيانات.</small>
  </section>;
}
