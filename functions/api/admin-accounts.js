import { isAdmin } from './_auth.js';
import { ensureAccounts, normalizeEmail, validEmail } from './_admin-accounts.js';
import { trustedRequest, smallJson } from './_admin-http.js';
function json(data,status=200) { return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}}); }
export async function onRequest({request,env}) {
  if (request.method!=='POST') return json({error:'method not allowed'},405);
  if (!trustedRequest(request)) return json({error:'HTTPS 및 같은 사이트에서만 요청할 수 있습니다.'},403);
  try {
    const body=await smallJson(request,8192);
    if (!body || typeof body!=='object' || Array.isArray(body)) return json({error:'요청을 확인해 주세요.'},400);
    const admin=await isAdmin(env,body,request);
    if (!admin.ok || admin.demo) return json({error:'관리자 로그인이 필요합니다.'},403);
    if (admin.role!=='superadmin') return json({error:'최고관리자만 관리자 계정을 관리할 수 있습니다.'},403);
    await ensureAccounts(env.DB);
    const googleEmails=String(env.ADMIN_EMAILS||'').split(/[,\s]+/).map(normalizeEmail).filter(Boolean);
    const actorId=admin.subject.startsWith('google-account:') ? admin.subject.slice('google-account:'.length) : null;
    // Recheck delegated authority in the write itself in case another owner has just revoked it.
    const authorized="(? IS NULL OR EXISTS (SELECT 1 FROM admin_google_accounts AS actor WHERE actor.id=? AND actor.role='superadmin'))";
    if (body.action==='list') {
      const {results}=await env.DB.prepare('SELECT id,email,role,created_at,created_by FROM admin_google_accounts ORDER BY created_at DESC').all();
      return json({accounts:results||[],googleEmails,currentId:actorId,googleLoginReady:!!env.GOOGLE_CLIENT_ID});
    }
    if (body.action==='delete' || body.action==='setRole') {
      if (typeof body.id!=='string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id)) return json({error:'관리자 계정을 확인해 주세요.'},400);
      const account=await env.DB.prepare('SELECT id,email,role FROM admin_google_accounts WHERE id=?').bind(body.id).first();
      if (!account) return json({error:'이미 삭제되었거나 존재하지 않는 관리자입니다.'},404);
      if (googleEmails.includes(normalizeEmail(account.email)) || actorId===account.id) return json({error:'기본 최고관리자와 본인의 계정은 변경할 수 없습니다.'},403);
      if (body.action==='setRole') {
        if (!['admin','superadmin'].includes(body.role)) return json({error:'권한을 확인해 주세요.'},400);
        const updated=await env.DB.prepare('UPDATE admin_google_accounts SET role=? WHERE id=? AND '+authorized+' RETURNING id,role')
          .bind(body.role,account.id,actorId,actorId).first();
        if (!updated) return json({error:'계정 또는 권한이 변경되었습니다. 새로고침해 주세요.'},409);
        return json({ok:true,account:updated});
      }
      if (account.role==='superadmin') return json({error:'일반 관리자로 변경한 후 삭제해 주세요.'},403);
      const [removed]=await env.DB.batch([
        env.DB.prepare("DELETE FROM admin_google_accounts WHERE id=? AND role='admin' AND "+authorized).bind(account.id,actorId,actorId),
        env.DB.prepare('DELETE FROM admin_sessions WHERE subject=? AND NOT EXISTS (SELECT 1 FROM admin_google_accounts WHERE id=?)').bind('google-account:'+account.id,account.id)
      ]);
      if (!(removed.meta?.changes ?? removed.changes)) return json({error:'계정 또는 권한이 변경되었습니다. 새로고침해 주세요.'},409);
      return json({ok:true});
    }
    if (body.action!=='create') return json({error:'지원하지 않는 작업입니다.'},400);
    const email=normalizeEmail(body.email);
    if (!validEmail(email)) return json({error:'올바른 이메일 주소를 입력해 주세요.'},400);
    if (body.password!==undefined) return json({error:'비밀번호는 등록하지 않습니다. Google 계정 이메일만 입력해 주세요.'},400);
    if (!env.GOOGLE_CLIENT_ID) return json({error:'Google 로그인 연결을 확인해 주세요.'},503);
    if (googleEmails.includes(email)) return json({error:'이미 Google 관리자로 등록된 이메일입니다.'},409);
    const id=crypto.randomUUID(),createdAt=Date.now(),createdBy=admin.email||admin.subject||'admin';
    const result=await env.DB.prepare('INSERT INTO admin_google_accounts (id,email,created_at,created_by) SELECT ?,?,?,? WHERE '+authorized+' ON CONFLICT(email) DO NOTHING RETURNING id')
      .bind(id,email,createdAt,createdBy,actorId,actorId).first();
    if (!result) return json({error:'이미 등록된 이메일이거나 권한이 변경되었습니다. 새로고침해 주세요.'},409);
    return json({ok:true,account:{id,email,role:'admin',created_at:createdAt,created_by:createdBy}},201);
  } catch (error) { return json({error:error.status?error.message:'관리자 계정을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.'},error.status||503); }
}
