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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          archived_at: string | null
          created_at: string
          currency: string
          id: string
          kind: string
          name: string
          notes: string | null
          opening_balance: number
          owner_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          kind: string
          name: string
          notes?: string | null
          opening_balance?: number
          owner_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name?: string
          notes?: string | null
          opening_balance?: number
          owner_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          kind: string
          name: string
          owner_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind: string
          name: string
          owner_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          owner_id?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
      }
      transaction_tags: {
        Row: {
          created_at: string
          owner_id: string
          tag_id: string
          transaction_id: string
        }
        Insert: {
          created_at?: string
          owner_id?: string
          tag_id: string
          transaction_id: string
        }
        Update: {
          created_at?: string
          owner_id?: string
          tag_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_tags_tag_fk"
            columns: ["tag_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "transaction_tags_transaction_fk"
            columns: ["transaction_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          counterpart_account_id: string | null
          counterpart_amount: number | null
          created_at: string
          id: string
          note: string | null
          occurred_on: string
          owner_id: string
          type: string
        }
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          counterpart_account_id?: string | null
          counterpart_amount?: number | null
          created_at?: string
          id?: string
          note?: string | null
          occurred_on?: string
          owner_id?: string
          type: string
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          counterpart_account_id?: string | null
          counterpart_amount?: number | null
          created_at?: string
          id?: string
          note?: string | null
          occurred_on?: string
          owner_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_fk"
            columns: ["account_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id", "owner_id"]
          },
          {
            foreignKeyName: "transactions_account_fk"
            columns: ["account_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "transactions_category_fk"
            columns: ["category_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "transactions_counterpart_fk"
            columns: ["counterpart_account_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id", "owner_id"]
          },
          {
            foreignKeyName: "transactions_counterpart_fk"
            columns: ["counterpart_account_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
    }
    Views: {
      account_balances: {
        Row: {
          account_id: string | null
          archived_at: string | null
          balance: number | null
          currency: string | null
          kind: string | null
          name: string | null
          opening_balance: number | null
          owner_id: string | null
        }
        Relationships: []
      }
      category_usage: {
        Row: {
          category_id: string | null
          movements: number | null
          owner_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_fk"
            columns: ["category_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      monthly_summaries: {
        Row: {
          currency: string | null
          donations: number | null
          expenses: number | null
          income: number | null
          month: string | null
          movements: number | null
          owner_id: string | null
        }
        Relationships: []
      }
      tag_usage: {
        Row: {
          movements: number | null
          owner_id: string | null
          tag_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transaction_tags_tag_fk"
            columns: ["tag_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
    }
    Functions: {
      archive_account: { Args: { p_account_id: string }; Returns: undefined }
      create_account: {
        Args: {
          p_currency?: string
          p_kind: string
          p_name: string
          p_notes?: string
          p_opening_balance?: string
        }
        Returns: {
          archived_at: string | null
          created_at: string
          currency: string
          id: string
          kind: string
          name: string
          notes: string | null
          opening_balance: number
          owner_id: string
        }
        SetofOptions: {
          from: "*"
          to: "accounts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_transaction_with_tags: {
        Args: {
          p_account_id: string
          p_amount: string
          p_category_id?: string
          p_counterpart_account_id?: string
          p_counterpart_amount?: string
          p_note?: string
          p_occurred_on?: string
          p_tag_ids?: string[]
          p_type: string
        }
        Returns: {
          account_id: string
          amount: number
          category_id: string | null
          counterpart_account_id: string | null
          counterpart_amount: number | null
          created_at: string
          id: string
          note: string | null
          occurred_on: string
          owner_id: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_transaction: {
        Args: { p_transaction_id: string }
        Returns: {
          account_id: string
          amount: number
          category_id: string | null
          counterpart_account_id: string | null
          counterpart_amount: number | null
          created_at: string
          id: string
          note: string | null
          occurred_on: string
          owner_id: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_period_analytics: {
        Args: {
          p_account_id?: string
          p_bucket?: string
          p_category_id?: string
          p_currency?: string
          p_from: string
          p_prev_from: string
          p_prev_to: string
          p_to: string
          p_uncategorized?: boolean
        }
        Returns: Json
      }
      update_account: {
        Args: {
          p_account_id: string
          p_current_balance?: string
          p_name: string
          p_notes?: string
        }
        Returns: {
          archived_at: string | null
          created_at: string
          currency: string
          id: string
          kind: string
          name: string
          notes: string | null
          opening_balance: number
          owner_id: string
        }
        SetofOptions: {
          from: "*"
          to: "accounts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_transaction_with_tags: {
        Args: {
          p_account_id: string
          p_amount: string
          p_category_id?: string
          p_counterpart_account_id?: string
          p_counterpart_amount?: string
          p_note?: string
          p_occurred_on?: string
          p_tag_ids?: string[]
          p_transaction_id: string
          p_type: string
        }
        Returns: {
          account_id: string
          amount: number
          category_id: string | null
          counterpart_account_id: string | null
          counterpart_amount: number | null
          created_at: string
          id: string
          note: string | null
          occurred_on: string
          owner_id: string
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "transactions"
          isOneToOne: true
          isSetofReturn: false
        }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
