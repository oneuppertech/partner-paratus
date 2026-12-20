import { defineStore } from 'pinia'
import { supabase } from '@/services/supabase.js'
import { normalizePhone, looksLikePhone } from '@/utils/agentHelpers'

export const useAgentAuthStore = defineStore('agentAuth', {
  state: () => ({
    agent: null,
    contacts: null, // { payments_whatsapp, support_whatsapp }
    ready: false
  }),

  getters: {
    isAuthed: (s) => !!s.agent
  },

  actions: {
    // Called once by the router guard
    async init() {
      if (this.ready) return
      const { data } = await supabase.auth.getSession()
      if (data?.session) {
        try {
          await this.loadProfile()
        } catch {
          this.agent = null
        }
      }
      this.ready = true
    },

    async loadProfile() {
      const { data, error } = await supabase.rpc('agent_me')
      if (error || !data) {
        await supabase.auth.signOut()
        this.agent = null
        throw new Error('This account does not have agent portal access')
      }
      this.agent = data
      supabase.rpc('agent_get_contacts').then(({ data: c }) => {
        this.contacts = c || null
      })
    },

    // Password is the phone number until the agent changes it
    async login(email, secret) {
      const candidates = [
        ...new Set([looksLikePhone(secret) ? normalizePhone(secret) : null, secret].filter(Boolean))
      ]
      let ok = false
      for (const password of candidates) {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password
        })
        if (!error) {
          ok = true
          break
        }
      }
      if (!ok) throw new Error('Invalid email or password')
      await this.loadProfile()
    },

    async changePassword(newPassword) {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      await supabase.rpc('agent_mark_password_changed')
      if (this.agent) this.agent.must_change_password = false
    },

    async logout() {
      await supabase.auth.signOut()
      this.agent = null
      this.contacts = null
    }
  }
})
