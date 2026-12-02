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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      profiles: {
        Row: {
          avatar_url: string
          created_at: string
          display_name: string
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string
          created_at?: string
          display_name?: string
          id: string
          title?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string
          created_at?: string
          display_name?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      tessera_job_leases: {
        Row: {
          held_until: string
          name: string
        }
        Insert: {
          held_until: string
          name: string
        }
        Update: {
          held_until?: string
          name?: string
        }
        Relationships: []
      }
      tessera_publish_receipts: {
        Row: {
          created_at: string
          created_by: string
          id: string
          idempotency_key: string
          kind: string
          result: Json
          revision_after: number
          revision_before: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          idempotency_key: string
          kind: string
          result?: Json
          revision_after: number
          revision_before: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          idempotency_key?: string
          kind?: string
          result?: Json
          revision_after?: number
          revision_before?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tessera_publish_receipts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tessera_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tessera_recurring_proposals: {
        Row: {
          created_at: string
          created_by: string
          decided_at: string | null
          decided_by: string | null
          dedupe_key: string
          id: string
          kind: string
          payload: Json
          status: string
          title: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          decided_at?: string | null
          decided_by?: string | null
          dedupe_key: string
          id?: string
          kind: string
          payload?: Json
          status?: string
          title: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decided_by?: string | null
          dedupe_key?: string
          id?: string
          kind?: string
          payload?: Json
          status?: string
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tessera_recurring_proposals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tessera_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tessera_recurring_runs: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          proposals_added: number
          slot_key: string
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          proposals_added?: number
          slot_key: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          proposals_added?: number
          slot_key?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tessera_recurring_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tessera_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tessera_user_prefs: {
        Row: {
          active_workspace_id: string | null
          theme: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active_workspace_id?: string | null
          theme?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active_workspace_id?: string | null
          theme?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tessera_workspace_invites: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string
          role: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by: string
          role?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          role?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tessera_workspace_invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tessera_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tessera_workspace_members: {
        Row: {
          created_at: string
          role: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tessera_workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "tessera_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tessera_workspaces: {
        Row: {
          created_at: string
          created_by: string
          id: string
          import_key: string | null
          name: string
          native_id: string
          revision: number
          snapshot: Json
          updated_at: string
          updated_by: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          import_key?: string | null
          name: string
          native_id: string
          revision?: number
          snapshot: Json
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          import_key?: string | null
          name?: string
          native_id?: string
          revision?: number
          snapshot?: Json
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      tessera_accept_invites: { Args: never; Returns: number }
      tessera_apply_recurring_run: {
        Args: {
          _error: string
          _expected_revision: number
          _proposals: Json
          _recurring: Json
          _slot_key: string
          _workspace_id: string
        }
        Returns: string
      }
      tessera_cancel_invite: {
        Args: { _invite_id: string }
        Returns: undefined
      }
      tessera_create_workspace: {
        Args: { _name: string; _native_id: string; _snapshot: Json }
        Returns: {
          created_at: string
          created_by: string
          id: string
          import_key: string | null
          name: string
          native_id: string
          revision: number
          snapshot: Json
          updated_at: string
          updated_by: string
        }
        SetofOptions: {
          from: "*"
          to: "tessera_workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tessera_import_workspace: {
        Args: {
          _import_key: string
          _name: string
          _native_id: string
          _snapshot: Json
        }
        Returns: {
          created_at: string
          created_by: string
          id: string
          import_key: string | null
          name: string
          native_id: string
          revision: number
          snapshot: Json
          updated_at: string
          updated_by: string
        }
        SetofOptions: {
          from: "*"
          to: "tessera_workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tessera_invite_member: {
        Args: { _email: string; _role: string; _workspace_id: string }
        Returns: undefined
      }
      tessera_is_member: { Args: { _workspace_id: string }; Returns: boolean }
      tessera_is_owner: { Args: { _workspace_id: string }; Returns: boolean }
      tessera_publish: {
        Args: {
          _expected_revision: number
          _idempotency_key: string
          _kind: string
          _result: Json
          _snapshot: Json
          _workspace_id: string
        }
        Returns: {
          receipt: Json
          revision: number
          status: string
        }[]
      }
      tessera_release_lease: { Args: { _name: string }; Returns: undefined }
      tessera_remove_member: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: undefined
      }
      tessera_save_workspace: {
        Args: {
          _expected_revision: number
          _name: string
          _snapshot: Json
          _workspace_id: string
        }
        Returns: {
          ok: boolean
          revision: number
          updated_at: string
        }[]
      }
      tessera_sync_proposal_decisions: {
        Args: { _workspace_id: string }
        Returns: number
      }
      tessera_take_lease: {
        Args: { _name: string; _seconds: number }
        Returns: boolean
      }
      tessera_workspace_people: {
        Args: { _workspace_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          role: string
          title: string
          user_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
