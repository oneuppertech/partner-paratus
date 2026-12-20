// supabase/functions/agent-portal-admin/index.ts
// Admin-only: create / sync / reset / disable an agent's portal login.
// Deploy: supabase functions deploy agent-portal-admin
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// CORS: exact-match allowlist + any localhost port. Add more origins (e.g. the admin app's
// production URL) with:  supabase secrets set ALLOWED_ORIGINS="https://admin.example.com,https://other.com"
const DEFAULT_ORIGINS = ['https://partner.paratusbanca.com', 'http://localhost:3001', 'http://pof.paratusbanca.com']
const allowedOrigins = [
  ...DEFAULT_ORIGINS,
  ...(Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map((o) => o.trim()).filter(Boolean)
]
const isLocalOrigin = (o: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)

const corsFor = (req: Request) => {
  const origin = req.headers.get('Origin') || ''
  const ok = allowedOrigins.includes(origin) || isLocalOrigin(origin)
  return {
    // unknown origins get the primary origin back, so the browser blocks them
    'Access-Control-Allow-Origin': ok ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin'
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// MUST match normalizePhone in src/utils/agentHelpers.js
const normalizePhone = (raw = '') => {
  const d = String(raw).replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('0')) return '234' + d.slice(1)
  if (d.length === 10) return '234' + d
  return d
}

Deno.serve(async (req) => {
  const cors = corsFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const res = await handle(req)
  Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v))
  return res
})

const handle = async (req: Request): Promise<Response> => {
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // 1. Who is calling?
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '')
    const { data: auth, error: authErr } = await db.auth.getUser(token)
    if (authErr || !auth?.user) return json({ error: 'Unauthorized' }, 401)
    const caller = auth.user

    // 2. Which agent?
    const { action, agent_id } = await req.json()
    const { data: agent } = await db.from('agents').select('*').eq('id', agent_id).maybeSingle()
    if (!agent) return json({ error: 'Agent not found' }, 404)

    // 3. Caller must be an admin of the agent's merchant
    const [{ data: prof }, { data: mu }, { data: owner }] = await Promise.all([
      db.from('profiles').select('role, merchant_id').eq('id', caller.id).maybeSingle(),
      db.from('merchant_users').select('role').eq('user_id', caller.id).eq('merchant_id', agent.merchant_id).maybeSingle(),
      db.from('merchants').select('id').eq('user_id', caller.id).eq('id', agent.merchant_id).maybeSingle()
    ])
    const adminRoles = ['admin', 'super_admin']
    const sameMerchant = prof?.merchant_id === agent.merchant_id || !!mu || !!owner
    const isAdmin = adminRoles.includes(prof?.role ?? '') || adminRoles.includes(mu?.role ?? '') || !!owner
    if (!sameMerchant || !isAdmin) return json({ error: 'Forbidden' }, 403)

    // 4. Disable
    if (action === 'disable') {
      if (agent.user_id) await db.auth.admin.updateUserById(agent.user_id, { ban_duration: '876000h' })
      await db.from('agents').update({ portal_enabled: false }).eq('id', agent.id)
      return json({ ok: true, message: `Portal access disabled for ${agent.full_name}` })
    }

    // 5. Enable / sync / reset need a valid email + phone
    const email = (agent.email || '').trim().toLowerCase()
    const password = normalizePhone(agent.phone)
    if (!email) return json({ error: 'Add an email to this agent before enabling portal access' }, 400)
    if (password.length < 10) return json({ error: 'Add a valid phone number to this agent first' }, 400)

    if (action === 'provision') {
      let userId = agent.user_id as string | null
      if (userId) {
        // already provisioned: re-enable and keep email in sync
        const { error } = await db.auth.admin.updateUserById(userId, { email, email_confirm: true, ban_duration: 'none' })
        if (error) throw error
      } else {
        const { data, error } = await db.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          app_metadata: { role: 'agent', agent_id: agent.id }
        })
        if (error) throw error
        userId = data.user.id
      }

      await db.from('profiles').upsert({
        id: userId, full_name: agent.full_name, email, role: 'agent', status: 'active'
      })
      await db.from('agents').update({
        user_id: userId,
        portal_enabled: true,
        must_change_password: agent.user_id ? agent.must_change_password : true
      }).eq('id', agent.id)

      return json({ ok: true, message: `Portal access enabled. ${agent.full_name} signs in with ${email} and their phone number.` })
    }

    if (action === 'reset_password') {
      if (!agent.user_id) return json({ error: 'Enable portal access first' }, 400)
      const { error } = await db.auth.admin.updateUserById(agent.user_id, { password })
      if (error) throw error
      await db.from('agents').update({ must_change_password: true }).eq('id', agent.id)
      return json({ ok: true, message: `Password reset to ${agent.full_name}'s phone number` })
    }

    return json({ error: 'Unknown action' }, 400)
  } catch (err) {
    return json({ error: (err as Error).message || 'Unexpected error' }, 500)
  }
}