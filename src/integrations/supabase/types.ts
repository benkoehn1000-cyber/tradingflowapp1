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
      accounts: {
        Row: {
          created_at: string
          currency: string
          id: string
          name: string
          reset_at: string | null
          starting_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          name: string
          reset_at?: string | null
          starting_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          reset_at?: string | null
          starting_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          id: string
          metadata: Json | null
          reason: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      auth_otp_aliases: {
        Row: {
          action_type: string
          alias_token: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          provider_token: string
          recipient_email: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          alias_token: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          provider_token: string
          recipient_email: string
        }
        Update: {
          action_type?: string
          alias_token?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          provider_token?: string
          recipient_email?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      conversation_members: {
        Row: {
          banned: boolean
          conversation_id: string
          joined_at: string
          last_read_at: string
          muted_until: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned?: boolean
          conversation_id: string
          joined_at?: string
          last_read_at?: string
          muted_until?: string | null
          role?: string
          user_id: string
        }
        Update: {
          banned?: boolean
          conversation_id?: string
          joined_at?: string
          last_read_at?: string
          muted_until?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          name: string | null
          owner_id: string | null
          type: string
          updated_at: string
          visibility: string
          write_policy: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string | null
          owner_id?: string | null
          type: string
          updated_at?: string
          visibility?: string
          write_policy?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string | null
          owner_id?: string | null
          type?: string
          updated_at?: string
          visibility?: string
          write_policy?: string
        }
        Relationships: []
      }
      daily_completions: {
        Row: {
          completed_date: string
          created_at: string
          id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_date: string
          created_at?: string
          id?: string
          task_id: string
          user_id: string
        }
        Update: {
          completed_date?: string
          created_at?: string
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_completions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_tasks: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          list_id: string | null
          list_title: string | null
          reset_frequency: string
          sort_order: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          list_id?: string | null
          list_title?: string | null
          reset_frequency?: string
          sort_order?: number
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          list_id?: string | null
          list_title?: string | null
          reset_frequency?: string
          sort_order?: number
          title?: string
          user_id?: string
        }
        Relationships: []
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
      goals: {
        Row: {
          consistency_streak: number | null
          created_at: string
          custom_goal_days: number | null
          custom_goal_started_at: string | null
          custom_goal_text: string | null
          daily_target: number | null
          id: string
          monthly_target: number | null
          updated_at: string
          user_id: string
          weekly_target: number | null
        }
        ComputedFields: never
        Insert: {
          consistency_streak?: number | null
          created_at?: string
          custom_goal_days?: number | null
          custom_goal_started_at?: string | null
          custom_goal_text?: string | null
          daily_target?: number | null
          id?: string
          monthly_target?: number | null
          updated_at?: string
          user_id: string
          weekly_target?: number | null
        }
        Update: {
          consistency_streak?: number | null
          created_at?: string
          custom_goal_days?: number | null
          custom_goal_started_at?: string | null
          custom_goal_text?: string | null
          daily_target?: number | null
          id?: string
          monthly_target?: number | null
          updated_at?: string
          user_id?: string
          weekly_target?: number | null
        }
        Relationships: []
      }
      group_invites: {
        Row: {
          code: string
          conversation_id: string
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          max_uses: number | null
          uses: number
        }
        ComputedFields: never
        Insert: {
          code: string
          conversation_id: string
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          uses?: number
        }
        Update: {
          code?: string
          conversation_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          max_uses?: number | null
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_invites_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      influencers: {
        Row: {
          code: string
          commission_percent: number
          created_at: string
          created_by: string | null
          email: string
          id: string
          note: string | null
          updated_at: string
          user_id: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          code: string
          commission_percent?: number
          created_at?: string
          created_by?: string | null
          email: string
          id?: string
          note?: string | null
          updated_at?: string
          user_id?: string | null
          username: string
        }
        Update: {
          code?: string
          commission_percent?: number
          created_at?: string
          created_by?: string | null
          email?: string
          id?: string
          note?: string | null
          updated_at?: string
          user_id?: string | null
          username?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string | null
          conversation_id: string
          created_at: string
          deleted_at: string | null
          id: string
          image_url: string | null
          reply_to_id: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          image_url?: string | null
          reply_to_id?: string | null
          sender_id: string
        }
        Update: {
          content?: string | null
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          image_url?: string | null
          reply_to_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      news_cache: {
        Row: {
          data: NonNullable<Json>
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          key: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      news_event_push_log: {
        Row: {
          endpoint: string
          event_id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          endpoint: string
          event_id: string
          sent_at?: string
        }
        Update: {
          endpoint?: string
          event_id?: string
          sent_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_limit: number
          account_name: string | null
          account_reset_at: string | null
          active_account_id: string | null
          avatar_url: string | null
          birthdate: string | null
          country: string | null
          created_at: string
          currency: string | null
          display_name: string | null
          display_name_change_count: number
          id: string
          is_online: boolean
          last_seen: string | null
          news_prefs: NonNullable<Json>
          onboarding_completed: boolean
          onboarding_data: Json | null
          referral_code: string | null
          starting_balance: number | null
          subscription_expires_at: string | null
          subscription_plan: string | null
          subscription_tier: string
          two_factor_email_enabled: boolean
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          account_limit?: number
          account_name?: string | null
          account_reset_at?: string | null
          active_account_id?: string | null
          avatar_url?: string | null
          birthdate?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          display_name?: string | null
          display_name_change_count?: number
          id: string
          is_online?: boolean
          last_seen?: string | null
          news_prefs?: NonNullable<Json>
          onboarding_completed?: boolean
          onboarding_data?: Json | null
          referral_code?: string | null
          starting_balance?: number | null
          subscription_expires_at?: string | null
          subscription_plan?: string | null
          subscription_tier?: string
          two_factor_email_enabled?: boolean
          updated_at?: string
          username?: string | null
        }
        Update: {
          account_limit?: number
          account_name?: string | null
          account_reset_at?: string | null
          active_account_id?: string | null
          avatar_url?: string | null
          birthdate?: string | null
          country?: string | null
          created_at?: string
          currency?: string | null
          display_name?: string | null
          display_name_change_count?: number
          id?: string
          is_online?: boolean
          last_seen?: string | null
          news_prefs?: NonNullable<Json>
          onboarding_completed?: boolean
          onboarding_data?: Json | null
          referral_code?: string | null
          starting_balance?: number | null
          subscription_expires_at?: string | null
          subscription_plan?: string | null
          subscription_tier?: string
          two_factor_email_enabled?: boolean
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      purchases: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          influencer_code: string | null
          product: string
          provider: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          influencer_code?: string | null
          product?: string
          provider?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          influencer_code?: string | null
          product?: string
          provider?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          daily_enabled: boolean
          endpoint: string
          goal_reminders_enabled: boolean
          id: string
          language: string
          last_daily_at: string | null
          last_news_at: string | null
          last_weekly_at: string | null
          news_alerts_enabled: boolean
          news_calendar_enabled: boolean
          news_feed_enabled: boolean
          p256dh: string
          timezone: string
          updated_at: string
          user_id: string
          weekly_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          daily_enabled?: boolean
          endpoint: string
          goal_reminders_enabled?: boolean
          id?: string
          language?: string
          last_daily_at?: string | null
          last_news_at?: string | null
          last_weekly_at?: string | null
          news_alerts_enabled?: boolean
          news_calendar_enabled?: boolean
          news_feed_enabled?: boolean
          p256dh: string
          timezone?: string
          updated_at?: string
          user_id: string
          weekly_enabled?: boolean
        }
        Update: {
          auth?: string
          created_at?: string
          daily_enabled?: boolean
          endpoint?: string
          goal_reminders_enabled?: boolean
          id?: string
          language?: string
          last_daily_at?: string | null
          last_news_at?: string | null
          last_weekly_at?: string | null
          news_alerts_enabled?: boolean
          news_calendar_enabled?: boolean
          news_feed_enabled?: boolean
          p256dh?: string
          timezone?: string
          updated_at?: string
          user_id?: string
          weekly_enabled?: boolean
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
      trade_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          trade_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_notes_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_shares: {
        Row: {
          created_at: string
          token: string
          trade_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          token?: string
          trade_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          token?: string
          trade_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_shares_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: true
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trades: {
        Row: {
          account_id: string | null
          ai_analysis: Json | null
          asset: string | null
          created_at: string
          direction: string | null
          emotion: string | null
          emotion_audio_url: string | null
          entry: number | null
          id: string
          image_url: string | null
          mood: string | null
          notes: string | null
          notes_audio_url: string | null
          outcome: string | null
          pnl: number | null
          rr: number | null
          stop_loss: number | null
          strategy: string | null
          tags: string[] | null
          take_profit: number | null
          take_profits: number[] | null
          title: string
          traded_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          ai_analysis?: Json | null
          asset?: string | null
          created_at?: string
          direction?: string | null
          emotion?: string | null
          emotion_audio_url?: string | null
          entry?: number | null
          id?: string
          image_url?: string | null
          mood?: string | null
          notes?: string | null
          notes_audio_url?: string | null
          outcome?: string | null
          pnl?: number | null
          rr?: number | null
          stop_loss?: number | null
          strategy?: string | null
          tags?: string[] | null
          take_profit?: number | null
          take_profits?: number[] | null
          title: string
          traded_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          ai_analysis?: Json | null
          asset?: string | null
          created_at?: string
          direction?: string | null
          emotion?: string | null
          emotion_audio_url?: string | null
          entry?: number | null
          id?: string
          image_url?: string | null
          mood?: string | null
          notes?: string | null
          notes_audio_url?: string | null
          outcome?: string | null
          pnl?: number | null
          rr?: number | null
          stop_loss?: number | null
          strategy?: string | null
          tags?: string[] | null
          take_profit?: number | null
          take_profits?: number[] | null
          title?: string
          traded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      user_goal_checkins: {
        Row: {
          created_at: string
          day: string
          goal_id: string
          id: string
          passed: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          goal_id: string
          id?: string
          passed: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          goal_id?: string
          id?: string
          passed?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_goal_checkins_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "user_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      user_goals: {
        Row: {
          archived_at: string | null
          category: string | null
          completed_at: string | null
          created_at: string
          id: string
          last_reminder_at: string | null
          target_days: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          last_reminder_at?: string | null
          target_days?: number
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          last_reminder_at?: string | null
          target_days?: number
          title?: string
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
      user_strikes: {
        Row: {
          content_snippet: string | null
          conversation_id: string | null
          created_at: string
          id: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_snippet?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          content_snippet?: string | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_user_sessions: {
        Args: { _user_id: string }
        Returns: {
          created_at: string
          id: string
          ip: string
          updated_at: string
          user_agent: string
        }[]
      }
      apply_creator_code: { Args: { _code: string }; Returns: boolean }
      contains_banned_word: { Args: { _text: string }; Returns: boolean }
      conv_role: { Args: { _conv: string; _user: string }; Returns: string }
      conv_write_policy: { Args: { _conv: string }; Returns: string }
      create_trade_share: { Args: { _trade_id: string }; Returns: string }
      creator_code_valid: { Args: { _code: string }; Returns: boolean }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_public_profiles: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          is_online: boolean
          last_seen: string
          subscription_tier: string
          username: string
        }[]
      }
      get_shared_trade: { Args: { _token: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_conv_admin: {
        Args: { _conv: string; _user: string }
        Returns: boolean
      }
      is_conv_member: {
        Args: { _conv: string; _user: string }
        Returns: boolean
      }
      is_conv_mod: { Args: { _conv: string; _user: string }; Returns: boolean }
      is_conv_muted: {
        Args: { _conv: string; _user: string }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      redeem_group_invite: { Args: { _code: string }; Returns: string }
      search_public_profiles: {
        Args: { _exclude: string; _q: string }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
          is_online: boolean
          last_seen: string
          subscription_tier: string
          username: string
        }[]
      }
      sync_my_subscription: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          plan: string
          tier: string
        }[]
      }
      transfer_group_ownership: {
        Args: { _conv: string; _new_owner: string }
        Returns: undefined
      }
      username_available: { Args: { _username: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
