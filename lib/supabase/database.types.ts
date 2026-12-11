export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity: string;
          entity_id: string | null;
          id: string;
          payload: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity: string;
          entity_id?: string | null;
          id?: string;
          payload?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity?: string;
          entity_id?: string | null;
          id?: string;
          payload?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      availability_rules: {
        Row: {
          close_time: string;
          created_at: string;
          id: string;
          max_bookings_per_day: number;
          open_time: string;
          updated_at: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          close_time: string;
          created_at?: string;
          id?: string;
          max_bookings_per_day?: number;
          open_time: string;
          updated_at?: string;
          weekday: number;
        };
        Update: {
          close_time?: string;
          created_at?: string;
          id?: string;
          max_bookings_per_day?: number;
          open_time?: string;
          updated_at?: string;
          weekday?: number;
        };
        Relationships: [];
      };
      blackout_dates: {
        Row: {
          created_at: string;
          date: string;
          id: string;
          reason: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          id?: string;
          reason?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          id?: string;
          reason?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      booking_photos: {
        Row: {
          booking_id: string;
          created_at: string;
          id: string;
          storage_path: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          id?: string;
          storage_path: string;
          updated_at?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          id?: string;
          storage_path?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_photos_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          access_notes: string | null;
          address_from: string;
          address_to: string | null;
          admin_notes: string | null;
          booking_number: string;
          cancel_reason: string | null;
          cancelled_at: string | null;
          city: string;
          client_id: string | null;
          contact_email: string;
          contact_name: string;
          contact_phone: string;
          created_at: string;
          description: string | null;
          estimated_hours: number;
          id: string;
          late_cancel_fee_cents: number;
          postal_code: string;
          price_cents: number;
          rate_snapshot: NonNullable<Json>;
          reminder_sent_at: string | null;
          scheduled_date: string;
          service_id: string;
          start_time: string;
          status: Database["public"]["Enums"]["booking_status"];
          updated_at: string;
          workers: number;
        };
        ComputedFields: never;
        Insert: {
          access_notes?: string | null;
          address_from: string;
          address_to?: string | null;
          admin_notes?: string | null;
          booking_number: string;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          city: string;
          client_id?: string | null;
          contact_email: string;
          contact_name: string;
          contact_phone: string;
          created_at?: string;
          description?: string | null;
          estimated_hours: number;
          id?: string;
          late_cancel_fee_cents: number;
          postal_code: string;
          price_cents: number;
          rate_snapshot: NonNullable<Json>;
          reminder_sent_at?: string | null;
          scheduled_date: string;
          service_id: string;
          start_time: string;
          status?: Database["public"]["Enums"]["booking_status"];
          updated_at?: string;
          workers: number;
        };
        Update: {
          access_notes?: string | null;
          address_from?: string;
          address_to?: string | null;
          admin_notes?: string | null;
          booking_number?: string;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          city?: string;
          client_id?: string | null;
          contact_email?: string;
          contact_name?: string;
          contact_phone?: string;
          created_at?: string;
          description?: string | null;
          estimated_hours?: number;
          id?: string;
          late_cancel_fee_cents?: number;
          postal_code?: string;
          price_cents?: number;
          rate_snapshot?: NonNullable<Json>;
          reminder_sent_at?: string | null;
          scheduled_date?: string;
          service_id?: string;
          start_time?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          updated_at?: string;
          workers?: number;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
        ];
      };
      document_counters: {
        Row: {
          created_at: string;
          id: string;
          last_value: number;
          scope: string;
          updated_at: string;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_value?: number;
          scope: string;
          updated_at?: string;
          year: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_value?: number;
          scope?: string;
          updated_at?: string;
          year?: number;
        };
        Relationships: [];
      };
      invoices: {
        Row: {
          balance_cents: number;
          billable_minutes: number;
          booking_id: string;
          created_at: string;
          deposit_applied_cents: number;
          extras: NonNullable<Json>;
          gst_cents: number;
          hourly_rate_cents: number;
          id: string;
          invoice_number: string;
          issued_at: string;
          pdf_path: string | null;
          qst_cents: number;
          subtotal_cents: number;
          total_cents: number;
          travel_fee_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          balance_cents: number;
          billable_minutes: number;
          booking_id: string;
          created_at?: string;
          deposit_applied_cents?: number;
          extras?: NonNullable<Json>;
          gst_cents?: number;
          hourly_rate_cents: number;
          id?: string;
          invoice_number: string;
          issued_at?: string;
          pdf_path?: string | null;
          qst_cents?: number;
          subtotal_cents: number;
          total_cents: number;
          travel_fee_cents?: number;
          updated_at?: string;
        };
        Update: {
          balance_cents?: number;
          billable_minutes?: number;
          booking_id?: string;
          created_at?: string;
          deposit_applied_cents?: number;
          extras?: NonNullable<Json>;
          gst_cents?: number;
          hourly_rate_cents?: number;
          id?: string;
          invoice_number?: string;
          issued_at?: string;
          pdf_path?: string | null;
          qst_cents?: number;
          subtotal_cents?: number;
          total_cents?: number;
          travel_fee_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount_cents: number;
          booking_id: string;
          created_at: string;
          id: string;
          invoice_id: string | null;
          kind: Database["public"]["Enums"]["payment_kind"];
          status: Database["public"]["Enums"]["payment_status"];
          stripe_checkout_session_id: string | null;
          stripe_payment_intent_id: string | null;
          stripe_refund_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          booking_id: string;
          created_at?: string;
          id?: string;
          invoice_id?: string | null;
          kind: Database["public"]["Enums"]["payment_kind"];
          status?: Database["public"]["Enums"]["payment_status"];
          stripe_checkout_session_id?: string | null;
          stripe_payment_intent_id?: string | null;
          stripe_refund_id?: string | null;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          booking_id?: string;
          created_at?: string;
          id?: string;
          invoice_id?: string | null;
          kind?: Database["public"]["Enums"]["payment_kind"];
          status?: Database["public"]["Enums"]["payment_status"];
          stripe_checkout_session_id?: string | null;
          stripe_payment_intent_id?: string | null;
          stripe_refund_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          default_payment_method_id: string | null;
          deleted_at: string | null;
          email: string | null;
          full_name: string | null;
          id: string;
          phone: string | null;
          preferred_language: Database["public"]["Enums"]["language_code"];
          role: Database["public"]["Enums"]["user_role"];
          stripe_customer_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_payment_method_id?: string | null;
          deleted_at?: string | null;
          email?: string | null;
          full_name?: string | null;
          id: string;
          phone?: string | null;
          preferred_language?: Database["public"]["Enums"]["language_code"];
          role?: Database["public"]["Enums"]["user_role"];
          stripe_customer_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_payment_method_id?: string | null;
          deleted_at?: string | null;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          phone?: string | null;
          preferred_language?: Database["public"]["Enums"]["language_code"];
          role?: Database["public"]["Enums"]["user_role"];
          stripe_customer_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      rate_limits: {
        Row: {
          count: number;
          created_at: string;
          id: string;
          key: string;
          updated_at: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          created_at?: string;
          id?: string;
          key: string;
          updated_at?: string;
          window_start: string;
        };
        Update: {
          count?: number;
          created_at?: string;
          id?: string;
          key?: string;
          updated_at?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          base_rate_cents: number;
          created_at: string;
          description_en: string | null;
          description_fr: string;
          extra_worker_rate_cents: number;
          id: string;
          image_url: string | null;
          included_workers: number;
          increment_minutes: number;
          is_active: boolean;
          late_cancel_fee_cents: number;
          max_workers: number;
          min_hours: number;
          name_en: string | null;
          name_fr: string;
          requires_two_addresses: boolean;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          base_rate_cents: number;
          created_at?: string;
          description_en?: string | null;
          description_fr?: string;
          extra_worker_rate_cents?: number;
          id?: string;
          image_url?: string | null;
          included_workers?: number;
          increment_minutes?: number;
          is_active?: boolean;
          late_cancel_fee_cents?: number;
          max_workers?: number;
          min_hours: number;
          name_en?: string | null;
          name_fr: string;
          requires_two_addresses?: boolean;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          base_rate_cents?: number;
          created_at?: string;
          description_en?: string | null;
          description_fr?: string;
          extra_worker_rate_cents?: number;
          id?: string;
          image_url?: string | null;
          included_workers?: number;
          increment_minutes?: number;
          is_active?: boolean;
          late_cancel_fee_cents?: number;
          max_workers?: number;
          min_hours?: number;
          name_en?: string | null;
          name_fr?: string;
          requires_two_addresses?: boolean;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          booking_horizon_days: number;
          business_name: string;
          cancellation_hours: number;
          created_at: string;
          gst_number: string | null;
          gst_rate: number;
          id: string;
          min_notice_hours: number;
          plumbing_enabled: boolean;
          privacy_officer_email: string | null;
          privacy_officer_name: string | null;
          qst_number: string | null;
          qst_rate: number;
          rbq_license_number: string | null;
          singleton: boolean;
          taxes_enabled: boolean;
          travel_fee_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_horizon_days?: number;
          business_name: string;
          cancellation_hours?: number;
          created_at?: string;
          gst_number?: string | null;
          gst_rate?: number;
          id?: string;
          min_notice_hours?: number;
          plumbing_enabled?: boolean;
          privacy_officer_email?: string | null;
          privacy_officer_name?: string | null;
          qst_number?: string | null;
          qst_rate?: number;
          rbq_license_number?: string | null;
          singleton?: boolean;
          taxes_enabled?: boolean;
          travel_fee_cents?: number;
          updated_at?: string;
        };
        Update: {
          booking_horizon_days?: number;
          business_name?: string;
          cancellation_hours?: number;
          created_at?: string;
          gst_number?: string | null;
          gst_rate?: number;
          id?: string;
          min_notice_hours?: number;
          plumbing_enabled?: boolean;
          privacy_officer_email?: string | null;
          privacy_officer_name?: string | null;
          qst_number?: string | null;
          qst_rate?: number;
          rbq_license_number?: string | null;
          singleton?: boolean;
          taxes_enabled?: boolean;
          travel_fee_cents?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      stripe_events: {
        Row: {
          created_at: string;
          id: string;
          processed_at: string | null;
          stripe_event_id: string;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          processed_at?: string | null;
          stripe_event_id: string;
          type: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          processed_at?: string | null;
          stripe_event_id?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      time_entries: {
        Row: {
          booking_id: string;
          break_minutes: number;
          created_at: string;
          ended_at: string;
          entered_by: string | null;
          id: string;
          started_at: string;
          updated_at: string;
          workers: number;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          break_minutes?: number;
          created_at?: string;
          ended_at: string;
          entered_by?: string | null;
          id?: string;
          started_at: string;
          updated_at?: string;
          workers: number;
        };
        Update: {
          booking_id?: string;
          break_minutes?: number;
          created_at?: string;
          ended_at?: string;
          entered_by?: string | null;
          id?: string;
          started_at?: string;
          updated_at?: string;
          workers?: number;
        };
        Relationships: [
          {
            foreignKeyName: "time_entries_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "time_entries_entered_by_fkey";
            columns: ["entered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      public_settings: {
        Row: {
          booking_horizon_days: number | null;
          business_name: string | null;
          cancellation_hours: number | null;
          gst_number: string | null;
          gst_rate: number | null;
          min_notice_hours: number | null;
          plumbing_available: boolean | null;
          plumbing_enabled: boolean | null;
          privacy_officer_email: string | null;
          privacy_officer_name: string | null;
          qst_number: string | null;
          qst_rate: number | null;
          rbq_license_number: string | null;
          taxes_enabled: boolean | null;
          travel_fee_cents: number | null;
        };
        ComputedFields: never;
        Insert: {
          booking_horizon_days?: number | null;
          business_name?: string | null;
          cancellation_hours?: number | null;
          gst_number?: string | null;
          gst_rate?: number | null;
          min_notice_hours?: number | null;
          plumbing_available?: never;
          plumbing_enabled?: boolean | null;
          privacy_officer_email?: string | null;
          privacy_officer_name?: string | null;
          qst_number?: string | null;
          qst_rate?: number | null;
          rbq_license_number?: string | null;
          taxes_enabled?: boolean | null;
          travel_fee_cents?: number | null;
        };
        Update: {
          booking_horizon_days?: number | null;
          business_name?: string | null;
          cancellation_hours?: number | null;
          gst_number?: string | null;
          gst_rate?: number | null;
          min_notice_hours?: number | null;
          plumbing_available?: never;
          plumbing_enabled?: boolean | null;
          privacy_officer_email?: string | null;
          privacy_officer_name?: string | null;
          qst_number?: string | null;
          qst_rate?: number | null;
          rbq_license_number?: string | null;
          taxes_enabled?: boolean | null;
          travel_fee_cents?: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      anonymize_client: { Args: { p_user_id: string }; Returns: number };
      booking_counts_toward_capacity: {
        Args: {
          p_created_at: string;
          p_status: Database["public"]["Enums"]["booking_status"];
        };
        Returns: boolean;
      };
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: boolean;
      };
      create_pending_booking: {
        Args: {
          p_access_notes: string;
          p_address_from: string;
          p_address_to: string;
          p_city: string;
          p_client_id: string;
          p_contact_email: string;
          p_contact_name: string;
          p_contact_phone: string;
          p_description: string;
          p_estimated_hours: number;
          p_late_cancel_fee_cents: number;
          p_postal_code: string;
          p_price_cents: number;
          p_rate_snapshot: Json;
          p_scheduled_date: string;
          p_service_id: string;
          p_start_time: string;
          p_workers: number;
        };
        Returns: {
          booking_number: string;
          id: string;
        }[];
      };
      get_booked_counts: {
        Args: { p_from: string; p_to: string };
        Returns: {
          booked: number;
          day: string;
        }[];
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      next_document_number: { Args: { p_scope: string }; Returns: number };
      reschedule_booking: {
        Args: {
          p_booking_id: string;
          p_scheduled_date: string;
          p_start_time: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      booking_status:
        | "pending_payment"
        | "requested"
        | "confirmed"
        | "rejected"
        | "in_progress"
        | "completed"
        | "payment_due"
        | "paid"
        | "cancelled"
        | "expired";
      language_code: "fr" | "en";
      payment_kind: "deposit" | "balance" | "refund" | "full";
      payment_status: "pending" | "succeeded" | "failed" | "refunded";
      user_role: "client" | "admin";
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      booking_status: [
        "pending_payment",
        "requested",
        "confirmed",
        "rejected",
        "in_progress",
        "completed",
        "payment_due",
        "paid",
        "cancelled",
        "expired",
      ],
      language_code: ["fr", "en"],
      payment_kind: ["deposit", "balance", "refund", "full"],
      payment_status: ["pending", "succeeded", "failed", "refunded"],
      user_role: ["client", "admin"],
    },
  },
} as const;
