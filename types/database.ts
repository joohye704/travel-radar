export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      travel_sources: {
        Row: {
          id: string;
          name: string;
          country: string;
          category: string;
          url: string;
          collector_type: string;
          check_interval: number;
          priority: string;
          active: boolean;
          last_checked_at: string | null;
          last_success_at: string | null;
          last_hash: string | null;
          fail_count: number;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          country: string;
          category: string;
          url: string;
          collector_type: string;
          check_interval: number;
          priority: string;
          active?: boolean;
          last_checked_at?: string | null;
          last_success_at?: string | null;
          last_hash?: string | null;
          fail_count?: number;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          country?: string;
          category?: string;
          url?: string;
          collector_type?: string;
          check_interval?: number;
          priority?: string;
          active?: boolean;
          last_checked_at?: string | null;
          last_success_at?: string | null;
          last_hash?: string | null;
          fail_count?: number;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      travel_topics: {
        Row: {
          id: string;
          topic_key: string;
          country: string;
          category: string;
          region: string | null;
          title: string;
          title_original: string | null;
          title_ko: string | null;
          event_key: string | null;
          event_type: string | null;
          details: Json;
          details_ko: Json;
          translation_source_hash: string | null;
          translation_status: string;
          translated_at: string | null;
          first_detected_at: string;
          last_updated_at: string;
          item_count: number;
          is_read: boolean;
          is_saved: boolean;
          is_ignored: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          topic_key: string;
          country: string;
          category: string;
          region?: string | null;
          title: string;
          title_original?: string | null;
          title_ko?: string | null;
          event_key?: string | null;
          event_type?: string | null;
          details?: Json;
          details_ko?: Json;
          translation_source_hash?: string | null;
          translation_status?: string;
          translated_at?: string | null;
          first_detected_at: string;
          last_updated_at: string;
          item_count?: number;
          is_read?: boolean;
          is_saved?: boolean;
          is_ignored?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          topic_key?: string;
          country?: string;
          category?: string;
          region?: string | null;
          title?: string;
          title_original?: string | null;
          title_ko?: string | null;
          event_key?: string | null;
          event_type?: string | null;
          details?: Json;
          details_ko?: Json;
          translation_source_hash?: string | null;
          translation_status?: string;
          translated_at?: string | null;
          first_detected_at?: string;
          last_updated_at?: string;
          item_count?: number;
          is_read?: boolean;
          is_saved?: boolean;
          is_ignored?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      travel_radar_items: {
        Row: {
          id: string;
          source_id: string;
          topic_id: string | null;
          external_id: string | null;
          title: string;
          display_title: string | null;
          event_key: string | null;
          event_type: string | null;
          region: string | null;
          details: Json;
          url: string;
          published_at: string | null;
          detected_at: string;
          content_hash: string | null;
          status: string;
          event_start: string | null;
          event_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          source_id: string;
          topic_id?: string | null;
          external_id?: string | null;
          title: string;
          display_title?: string | null;
          event_key?: string | null;
          event_type?: string | null;
          region?: string | null;
          details?: Json;
          url: string;
          published_at?: string | null;
          detected_at?: string;
          content_hash?: string | null;
          status: string;
          event_start?: string | null;
          event_end?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          source_id?: string;
          topic_id?: string | null;
          external_id?: string | null;
          title?: string;
          display_title?: string | null;
          event_key?: string | null;
          event_type?: string | null;
          region?: string | null;
          details?: Json;
          url?: string;
          published_at?: string | null;
          detected_at?: string;
          content_hash?: string | null;
          status?: string;
          event_start?: string | null;
          event_end?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "travel_radar_items_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "travel_sources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "travel_radar_items_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "travel_topics";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      travel_group_radar_item_v02: {
        Args: {
          p_item_id: string;
          p_topic_key: string;
          p_country: string;
          p_category: string;
          p_region: string | null;
          p_title: string;
          p_detected_at: string;
          p_event_key: string;
          p_event_type: string;
          p_details: Json;
        };
        Returns: {
          topic_id: string;
          created: boolean;
        }[];
      };
      travel_save_radar_item_v02: {
        Args: {
          p_source_id: string;
          p_title: string;
          p_display_title: string;
          p_url: string;
          p_published_at: string | null;
          p_content_hash: string | null;
          p_event_start: string | null;
          p_event_end: string | null;
          p_event_key: string;
          p_event_type: string;
          p_region: string | null;
          p_details: Json;
          p_fingerprint: string;
          p_urgent: boolean;
        };
        Returns: {
          item_id: string;
          item_status: string;
          inserted: boolean;
          changed: boolean;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type Source = Database["public"]["Tables"]["travel_sources"]["Row"];
export type Topic = Database["public"]["Tables"]["travel_topics"]["Row"];
export type RadarItem = Database["public"]["Tables"]["travel_radar_items"]["Row"];
