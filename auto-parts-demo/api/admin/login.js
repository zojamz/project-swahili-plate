const { json, authUser, config } = require('../_shared');
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) return json(res,400,{error:'Email and password are required.'});
  try {
    const {url,key}=config();
    const r=await fetch(`${url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    const body=await r.json().catch(()=>({}));
    if(!r.ok||!body.access_token)return json(res,401,{error:'Email or password did not match.'});
    const user=await authUser(body.access_token);
    return json(res,200,{access_token:body.access_token,user:{id:user.id,email:user.email}});
  } catch { return json(res,503,{error:'Sign in service is unavailable.'}); }
};
