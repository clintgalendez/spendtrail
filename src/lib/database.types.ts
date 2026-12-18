export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      ad_insights_daily: {
        Row: {
          ad_id: string;
          ad_name: string;
          campaign_id: string;
          campaign_name: string;
          clicks: number;
          client_id: string;
          date: string;
          impressions: number;
          spend_cents: number;
          synced_at: string;
        };
        ComputedFields: never;
        Insert: {
          ad_id: string;
          ad_name: string;
          campaign_id: string;
          campaign_name: string;
          clicks?: number;
          client_id: string;
          date: string;
          impressions?: number;
          spend_cents: number;
          synced_at?: string;
        };
        Update: {
          ad_id?: string;
          ad_name?: string;
          campaign_id?: string;
          campaign_name?: string;
          clicks?: number;
          client_id?: string;
          date?: string;
          impressions?: number;
          spend_cents?: number;
          synced_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ad_insights_daily_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      calls: {
        Row: {
          booked_at: string;
          client_id: string;
          email: string;
          external_id: string;
          id: string;
          starts_at: string;
          status: Database["public"]["Enums"]["call_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booked_at: string;
          client_id: string;
          email: string;
          external_id: string;
          id?: string;
          starts_at: string;
          status?: Database["public"]["Enums"]["call_status"];
          updated_at?: string;
        };
        Update: {
          booked_at?: string;
          client_id?: string;
          email?: string;
          external_id?: string;
          id?: string;
          starts_at?: string;
          status?: Database["public"]["Enums"]["call_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calls_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      client_members: {
        Row: {
          client_id: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_members_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      client_secrets: {
        Row: {
          client_id: string;
          events_token_hash: string | null;
          meta_access_token: string | null;
          stripe_webhook_secret: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          events_token_hash?: string | null;
          meta_access_token?: string | null;
          stripe_webhook_secret?: string | null;
        };
        Update: {
          client_id?: string;
          events_token_hash?: string | null;
          meta_access_token?: string | null;
          stripe_webhook_secret?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "client_secrets_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: true;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          created_at: string;
          currency: string;
          id: string;
          meta_ad_account_id: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          id?: string;
          meta_ad_account_id?: string | null;
          name: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          id?: string;
          meta_ad_account_id?: string | null;
          name?: string;
        };
        Relationships: [];
      };
      leads: {
        Row: {
          ad_id: string | null;
          client_id: string;
          created_at: string;
          email: string;
          external_id: string;
          full_name: string | null;
          id: string;
          utm_campaign: string | null;
          utm_source: string | null;
        };
        ComputedFields: never;
        Insert: {
          ad_id?: string | null;
          client_id: string;
          created_at: string;
          email: string;
          external_id: string;
          full_name?: string | null;
          id?: string;
          utm_campaign?: string | null;
          utm_source?: string | null;
        };
        Update: {
          ad_id?: string | null;
          client_id?: string;
          created_at?: string;
          email?: string;
          external_id?: string;
          full_name?: string | null;
          id?: string;
          utm_campaign?: string | null;
          utm_source?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "leads_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount_cents: number;
          client_id: string;
          email: string | null;
          id: string;
          paid_at: string;
          refunded_cents: number;
          stripe_charge_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          client_id: string;
          email?: string | null;
          id?: string;
          paid_at: string;
          refunded_cents?: number;
          stripe_charge_id: string;
        };
        Update: {
          amount_cents?: number;
          client_id?: string;
          email?: string | null;
          id?: string;
          paid_at?: string;
          refunded_cents?: number;
          stripe_charge_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      ad_report: {
        Args: { p_client_id: string; p_from: string; p_to: string };
        Returns: {
          ad_id: string;
          ad_name: string;
          calls_booked: number;
          calls_showed: number;
          campaign_name: string;
          leads: number;
          revenue_cents: number;
          sales: number;
          spend_cents: number;
        }[];
      };
      onboard_client: {
        Args: {
          p_currency: string;
          p_events_token_hash: string;
          p_meta_access_token?: string;
          p_meta_ad_account_id?: string;
          p_name: string;
          p_stripe_webhook_secret?: string;
          p_user_id: string;
        };
        Returns: string;
      };
      record_stripe_charge: {
        Args: {
          p_amount_cents: number;
          p_charge_id: string;
          p_client_id: string;
          p_email?: string;
          p_paid_at: string;
          p_refunded_cents: number;
        };
        Returns: undefined;
      };
    };
    Enums: {
      call_status: "booked" | "showed" | "no_show" | "cancelled";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      call_status: ["booked", "showed", "no_show", "cancelled"],
    },
  },
} as const;
