export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      agenda_events: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          domain: string | null
          event_date: string
          event_time: string | null
          id: string
          location: string | null
          profile_id: string | null
          reminder_offset_hours: number
          reminder_sent_at: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          domain?: string | null
          event_date: string
          event_time?: string | null
          id?: string
          location?: string | null
          profile_id?: string | null
          reminder_offset_hours?: number
          reminder_sent_at?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          domain?: string | null
          event_date?: string
          event_time?: string | null
          id?: string
          location?: string | null
          profile_id?: string | null
          reminder_offset_hours?: number
          reminder_sent_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ambassador_contract_acceptances: {
        Row: {
          accepted_at: string
          contract_text_hash: string | null
          contract_version: string
          created_at: string
          full_name: string
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          contract_text_hash?: string | null
          contract_version: string
          created_at?: string
          full_name: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          contract_text_hash?: string | null
          contract_version?: string
          created_at?: string
          full_name?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ambassador_payouts: {
        Row: {
          ambassador_user_id: string
          amount_cents: number
          created_at: string
          failure_reason: string | null
          holder_name: string | null
          iban_last4: string | null
          id: string
          paid_at: string | null
          referral_count: number
          scheduled_for: string | null
          sepa_batch_id: string | null
          sepa_xml_path: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambassador_user_id: string
          amount_cents: number
          created_at?: string
          failure_reason?: string | null
          holder_name?: string | null
          iban_last4?: string | null
          id?: string
          paid_at?: string | null
          referral_count?: number
          scheduled_for?: string | null
          sepa_batch_id?: string | null
          sepa_xml_path?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          ambassador_user_id?: string
          amount_cents?: number
          created_at?: string
          failure_reason?: string | null
          holder_name?: string | null
          iban_last4?: string | null
          id?: string
          paid_at?: string | null
          referral_count?: number
          scheduled_for?: string | null
          sepa_batch_id?: string | null
          sepa_xml_path?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      ambassador_profiles: {
        Row: {
          created_at: string
          current_tier: string
          iban_encrypted: string | null
          iban_holder_name: string | null
          joined_at: string
          referral_code: string
          updated_at: string
          user_id: string
          validated_referrals_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_tier?: string
          iban_encrypted?: string | null
          iban_holder_name?: string | null
          joined_at?: string
          referral_code: string
          updated_at?: string
          user_id: string
          validated_referrals_count?: number
        }
        Update: {
          created_at?: string
          current_tier?: string
          iban_encrypted?: string | null
          iban_holder_name?: string | null
          joined_at?: string
          referral_code?: string
          updated_at?: string
          user_id?: string
          validated_referrals_count?: number
        }
        Relationships: []
      }
      ambassador_referrals: {
        Row: {
          ambassador_user_id: string
          amount_paid_cents: number
          commission_cents: number
          commission_rate: number
          created_at: string
          id: string
          paid_at: string | null
          payment_id: string
          payout_id: string | null
          referral_code_used: string
          referred_user_id: string | null
          status: string
          updated_at: string
          validated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ambassador_user_id: string
          amount_paid_cents: number
          commission_cents: number
          commission_rate: number
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_id: string
          payout_id?: string | null
          referral_code_used: string
          referred_user_id?: string | null
          status?: string
          updated_at?: string
          validated_at?: string | null
        }
        Update: {
          ambassador_user_id?: string
          amount_paid_cents?: number
          commission_cents?: number
          commission_rate?: number
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_id?: string
          payout_id?: string | null
          referral_code_used?: string
          referred_user_id?: string | null
          status?: string
          updated_at?: string
          validated_at?: string | null
        }
        Relationships: []
      }
      appointments: {
        Row: {
          appointment_at: string
          created_at: string
          domain: string | null
          id: string
          location: string | null
          notes: string | null
          profile_id: string | null
          reminder_1h_sent: boolean
          reminder_24h_sent: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_at: string
          created_at?: string
          domain?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          profile_id?: string | null
          reminder_1h_sent?: boolean
          reminder_24h_sent?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_at?: string
          created_at?: string
          domain?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          profile_id?: string | null
          reminder_1h_sent?: boolean
          reminder_24h_sent?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomy_supports: {
        Row: {
          archived: boolean
          content: NonNullable<Json>
          created_at: string
          description: string | null
          id: string
          is_favorite: boolean
          last_used_at: string | null
          personalisation: NonNullable<Json>
          profile_id: string | null
          support_type: string
          tags: string[]
          title: string
          updated_at: string
          use_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          content?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_favorite?: boolean
          last_used_at?: string | null
          personalisation?: NonNullable<Json>
          profile_id?: string | null
          support_type: string
          tags?: string[]
          title: string
          updated_at?: string
          use_count?: number
          user_id: string
        }
        Update: {
          archived?: boolean
          content?: NonNullable<Json>
          created_at?: string
          description?: string | null
          id?: string
          is_favorite?: boolean
          last_used_at?: string | null
          personalisation?: NonNullable<Json>
          profile_id?: string | null
          support_type?: string
          tags?: string[]
          title?: string
          updated_at?: string
          use_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "autonomy_supports_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          amount_cents: number
          created_at: string
          due_date: string
          id: string
          is_paid: boolean
          label: string
          notes: string | null
          paid_at: string | null
          reminder_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          due_date: string
          id?: string
          is_paid?: boolean
          label: string
          notes?: string | null
          paid_at?: string | null
          reminder_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          due_date?: string
          id?: string
          is_paid?: boolean
          label?: string
          notes?: string | null
          paid_at?: string | null
          reminder_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      brain_dump_drafts: {
        Row: {
          payload: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          payload?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          payload?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      budget_entries: {
        Row: {
          amount_cents: number
          category: string
          created_at: string
          id: string
          kind: string
          label: string
          month: string | null
          recurring: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          category: string
          created_at?: string
          id?: string
          kind: string
          label: string
          month?: string | null
          recurring?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          category?: string
          created_at?: string
          id?: string
          kind?: string
          label?: string
          month?: string | null
          recurring?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_contacts: {
        Row: {
          created_at: string
          email: string | null
          first_contact_date: string | null
          first_name: string
          followup_date: string | null
          id: string
          instagram: string | null
          kind: string
          last_exchange_date: string | null
          last_name: string | null
          next_action: string | null
          notes: string | null
          offer: string | null
          personal_goal: string | null
          pipeline_model: string
          source: string | null
          stage: string
          status: string | null
          tiktok: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          first_contact_date?: string | null
          first_name: string
          followup_date?: string | null
          id?: string
          instagram?: string | null
          kind?: string
          last_exchange_date?: string | null
          last_name?: string | null
          next_action?: string | null
          notes?: string | null
          offer?: string | null
          personal_goal?: string | null
          pipeline_model?: string
          source?: string | null
          stage?: string
          status?: string | null
          tiktok?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          first_contact_date?: string | null
          first_name?: string
          followup_date?: string | null
          id?: string
          instagram?: string | null
          kind?: string
          last_exchange_date?: string | null
          last_name?: string | null
          next_action?: string | null
          notes?: string | null
          offer?: string | null
          personal_goal?: string | null
          pipeline_model?: string
          source?: string | null
          stage?: string
          status?: string | null
          tiktok?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      business_interactions: {
        Row: {
          amount_cents: number | null
          contact_id: string | null
          created_at: string
          happened_on: string
          id: string
          note: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          contact_id?: string | null
          created_at?: string
          happened_on?: string
          id?: string
          note?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          contact_id?: string | null
          created_at?: string
          happened_on?: string
          id?: string
          note?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "business_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      calm_micro_actions: {
        Row: {
          duration: string
          emoji: string
          mood: string
          steps: NonNullable<Json>
          title: string
          variant: string
          why: string
        }
        ComputedFields: never
        Insert: {
          duration: string
          emoji: string
          mood: string
          steps: NonNullable<Json>
          title: string
          variant: string
          why: string
        }
        Update: {
          duration?: string
          emoji?: string
          mood?: string
          steps?: NonNullable<Json>
          title?: string
          variant?: string
          why?: string
        }
        Relationships: []
      }
      child_activities: {
        Row: {
          age: string
          created_at: string
          difficulty: string
          duration: string
          goal: string
          id: string
          is_free: boolean
          material: string
          position: number
          steps: string[]
          title: string
          troubles: string[]
        }
        ComputedFields: never
        Insert: {
          age: string
          created_at?: string
          difficulty: string
          duration: string
          goal: string
          id: string
          is_free?: boolean
          material: string
          position: number
          steps?: string[]
          title: string
          troubles?: string[]
        }
        Update: {
          age?: string
          created_at?: string
          difficulty?: string
          duration?: string
          goal?: string
          id?: string
          is_free?: boolean
          material?: string
          position?: number
          steps?: string[]
          title?: string
          troubles?: string[]
        }
        Relationships: []
      }
      child_comm_history: {
        Row: {
          created_at: string
          id: string
          profile_id: string
          snapshot: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          profile_id: string
          snapshot?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          profile_id?: string
          snapshot?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_comm_history_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_contacts: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_trusted: boolean
          name: string
          notes: string | null
          phone: string | null
          profile_id: string
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_trusted?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          profile_id: string
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_trusted?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          profile_id?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_contacts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_emotion_entries: {
        Row: {
          age_band: string
          body_location: string | null
          created_at: string
          emotion: string
          id: string
          intensity: number | null
          is_crisis: boolean
          needs_parent: boolean
          note: string | null
          observed_signs: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age_band: string
          body_location?: string | null
          created_at?: string
          emotion: string
          id?: string
          intensity?: number | null
          is_crisis?: boolean
          needs_parent?: boolean
          note?: string | null
          observed_signs?: string[] | null
          user_id: string
        }
        Update: {
          age_band?: string
          body_location?: string | null
          created_at?: string
          emotion?: string
          id?: string
          intensity?: number | null
          is_crisis?: boolean
          needs_parent?: boolean
          note?: string | null
          observed_signs?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      child_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          pinned: boolean
          profile_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          profile_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          profile_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_notes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_picto_photos: {
        Row: {
          created_at: string
          id: string
          picto_key: string
          profile_id: string
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          picto_key: string
          profile_id: string
          storage_path: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          picto_key?: string
          profile_id?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_picto_photos_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      child_situation_observations: {
        Row: {
          action_taken: string | null
          answers: NonNullable<Json>
          child_words: string | null
          comm_snapshot: Json | null
          created_at: string
          emotions: string[]
          felt_unsafe: boolean
          helped: string | null
          id: string
          interpretation: string | null
          not_helped: string | null
          parent_note: string | null
          profile_id: string
          situation_id: string
          trusted_adult_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          answers?: NonNullable<Json>
          child_words?: string | null
          comm_snapshot?: Json | null
          created_at?: string
          emotions?: string[]
          felt_unsafe?: boolean
          helped?: string | null
          id?: string
          interpretation?: string | null
          not_helped?: string | null
          parent_note?: string | null
          profile_id: string
          situation_id: string
          trusted_adult_id?: string | null
          user_id?: string
        }
        Update: {
          action_taken?: string | null
          answers?: NonNullable<Json>
          child_words?: string | null
          comm_snapshot?: Json | null
          created_at?: string
          emotions?: string[]
          felt_unsafe?: boolean
          helped?: string | null
          id?: string
          interpretation?: string | null
          not_helped?: string | null
          parent_note?: string | null
          profile_id?: string
          situation_id?: string
          trusted_adult_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_situation_observations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_situation_observations_situation_id_fkey"
            columns: ["situation_id"]
            isOneToOne: false
            referencedRelation: "child_situations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_situation_observations_trusted_adult_id_fkey"
            columns: ["trusted_adult_id"]
            isOneToOne: false
            referencedRelation: "child_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      child_situations: {
        Row: {
          context: string | null
          created_at: string
          id: string
          last_observed_at: string
          occurred_on: string
          place: string | null
          profile_id: string
          status: string
          template_key: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          context?: string | null
          created_at?: string
          id?: string
          last_observed_at?: string
          occurred_on?: string
          place?: string | null
          profile_id: string
          status?: string
          template_key?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          context?: string | null
          created_at?: string
          id?: string
          last_observed_at?: string
          occurred_on?: string
          place?: string | null
          profile_id?: string
          status?: string
          template_key?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_situations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          display_name: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          joined_at?: string
          user_id: string
        }
        Update: {
          display_name?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: []
      }
      community_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          kind: string
          parent_id: string | null
          status: string
          thread_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          kind?: string
          parent_id?: string | null
          status?: string
          thread_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          kind?: string
          parent_id?: string | null
          status?: string
          thread_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "community_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reports: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reason: string
          reporter_id: string
          resolved: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reason?: string
          reporter_id: string
          resolved?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reason?: string
          reporter_id?: string
          resolved?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "community_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_threads: {
        Row: {
          created_at: string
          description: string
          id: string
          is_active: boolean
          slug: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          slug: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          slug?: string
          title?: string
        }
        Relationships: []
      }
      daily_planner: {
        Row: {
          created_at: string
          day: string
          id: string
          intensity: number | null
          light_day: boolean
          meal_dinner: string | null
          meal_lunch: string | null
          mood: string | null
          note: string | null
          priorities: NonNullable<Json>
          review_energy_drain: string | null
          review_saved_at: string | null
          review_tomorrow: string | null
          review_unfinished_count: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          id?: string
          intensity?: number | null
          light_day?: boolean
          meal_dinner?: string | null
          meal_lunch?: string | null
          mood?: string | null
          note?: string | null
          priorities?: NonNullable<Json>
          review_energy_drain?: string | null
          review_saved_at?: string | null
          review_tomorrow?: string | null
          review_unfinished_count?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          intensity?: number | null
          light_day?: boolean
          meal_dinner?: string | null
          meal_lunch?: string | null
          mood?: string | null
          note?: string | null
          priorities?: NonNullable<Json>
          review_energy_drain?: string | null
          review_saved_at?: string | null
          review_tomorrow?: string | null
          review_unfinished_count?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      document_share_links: {
        Row: {
          created_at: string
          document_id: string
          expires_at: string
          id: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          expires_at: string
          id?: string
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          document_id?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_share_links_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "family_medical_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      emergency_uses: {
        Row: {
          id: string
          used_at: string
          used_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          used_at?: string
          used_date?: string
          user_id: string
        }
        Update: {
          id?: string
          used_at?: string
          used_date?: string
          user_id?: string
        }
        Relationships: []
      }
      emotion_checkins: {
        Row: {
          created_at: string
          device_timezone: string | null
          emotion: string
          emotion_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_timezone?: string | null
          emotion: string
          emotion_type?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_timezone?: string | null
          emotion?: string
          emotion_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      emotion_locked_steps: {
        Row: {
          copy_key: string
          steps: NonNullable<Json>
          variant: string
        }
        ComputedFields: never
        Insert: {
          copy_key: string
          steps: NonNullable<Json>
          variant: string
        }
        Update: {
          copy_key?: string
          steps?: NonNullable<Json>
          variant?: string
        }
        Relationships: []
      }
      evolution_timelines: {
        Row: {
          before_text: string
          created_at: string
          id: string
          storm_text: string
          today_text: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          before_text?: string
          created_at?: string
          id?: string
          storm_text?: string
          today_text?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          before_text?: string
          created_at?: string
          id?: string
          storm_text?: string
          today_text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      family_households: {
        Row: {
          created_at: string
          id: string
          owner_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          owner_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      family_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          household_id: string | null
          id: string
          inviter_user_id: string
          member_role: string | null
          personal_note: string | null
          revoked_at: string | null
          revoked_by: string | null
          role: string
          status: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          household_id?: string | null
          id?: string
          inviter_user_id: string
          member_role?: string | null
          personal_note?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role: string
          status?: string
          token: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          household_id?: string | null
          id?: string
          inviter_user_id?: string
          member_role?: string | null
          personal_note?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_invitations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "family_households"
            referencedColumns: ["id"]
          },
        ]
      }
      family_medical_documents: {
        Row: {
          category: string
          created_at: string
          doc_type: string
          doctor_name: string | null
          expiry_date: string | null
          file_name: string
          id: string
          is_favorite: boolean
          issued_date: string | null
          mime_type: string
          notes: string | null
          profile_id: string
          size_bytes: number
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          doc_type?: string
          doctor_name?: string | null
          expiry_date?: string | null
          file_name: string
          id?: string
          is_favorite?: boolean
          issued_date?: string | null
          mime_type?: string
          notes?: string | null
          profile_id: string
          size_bytes?: number
          storage_path: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          doc_type?: string
          doctor_name?: string | null
          expiry_date?: string | null
          file_name?: string
          id?: string
          is_favorite?: boolean
          issued_date?: string | null
          mime_type?: string
          notes?: string | null
          profile_id?: string
          size_bytes?: number
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_medical_documents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_medical_events: {
        Row: {
          created_at: string
          description: string | null
          document_id: string | null
          event_date: string
          event_type: string
          id: string
          location: string | null
          practitioner: string | null
          profile_id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          document_id?: string | null
          event_date: string
          event_type?: string
          id?: string
          location?: string | null
          practitioner?: string | null
          profile_id: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          document_id?: string | null
          event_date?: string
          event_type?: string
          id?: string
          location?: string | null
          practitioner?: string | null
          profile_id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_medical_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_medical_profiles: {
        Row: {
          allergies: string
          answer_prefs: string[]
          avatar_url: string | null
          birth_date: string | null
          blood_type: string
          communication_modes: string[]
          created_at: string
          current_treatments: string
          diagnoses: string
          diagnosis_tags: string[]
          doctor_name: string
          doctor_phone: string
          emergency_contact_name: string
          emergency_contact_phone: string
          first_name: string
          id: string
          interests: string[]
          max_choices: number | null
          medical_history: string
          nickname: string | null
          notes: string
          picto_mode: string
          picto_show_text: boolean
          preferences: string
          question_prefs: string[]
          relation: string
          sensitivities: string[]
          soothers: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string
          answer_prefs?: string[]
          avatar_url?: string | null
          birth_date?: string | null
          blood_type?: string
          communication_modes?: string[]
          created_at?: string
          current_treatments?: string
          diagnoses?: string
          diagnosis_tags?: string[]
          doctor_name?: string
          doctor_phone?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          first_name?: string
          id?: string
          interests?: string[]
          max_choices?: number | null
          medical_history?: string
          nickname?: string | null
          notes?: string
          picto_mode?: string
          picto_show_text?: boolean
          preferences?: string
          question_prefs?: string[]
          relation?: string
          sensitivities?: string[]
          soothers?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          allergies?: string
          answer_prefs?: string[]
          avatar_url?: string | null
          birth_date?: string | null
          blood_type?: string
          communication_modes?: string[]
          created_at?: string
          current_treatments?: string
          diagnoses?: string
          diagnosis_tags?: string[]
          doctor_name?: string
          doctor_phone?: string
          emergency_contact_name?: string
          emergency_contact_phone?: string
          first_name?: string
          id?: string
          interests?: string[]
          max_choices?: number | null
          medical_history?: string
          nickname?: string | null
          notes?: string
          picto_mode?: string
          picto_show_text?: boolean
          preferences?: string
          question_prefs?: string[]
          relation?: string
          sensitivities?: string[]
          soothers?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      family_memberships: {
        Row: {
          created_at: string
          household_id: string
          id: string
          invitation_id: string | null
          revoked_at: string | null
          revoked_by: string | null
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          invitation_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          invitation_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_memberships_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "family_households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_memberships_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "family_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      family_permission_audit: {
        Row: {
          actor_user_id: string | null
          created_at: string
          event_type: string
          household_id: string
          id: number
          invitation_id: string | null
          membership_id: string | null
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          event_type: string
          household_id: string
          id?: never
          invitation_id?: string | null
          membership_id?: string | null
          metadata?: NonNullable<Json>
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          event_type?: string
          household_id?: string
          id?: never
          invitation_id?: string | null
          membership_id?: string | null
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "family_permission_audit_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "family_households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_permission_audit_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "family_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_permission_audit_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "family_memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      family_permissions: {
        Row: {
          category: string
          created_at: string
          granted_by: string
          household_id: string
          id: string
          membership_id: string
          operation: string
          profile_id: string | null
          revoked_at: string | null
          revoked_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          granted_by: string
          household_id: string
          id?: string
          membership_id: string
          operation: string
          profile_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          granted_by?: string
          household_id?: string
          id?: string
          membership_id?: string
          operation?: string
          profile_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_permissions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "family_households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_permissions_membership_household_fkey"
            columns: ["membership_id", "household_id"]
            isOneToOne: false
            referencedRelation: "family_memberships"
            referencedColumns: ["id", "household_id"]
          },
          {
            foreignKeyName: "family_permissions_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "family_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_permissions_profile_household_fkey"
            columns: ["profile_id", "household_id"]
            isOneToOne: false
            referencedRelation: "family_profile_households"
            referencedColumns: ["profile_id", "household_id"]
          },
          {
            foreignKeyName: "family_permissions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_profile_households: {
        Row: {
          created_at: string
          household_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          household_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_profile_households_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "family_households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "family_profile_households_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      family_vaccinations: {
        Row: {
          created_at: string
          date_given: string | null
          id: string
          next_due_date: string | null
          notes: string | null
          profile_id: string
          updated_at: string
          user_id: string
          vaccine_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_given?: string | null
          id?: string
          next_due_date?: string | null
          notes?: string | null
          profile_id: string
          updated_at?: string
          user_id: string
          vaccine_name: string
        }
        Update: {
          created_at?: string
          date_given?: string | null
          id?: string
          next_due_date?: string | null
          notes?: string | null
          profile_id?: string
          updated_at?: string
          user_id?: string
          vaccine_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_vaccinations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_families: {
        Row: {
          created_at: string
          id: string
          joined_at: string
          payment_id: string | null
          position: number
          price_cents: number
          tier_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          joined_at?: string
          payment_id?: string | null
          position: number
          price_cents: number
          tier_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          joined_at?: string
          payment_id?: string | null
          position?: number
          price_cents?: number
          tier_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_checks: {
        Row: {
          created_at: string
          day: string
          habit_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          habit_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          habit_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_checks_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived: boolean
          created_at: string
          icon: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          icon?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          icon?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      internal_cron_tokens: {
        Row: {
          name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          name: string
          token: string
        }
        Update: {
          name?: string
          token?: string
        }
        Relationships: []
      }
      lsf_progress: {
        Row: {
          id: string
          learned_at: string
          sign_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          learned_at?: string
          sign_key: string
          user_id: string
        }
        Update: {
          id?: string
          learned_at?: string
          sign_key?: string
          user_id?: string
        }
        Relationships: []
      }
      lsf_signs: {
        Row: {
          collection: string
          emoji: string
          gesture: string
          image_data: string | null
          is_free: boolean
          key: string
          label: string
          position: number
          theme_slug: string
        }
        ComputedFields: never
        Insert: {
          collection: string
          emoji: string
          gesture: string
          image_data?: string | null
          is_free?: boolean
          key: string
          label: string
          position: number
          theme_slug: string
        }
        Update: {
          collection?: string
          emoji?: string
          gesture?: string
          image_data?: string | null
          is_free?: boolean
          key?: string
          label?: string
          position?: number
          theme_slug?: string
        }
        Relationships: []
      }
      medical_record_access_log: {
        Row: {
          accessed_at: string
          event: string
          id: string
          ip_hash: string | null
          record_id: string | null
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          event: string
          id?: string
          ip_hash?: string | null
          record_id?: string | null
        }
        Update: {
          accessed_at?: string
          event?: string
          id?: string
          ip_hash?: string | null
          record_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medical_record_access_log_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "medical_records"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_records: {
        Row: {
          access_code: string | null
          allergies: string | null
          birth_date: string | null
          blood_type: string | null
          created_at: string
          current_treatments: string | null
          doctor_name: string | null
          doctor_phone: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_notes: string | null
          first_name: string | null
          id: string
          is_public: boolean
          last_name: string | null
          last_token_regen_at: string | null
          medical_history: string | null
          public_token: string
          shared_fields: string[]
          social_security_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_code?: string | null
          allergies?: string | null
          birth_date?: string | null
          blood_type?: string | null
          created_at?: string
          current_treatments?: string | null
          doctor_name?: string | null
          doctor_phone?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_notes?: string | null
          first_name?: string | null
          id?: string
          is_public?: boolean
          last_name?: string | null
          last_token_regen_at?: string | null
          medical_history?: string | null
          public_token?: string
          shared_fields?: string[]
          social_security_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_code?: string | null
          allergies?: string | null
          birth_date?: string | null
          blood_type?: string | null
          created_at?: string
          current_treatments?: string | null
          doctor_name?: string | null
          doctor_phone?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_notes?: string | null
          first_name?: string | null
          id?: string
          is_public?: boolean
          last_name?: string | null
          last_token_regen_at?: string | null
          medical_history?: string | null
          public_token?: string
          shared_fields?: string[]
          social_security_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      medication_reminder_log: {
        Row: {
          id: string
          medication_id: string
          reminder_date: string
          reminder_time: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          medication_id: string
          reminder_date: string
          reminder_time: string
          sent_at?: string
          user_id: string
        }
        Update: {
          id?: string
          medication_id?: string
          reminder_date?: string
          reminder_time?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      medications: {
        Row: {
          active: boolean
          created_at: string
          dosage: string | null
          end_date: string | null
          frequency: string | null
          id: string
          name: string
          notes: string | null
          profile_id: string | null
          schedule_times: string[]
          start_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          dosage?: string | null
          end_date?: string | null
          frequency?: string | null
          id?: string
          name: string
          notes?: string | null
          profile_id?: string | null
          schedule_times?: string[]
          start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          dosage?: string | null
          end_date?: string | null
          frequency?: string | null
          id?: string
          name?: string
          notes?: string | null
          profile_id?: string | null
          schedule_times?: string[]
          start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medications_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mood_responses: {
        Row: {
          adjust: number
          created_at: string
          id: string
          mood: string
          response_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adjust?: number
          created_at?: string
          id?: string
          mood: string
          response_date?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          adjust?: number
          created_at?: string
          id?: string
          mood?: string
          response_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          created_at: string
          emotion_reminders: boolean
          evening_time: string
          last_sent_at: string | null
          max_per_day: number
          morning_time: string
          quiet_end: string
          quiet_start: string
          routine_reminders: boolean
          sent_today: number
          sent_today_date: string | null
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emotion_reminders?: boolean
          evening_time?: string
          last_sent_at?: string | null
          max_per_day?: number
          morning_time?: string
          quiet_end?: string
          quiet_start?: string
          routine_reminders?: boolean
          sent_today?: number
          sent_today_date?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          emotion_reminders?: boolean
          evening_time?: string
          last_sent_at?: string | null
          max_per_day?: number
          morning_time?: string
          quiet_end?: string
          quiet_start?: string
          routine_reminders?: boolean
          sent_today?: number
          sent_today_date?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      organisation_notes: {
        Row: {
          color: string | null
          content: string
          created_at: string
          id: string
          pinned: boolean
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          content?: string
          created_at?: string
          id?: string
          pinned?: boolean
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      parcours_content: {
        Row: {
          content: NonNullable<Json>
          key: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          key: string
        }
        Update: {
          content?: NonNullable<Json>
          key?: string
        }
        Relationships: []
      }
      parcours_day_entries: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          day_number: number
          id: string
          last_opened_at: string | null
          programme_version: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          day_number: number
          id?: string
          last_opened_at?: string | null
          programme_version?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          day_number?: number
          id?: string
          last_opened_at?: string | null
          programme_version?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      parcours_week_reviews: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          id: string
          programme_version: number
          updated_at: string
          user_id: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          id?: string
          programme_version?: number
          updated_at?: string
          user_id?: string
          week_number: number
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          id?: string
          programme_version?: number
          updated_at?: string
          user_id?: string
          week_number?: number
        }
        Relationships: []
      }
      pending_account_emails: {
        Row: {
          attempts: number
          created_at: string
          email: string
          id: string
          last_attempt_at: string | null
          last_error: string | null
          max_attempts: number
          next_attempt_at: string
          payment_id: string
          sent_at: string | null
          status: string
          template_name: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          email: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payment_id: string
          sent_at?: string | null
          status?: string
          template_name?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attempts?: number
          created_at?: string
          email?: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payment_id?: string
          sent_at?: string | null
          status?: string
          template_name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      personal_goals: {
        Row: {
          achieved_at: string | null
          created_at: string
          done: boolean
          id: string
          kind: string
          steps: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
          why: string | null
        }
        ComputedFields: never
        Insert: {
          achieved_at?: string | null
          created_at?: string
          done?: boolean
          id?: string
          kind?: string
          steps?: NonNullable<Json>
          title: string
          updated_at?: string
          user_id: string
          why?: string | null
        }
        Update: {
          achieved_at?: string | null
          created_at?: string
          done?: boolean
          id?: string
          kind?: string
          steps?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
          why?: string | null
        }
        Relationships: []
      }
      premium_activation_log: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          message: string | null
          payment_id: string | null
          raw: Json | null
          source: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          message?: string | null
          payment_id?: string | null
          raw?: Json | null
          source?: string
          status: string
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          message?: string | null
          payment_id?: string | null
          raw?: Json | null
          source?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      private_journal_entries: {
        Row: {
          content: string
          created_at: string
          id: string
          mode: string
          prompt_key: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          mode?: string
          prompt_key?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          mode?: string
          prompt_key?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active_spaces: string[]
          address_custom: string | null
          address_style: string | null
          caregiver_role: string | null
          challenges: string[]
          created_at: string
          current_streak: number
          email: string | null
          first_name: string
          has_initiation_access: boolean
          id: string
          is_premium: boolean
          last_checkin_date: string | null
          last_emotion: string | null
          longest_streak: number
          onboarding_completed_at: string | null
          organization_goal: string[]
          parent_type: string | null
          parent_type_synced_at: string | null
          personalization_prefs: NonNullable<Json>
          personalization_version: number
          plan_type: string
          preferred_needs: string[]
          preferred_style: string | null
          preferred_style_synced_at: string | null
          reminders_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_spaces?: string[]
          address_custom?: string | null
          address_style?: string | null
          caregiver_role?: string | null
          challenges?: string[]
          created_at?: string
          current_streak?: number
          email?: string | null
          first_name?: string
          has_initiation_access?: boolean
          id?: string
          is_premium?: boolean
          last_checkin_date?: string | null
          last_emotion?: string | null
          longest_streak?: number
          onboarding_completed_at?: string | null
          organization_goal?: string[]
          parent_type?: string | null
          parent_type_synced_at?: string | null
          personalization_prefs?: NonNullable<Json>
          personalization_version?: number
          plan_type?: string
          preferred_needs?: string[]
          preferred_style?: string | null
          preferred_style_synced_at?: string | null
          reminders_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          active_spaces?: string[]
          address_custom?: string | null
          address_style?: string | null
          caregiver_role?: string | null
          challenges?: string[]
          created_at?: string
          current_streak?: number
          email?: string | null
          first_name?: string
          has_initiation_access?: boolean
          id?: string
          is_premium?: boolean
          last_checkin_date?: string | null
          last_emotion?: string | null
          longest_streak?: number
          onboarding_completed_at?: string | null
          organization_goal?: string[]
          parent_type?: string | null
          parent_type_synced_at?: string | null
          personalization_prefs?: NonNullable<Json>
          personalization_version?: number
          plan_type?: string
          preferred_needs?: string[]
          preferred_style?: string | null
          preferred_style_synced_at?: string | null
          reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pulse_action_durations: {
        Row: {
          created_at: string
          domain: string | null
          id: string
          length_bucket: number
          minutes: number
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain?: string | null
          id?: string
          length_bucket?: number
          minutes: number
          source: string
          user_id: string
        }
        Update: {
          created_at?: string
          domain?: string | null
          id?: string
          length_bucket?: number
          minutes?: number
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      pulse_action_skips: {
        Row: {
          action_key: string
          brain_state: string | null
          created_at: string
          domain: string | null
          id: string
          length_bucket: number
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_key: string
          brain_state?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          length_bucket?: number
          source: string
          user_id: string
        }
        Update: {
          action_key?: string
          brain_state?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          length_bucket?: number
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      pulse_child_states: {
        Row: {
          created_at: string
          day: string
          id: string
          note: string | null
          profile_id: string
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          id?: string
          note?: string | null
          profile_id: string
          state: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          note?: string | null
          profile_id?: string
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pulse_child_states_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pulse_daily_states: {
        Row: {
          created_at: string
          day: string
          id: string
          note: string | null
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          id?: string
          note?: string | null
          state: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          id?: string
          note?: string | null
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz_events: {
        Row: {
          created_at: string
          event_type: string
          first_name: string | null
          id: string
          max_score: number | null
          metadata: Json | null
          score: number | null
          session_id: string | null
          user_id: string | null
          verdict_badge: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          first_name?: string | null
          id?: string
          max_score?: number | null
          metadata?: Json | null
          score?: number | null
          session_id?: string | null
          user_id?: string | null
          verdict_badge?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          first_name?: string | null
          id?: string
          max_score?: number | null
          metadata?: Json | null
          score?: number | null
          session_id?: string | null
          user_id?: string | null
          verdict_badge?: string | null
        }
        Relationships: []
      }
      shopping_items: {
        Row: {
          category: string | null
          checked: boolean
          created_at: string
          id: string
          list_name: string | null
          name: string
          quantity: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          checked?: boolean
          created_at?: string
          id?: string
          list_name?: string | null
          name: string
          quantity?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          checked?: boolean
          created_at?: string
          id?: string
          list_name?: string | null
          name?: string
          quantity?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      speech_progress: {
        Row: {
          created_at: string
          elapsed: number
          id: string
          lang: string | null
          sentence: number
          text_key: string
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          elapsed?: number
          id?: string
          lang?: string | null
          sentence?: number
          text_key: string
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          elapsed?: number
          id?: string
          lang?: string | null
          sentence?: number
          text_key?: string
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount: number
          created_at: string
          id: string
          mollie_customer_id: string
          mollie_subscription_id: string | null
          plan: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          mollie_customer_id: string
          mollie_subscription_id?: string | null
          plan?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          mollie_customer_id?: string
          mollie_subscription_id?: string | null
          plan?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_logs: {
        Row: {
          attempts: number | null
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          last_state: string | null
          metadata: Json | null
          source: string
          ticket_id: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          last_state?: string | null
          metadata?: Json | null
          source?: string
          ticket_id: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          attempts?: number | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          last_state?: string | null
          metadata?: Json | null
          source?: string
          ticket_id?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      todo_items: {
        Row: {
          category: string | null
          created_at: string
          domain: string | null
          done: boolean
          due_date: string | null
          id: string
          priority: string | null
          profile_id: string | null
          reminder_offset_hours: number
          reminder_sent_at: string | null
          situation_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          domain?: string | null
          done?: boolean
          due_date?: string | null
          id?: string
          priority?: string | null
          profile_id?: string | null
          reminder_offset_hours?: number
          reminder_sent_at?: string | null
          situation_id?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          domain?: string | null
          done?: boolean
          due_date?: string | null
          id?: string
          priority?: string | null
          profile_id?: string | null
          reminder_offset_hours?: number
          reminder_sent_at?: string | null
          situation_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "todo_items_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "family_medical_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "todo_items_situation_id_fkey"
            columns: ["situation_id"]
            isOneToOne: false
            referencedRelation: "child_situations"
            referencedColumns: ["id"]
          },
        ]
      }
      transformation_portraits: {
        Row: {
          becoming: string
          created_at: string
          developing: string
          entry_count: number
          generation_mode: string
          id: string
          month: number
          new_strengths: string
          overcome: string
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          becoming: string
          created_at?: string
          developing: string
          entry_count?: number
          generation_mode?: string
          id?: string
          month: number
          new_strengths: string
          overcome: string
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          becoming?: string
          created_at?: string
          developing?: string
          entry_count?: number
          generation_mode?: string
          id?: string
          month?: number
          new_strengths?: string
          overcome?: string
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_key: string
          earned_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_key: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_key?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_progress: {
        Row: {
          completed_phases: number[]
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_phases?: number[]
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_phases?: number[]
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vault_documents: {
        Row: {
          amount_cents: number | null
          category: string
          created_at: string
          expiry_date: string | null
          id: string
          is_favorite: boolean
          mime_type: string | null
          name: string
          notes: string | null
          size_bytes: number | null
          storage_path: string
          tags: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          category?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_favorite?: boolean
          mime_type?: string | null
          name: string
          notes?: string | null
          size_bytes?: number | null
          storage_path: string
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          category?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          is_favorite?: boolean
          mime_type?: string | null
          name?: string
          notes?: string | null
          size_bytes?: number | null
          storage_path?: string
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_secure_notes: {
        Row: {
          category: string
          content: string
          created_at: string
          id: string
          is_favorite: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          content: string
          created_at?: string
          id?: string
          is_favorite?: boolean
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          id?: string
          is_favorite?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webhook_alert_state: {
        Row: {
          id: string
          last_alert_at: string
          last_failure_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          last_alert_at?: string
          last_failure_count?: number
          updated_at?: string
        }
        Update: {
          id?: string
          last_alert_at?: string
          last_failure_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      webhook_anomalies: {
        Row: {
          created_at: string
          first_seen_at: string
          id: string
          kind: string
          last_seen_at: string
          message: string | null
          occurrences: number
          payment_id: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          snapshot: Json | null
          status: string
          target_user_id: string | null
          ticket_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_seen_at?: string
          id?: string
          kind: string
          last_seen_at?: string
          message?: string | null
          occurrences?: number
          payment_id?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          snapshot?: Json | null
          status?: string
          target_user_id?: string | null
          ticket_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          first_seen_at?: string
          id?: string
          kind?: string
          last_seen_at?: string
          message?: string | null
          occurrences?: number
          payment_id?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          snapshot?: Json | null
          status?: string
          target_user_id?: string | null
          ticket_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _record_gentle_moments: {
        Args: { _timezone?: string; _uid: string }
        Returns: undefined
      }
      _trigger_monthly_portraits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _valid_timezone: { Args: { _tz: string }; Returns: boolean }
      accept_ambassador_contract: {
        Args: {
          _contract_hash?: string
          _contract_version: string
          _full_name: string
          _user_agent?: string
        }
        Returns: Json
      }
      accept_family_invitation: { Args: { _token: string }; Returns: Json }
      activate_family_membership: {
        Args: { _membership_id: string }
        Returns: Json
      }
      advance_premium_payment: {
        Args: {
          _claim_id: string
          _operation: string
          _owner: string
          _user_id?: string
        }
        Returns: Json
      }
      award_badges: { Args: { _badge_keys: string[] }; Returns: undefined }
      can_family_access: {
        Args: {
          _category: string
          _operation: string
          _owner_user_id: string
          _profile_id: string
        }
        Returns: boolean
      }
      can_family_storage_access: {
        Args: { _category: string; _object_name: string; _operation: string }
        Returns: boolean
      }
      claim_founding_slot: {
        Args: { _paid_cents: number; _payment_id: string; _user_id: string }
        Returns: Json
      }
      claim_premium_payment: {
        Args: {
          _currency: string
          _legacy_expected_cents: number
          _legacy_raw?: Json
          _paid_cents: number
          _payment_id: string
          _user_id: string
        }
        Returns: Json
      }
      cleanup_pending_account_emails: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      community_parent_visible: {
        Args: { _parent_id: string }
        Returns: boolean
      }
      create_family_invitation: {
        Args: { _email: string; _note?: string; _role: string }
        Returns: Json
      }
      ensure_ambassador_profile: { Args: { _user_id: string }; Returns: string }
      gen_medical_access_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_batch_recipients_admin: { Args: { _batch_id: string }; Returns: Json }
      get_community_authors: { Args: { _user_ids: string[] }; Returns: Json }
      get_emergency_sheet: { Args: { _token: string }; Returns: Json }
      get_emergency_usage: { Args: Record<PropertyKey, never>; Returns: Json }
      get_family_invitation_by_token: {
        Args: { _token: string }
        Returns: Json
      }
      get_family_management: { Args: { _household_id: string }; Returns: Json }
      get_founder_orders_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          email: string
          payment_id: string
          status: string
        }[]
      }
      get_founding_offer: { Args: Record<PropertyKey, never>; Returns: Json }
      get_is_premium: { Args: { _user_id: string }; Returns: boolean }
      get_my_ambassador_impact: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_contract_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_founding_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_payout_batch_admin: { Args: { _batch_id: string }; Returns: Json }
      get_premium_activation_log: {
        Args: {
          _from?: string
          _limit?: number
          _offset?: number
          _payment_id?: string
          _status?: string
          _to?: string
        }
        Returns: {
          amount: number
          created_at: string
          id: string
          message: string
          payment_id: string
          source: string
          status: string
          total_count: number
          user_id: string
        }[]
      }
      get_premium_audit: { Args: Record<PropertyKey, never>; Returns: Json }
      get_shared_family_profiles: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      grant_family_permission: {
        Args: {
          _category: string
          _membership_id: string
          _operation: string
          _profile_id: string
        }
        Returns: Json
      }
      has_family_owner_permission: {
        Args: { _category: string; _operation: string; _owner_user_id: string }
        Returns: boolean
      }
      has_family_permission: {
        Args: { _category: string; _operation: string; _profile_id: string }
        Returns: boolean
      }
      has_family_read_access: {
        Args: { _owner_id: string; _viewer_id: string }
        Returns: boolean
      }
      has_paid_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_community_member: { Args: { _user_id: string }; Returns: boolean }
      is_family_admin: {
        Args: { _household_id: string; _user_id: string }
        Returns: boolean
      }
      list_payout_batches_admin: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      log_audit_anomaly: {
        Args: {
          _kind: string
          _payload: Json
          _payment_id: string
          _target_user_id: string
          _window_minutes?: number
        }
        Returns: Json
      }
      mark_payout_batch_paid_admin: {
        Args: { _batch_id: string }
        Returns: Json
      }
      other_admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      regenerate_medical_token: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      require_family_owner_locked: {
        Args: { _household_id: string }
        Returns: undefined
      }
      resolve_webhook_anomaly: {
        Args: { _anomaly_id: string; _new_status: string; _note?: string }
        Returns: Json
      }
      revoke_family_invitation: { Args: { _id: string }; Returns: Json }
      revoke_family_membership: {
        Args: { _membership_id: string }
        Returns: Json
      }
      revoke_family_permission: {
        Args: { _permission_id: string }
        Returns: Json
      }
      set_family_member_role: {
        Args: { _membership_id: string; _role: string }
        Returns: Json
      }
      set_my_iban: {
        Args: { _holder_name: string; _iban: string }
        Returns: Json
      }
      sync_gentle_moments: {
        Args: { _timezone: string }
        Returns: {
          badge_key: string
          earned_at: string
        }[]
      }
      upsert_user_progress: {
        Args: { _completed_phases: number[] }
        Returns: undefined
      }
      use_emergency: { Args: Record<PropertyKey, never>; Returns: Json }
      validate_pending_referrals: {
        Args: { _older_than_days?: number }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
