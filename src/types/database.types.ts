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
      clientes: {
        Row: {
          id: number
          nome: string
        }
        ComputedFields: never
        Insert: {
          id: number
          nome: string
        }
        Update: {
          id?: number
          nome?: string
        }
        Relationships: []
      }
      coletas: {
        Row: {
          coletado_em: string
          id: string
          user_id: string
          volume_id: number
        }
        ComputedFields: never
        Insert: {
          coletado_em?: string
          id?: string
          user_id?: string
          volume_id: number
        }
        Update: {
          coletado_em?: string
          id?: string
          user_id?: string
          volume_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "coletas_volume_id_fkey"
            columns: ["volume_id"]
            isOneToOne: true
            referencedRelation: "volumes"
            referencedColumns: ["id"]
          },
        ]
      }
      packinglists: {
        Row: {
          cliente_id: number
          dt_criacao: string | null
          finalizado: boolean
          id: number
          invoice: string | null
          local_destino: string | null
          meio_transporte: string | null
          nome_maquina: string | null
          publicado_em: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: number
          dt_criacao?: string | null
          finalizado?: boolean
          id: number
          invoice?: string | null
          local_destino?: string | null
          meio_transporte?: string | null
          nome_maquina?: string | null
          publicado_em?: string
        }
        Update: {
          cliente_id?: number
          dt_criacao?: string | null
          finalizado?: boolean
          id?: number
          invoice?: string | null
          local_destino?: string | null
          meio_transporte?: string | null
          nome_maquina?: string | null
          publicado_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "packinglists_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          ativo: boolean
          cliente_id: number | null
          role: Database["public"]["Enums"]["User Role"] | null
          user_id: string
          email: string | null
        }
        ComputedFields: "email"
        Insert: {
          ativo?: boolean
          cliente_id?: number | null
          role?: Database["public"]["Enums"]["User Role"] | null
          user_id: string
        }
        Update: {
          ativo?: boolean
          cliente_id?: number | null
          role?: Database["public"]["Enums"]["User Role"] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfis_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
        ]
      }
      volumes: {
        Row: {
          ativo: boolean
          id: number
          numero_serie: string | null
          ordem_producao: string | null
          packinglist_id: number
          produto: string | null
          qr_code: string
          quantidade_itens: number | null
          seq_volume: number | null
          volume: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id: number
          numero_serie?: string | null
          ordem_producao?: string | null
          packinglist_id: number
          produto?: string | null
          qr_code: string
          quantidade_itens?: number | null
          seq_volume?: number | null
          volume?: string | null
        }
        Update: {
          ativo?: boolean
          id?: number
          numero_serie?: string | null
          ordem_producao?: string | null
          packinglist_id?: number
          produto?: string | null
          qr_code?: string
          quantidade_itens?: number | null
          seq_volume?: number | null
          volume?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "volumes_packinglist_id_fkey"
            columns: ["packinglist_id"]
            isOneToOne: false
            referencedRelation: "packinglists"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      atualizar_acesso_cliente: { Args: { payload: Json }; Returns: string }
      criar_acesso_cliente: { Args: { payload: Json }; Returns: string }
      eh_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      email: {
        Args: {
          perfil: Omit<
            Database["public"]["Tables"]["perfis"]["Row"],
            Database["public"]["Tables"]["perfis"]["ComputedFields"]
          >
        }
        Returns: string
      }
      excluir_acesso_cliente: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      listar_acessos_clientes: {
        Args: { p_ativo?: boolean; p_busca?: string; p_cliente_id?: number }
        Returns: {
          admin: boolean
          ativo: boolean
          cliente_id: number
          cliente_nome: string
          criado_em: string
          email: string
          nome: string
          ultimo_acesso_em: string
          user_id: string
        }[]
      }
      meu_cliente_id: { Args: Record<PropertyKey, never>; Returns: number }
      publicar_packinglist: { Args: { payload: Json }; Returns: Json }
    }
    Enums: {
      "User Role": "Admin" | "Collaborator" | "Customer"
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
      "User Role": ["Admin", "Collaborator", "Customer"],
    },
  },
} as const
