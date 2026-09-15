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
      academic_years: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_current: boolean
          name: string
          start_date: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean
          name: string
          start_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean
          name?: string
          start_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      active_devices: {
        Row: {
          actor_email: string | null
          browser: string | null
          created_at: string
          device_type: string
          id: string
          ip_address: string | null
          is_active: boolean
          last_seen: string
          os: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          actor_email?: string | null
          browser?: string | null
          created_at?: string
          device_type?: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          last_seen?: string
          os?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          actor_email?: string | null
          browser?: string | null
          created_at?: string
          device_type?: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          last_seen?: string
          os?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      ai_config: {
        Row: {
          api_key: string
          api_provider: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          max_tokens: number | null
          model_name: string
          system_prompt: string | null
          temperature: number | null
          updated_at: string | null
        }
        Insert: {
          api_key: string
          api_provider?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          max_tokens?: number | null
          model_name?: string
          system_prompt?: string | null
          temperature?: number | null
          updated_at?: string | null
        }
        Update: {
          api_key?: string
          api_provider?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          max_tokens?: number | null
          model_name?: string
          system_prompt?: string | null
          temperature?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_config_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_logs: {
        Row: {
          actor_email: string | null
          created_at: string
          duration_ms: number | null
          entity_id: string | null
          entity_type: string | null
          error_msg: string | null
          id: string
          model: string | null
          operation: string
          status: string
          tokens_used: number | null
          user_id: string | null
        }
        Insert: {
          actor_email?: string | null
          created_at?: string
          duration_ms?: number | null
          entity_id?: string | null
          entity_type?: string | null
          error_msg?: string | null
          id?: string
          model?: string | null
          operation: string
          status?: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Update: {
          actor_email?: string | null
          created_at?: string
          duration_ms?: number | null
          entity_id?: string | null
          entity_type?: string | null
          error_msg?: string | null
          id?: string
          model?: string | null
          operation?: string
          status?: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      ai_moderation_flags: {
        Row: {
          actor_email: string | null
          created_at: string
          id: string
          message_excerpt: string | null
          pattern_matched: string | null
          session_id: string | null
          source_operation: string
          user_id: string | null
        }
        Insert: {
          actor_email?: string | null
          created_at?: string
          id?: string
          message_excerpt?: string | null
          pattern_matched?: string | null
          session_id?: string | null
          source_operation: string
          user_id?: string | null
        }
        Update: {
          actor_email?: string | null
          created_at?: string
          id?: string
          message_excerpt?: string | null
          pattern_matched?: string | null
          session_id?: string | null
          source_operation?: string
          user_id?: string | null
        }
        Relationships: []
      }
      ai_prompt_versions: {
        Row: {
          created_at: string
          created_by: string | null
          function_name: string
          id: string
          is_active_in_code: boolean
          notes: string | null
          prompt_key: string
          prompt_text: string
          version_label: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          function_name: string
          id?: string
          is_active_in_code?: boolean
          notes?: string | null
          prompt_key: string
          prompt_text: string
          version_label?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          function_name?: string
          id?: string
          is_active_in_code?: boolean
          notes?: string | null
          prompt_key?: string
          prompt_text?: string
          version_label?: string
        }
        Relationships: []
      }
      ai_response_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string | null
          hit_count: number
          id: string
          last_hit_at: string | null
          operation: string
          payload_excerpt: string | null
          response: Json
        }
        Insert: {
          cache_key: string
          created_at?: string
          expires_at?: string | null
          hit_count?: number
          id?: string
          last_hit_at?: string | null
          operation: string
          payload_excerpt?: string | null
          response: Json
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string | null
          hit_count?: number
          id?: string
          last_hit_at?: string | null
          operation?: string
          payload_excerpt?: string | null
          response?: Json
        }
        Relationships: []
      }
      ai_role_access: {
        Row: {
          can_access_chat: boolean | null
          can_access_knowledge_base: boolean | null
          can_analyze_results: boolean | null
          can_create_course_content: boolean | null
          can_export_chat: boolean | null
          created_at: string | null
          custom_system_prompt: string | null
          data_visibility: string
          id: string
          max_messages_per_day: number | null
          max_tokens_per_day: number | null
          role_name: string
          updated_at: string | null
        }
        Insert: {
          can_access_chat?: boolean | null
          can_access_knowledge_base?: boolean | null
          can_analyze_results?: boolean | null
          can_create_course_content?: boolean | null
          can_export_chat?: boolean | null
          created_at?: string | null
          custom_system_prompt?: string | null
          data_visibility?: string
          id?: string
          max_messages_per_day?: number | null
          max_tokens_per_day?: number | null
          role_name: string
          updated_at?: string | null
        }
        Update: {
          can_access_chat?: boolean | null
          can_access_knowledge_base?: boolean | null
          can_analyze_results?: boolean | null
          can_create_course_content?: boolean | null
          can_export_chat?: boolean | null
          created_at?: string | null
          custom_system_prompt?: string | null
          data_visibility?: string
          id?: string
          max_messages_per_day?: number | null
          max_tokens_per_day?: number | null
          role_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      announcement_reads: {
        Row: {
          acknowledged_at: string | null
          announcement_id: string
          id: string
          read_at: string
          user_id: string
        }
        Insert: {
          acknowledged_at?: string | null
          announcement_id: string
          id?: string
          read_at?: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          announcement_id?: string
          id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          archived_at: string | null
          attachment_name: string | null
          attachment_url: string | null
          audience: Database["public"]["Enums"]["announcement_audience"]
          author_id: string
          body: string
          campaign_id: string | null
          category: string
          created_at: string
          deleted_at: string | null
          expires_at: string | null
          faculty_id: string | null
          group_id: string | null
          id: string
          is_pinned: boolean
          is_published: boolean
          priority: string
          published_at: string | null
          requires_ack: boolean
          target_role: Database["public"]["Enums"]["app_role"] | null
          title: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          attachment_name?: string | null
          attachment_url?: string | null
          audience?: Database["public"]["Enums"]["announcement_audience"]
          author_id: string
          body: string
          campaign_id?: string | null
          category?: string
          created_at?: string
          deleted_at?: string | null
          expires_at?: string | null
          faculty_id?: string | null
          group_id?: string | null
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          priority?: string
          published_at?: string | null
          requires_ack?: boolean
          target_role?: Database["public"]["Enums"]["app_role"] | null
          title: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          attachment_name?: string | null
          attachment_url?: string | null
          audience?: Database["public"]["Enums"]["announcement_audience"]
          author_id?: string
          body?: string
          campaign_id?: string | null
          category?: string
          created_at?: string
          deleted_at?: string | null
          expires_at?: string | null
          faculty_id?: string | null
          group_id?: string | null
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          priority?: string
          published_at?: string | null
          requires_ack?: boolean
          target_role?: Database["public"]["Enums"]["app_role"] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      api_logs: {
        Row: {
          actor_email: string | null
          created_at: string
          duration_ms: number | null
          id: string
          ip_address: string | null
          method: string
          path: string
          status_code: number | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          actor_email?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          ip_address?: string | null
          method: string
          path: string
          status_code?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          actor_email?: string | null
          created_at?: string
          duration_ms?: number | null
          id?: string
          ip_address?: string | null
          method?: string
          path?: string
          status_code?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      applicants: {
        Row: {
          address: string | null
          applied_at: string
          assigned_department_id: string | null
          assigned_group_id: string | null
          birth_date: string | null
          converted_student_id: string | null
          created_at: string
          decision_reason: string | null
          desired_faculty_id: string | null
          desired_program: string | null
          education_level: string | null
          email: string | null
          exam_score: number | null
          full_name: string
          id: string
          national_id: string | null
          notes: string | null
          phone: string | null
          previous_school: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          applied_at?: string
          assigned_department_id?: string | null
          assigned_group_id?: string | null
          birth_date?: string | null
          converted_student_id?: string | null
          created_at?: string
          decision_reason?: string | null
          desired_faculty_id?: string | null
          desired_program?: string | null
          education_level?: string | null
          email?: string | null
          exam_score?: number | null
          full_name: string
          id?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          previous_school?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          applied_at?: string
          assigned_department_id?: string | null
          assigned_group_id?: string | null
          birth_date?: string | null
          converted_student_id?: string | null
          created_at?: string
          decision_reason?: string | null
          desired_faculty_id?: string | null
          desired_program?: string | null
          education_level?: string | null
          email?: string | null
          exam_score?: number | null
          full_name?: string
          id?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          previous_school?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applicants_assigned_department_id_fkey"
            columns: ["assigned_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_assigned_group_id_fkey"
            columns: ["assigned_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_converted_student_id_fkey"
            columns: ["converted_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applicants_desired_faculty_id_fkey"
            columns: ["desired_faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      archive_records: {
        Row: {
          archive_type: string
          archived_at: string
          archived_by: string | null
          created_at: string
          id: string
          metadata: Json | null
          notes: string | null
          student_id: string
        }
        Insert: {
          archive_type: string
          archived_at?: string
          archived_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          notes?: string | null
          student_id: string
        }
        Update: {
          archive_type?: string
          archived_at?: string
          archived_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          notes?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "archive_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      assets: {
        Row: {
          category: string
          classroom_id: string | null
          condition: string
          created_at: string
          currency: string
          faculty_id: string | null
          id: string
          inventory_number: string | null
          location: string | null
          name: string
          notes: string | null
          purchase_date: string | null
          purchase_value: number | null
          responsible_user_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          category?: string
          classroom_id?: string | null
          condition?: string
          created_at?: string
          currency?: string
          faculty_id?: string | null
          id?: string
          inventory_number?: string | null
          location?: string | null
          name: string
          notes?: string | null
          purchase_date?: string | null
          purchase_value?: number | null
          responsible_user_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          category?: string
          classroom_id?: string | null
          condition?: string
          created_at?: string
          currency?: string
          faculty_id?: string | null
          id?: string
          inventory_number?: string | null
          location?: string | null
          name?: string
          notes?: string | null
          purchase_date?: string | null
          purchase_value?: number | null
          responsible_user_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assets_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          created_at: string
          id: string
          lesson_instance_id: string
          notes: string | null
          recorded_by: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          lesson_instance_id: string
          notes?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_instance_id?: string
          notes?: string | null
          recorded_by?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_lesson_instance_id_fkey"
            columns: ["lesson_instance_id"]
            isOneToOne: false
            referencedRelation: "lesson_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          new_values: Json | null
          old_values: Json | null
          user_agent: string | null
        }
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          user_agent?: string | null
        }
        Relationships: []
      }
      authority_delegations: {
        Row: {
          created_at: string
          delegate_role: Database["public"]["Enums"]["app_role"]
          delegate_user_id: string
          department_id: string | null
          faculty_id: string | null
          granted_by: string
          id: string
          is_active: boolean
          revoked_at: string | null
          scope_type: string
          scope_value: Json
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          created_at?: string
          delegate_role: Database["public"]["Enums"]["app_role"]
          delegate_user_id: string
          department_id?: string | null
          faculty_id?: string | null
          granted_by: string
          id?: string
          is_active?: boolean
          revoked_at?: string | null
          scope_type: string
          scope_value?: Json
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          delegate_role?: Database["public"]["Enums"]["app_role"]
          delegate_user_id?: string
          department_id?: string | null
          faculty_id?: string | null
          granted_by?: string
          id?: string
          is_active?: boolean
          revoked_at?: string | null
          scope_type?: string
          scope_value?: Json
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "authority_delegations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "authority_delegations_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      book_categories: {
        Row: {
          created_at: string
          id: string
          name_ru: string | null
          name_tg: string
          parent_id: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name_ru?: string | null
          name_tg: string
          parent_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name_ru?: string | null
          name_tg?: string
          parent_id?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "book_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      book_chapters: {
        Row: {
          book_id: string
          chapter_index: number
          created_at: string
          end_page: number | null
          id: string
          start_page: number | null
          title: string
        }
        Insert: {
          book_id: string
          chapter_index: number
          created_at?: string
          end_page?: number | null
          id?: string
          start_page?: number | null
          title: string
        }
        Update: {
          book_id?: string
          chapter_index?: number
          created_at?: string
          end_page?: number | null
          id?: string
          start_page?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_chapters_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_chunks: {
        Row: {
          book_id: string
          chapter_id: string | null
          chunk_index: number
          content: string
          content_tsv: unknown
          created_at: string
          embedding: string | null
          id: string
          metadata: Json
          page_number: number | null
          section_title: string | null
          token_count: number | null
        }
        Insert: {
          book_id: string
          chapter_id?: string | null
          chunk_index: number
          content: string
          content_tsv?: unknown
          created_at?: string
          embedding?: string | null
          id?: string
          metadata?: Json
          page_number?: number | null
          section_title?: string | null
          token_count?: number | null
        }
        Update: {
          book_id?: string
          chapter_id?: string | null
          chunk_index?: number
          content?: string
          content_tsv?: unknown
          created_at?: string
          embedding?: string | null
          id?: string
          metadata?: Json
          page_number?: number | null
          section_title?: string | null
          token_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "book_chunks_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_chunks_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "book_chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      book_download_logs: {
        Row: {
          book_id: string
          downloaded_at: string
          id: string
          user_id: string
        }
        Insert: {
          book_id: string
          downloaded_at?: string
          id?: string
          user_id: string
        }
        Update: {
          book_id?: string
          downloaded_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_download_logs_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      book_ingestion_jobs: {
        Row: {
          book_id: string
          chunks_processed: number
          chunks_total: number
          completed_at: string | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          started_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          book_id: string
          chunks_processed?: number
          chunks_total?: number
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          book_id?: string
          chunks_processed?: number
          chunks_total?: number
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_ingestion_jobs_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
        ]
      }
      books: {
        Row: {
          author: string | null
          category_id: string | null
          chunks_count: number
          cover_url: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          downloads_count: number
          external_id: string | null
          file_url: string | null
          full_text: string | null
          grade_level: string | null
          id: string
          ingestion_status: string
          is_published: boolean
          isbn: string | null
          language: string
          license: string | null
          ocr_used: boolean
          pages: number | null
          parsed_at: string | null
          provenance: Json
          publish_year: number | null
          publisher: string | null
          source_filename: string | null
          source_name: string | null
          source_type: string | null
          source_url: string | null
          subject: string | null
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          author?: string | null
          category_id?: string | null
          chunks_count?: number
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          downloads_count?: number
          external_id?: string | null
          file_url?: string | null
          full_text?: string | null
          grade_level?: string | null
          id?: string
          ingestion_status?: string
          is_published?: boolean
          isbn?: string | null
          language?: string
          license?: string | null
          ocr_used?: boolean
          pages?: number | null
          parsed_at?: string | null
          provenance?: Json
          publish_year?: number | null
          publisher?: string | null
          source_filename?: string | null
          source_name?: string | null
          source_type?: string | null
          source_url?: string | null
          subject?: string | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          author?: string | null
          category_id?: string | null
          chunks_count?: number
          cover_url?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          downloads_count?: number
          external_id?: string | null
          file_url?: string | null
          full_text?: string | null
          grade_level?: string | null
          id?: string
          ingestion_status?: string
          is_published?: boolean
          isbn?: string | null
          language?: string
          license?: string | null
          ocr_used?: boolean
          pages?: number | null
          parsed_at?: string | null
          provenance?: Json
          publish_year?: number | null
          publisher?: string | null
          source_filename?: string | null
          source_name?: string | null
          source_type?: string | null
          source_url?: string | null
          subject?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "books_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "book_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean
          classroom_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_at: string
          faculty_id: string | null
          group_id: string | null
          id: string
          is_recurring: boolean
          location: string | null
          recur_rule: string | null
          start_at: string
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          all_day?: boolean
          classroom_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at: string
          faculty_id?: string | null
          group_id?: string | null
          id?: string
          is_recurring?: boolean
          location?: string | null
          recur_rule?: string | null
          start_at: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          classroom_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_at?: string
          faculty_id?: string | null
          group_id?: string | null
          id?: string
          is_recurring?: boolean
          location?: string | null
          recur_rule?: string | null
          start_at?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_analytics: {
        Row: {
          avg_response_time_ms: number | null
          created_at: string | null
          id: string
          language_used: Database["public"]["Enums"]["chat_language"] | null
          message_count: number | null
          query_type: string | null
          session_id: string | null
          topic: string | null
          total_tokens_used: number | null
          user_id: string | null
          user_satisfaction: number | null
        }
        Insert: {
          avg_response_time_ms?: number | null
          created_at?: string | null
          id?: string
          language_used?: Database["public"]["Enums"]["chat_language"] | null
          message_count?: number | null
          query_type?: string | null
          session_id?: string | null
          topic?: string | null
          total_tokens_used?: number | null
          user_id?: string | null
          user_satisfaction?: number | null
        }
        Update: {
          avg_response_time_ms?: number | null
          created_at?: string | null
          id?: string
          language_used?: Database["public"]["Enums"]["chat_language"] | null
          message_count?: number | null
          query_type?: string | null
          session_id?: string | null
          topic?: string | null
          total_tokens_used?: number | null
          user_id?: string | null
          user_satisfaction?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_analytics_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_analytics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_knowledge_base: {
        Row: {
          category: string | null
          content: string
          created_at: string | null
          created_by: string | null
          id: string
          keywords: string[] | null
          language: Database["public"]["Enums"]["chat_language"]
          title: string
          updated_at: string | null
          visible_to_roles: string[] | null
        }
        Insert: {
          category?: string | null
          content: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          keywords?: string[] | null
          language?: Database["public"]["Enums"]["chat_language"]
          title: string
          updated_at?: string | null
          visible_to_roles?: string[] | null
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          keywords?: string[] | null
          language?: Database["public"]["Enums"]["chat_language"]
          title?: string
          updated_at?: string | null
          visible_to_roles?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_knowledge_base_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          confidence: number | null
          created_at: string | null
          detected_language: Database["public"]["Enums"]["chat_language"] | null
          id: string
          language: Database["public"]["Enums"]["chat_language"]
          message_text: string
          response_time_ms: number | null
          role: Database["public"]["Enums"]["chat_message_role"]
          session_id: string
          tokens_used: number | null
          user_id: string | null
        }
        Insert: {
          confidence?: number | null
          created_at?: string | null
          detected_language?:
            | Database["public"]["Enums"]["chat_language"]
            | null
          id?: string
          language?: Database["public"]["Enums"]["chat_language"]
          message_text: string
          response_time_ms?: number | null
          role: Database["public"]["Enums"]["chat_message_role"]
          session_id: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Update: {
          confidence?: number | null
          created_at?: string | null
          detected_language?:
            | Database["public"]["Enums"]["chat_language"]
            | null
          id?: string
          language?: Database["public"]["Enums"]["chat_language"]
          message_text?: string
          response_time_ms?: number | null
          role?: Database["public"]["Enums"]["chat_message_role"]
          session_id?: string
          tokens_used?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_sessions: {
        Row: {
          archived_at: string | null
          context_data: Json | null
          created_at: string | null
          id: string
          language: Database["public"]["Enums"]["chat_language"]
          last_activity: string | null
          message_count: number | null
          status: Database["public"]["Enums"]["chat_session_status"] | null
          title: string | null
          updated_at: string | null
          user_id: string
          user_role: string
        }
        Insert: {
          archived_at?: string | null
          context_data?: Json | null
          created_at?: string | null
          id?: string
          language?: Database["public"]["Enums"]["chat_language"]
          last_activity?: string | null
          message_count?: number | null
          status?: Database["public"]["Enums"]["chat_session_status"] | null
          title?: string | null
          updated_at?: string | null
          user_id: string
          user_role: string
        }
        Update: {
          archived_at?: string | null
          context_data?: Json | null
          created_at?: string | null
          id?: string
          language?: Database["public"]["Enums"]["chat_language"]
          last_activity?: string | null
          message_count?: number | null
          status?: Database["public"]["Enums"]["chat_session_status"] | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
          user_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      check_approval_history: {
        Row: {
          change_reason: string | null
          changed_by: string
          check_submission_id: string
          created_at: string | null
          from_status: string
          id: string
          to_status: string
        }
        Insert: {
          change_reason?: string | null
          changed_by: string
          check_submission_id: string
          created_at?: string | null
          from_status: string
          id?: string
          to_status: string
        }
        Update: {
          change_reason?: string | null
          changed_by?: string
          check_submission_id?: string
          created_at?: string | null
          from_status?: string
          id?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "check_approval_history_check_submission_id_fkey"
            columns: ["check_submission_id"]
            isOneToOne: false
            referencedRelation: "check_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      check_submissions: {
        Row: {
          amount: number
          bank_name: string | null
          check_date: string | null
          check_number: string | null
          contract_id: string
          created_at: string | null
          currency: string | null
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          rejection_reason: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          student_id: string
          submitted_by: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          bank_name?: string | null
          check_date?: string | null
          check_number?: string | null
          contract_id: string
          created_at?: string | null
          currency?: string | null
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          rejection_reason?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          student_id: string
          submitted_by: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          bank_name?: string | null
          check_date?: string | null
          check_number?: string | null
          contract_id?: string
          created_at?: string | null
          currency?: string | null
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          rejection_reason?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          student_id?: string
          submitted_by?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "check_submissions_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "student_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      classrooms: {
        Row: {
          building: string
          capacity: number
          condition: string
          created_at: string
          deleted_at: string | null
          faculty_id: string | null
          floor: number | null
          has_projector: boolean
          has_smart_board: boolean
          id: string
          is_active: boolean
          is_laboratory: boolean
          notes: string | null
          number: string
          specialized_subject_id: string | null
          type: Database["public"]["Enums"]["classroom_type"]
          updated_at: string
        }
        Insert: {
          building: string
          capacity?: number
          condition?: string
          created_at?: string
          deleted_at?: string | null
          faculty_id?: string | null
          floor?: number | null
          has_projector?: boolean
          has_smart_board?: boolean
          id?: string
          is_active?: boolean
          is_laboratory?: boolean
          notes?: string | null
          number: string
          specialized_subject_id?: string | null
          type?: Database["public"]["Enums"]["classroom_type"]
          updated_at?: string
        }
        Update: {
          building?: string
          capacity?: number
          condition?: string
          created_at?: string
          deleted_at?: string | null
          faculty_id?: string | null
          floor?: number | null
          has_projector?: boolean
          has_smart_board?: boolean
          id?: string
          is_active?: boolean
          is_laboratory?: boolean
          notes?: string | null
          number?: string
          specialized_subject_id?: string | null
          type?: Database["public"]["Enums"]["classroom_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_specialized_subject_id_fkey"
            columns: ["specialized_subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      complaint_replies: {
        Row: {
          author_id: string
          body: string
          complaint_id: string
          created_at: string
          id: string
          is_internal_note: boolean
        }
        Insert: {
          author_id: string
          body: string
          complaint_id: string
          created_at?: string
          id?: string
          is_internal_note?: boolean
        }
        Update: {
          author_id?: string
          body?: string
          complaint_id?: string
          created_at?: string
          id?: string
          is_internal_note?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "complaint_replies_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          assigned_to: string | null
          attachment_name: string | null
          attachment_url: string | null
          category: string
          created_at: string
          description: string
          due_date: string | null
          id: string
          priority: string
          resolution_note: string | null
          resolved_at: string | null
          status: string
          subject: string
          submitter_id: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          attachment_name?: string | null
          attachment_url?: string | null
          category: string
          created_at?: string
          description: string
          due_date?: string | null
          id?: string
          priority?: string
          resolution_note?: string | null
          resolved_at?: string | null
          status?: string
          subject: string
          submitter_id: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          attachment_name?: string | null
          attachment_url?: string | null
          category?: string
          created_at?: string
          description?: string
          due_date?: string | null
          id?: string
          priority?: string
          resolution_note?: string | null
          resolved_at?: string | null
          status?: string
          subject?: string
          submitter_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      contract_status_history: {
        Row: {
          changed_by: string | null
          contract_id: string
          created_at: string
          from_status: Database["public"]["Enums"]["contract_status"] | null
          id: string
          notes: string | null
          to_status: Database["public"]["Enums"]["contract_status"]
        }
        Insert: {
          changed_by?: string | null
          contract_id: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["contract_status"] | null
          id?: string
          notes?: string | null
          to_status: Database["public"]["Enums"]["contract_status"]
        }
        Update: {
          changed_by?: string | null
          contract_id?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["contract_status"] | null
          id?: string
          notes?: string | null
          to_status?: Database["public"]["Enums"]["contract_status"]
        }
        Relationships: [
          {
            foreignKeyName: "contract_status_history_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "student_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      current_grades: {
        Row: {
          created_at: string
          grade: number
          id: string
          kind: Database["public"]["Enums"]["grade_kind"]
          lesson_instance_id: string
          notes: string | null
          recorded_by: string | null
          student_id: string
          updated_at: string
          weight: number
        }
        Insert: {
          created_at?: string
          grade: number
          id?: string
          kind?: Database["public"]["Enums"]["grade_kind"]
          lesson_instance_id: string
          notes?: string | null
          recorded_by?: string | null
          student_id: string
          updated_at?: string
          weight?: number
        }
        Update: {
          created_at?: string
          grade?: number
          id?: string
          kind?: Database["public"]["Enums"]["grade_kind"]
          lesson_instance_id?: string
          notes?: string | null
          recorded_by?: string | null
          student_id?: string
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "current_grades_lesson_instance_id_fkey"
            columns: ["lesson_instance_id"]
            isOneToOne: false
            referencedRelation: "lesson_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "current_grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_plans: {
        Row: {
          admission_year: number
          approved_at: string | null
          approved_by: string | null
          course: number
          created_at: string
          deleted_at: string | null
          faculty_id: string
          id: string
          name: string
          status: Database["public"]["Enums"]["curriculum_status"]
          study_form: Database["public"]["Enums"]["study_form"]
          total_credits: number
          updated_at: string
        }
        Insert: {
          admission_year: number
          approved_at?: string | null
          approved_by?: string | null
          course: number
          created_at?: string
          deleted_at?: string | null
          faculty_id: string
          id?: string
          name: string
          status?: Database["public"]["Enums"]["curriculum_status"]
          study_form?: Database["public"]["Enums"]["study_form"]
          total_credits?: number
          updated_at?: string
        }
        Update: {
          admission_year?: number
          approved_at?: string | null
          approved_by?: string | null
          course?: number
          created_at?: string
          deleted_at?: string | null
          faculty_id?: string
          id?: string
          name?: string
          status?: Database["public"]["Enums"]["curriculum_status"]
          study_form?: Database["public"]["Enums"]["study_form"]
          total_credits?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_plans_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_subjects: {
        Row: {
          created_at: string
          credits: number
          curriculum_plan_id: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          id: string
          is_elective: boolean
          lab_hours: number
          lecture_hours: number
          semester_number: number
          seminar_hours: number
          srs_hours: number
          subject_id: string
          total_hours: number | null
          updated_at: string
          weeks: number
        }
        Insert: {
          created_at?: string
          credits?: number
          curriculum_plan_id: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          id?: string
          is_elective?: boolean
          lab_hours?: number
          lecture_hours?: number
          semester_number: number
          seminar_hours?: number
          srs_hours?: number
          subject_id: string
          total_hours?: number | null
          updated_at?: string
          weeks?: number
        }
        Update: {
          created_at?: string
          credits?: number
          curriculum_plan_id?: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          id?: string
          is_elective?: boolean
          lab_hours?: number
          lecture_hours?: number
          semester_number?: number
          seminar_hours?: number
          srs_hours?: number
          subject_id?: string
          total_hours?: number | null
          updated_at?: string
          weeks?: number
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_subjects_curriculum_plan_id_fkey"
            columns: ["curriculum_plan_id"]
            isOneToOne: false
            referencedRelation: "curriculum_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      data_export_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          dataset_keys: Json
          download_count: number
          filters: Json
          format: string
          id: string
          mode: string
          requested_by: string | null
          row_count: number
          size_bytes: number
          status: string
          storage_path: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          dataset_keys: Json
          download_count?: number
          filters?: Json
          format: string
          id?: string
          mode?: string
          requested_by?: string | null
          row_count?: number
          size_bytes?: number
          status?: string
          storage_path?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          dataset_keys?: Json
          download_count?: number
          filters?: Json
          format?: string
          id?: string
          mode?: string
          requested_by?: string | null
          row_count?: number
          size_bytes?: number
          status?: string
          storage_path?: string | null
        }
        Relationships: []
      }
      data_export_schedules: {
        Row: {
          created_at: string
          created_by: string | null
          dataset_keys: Json
          format: string
          frequency: string
          id: string
          is_active: boolean
          last_run_at: string | null
          next_run_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          dataset_keys: Json
          format?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          next_run_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dataset_keys?: Json
          format?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_run_at?: string | null
          next_run_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      data_import_dataset_meta: {
        Row: {
          allow_create: boolean
          allowed_columns: string[]
          dataset_key: string
          fk_lookups: Json
          target_table: string
          unique_columns: string[]
        }
        Insert: {
          allow_create?: boolean
          allowed_columns: string[]
          dataset_key: string
          fk_lookups?: Json
          target_table: string
          unique_columns: string[]
        }
        Update: {
          allow_create?: boolean
          allowed_columns?: string[]
          dataset_key?: string
          fk_lookups?: Json
          target_table?: string
          unique_columns?: string[]
        }
        Relationships: []
      }
      data_import_jobs: {
        Row: {
          committed_at: string | null
          conflict_strategy: string
          created_at: string
          created_by: string | null
          dataset_key: string
          error_rows: number
          errors: Json
          id: string
          inserted_ids: Json
          mapping: Json
          rolled_back_at: string | null
          skipped_rows: number
          status: string
          success_rows: number
          total_rows: number
          updated_snapshots: Json
        }
        Insert: {
          committed_at?: string | null
          conflict_strategy?: string
          created_at?: string
          created_by?: string | null
          dataset_key: string
          error_rows?: number
          errors?: Json
          id?: string
          inserted_ids?: Json
          mapping?: Json
          rolled_back_at?: string | null
          skipped_rows?: number
          status?: string
          success_rows?: number
          total_rows?: number
          updated_snapshots?: Json
        }
        Update: {
          committed_at?: string | null
          conflict_strategy?: string
          created_at?: string
          created_by?: string | null
          dataset_key?: string
          error_rows?: number
          errors?: Json
          id?: string
          inserted_ids?: Json
          mapping?: Json
          rolled_back_at?: string | null
          skipped_rows?: number
          status?: string
          success_rows?: number
          total_rows?: number
          updated_snapshots?: Json
        }
        Relationships: []
      }
      departments: {
        Row: {
          code: string
          created_at: string
          deleted_at: string | null
          description: string | null
          faculty_id: string
          id: string
          name_ru: string
          name_tg: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          faculty_id: string
          id?: string
          name_ru: string
          name_tg: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          faculty_id?: string
          id?: string
          name_ru?: string
          name_tg?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      discipline_cases: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          linked_order_id: string | null
          reported_by: string
          resolution_note: string | null
          resolved_at: string | null
          severity: string
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          description: string
          id?: string
          linked_order_id?: string | null
          reported_by: string
          resolution_note?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          linked_order_id?: string | null
          reported_by?: string
          resolution_note?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discipline_cases_linked_order_id_fkey"
            columns: ["linked_order_id"]
            isOneToOne: false
            referencedRelation: "student_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discipline_cases_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_allocations: {
        Row: {
          application_id: string | null
          bed_id: string
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          data_source: string
          end_date: string | null
          end_reason: string | null
          id: string
          is_active: boolean
          notes: string | null
          previous_bed_id: string | null
          start_date: string
          student_id: string
          updated_at: string
        }
        Insert: {
          application_id?: string | null
          bed_id: string
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          data_source?: string
          end_date?: string | null
          end_reason?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          previous_bed_id?: string | null
          start_date?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          bed_id?: string
          checked_in_at?: string | null
          checked_out_at?: string | null
          created_at?: string
          data_source?: string
          end_date?: string | null
          end_reason?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          previous_bed_id?: string | null
          start_date?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dorm_allocations_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "dorm_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dorm_allocations_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "dorm_beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dorm_allocations_previous_bed_id_fkey"
            columns: ["previous_bed_id"]
            isOneToOne: false
            referencedRelation: "dorm_beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dorm_allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_application_history: {
        Row: {
          application_id: string
          changed_at: string
          id: string
          new_status: Database["public"]["Enums"]["dorm_app_status"]
          old_status: Database["public"]["Enums"]["dorm_app_status"] | null
          review_notes: string | null
          reviewed_by: string | null
        }
        Insert: {
          application_id: string
          changed_at?: string
          id?: string
          new_status: Database["public"]["Enums"]["dorm_app_status"]
          old_status?: Database["public"]["Enums"]["dorm_app_status"] | null
          review_notes?: string | null
          reviewed_by?: string | null
        }
        Update: {
          application_id?: string
          changed_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["dorm_app_status"]
          old_status?: Database["public"]["Enums"]["dorm_app_status"] | null
          review_notes?: string | null
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dorm_application_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "dorm_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_application_scores: {
        Row: {
          application_id: string
          components: Json
          computed_at: string
          data_completeness: number | null
          eligibility: Json
          engine_version: string
          explanation: string | null
          fairness: Json
          id: string
          max_score: number | null
          policy_id: string | null
          policy_version: number | null
          recommendation: string
          total_score: number | null
          unknown_fields: string[]
        }
        Insert: {
          application_id: string
          components?: Json
          computed_at?: string
          data_completeness?: number | null
          eligibility?: Json
          engine_version: string
          explanation?: string | null
          fairness?: Json
          id?: string
          max_score?: number | null
          policy_id?: string | null
          policy_version?: number | null
          recommendation?: string
          total_score?: number | null
          unknown_fields?: string[]
        }
        Update: {
          application_id?: string
          components?: Json
          computed_at?: string
          data_completeness?: number | null
          eligibility?: Json
          engine_version?: string
          explanation?: string | null
          fairness?: Json
          id?: string
          max_score?: number | null
          policy_id?: string | null
          policy_version?: number | null
          recommendation?: string
          total_score?: number | null
          unknown_fields?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "dorm_application_scores_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "dorm_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dorm_application_scores_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "dorm_priority_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_applications: {
        Row: {
          academic_year_id: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          data_source: string
          deleted_at: string | null
          desired_start_date: string | null
          documents: Json
          extra_notes: string | null
          id: string
          phone: string | null
          preferred_room_type: number | null
          reason: string | null
          rejection_reason: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["dorm_app_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          data_source?: string
          deleted_at?: string | null
          desired_start_date?: string | null
          documents?: Json
          extra_notes?: string | null
          id?: string
          phone?: string | null
          preferred_room_type?: number | null
          reason?: string | null
          rejection_reason?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["dorm_app_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          data_source?: string
          deleted_at?: string | null
          desired_start_date?: string | null
          documents?: Json
          extra_notes?: string | null
          id?: string
          phone?: string | null
          preferred_room_type?: number | null
          reason?: string | null
          rejection_reason?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["dorm_app_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dorm_applications_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dorm_applications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_beds: {
        Row: {
          bed_number: string
          created_at: string
          id: string
          notes: string | null
          room_id: string
          status: Database["public"]["Enums"]["bed_status"]
          updated_at: string
        }
        Insert: {
          bed_number: string
          created_at?: string
          id?: string
          notes?: string | null
          room_id: string
          status?: Database["public"]["Enums"]["bed_status"]
          updated_at?: string
        }
        Update: {
          bed_number?: string
          created_at?: string
          id?: string
          notes?: string | null
          room_id?: string
          status?: Database["public"]["Enums"]["bed_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dorm_beds_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "dorm_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_geo_points: {
        Row: {
          created_at: string
          id: string
          is_verified: boolean
          key: string
          kind: string
          lat: number
          lng: number
          name_ru: string | null
          name_tj: string
          source: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_verified?: boolean
          key: string
          kind?: string
          lat: number
          lng: number
          name_ru?: string | null
          name_tj: string
          source: string
        }
        Update: {
          created_at?: string
          id?: string
          is_verified?: boolean
          key?: string
          kind?: string
          lat?: number
          lng?: number
          name_ru?: string | null
          name_tj?: string
          source?: string
        }
        Relationships: []
      }
      dorm_geo_resolutions: {
        Row: {
          accessibility: string | null
          address_hash: string
          created_at: string
          distance_km: number | null
          id: string
          lat: number | null
          lng: number | null
          matched_point_key: string | null
          notes: string | null
          provider: string
          raw_address: string
          status: string
          travel_method: string | null
          travel_minutes: number | null
          updated_at: string
        }
        Insert: {
          accessibility?: string | null
          address_hash: string
          created_at?: string
          distance_km?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          matched_point_key?: string | null
          notes?: string | null
          provider?: string
          raw_address: string
          status?: string
          travel_method?: string | null
          travel_minutes?: number | null
          updated_at?: string
        }
        Update: {
          accessibility?: string | null
          address_hash?: string
          created_at?: string
          distance_km?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          matched_point_key?: string | null
          notes?: string | null
          provider?: string
          raw_address?: string
          status?: string
          travel_method?: string | null
          travel_minutes?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      dorm_payment_logs: {
        Row: {
          allocation_id: string
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          method: string | null
          notes: string | null
          payment_date: string
          reference_no: string | null
          updated_at: string
        }
        Insert: {
          allocation_id: string
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          method?: string | null
          notes?: string | null
          payment_date?: string
          reference_no?: string | null
          updated_at?: string
        }
        Update: {
          allocation_id?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          method?: string | null
          notes?: string | null
          payment_date?: string
          reference_no?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dorm_payment_logs_allocation_id_fkey"
            columns: ["allocation_id"]
            isOneToOne: false
            referencedRelation: "dorm_allocations"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_priority_policies: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          campus_lat: number | null
          campus_lng: number | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          is_configured: boolean
          legal_basis: string | null
          name: string
          rules: Json
          updated_at: string
          version: number
          weights: Json
        }
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          campus_lat?: number | null
          campus_lng?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_configured?: boolean
          legal_basis?: string | null
          name: string
          rules?: Json
          updated_at?: string
          version: number
          weights?: Json
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          campus_lat?: number | null
          campus_lng?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          is_configured?: boolean
          legal_basis?: string | null
          name?: string
          rules?: Json
          updated_at?: string
          version?: number
          weights?: Json
        }
        Relationships: []
      }
      dorm_review_decisions: {
        Row: {
          actor_id: string | null
          agreed_with_ai: boolean | null
          ai_policy_version: number | null
          ai_recommendation: string | null
          ai_score: number | null
          application_id: string
          created_at: string
          human_decision: string
          id: string
          notes: string | null
          override_reason: string | null
        }
        Insert: {
          actor_id?: string | null
          agreed_with_ai?: boolean | null
          ai_policy_version?: number | null
          ai_recommendation?: string | null
          ai_score?: number | null
          application_id: string
          created_at?: string
          human_decision: string
          id?: string
          notes?: string | null
          override_reason?: string | null
        }
        Update: {
          actor_id?: string | null
          agreed_with_ai?: boolean | null
          ai_policy_version?: number | null
          ai_recommendation?: string | null
          ai_score?: number | null
          application_id?: string
          created_at?: string
          human_decision?: string
          id?: string
          notes?: string | null
          override_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dorm_review_decisions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "dorm_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      dorm_rooms: {
        Row: {
          capacity: number
          created_at: string
          dormitory_id: string
          floor: number | null
          gender: string
          id: string
          notes: string | null
          room_number: string
          updated_at: string
        }
        Insert: {
          capacity?: number
          created_at?: string
          dormitory_id: string
          floor?: number | null
          gender?: string
          id?: string
          notes?: string | null
          room_number: string
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          dormitory_id?: string
          floor?: number | null
          gender?: string
          id?: string
          notes?: string | null
          room_number?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dorm_rooms_dormitory_id_fkey"
            columns: ["dormitory_id"]
            isOneToOne: false
            referencedRelation: "dormitories"
            referencedColumns: ["id"]
          },
        ]
      }
      dormitories: {
        Row: {
          address: string | null
          code: string | null
          created_at: string
          deleted_at: string | null
          floors: number
          gender: string
          id: string
          is_active: boolean
          manager_id: string | null
          name: string
          phone: string | null
          rooms_2_bed: number
          rooms_4_bed: number
          total_rooms: number
          updated_at: string
        }
        Insert: {
          address?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          floors?: number
          gender?: string
          id?: string
          is_active?: boolean
          manager_id?: string | null
          name: string
          phone?: string | null
          rooms_2_bed?: number
          rooms_4_bed?: number
          total_rooms?: number
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          floors?: number
          gender?: string
          id?: string
          is_active?: boolean
          manager_id?: string | null
          name?: string
          phone?: string | null
          rooms_2_bed?: number
          rooms_4_bed?: number
          total_rooms?: number
          updated_at?: string
        }
        Relationships: []
      }
      exam_proctors: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          created_at: string
          exam_id: string
          id: string
          notes: string | null
          role: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          created_at?: string
          exam_id: string
          id?: string
          notes?: string | null
          role?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          created_at?: string
          exam_id?: string
          id?: string
          notes?: string | null
          role?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_proctors_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_protocols: {
        Row: {
          created_at: string
          exam_id: string
          file_url: string | null
          generated_at: string | null
          generated_by: string | null
          id: string
          notes: string | null
          protocol_number: string | null
          signed_at: string | null
          signed_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          exam_id: string
          file_url?: string | null
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          notes?: string | null
          protocol_number?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          file_url?: string | null
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          notes?: string | null
          protocol_number?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_protocols_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: true
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_results: {
        Row: {
          absent_reason: string | null
          created_at: string
          exam_id: string
          id: string
          is_absent: boolean
          is_locked: boolean
          locked_at: string | null
          locked_by: string | null
          notes: string | null
          recorded_by: string | null
          score: number | null
          student_id: string
          updated_at: string
        }
        Insert: {
          absent_reason?: string | null
          created_at?: string
          exam_id: string
          id?: string
          is_absent?: boolean
          is_locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          notes?: string | null
          recorded_by?: string | null
          score?: number | null
          student_id: string
          updated_at?: string
        }
        Update: {
          absent_reason?: string | null
          created_at?: string
          exam_id?: string
          id?: string
          is_absent?: boolean
          is_locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          notes?: string | null
          recorded_by?: string | null
          score?: number | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_results_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          classroom_id: string | null
          created_at: string
          duration_minutes: number
          exam_date: string
          examiner_id: string
          group_id: string
          id: string
          is_published: boolean
          notes: string | null
          semester_id: string
          session: Database["public"]["Enums"]["exam_session"]
          status: Database["public"]["Enums"]["exam_status"]
          subject_id: string
          updated_at: string
        }
        Insert: {
          classroom_id?: string | null
          created_at?: string
          duration_minutes?: number
          exam_date: string
          examiner_id: string
          group_id: string
          id?: string
          is_published?: boolean
          notes?: string | null
          semester_id: string
          session?: Database["public"]["Enums"]["exam_session"]
          status?: Database["public"]["Enums"]["exam_status"]
          subject_id: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string | null
          created_at?: string
          duration_minutes?: number
          exam_date?: string
          examiner_id?: string
          group_id?: string
          id?: string
          is_published?: boolean
          notes?: string | null
          semester_id?: string
          session?: Database["public"]["Enums"]["exam_session"]
          status?: Database["public"]["Enums"]["exam_status"]
          subject_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      faculties: {
        Row: {
          code: string
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          name_ru: string
          name_tg: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          name_ru: string
          name_tg: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          name_ru?: string
          name_tg?: string
          updated_at?: string
        }
        Relationships: []
      }
      final_results: {
        Row: {
          computed_at: string
          created_at: string
          exam_score: number | null
          final_score: number | null
          id: string
          is_passed: boolean | null
          letter_grade: string | null
          numeric_grade: number | null
          r1_score: number | null
          r2_score: number | null
          recalculated_at: string | null
          recalculated_by: string | null
          recalculated_count: number
          semester_id: string
          student_id: string
          subject_id: string
          updated_at: string
          verbal_label: string | null
        }
        Insert: {
          computed_at?: string
          created_at?: string
          exam_score?: number | null
          final_score?: number | null
          id?: string
          is_passed?: boolean | null
          letter_grade?: string | null
          numeric_grade?: number | null
          r1_score?: number | null
          r2_score?: number | null
          recalculated_at?: string | null
          recalculated_by?: string | null
          recalculated_count?: number
          semester_id: string
          student_id: string
          subject_id: string
          updated_at?: string
          verbal_label?: string | null
        }
        Update: {
          computed_at?: string
          created_at?: string
          exam_score?: number | null
          final_score?: number | null
          id?: string
          is_passed?: boolean | null
          letter_grade?: string | null
          numeric_grade?: number | null
          r1_score?: number | null
          r2_score?: number | null
          recalculated_at?: string | null
          recalculated_by?: string | null
          recalculated_count?: number
          semester_id?: string
          student_id?: string
          subject_id?: string
          updated_at?: string
          verbal_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "final_results_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "final_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "final_results_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      governance_requests: {
        Row: {
          created_at: string
          description: string | null
          id: string
          request_type: string
          requested_by: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          target_department_id: string | null
          target_faculty_id: string | null
          target_role: Database["public"]["Enums"]["app_role"] | null
          target_user_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          request_type: string
          requested_by: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_department_id?: string | null
          target_faculty_id?: string | null
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_user_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          request_type?: string
          requested_by?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          target_department_id?: string | null
          target_faculty_id?: string | null
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_user_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "governance_requests_target_department_id_fkey"
            columns: ["target_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "governance_requests_target_faculty_id_fkey"
            columns: ["target_faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      group_schedule_configs: {
        Row: {
          break_duration_minutes: number
          created_at: string
          created_by: string | null
          curriculum_plan_id: string | null
          curriculum_semester_number: number | null
          group_id: string
          id: string
          lesson_duration_minutes: number
          max_days: number
          notes: string | null
          selected_weekdays: Database["public"]["Enums"]["weekday"][]
          semester_id: string
          shift: Database["public"]["Enums"]["study_shift"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          break_duration_minutes?: number
          created_at?: string
          created_by?: string | null
          curriculum_plan_id?: string | null
          curriculum_semester_number?: number | null
          group_id: string
          id?: string
          lesson_duration_minutes?: number
          max_days?: number
          notes?: string | null
          selected_weekdays?: Database["public"]["Enums"]["weekday"][]
          semester_id: string
          shift: Database["public"]["Enums"]["study_shift"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          break_duration_minutes?: number
          created_at?: string
          created_by?: string | null
          curriculum_plan_id?: string | null
          curriculum_semester_number?: number | null
          group_id?: string
          id?: string
          lesson_duration_minutes?: number
          max_days?: number
          notes?: string | null
          selected_weekdays?: Database["public"]["Enums"]["weekday"][]
          semester_id?: string
          shift?: Database["public"]["Enums"]["study_shift"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_schedule_configs_curriculum_plan_id_fkey"
            columns: ["curriculum_plan_id"]
            isOneToOne: false
            referencedRelation: "curriculum_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_schedule_configs_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_schedule_configs_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          code: string
          course: number
          created_at: string
          curator_id: string | null
          deleted_at: string | null
          enrollment_year: number | null
          faculty_id: string
          id: string
          is_active: boolean
          name: string
          shift: Database["public"]["Enums"]["study_shift"]
          updated_at: string
        }
        Insert: {
          code: string
          course: number
          created_at?: string
          curator_id?: string | null
          deleted_at?: string | null
          enrollment_year?: number | null
          faculty_id: string
          id?: string
          is_active?: boolean
          name: string
          shift?: Database["public"]["Enums"]["study_shift"]
          updated_at?: string
        }
        Update: {
          code?: string
          course?: number
          created_at?: string
          curator_id?: string | null
          deleted_at?: string | null
          enrollment_year?: number | null
          faculty_id?: string
          id?: string
          is_active?: boolean
          name?: string
          shift?: Database["public"]["Enums"]["study_shift"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_assignments: {
        Row: {
          created_at: string
          description: string | null
          due_date: string
          file_url: string | null
          group_id: string
          id: string
          lesson_instance_id: string | null
          max_score: number
          semester_id: string
          status: Database["public"]["Enums"]["homework_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          due_date: string
          file_url?: string | null
          group_id: string
          id?: string
          lesson_instance_id?: string | null
          max_score?: number
          semester_id: string
          status?: Database["public"]["Enums"]["homework_status"]
          subject_id: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_date?: string
          file_url?: string | null
          group_id?: string
          id?: string
          lesson_instance_id?: string | null
          max_score?: number
          semester_id?: string
          status?: Database["public"]["Enums"]["homework_status"]
          subject_id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_assignments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_lesson_instance_id_fkey"
            columns: ["lesson_instance_id"]
            isOneToOne: false
            referencedRelation: "lesson_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_submissions: {
        Row: {
          assignment_id: string | null
          created_at: string
          feedback: string | null
          file_url: string | null
          graded_at: string | null
          graded_by: string | null
          homework_id: string
          id: string
          score: number | null
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string
          text_answer: string | null
          updated_at: string
        }
        Insert: {
          assignment_id?: string | null
          created_at?: string
          feedback?: string | null
          file_url?: string | null
          graded_at?: string | null
          graded_by?: string | null
          homework_id: string
          id?: string
          score?: number | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string
          text_answer?: string | null
          updated_at?: string
        }
        Update: {
          assignment_id?: string | null
          created_at?: string
          feedback?: string | null
          file_url?: string | null
          graded_at?: string | null
          graded_by?: string | null
          homework_id?: string
          id?: string
          score?: number | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string
          text_answer?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_submissions_homework_id_fkey"
            columns: ["homework_id"]
            isOneToOne: false
            referencedRelation: "homework_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      language_settings: {
        Row: {
          auto_detect_language: boolean | null
          created_at: string | null
          id: string
          preferred_language: Database["public"]["Enums"]["chat_language"]
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          auto_detect_language?: boolean | null
          created_at?: string | null
          id?: string
          preferred_language?: Database["public"]["Enums"]["chat_language"]
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          auto_detect_language?: boolean | null
          created_at?: string | null
          id?: string
          preferred_language?: Database["public"]["Enums"]["chat_language"]
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "language_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          amount: number
          contract_id: string
          created_at: string
          created_by: string | null
          currency: string
          description: string | null
          id: string
          reference_number: string | null
          type: string
        }
        Insert: {
          amount: number
          contract_id: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          id?: string
          reference_number?: string | null
          type: string
        }
        Update: {
          amount?: number
          contract_id?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string | null
          id?: string
          reference_number?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "student_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_instances: {
        Row: {
          cancelled_reason: string | null
          created_at: string
          id: string
          is_held: boolean
          lesson_date: string
          schedule_lesson_id: string
          topic: string | null
          updated_at: string
        }
        Insert: {
          cancelled_reason?: string | null
          created_at?: string
          id?: string
          is_held?: boolean
          lesson_date: string
          schedule_lesson_id: string
          topic?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_reason?: string | null
          created_at?: string
          id?: string
          is_held?: boolean
          lesson_date?: string
          schedule_lesson_id?: string
          topic?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_instances_schedule_lesson_id_fkey"
            columns: ["schedule_lesson_id"]
            isOneToOne: false
            referencedRelation: "schedule_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      library_sources: {
        Row: {
          access_type: string
          books_imported: number
          country: string
          created_at: string
          id: string
          is_active: boolean
          languages: string[]
          last_checked_at: string | null
          name: string
          notes: string | null
          organization: string | null
          subjects: string[]
          url: string
        }
        Insert: {
          access_type?: string
          books_imported?: number
          country?: string
          created_at?: string
          id?: string
          is_active?: boolean
          languages?: string[]
          last_checked_at?: string | null
          name: string
          notes?: string | null
          organization?: string | null
          subjects?: string[]
          url: string
        }
        Update: {
          access_type?: string
          books_imported?: number
          country?: string
          created_at?: string
          id?: string
          is_active?: boolean
          languages?: string[]
          last_checked_at?: string | null
          name?: string
          notes?: string | null
          organization?: string | null
          subjects?: string[]
          url?: string
        }
        Relationships: []
      }
      live_session_answers: {
        Row: {
          answer_payload: Json
          answered_at: string
          id: string
          is_correct: boolean
          participant_id: string
          points_earned: number
          question_id: string
          question_index: number
          response_time_ms: number | null
          session_id: string
        }
        Insert: {
          answer_payload?: Json
          answered_at?: string
          id?: string
          is_correct?: boolean
          participant_id: string
          points_earned?: number
          question_id: string
          question_index: number
          response_time_ms?: number | null
          session_id: string
        }
        Update: {
          answer_payload?: Json
          answered_at?: string
          id?: string
          is_correct?: boolean
          participant_id?: string
          points_earned?: number
          question_id?: string
          question_index?: number
          response_time_ms?: number | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_session_answers_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "live_session_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_set_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_session_participants: {
        Row: {
          correct_count: number
          display_name: string
          id: string
          joined_at: string
          kicked: boolean
          score: number
          session_id: string
          student_id: string
        }
        Insert: {
          correct_count?: number
          display_name: string
          id?: string
          joined_at?: string
          kicked?: boolean
          score?: number
          session_id: string
          student_id: string
        }
        Update: {
          correct_count?: number
          display_name?: string
          id?: string
          joined_at?: string
          kicked?: boolean
          score?: number
          session_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_session_participants_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      live_sessions: {
        Row: {
          created_at: string
          current_question_index: number
          current_question_started_at: string | null
          finished_at: string | null
          id: string
          quiz_set_id: string
          session_code: string
          status: Database["public"]["Enums"]["live_session_status"]
          teacher_id: string
          time_per_question_sec: number
          total_questions: number
        }
        Insert: {
          created_at?: string
          current_question_index?: number
          current_question_started_at?: string | null
          finished_at?: string | null
          id?: string
          quiz_set_id: string
          session_code: string
          status?: Database["public"]["Enums"]["live_session_status"]
          teacher_id: string
          time_per_question_sec?: number
          total_questions?: number
        }
        Update: {
          created_at?: string
          current_question_index?: number
          current_question_started_at?: string | null
          finished_at?: string | null
          id?: string
          quiz_set_id?: string
          session_code?: string
          status?: Database["public"]["Enums"]["live_session_status"]
          teacher_id?: string
          time_per_question_sec?: number
          total_questions?: number
        }
        Relationships: [
          {
            foreignKeyName: "live_sessions_quiz_set_id_fkey"
            columns: ["quiz_set_id"]
            isOneToOne: false
            referencedRelation: "quiz_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      login_history: {
        Row: {
          actor_email: string | null
          city: string | null
          country: string | null
          created_at: string
          id: string
          ip_address: string | null
          status: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          actor_email?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          actor_email?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      nb_records: {
        Row: {
          absence_count: number
          attendance_pct: number | null
          created_at: string
          id: string
          is_nb: boolean
          nb_declared_at: string | null
          nb_declared_by: string | null
          semester_id: string
          student_id: string
          subject_id: string
          total_lessons: number
          updated_at: string
        }
        Insert: {
          absence_count?: number
          attendance_pct?: number | null
          created_at?: string
          id?: string
          is_nb?: boolean
          nb_declared_at?: string | null
          nb_declared_by?: string | null
          semester_id: string
          student_id: string
          subject_id: string
          total_lessons?: number
          updated_at?: string
        }
        Update: {
          absence_count?: number
          attendance_pct?: number | null
          created_at?: string
          id?: string
          is_nb?: boolean
          nb_declared_at?: string | null
          nb_declared_by?: string | null
          semester_id?: string
          student_id?: string
          subject_id?: string
          total_lessons?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nb_records_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nb_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nb_records_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          title: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      parent_profiles: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          notes: string | null
          phone_alt: string | null
          relation: string
          updated_at: string
          user_id: string
          workplace: string | null
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          phone_alt?: string | null
          relation?: string
          updated_at?: string
          user_id: string
          workplace?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          notes?: string | null
          phone_alt?: string | null
          relation?: string
          updated_at?: string
          user_id?: string
          workplace?: string | null
        }
        Relationships: []
      }
      parent_students: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          parent_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          parent_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          parent_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_students_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parent_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_entries: {
        Row: {
          approved_by: string | null
          base_salary: number
          bonuses: number
          created_at: string
          currency: string
          deductions: number
          id: string
          net_amount: number
          paid_at: string | null
          period_month: number
          period_year: number
          staff_user_id: string
          status: string
          updated_at: string
        }
        Insert: {
          approved_by?: string | null
          base_salary?: number
          bonuses?: number
          created_at?: string
          currency?: string
          deductions?: number
          id?: string
          net_amount?: number
          paid_at?: string | null
          period_month: number
          period_year: number
          staff_user_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          base_salary?: number
          bonuses?: number
          created_at?: string
          currency?: string
          deductions?: number
          id?: string
          net_amount?: number
          paid_at?: string | null
          period_month?: number
          period_year?: number
          staff_user_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      person_documents: {
        Row: {
          created_at: string
          file_size: number | null
          file_type: string | null
          file_url: string
          id: string
          title: string
          uploaded_by: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          file_size?: number | null
          file_type?: string | null
          file_url: string
          id?: string
          title: string
          uploaded_by?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string
          id?: string
          title?: string
          uploaded_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          email: string | null
          first_name: string | null
          id: string
          last_login_at: string | null
          last_name: string | null
          locale: string
          middle_name: string | null
          must_change_password: boolean
          phone: string | null
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          last_login_at?: string | null
          last_name?: string | null
          locale?: string
          middle_name?: string | null
          must_change_password?: boolean
          phone?: string | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          last_login_at?: string | null
          last_name?: string | null
          locale?: string
          middle_name?: string | null
          must_change_password?: boolean
          phone?: string | null
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz_attempt_answers: {
        Row: {
          ai_feedback: string | null
          answer_payload: Json
          attempt_id: string
          awarded_points: number | null
          created_at: string
          graded_at: string | null
          id: string
          is_correct: boolean | null
          question_id: string
          updated_at: string
        }
        Insert: {
          ai_feedback?: string | null
          answer_payload?: Json
          attempt_id: string
          awarded_points?: number | null
          created_at?: string
          graded_at?: string | null
          id?: string
          is_correct?: boolean | null
          question_id: string
          updated_at?: string
        }
        Update: {
          ai_feedback?: string | null
          answer_payload?: Json
          attempt_id?: string
          awarded_points?: number | null
          created_at?: string
          graded_at?: string | null
          id?: string
          is_correct?: boolean | null
          question_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempt_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "quiz_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempt_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_set_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          ai_grading_meta: Json | null
          attempt_number: number
          created_at: string
          graded_at: string | null
          id: string
          is_passed: boolean | null
          max_score: number | null
          percent: number | null
          quiz_set_id: string
          score: number | null
          started_at: string
          status: Database["public"]["Enums"]["quiz_attempt_status"]
          student_id: string
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          ai_grading_meta?: Json | null
          attempt_number?: number
          created_at?: string
          graded_at?: string | null
          id?: string
          is_passed?: boolean | null
          max_score?: number | null
          percent?: number | null
          quiz_set_id: string
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          student_id: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          ai_grading_meta?: Json | null
          attempt_number?: number
          created_at?: string
          graded_at?: string | null
          id?: string
          is_passed?: boolean | null
          max_score?: number | null
          percent?: number | null
          quiz_set_id?: string
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["quiz_attempt_status"]
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_set_id_fkey"
            columns: ["quiz_set_id"]
            isOneToOne: false
            referencedRelation: "quiz_sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_set_questions: {
        Row: {
          created_at: string
          difficulty: Database["public"]["Enums"]["quiz_difficulty"] | null
          explanation: string | null
          id: string
          payload: Json
          points: number
          position: number
          question_text: string
          question_type: Database["public"]["Enums"]["quiz_question_type"]
          quiz_set_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"] | null
          explanation?: string | null
          id?: string
          payload?: Json
          points?: number
          position?: number
          question_text: string
          question_type: Database["public"]["Enums"]["quiz_question_type"]
          quiz_set_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"] | null
          explanation?: string | null
          id?: string
          payload?: Json
          points?: number
          position?: number
          question_text?: string
          question_type?: Database["public"]["Enums"]["quiz_question_type"]
          quiz_set_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_set_questions_quiz_set_id_fkey"
            columns: ["quiz_set_id"]
            isOneToOne: false
            referencedRelation: "quiz_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_sets: {
        Row: {
          ai_generation_meta: Json | null
          ai_model: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          description: string | null
          difficulty: Database["public"]["Enums"]["quiz_difficulty"]
          ends_at: string | null
          group_id: string | null
          id: string
          language: Database["public"]["Enums"]["quiz_language"]
          max_attempts: number
          passing_score: number
          pdf_filename: string | null
          pdf_path: string | null
          published_at: string | null
          question_types: Database["public"]["Enums"]["quiz_question_type"][]
          semester_id: string | null
          show_results_immediately: boolean
          shuffle_options: boolean
          shuffle_questions: boolean
          source_text_excerpt: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["quiz_set_status"]
          subject_id: string | null
          time_limit_min: number
          title: string
          total_questions: number
          updated_at: string
        }
        Insert: {
          ai_generation_meta?: Json | null
          ai_model?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          description?: string | null
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          ends_at?: string | null
          group_id?: string | null
          id?: string
          language?: Database["public"]["Enums"]["quiz_language"]
          max_attempts?: number
          passing_score?: number
          pdf_filename?: string | null
          pdf_path?: string | null
          published_at?: string | null
          question_types?: Database["public"]["Enums"]["quiz_question_type"][]
          semester_id?: string | null
          show_results_immediately?: boolean
          shuffle_options?: boolean
          shuffle_questions?: boolean
          source_text_excerpt?: string | null
          starts_at?: string | null
          status?: Database["public"]["Enums"]["quiz_set_status"]
          subject_id?: string | null
          time_limit_min?: number
          title: string
          total_questions?: number
          updated_at?: string
        }
        Update: {
          ai_generation_meta?: Json | null
          ai_model?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          description?: string | null
          difficulty?: Database["public"]["Enums"]["quiz_difficulty"]
          ends_at?: string | null
          group_id?: string | null
          id?: string
          language?: Database["public"]["Enums"]["quiz_language"]
          max_attempts?: number
          passing_score?: number
          pdf_filename?: string | null
          pdf_path?: string | null
          published_at?: string | null
          question_types?: Database["public"]["Enums"]["quiz_question_type"][]
          semester_id?: string | null
          show_results_immediately?: boolean
          shuffle_options?: boolean
          shuffle_questions?: boolean
          source_text_excerpt?: string | null
          starts_at?: string | null
          status?: Database["public"]["Enums"]["quiz_set_status"]
          subject_id?: string | null
          time_limit_min?: number
          title?: string
          total_questions?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_sets_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_sets_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_sets_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      rating_periods: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          closed_at: string | null
          closed_by: string | null
          created_at: string
          end_date: string
          id: string
          kind: Database["public"]["Enums"]["rating_kind"]
          notes: string | null
          semester_id: string
          start_date: string
          status: Database["public"]["Enums"]["rating_period_status"]
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          end_date: string
          id?: string
          kind: Database["public"]["Enums"]["rating_kind"]
          notes?: string | null
          semester_id: string
          start_date: string
          status?: Database["public"]["Enums"]["rating_period_status"]
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          end_date?: string
          id?: string
          kind?: Database["public"]["Enums"]["rating_kind"]
          notes?: string | null
          semester_id?: string
          start_date?: string
          status?: Database["public"]["Enums"]["rating_period_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rating_periods_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      ratings: {
        Row: {
          created_at: string
          group_id: string
          id: string
          is_locked: boolean
          kind: Database["public"]["Enums"]["rating_kind"]
          locked_at: string | null
          locked_by: string | null
          notes: string | null
          rating_period_id: string | null
          score: number
          semester_id: string
          student_id: string
          subject_id: string
          teacher_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          is_locked?: boolean
          kind: Database["public"]["Enums"]["rating_kind"]
          locked_at?: string | null
          locked_by?: string | null
          notes?: string | null
          rating_period_id?: string | null
          score: number
          semester_id: string
          student_id: string
          subject_id: string
          teacher_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          is_locked?: boolean
          kind?: Database["public"]["Enums"]["rating_kind"]
          locked_at?: string | null
          locked_by?: string | null
          notes?: string | null
          rating_period_id?: string | null
          score?: number
          semester_id?: string
          student_id?: string
          subject_id?: string
          teacher_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratings_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_rating_period_id_fkey"
            columns: ["rating_period_id"]
            isOneToOne: false
            referencedRelation: "rating_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_alerts: {
        Row: {
          created_at: string
          id: string
          is_resolved: boolean
          reason: string
          resolved_at: string | null
          resolved_by: string | null
          risk_level: Database["public"]["Enums"]["risk_level"]
          semester_id: string
          student_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_resolved?: boolean
          reason: string
          resolved_at?: string | null
          resolved_by?: string | null
          risk_level: Database["public"]["Enums"]["risk_level"]
          semester_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_resolved?: boolean
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          risk_level?: Database["public"]["Enums"]["risk_level"]
          semester_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_alerts_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_scores: {
        Row: {
          attendance_score: number
          composite_score: number
          computed_at: string
          created_at: string
          exam_score_val: number
          id: string
          rating_score: number
          risk_level: Database["public"]["Enums"]["risk_level"]
          semester_id: string
          student_id: string
          updated_at: string
        }
        Insert: {
          attendance_score?: number
          composite_score?: number
          computed_at?: string
          created_at?: string
          exam_score_val?: number
          id?: string
          rating_score?: number
          risk_level?: Database["public"]["Enums"]["risk_level"]
          semester_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          attendance_score?: number
          composite_score?: number
          computed_at?: string
          created_at?: string
          exam_score_val?: number
          id?: string
          rating_score?: number
          risk_level?: Database["public"]["Enums"]["risk_level"]
          semester_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_scores_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      role_changes: {
        Row: {
          action: string
          changed_user_email: string | null
          changed_user_id: string | null
          created_at: string
          id: string
          new_role: string | null
          old_role: string | null
          performed_by_email: string | null
          performed_by_id: string | null
          reason: string | null
        }
        Insert: {
          action?: string
          changed_user_email?: string | null
          changed_user_id?: string | null
          created_at?: string
          id?: string
          new_role?: string | null
          old_role?: string | null
          performed_by_email?: string | null
          performed_by_id?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          changed_user_email?: string | null
          changed_user_id?: string | null
          created_at?: string
          id?: string
          new_role?: string | null
          old_role?: string | null
          performed_by_email?: string | null
          performed_by_id?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          granted: boolean
          permission: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          granted?: boolean
          permission: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          granted?: boolean
          permission?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      schedule_change_requests: {
        Row: {
          created_at: string
          id: string
          reason: string
          request_type: string
          requested_by: string
          requested_classroom_id: string | null
          requested_time_slot_id: string | null
          requested_weekday: Database["public"]["Enums"]["weekday"] | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          schedule_lesson_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          reason: string
          request_type: string
          requested_by: string
          requested_classroom_id?: string | null
          requested_time_slot_id?: string | null
          requested_weekday?: Database["public"]["Enums"]["weekday"] | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          schedule_lesson_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          request_type?: string
          requested_by?: string
          requested_classroom_id?: string | null
          requested_time_slot_id?: string | null
          requested_weekday?: Database["public"]["Enums"]["weekday"] | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          schedule_lesson_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_change_requests_requested_classroom_id_fkey"
            columns: ["requested_classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_change_requests_requested_time_slot_id_fkey"
            columns: ["requested_time_slot_id"]
            isOneToOne: false
            referencedRelation: "time_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_change_requests_schedule_lesson_id_fkey"
            columns: ["schedule_lesson_id"]
            isOneToOne: false
            referencedRelation: "schedule_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_lessons: {
        Row: {
          classroom_id: string | null
          created_at: string
          group_id: string
          id: string
          lesson_kind: string
          notes: string | null
          semester_id: string
          subgroup: number | null
          subject_id: string
          teacher_id: string
          time_slot_id: string
          updated_at: string
          week_type: Database["public"]["Enums"]["week_type"]
          weekday: Database["public"]["Enums"]["weekday"]
        }
        Insert: {
          classroom_id?: string | null
          created_at?: string
          group_id: string
          id?: string
          lesson_kind?: string
          notes?: string | null
          semester_id: string
          subgroup?: number | null
          subject_id: string
          teacher_id: string
          time_slot_id: string
          updated_at?: string
          week_type?: Database["public"]["Enums"]["week_type"]
          weekday: Database["public"]["Enums"]["weekday"]
        }
        Update: {
          classroom_id?: string | null
          created_at?: string
          group_id?: string
          id?: string
          lesson_kind?: string
          notes?: string | null
          semester_id?: string
          subgroup?: number | null
          subject_id?: string
          teacher_id?: string
          time_slot_id?: string
          updated_at?: string
          week_type?: Database["public"]["Enums"]["week_type"]
          weekday?: Database["public"]["Enums"]["weekday"]
        }
        Relationships: [
          {
            foreignKeyName: "schedule_lessons_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_lessons_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_lessons_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_lessons_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_lessons_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "schedule_lessons_time_slot_id_fkey"
            columns: ["time_slot_id"]
            isOneToOne: false
            referencedRelation: "time_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_optimizer_runs: {
        Row: {
          created_at: string
          created_by: string | null
          duration_ms: number
          engine: string
          faculty_id: string
          final_cost: number
          hard_violations_at_finish: number
          id: string
          initial_cost: number
          iterations_run: number
          move_log: Json
          rules_snapshot: Json
          schedule_version_id: string | null
          seed: number
          semester_id: string
          solver_status: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          duration_ms: number
          engine?: string
          faculty_id: string
          final_cost: number
          hard_violations_at_finish: number
          id?: string
          initial_cost: number
          iterations_run: number
          move_log?: Json
          rules_snapshot: Json
          schedule_version_id?: string | null
          seed: number
          semester_id: string
          solver_status?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          duration_ms?: number
          engine?: string
          faculty_id?: string
          final_cost?: number
          hard_violations_at_finish?: number
          id?: string
          initial_cost?: number
          iterations_run?: number
          move_log?: Json
          rules_snapshot?: Json
          schedule_version_id?: string | null
          seed?: number
          semester_id?: string
          solver_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_optimizer_runs_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_optimizer_runs_schedule_version_id_fkey"
            columns: ["schedule_version_id"]
            isOneToOne: false
            referencedRelation: "schedule_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_optimizer_runs_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          base_fingerprint: string | null
          config_id: string | null
          created_at: string
          generated_by: string | null
          group_id: string
          id: string
          is_active: boolean
          notes: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejection_reason: string | null
          save_mode: string
          selected_weekdays: Database["public"]["Enums"]["weekday"][]
          semester_id: string
          shift: Database["public"]["Enums"]["study_shift"] | null
          snapshot: Json
          status: Database["public"]["Enums"]["schedule_version_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          version_no: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          base_fingerprint?: string | null
          config_id?: string | null
          created_at?: string
          generated_by?: string | null
          group_id: string
          id?: string
          is_active?: boolean
          notes?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          save_mode?: string
          selected_weekdays?: Database["public"]["Enums"]["weekday"][]
          semester_id: string
          shift?: Database["public"]["Enums"]["study_shift"] | null
          snapshot?: Json
          status?: Database["public"]["Enums"]["schedule_version_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          version_no: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          base_fingerprint?: string | null
          config_id?: string | null
          created_at?: string
          generated_by?: string | null
          group_id?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          save_mode?: string
          selected_weekdays?: Database["public"]["Enums"]["weekday"][]
          semester_id?: string
          shift?: Database["public"]["Enums"]["study_shift"] | null
          snapshot?: Json
          status?: Database["public"]["Enums"]["schedule_version_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedule_versions_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "group_schedule_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_versions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_versions_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduling_rules: {
        Row: {
          created_at: string
          created_by: string | null
          day_balance_weight: number
          exact_room_match_bonus: number
          faculty_id: string | null
          gap_penalty_weight: number
          id: string
          max_group_daily: number
          max_teacher_daily: number
          morning_preference_weight: number
          optimizer_cooling_rate: number
          optimizer_initial_temp_factor: number
          optimizer_max_iterations: number
          optimizer_time_budget_ms: number
          shift1_slot_ids: string[]
          shift2_slot_ids: string[]
          subject_spread_penalty: number
          teacher_overload_penalty: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          day_balance_weight?: number
          exact_room_match_bonus?: number
          faculty_id?: string | null
          gap_penalty_weight?: number
          id?: string
          max_group_daily?: number
          max_teacher_daily?: number
          morning_preference_weight?: number
          optimizer_cooling_rate?: number
          optimizer_initial_temp_factor?: number
          optimizer_max_iterations?: number
          optimizer_time_budget_ms?: number
          shift1_slot_ids?: string[]
          shift2_slot_ids?: string[]
          subject_spread_penalty?: number
          teacher_overload_penalty?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_balance_weight?: number
          exact_room_match_bonus?: number
          faculty_id?: string | null
          gap_penalty_weight?: number
          id?: string
          max_group_daily?: number
          max_teacher_daily?: number
          morning_preference_weight?: number
          optimizer_cooling_rate?: number
          optimizer_initial_temp_factor?: number
          optimizer_max_iterations?: number
          optimizer_time_budget_ms?: number
          shift1_slot_ids?: string[]
          shift2_slot_ids?: string[]
          subject_spread_penalty?: number
          teacher_overload_penalty?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduling_rules_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarships: {
        Row: {
          academic_year_id: string | null
          amount: number
          created_at: string
          currency: string
          end_date: string | null
          granted_by: string | null
          id: string
          reason: string | null
          start_date: string | null
          status: string
          student_id: string
          type: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          amount?: number
          created_at?: string
          currency?: string
          end_date?: string | null
          granted_by?: string | null
          id?: string
          reason?: string | null
          start_date?: string | null
          status?: string
          student_id: string
          type?: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          amount?: number
          created_at?: string
          currency?: string
          end_date?: string | null
          granted_by?: string | null
          id?: string
          reason?: string | null
          start_date?: string | null
          status?: string
          student_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "scholarships_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scholarships_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      security_events: {
        Row: {
          actor_email: string | null
          created_at: string
          description: string
          details: Json | null
          id: string
          ip_address: string | null
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          type: string
        }
        Insert: {
          actor_email?: string | null
          created_at?: string
          description: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          type: string
        }
        Update: {
          actor_email?: string | null
          created_at?: string
          description?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          type?: string
        }
        Relationships: []
      }
      semesters: {
        Row: {
          academic_year_id: string
          created_at: string
          end_date: string
          exam_end: string | null
          exam_start: string | null
          id: string
          is_current: boolean
          r1_end: string | null
          r1_start: string | null
          r2_end: string | null
          r2_start: string | null
          start_date: string
          type: Database["public"]["Enums"]["semester_type"]
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          end_date: string
          exam_end?: string | null
          exam_start?: string | null
          id?: string
          is_current?: boolean
          r1_end?: string | null
          r1_start?: string | null
          r2_end?: string | null
          r2_start?: string | null
          start_date: string
          type: Database["public"]["Enums"]["semester_type"]
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          end_date?: string
          exam_end?: string | null
          exam_start?: string | null
          id?: string
          is_current?: boolean
          r1_end?: string | null
          r1_start?: string | null
          r2_end?: string | null
          r2_start?: string | null
          start_date?: string
          type?: Database["public"]["Enums"]["semester_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "semesters_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
        ]
      }
      strategic_targets: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by: string | null
          department_id: string | null
          faculty_id: string | null
          id: string
          metric_key: string
          notes: string | null
          scope_type: string
          target_value: number
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          faculty_id?: string | null
          id?: string
          metric_key: string
          notes?: string | null
          scope_type?: string
          target_value: number
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          faculty_id?: string | null
          id?: string
          metric_key?: string
          notes?: string | null
          scope_type?: string
          target_value?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategic_targets_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_targets_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "strategic_targets_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      student_contracts: {
        Row: {
          academic_year_id: string
          amount: number | null
          balance_amount: number
          contract_date: string | null
          contract_number: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          file_url: string | null
          id: string
          notes: string | null
          paid_amount: number
          status: Database["public"]["Enums"]["contract_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          amount?: number | null
          balance_amount?: number
          contract_date?: string | null
          contract_number?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          file_url?: string | null
          id?: string
          notes?: string | null
          paid_amount?: number
          status?: Database["public"]["Enums"]["contract_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          amount?: number | null
          balance_amount?: number
          contract_date?: string | null
          contract_number?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          file_url?: string | null
          id?: string
          notes?: string | null
          paid_amount?: number
          status?: Database["public"]["Enums"]["contract_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_contracts_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_contracts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_documents: {
        Row: {
          doc_type: Database["public"]["Enums"]["student_document_type"]
          file_path: string
          id: string
          intake_request_id: string | null
          mime_type: string | null
          notes: string | null
          original_filename: string | null
          status: Database["public"]["Enums"]["document_verification_status"]
          student_id: string | null
          uploaded_at: string
          uploaded_by: string | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          doc_type: Database["public"]["Enums"]["student_document_type"]
          file_path: string
          id?: string
          intake_request_id?: string | null
          mime_type?: string | null
          notes?: string | null
          original_filename?: string | null
          status?: Database["public"]["Enums"]["document_verification_status"]
          student_id?: string | null
          uploaded_at?: string
          uploaded_by?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          doc_type?: Database["public"]["Enums"]["student_document_type"]
          file_path?: string
          id?: string
          intake_request_id?: string | null
          mime_type?: string | null
          notes?: string | null
          original_filename?: string | null
          status?: Database["public"]["Enums"]["document_verification_status"]
          student_id?: string | null
          uploaded_at?: string
          uploaded_by?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_documents_intake_request_id_fkey"
            columns: ["intake_request_id"]
            isOneToOne: false
            referencedRelation: "student_intake_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_documents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_family_info: {
        Row: {
          birth_order: number | null
          created_at: string
          family_size: number | null
          family_status: string | null
          father_full_name: string | null
          father_occupation: string | null
          father_phone: string | null
          father_status:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          father_workplace: string | null
          id: string
          mother_full_name: string | null
          mother_occupation: string | null
          mother_phone: string | null
          mother_status:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          mother_workplace: string | null
          student_id: string
          updated_at: string
        }
        Insert: {
          birth_order?: number | null
          created_at?: string
          family_size?: number | null
          family_status?: string | null
          father_full_name?: string | null
          father_occupation?: string | null
          father_phone?: string | null
          father_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          father_workplace?: string | null
          id?: string
          mother_full_name?: string | null
          mother_occupation?: string | null
          mother_phone?: string | null
          mother_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          mother_workplace?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          birth_order?: number | null
          created_at?: string
          family_size?: number | null
          family_status?: string | null
          father_full_name?: string | null
          father_occupation?: string | null
          father_phone?: string | null
          father_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          father_workplace?: string | null
          id?: string
          mother_full_name?: string | null
          mother_occupation?: string | null
          mother_phone?: string | null
          mother_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          mother_workplace?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_family_info_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_intake_requests: {
        Row: {
          address: string | null
          admission_year: number
          birth_date: string | null
          birth_order: number | null
          certificate_number: string | null
          citizenship: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          confirmed_student_id: string | null
          course: number
          created_at: string
          created_by: string | null
          department_id: string | null
          education_level: Database["public"]["Enums"]["education_level"]
          email: string | null
          expires_at: string
          faculty_id: string
          family_size: number | null
          family_status: string | null
          father_full_name: string | null
          father_occupation: string | null
          father_phone: string | null
          father_status:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          father_workplace: string | null
          first_name: string | null
          funding_type: Database["public"]["Enums"]["funding_type"]
          gender: string | null
          graduation_year: number | null
          group_id: string
          id: string
          last_name: string | null
          middle_name: string | null
          mother_full_name: string | null
          mother_occupation: string | null
          mother_phone: string | null
          mother_status:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          mother_workplace: string | null
          passport_number: string | null
          phone: string | null
          pin: string | null
          previous_education_level: string | null
          previous_graduation_year: number | null
          previous_institution_name: string | null
          previous_institution_type:
            | Database["public"]["Enums"]["prior_institution_type"]
            | null
          residence_city_village: string | null
          residence_country: string | null
          residence_district: string | null
          residence_region: string | null
          social_category: Database["public"]["Enums"]["social_category"] | null
          specialty: string | null
          status: Database["public"]["Enums"]["student_intake_status"]
          student_id_number: string
          study_form: Database["public"]["Enums"]["study_form"]
          submitted_at: string | null
          token: string
        }
        Insert: {
          address?: string | null
          admission_year: number
          birth_date?: string | null
          birth_order?: number | null
          certificate_number?: string | null
          citizenship?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          confirmed_student_id?: string | null
          course: number
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          education_level?: Database["public"]["Enums"]["education_level"]
          email?: string | null
          expires_at?: string
          faculty_id: string
          family_size?: number | null
          family_status?: string | null
          father_full_name?: string | null
          father_occupation?: string | null
          father_phone?: string | null
          father_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          father_workplace?: string | null
          first_name?: string | null
          funding_type?: Database["public"]["Enums"]["funding_type"]
          gender?: string | null
          graduation_year?: number | null
          group_id: string
          id?: string
          last_name?: string | null
          middle_name?: string | null
          mother_full_name?: string | null
          mother_occupation?: string | null
          mother_phone?: string | null
          mother_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          mother_workplace?: string | null
          passport_number?: string | null
          phone?: string | null
          pin?: string | null
          previous_education_level?: string | null
          previous_graduation_year?: number | null
          previous_institution_name?: string | null
          previous_institution_type?:
            | Database["public"]["Enums"]["prior_institution_type"]
            | null
          residence_city_village?: string | null
          residence_country?: string | null
          residence_district?: string | null
          residence_region?: string | null
          social_category?:
            | Database["public"]["Enums"]["social_category"]
            | null
          specialty?: string | null
          status?: Database["public"]["Enums"]["student_intake_status"]
          student_id_number: string
          study_form?: Database["public"]["Enums"]["study_form"]
          submitted_at?: string | null
          token?: string
        }
        Update: {
          address?: string | null
          admission_year?: number
          birth_date?: string | null
          birth_order?: number | null
          certificate_number?: string | null
          citizenship?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          confirmed_student_id?: string | null
          course?: number
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          education_level?: Database["public"]["Enums"]["education_level"]
          email?: string | null
          expires_at?: string
          faculty_id?: string
          family_size?: number | null
          family_status?: string | null
          father_full_name?: string | null
          father_occupation?: string | null
          father_phone?: string | null
          father_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          father_workplace?: string | null
          first_name?: string | null
          funding_type?: Database["public"]["Enums"]["funding_type"]
          gender?: string | null
          graduation_year?: number | null
          group_id?: string
          id?: string
          last_name?: string | null
          middle_name?: string | null
          mother_full_name?: string | null
          mother_occupation?: string | null
          mother_phone?: string | null
          mother_status?:
            | Database["public"]["Enums"]["person_life_status"]
            | null
          mother_workplace?: string | null
          passport_number?: string | null
          phone?: string | null
          pin?: string | null
          previous_education_level?: string | null
          previous_graduation_year?: number | null
          previous_institution_name?: string | null
          previous_institution_type?:
            | Database["public"]["Enums"]["prior_institution_type"]
            | null
          residence_city_village?: string | null
          residence_country?: string | null
          residence_district?: string | null
          residence_region?: string | null
          social_category?:
            | Database["public"]["Enums"]["social_category"]
            | null
          specialty?: string | null
          status?: Database["public"]["Enums"]["student_intake_status"]
          student_id_number?: string
          study_form?: Database["public"]["Enums"]["study_form"]
          submitted_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_intake_requests_confirmed_student_id_fkey"
            columns: ["confirmed_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_intake_requests_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_intake_requests_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_intake_requests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      student_orders: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          effective_date: string | null
          file_url: string | null
          id: string
          issued_at: string | null
          issued_by: string | null
          notes: string | null
          order_date: string | null
          order_number: string | null
          order_type: Database["public"]["Enums"]["order_type"]
          reason: string | null
          status: Database["public"]["Enums"]["order_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          effective_date?: string | null
          file_url?: string | null
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          notes?: string | null
          order_date?: string | null
          order_number?: string | null
          order_type: Database["public"]["Enums"]["order_type"]
          reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          effective_date?: string | null
          file_url?: string | null
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          notes?: string | null
          order_date?: string | null
          order_number?: string | null
          order_type?: Database["public"]["Enums"]["order_type"]
          reason?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_orders_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          admission_year: number
          birth_date: string | null
          certificate_number: string | null
          citizenship: string | null
          course: number
          created_at: string
          deleted_at: string | null
          department_id: string | null
          education_level: Database["public"]["Enums"]["education_level"]
          faculty_id: string
          funding_type: Database["public"]["Enums"]["funding_type"]
          gender: string | null
          gpa: number | null
          graduation_year: number | null
          group_id: string
          id: string
          notes: string | null
          passport_number: string | null
          pin: string | null
          previous_education_level: string | null
          previous_graduation_year: number | null
          previous_institution_name: string | null
          previous_institution_type:
            | Database["public"]["Enums"]["prior_institution_type"]
            | null
          residence_city_village: string | null
          residence_country: string | null
          residence_district: string | null
          residence_region: string | null
          social_category: Database["public"]["Enums"]["social_category"]
          specialty: string | null
          status: Database["public"]["Enums"]["student_status"]
          student_id_number: string
          study_form: Database["public"]["Enums"]["study_form"]
          total_credits: number
          total_credits_earned: number
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          admission_year: number
          birth_date?: string | null
          certificate_number?: string | null
          citizenship?: string | null
          course: number
          created_at?: string
          deleted_at?: string | null
          department_id?: string | null
          education_level?: Database["public"]["Enums"]["education_level"]
          faculty_id: string
          funding_type?: Database["public"]["Enums"]["funding_type"]
          gender?: string | null
          gpa?: number | null
          graduation_year?: number | null
          group_id: string
          id?: string
          notes?: string | null
          passport_number?: string | null
          pin?: string | null
          previous_education_level?: string | null
          previous_graduation_year?: number | null
          previous_institution_name?: string | null
          previous_institution_type?:
            | Database["public"]["Enums"]["prior_institution_type"]
            | null
          residence_city_village?: string | null
          residence_country?: string | null
          residence_district?: string | null
          residence_region?: string | null
          social_category?: Database["public"]["Enums"]["social_category"]
          specialty?: string | null
          status?: Database["public"]["Enums"]["student_status"]
          student_id_number: string
          study_form?: Database["public"]["Enums"]["study_form"]
          total_credits?: number
          total_credits_earned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          admission_year?: number
          birth_date?: string | null
          certificate_number?: string | null
          citizenship?: string | null
          course?: number
          created_at?: string
          deleted_at?: string | null
          department_id?: string | null
          education_level?: Database["public"]["Enums"]["education_level"]
          faculty_id?: string
          funding_type?: Database["public"]["Enums"]["funding_type"]
          gender?: string | null
          gpa?: number | null
          graduation_year?: number | null
          group_id?: string
          id?: string
          notes?: string | null
          passport_number?: string | null
          pin?: string | null
          previous_education_level?: string | null
          previous_graduation_year?: number | null
          previous_institution_name?: string | null
          previous_institution_type?:
            | Database["public"]["Enums"]["prior_institution_type"]
            | null
          residence_city_village?: string | null
          residence_country?: string | null
          residence_district?: string | null
          residence_region?: string | null
          social_category?: Database["public"]["Enums"]["social_category"]
          specialty?: string | null
          status?: Database["public"]["Enums"]["student_status"]
          student_id_number?: string
          study_form?: Database["public"]["Enums"]["study_form"]
          total_credits?: number
          total_credits_earned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string
          created_at: string
          deleted_at: string | null
          department_id: string | null
          description: string | null
          id: string
          name_ru: string
          name_tg: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          deleted_at?: string | null
          department_id?: string | null
          description?: string | null
          id?: string
          name_ru: string
          name_tg: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          deleted_at?: string | null
          department_id?: string | null
          description?: string | null
          id?: string
          name_ru?: string
          name_tg?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      syllabi: {
        Row: {
          ai_generation_log: Json | null
          approved_at: string | null
          approved_by: string | null
          calendar_plan: Json | null
          created_at: string
          curriculum_analysis: Json | null
          deleted_at: string | null
          description: string | null
          detected_language: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          file_type: string | null
          file_uploaded_at: string | null
          file_uploaded_by: string | null
          group_id: string
          id: string
          objectives: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          section_contacts: Json | null
          section_general: Json | null
          section_iii_description: Json | null
          section_ix_literature: Json | null
          section_v_content: Json | null
          section_vi_practice: Json | null
          section_vii_coursework: Json | null
          section_viii_lab: Json | null
          section_x_technical: Json | null
          section_xi_methodology: Json | null
          section_xii_independent: Json | null
          section_xiii_policy: Json | null
          section_xiv_grading: Json | null
          semester_id: string
          source_book_ids: string[] | null
          status: Database["public"]["Enums"]["syllabus_status"]
          subject_id: string
          submitted_at: string | null
          teacher_id: string | null
          teacher_load_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          ai_generation_log?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          calendar_plan?: Json | null
          created_at?: string
          curriculum_analysis?: Json | null
          deleted_at?: string | null
          description?: string | null
          detected_language?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          file_uploaded_at?: string | null
          file_uploaded_by?: string | null
          group_id: string
          id?: string
          objectives?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          section_contacts?: Json | null
          section_general?: Json | null
          section_iii_description?: Json | null
          section_ix_literature?: Json | null
          section_v_content?: Json | null
          section_vi_practice?: Json | null
          section_vii_coursework?: Json | null
          section_viii_lab?: Json | null
          section_x_technical?: Json | null
          section_xi_methodology?: Json | null
          section_xii_independent?: Json | null
          section_xiii_policy?: Json | null
          section_xiv_grading?: Json | null
          semester_id: string
          source_book_ids?: string[] | null
          status?: Database["public"]["Enums"]["syllabus_status"]
          subject_id: string
          submitted_at?: string | null
          teacher_id?: string | null
          teacher_load_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          ai_generation_log?: Json | null
          approved_at?: string | null
          approved_by?: string | null
          calendar_plan?: Json | null
          created_at?: string
          curriculum_analysis?: Json | null
          deleted_at?: string | null
          description?: string | null
          detected_language?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          file_uploaded_at?: string | null
          file_uploaded_by?: string | null
          group_id?: string
          id?: string
          objectives?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          section_contacts?: Json | null
          section_general?: Json | null
          section_iii_description?: Json | null
          section_ix_literature?: Json | null
          section_v_content?: Json | null
          section_vi_practice?: Json | null
          section_vii_coursework?: Json | null
          section_viii_lab?: Json | null
          section_x_technical?: Json | null
          section_xi_methodology?: Json | null
          section_xii_independent?: Json | null
          section_xiii_policy?: Json | null
          section_xiv_grading?: Json | null
          semester_id?: string
          source_book_ids?: string[] | null
          status?: Database["public"]["Enums"]["syllabus_status"]
          subject_id?: string
          submitted_at?: string | null
          teacher_id?: string | null
          teacher_load_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabi_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "syllabi_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "syllabi_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "syllabi_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "syllabi_teacher_load_id_fkey"
            columns: ["teacher_load_id"]
            isOneToOne: true
            referencedRelation: "teacher_loads"
            referencedColumns: ["id"]
          },
        ]
      }
      syllabus_ai_runs: {
        Row: {
          ai_output: Json | null
          completed_at: string | null
          created_at: string
          error: string | null
          id: string
          language: string | null
          model: string | null
          prompt_input: Json
          source_book_ids: string[] | null
          status: string
          syllabus_id: string
          user_id: string
        }
        Insert: {
          ai_output?: Json | null
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          language?: string | null
          model?: string | null
          prompt_input: Json
          source_book_ids?: string[] | null
          status?: string
          syllabus_id: string
          user_id: string
        }
        Update: {
          ai_output?: Json | null
          completed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          language?: string | null
          model?: string | null
          prompt_input?: Json
          source_book_ids?: string[] | null
          status?: string
          syllabus_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_ai_runs_syllabus_id_fkey"
            columns: ["syllabus_id"]
            isOneToOne: false
            referencedRelation: "syllabi"
            referencedColumns: ["id"]
          },
        ]
      }
      syllabus_topics: {
        Row: {
          created_at: string
          hours: number
          id: string
          lesson_kind: string
          sort_order: number
          syllabus_id: string
          topic_ru: string | null
          topic_tg: string
          updated_at: string
          week_number: number
        }
        Insert: {
          created_at?: string
          hours?: number
          id?: string
          lesson_kind?: string
          sort_order?: number
          syllabus_id: string
          topic_ru?: string | null
          topic_tg: string
          updated_at?: string
          week_number: number
        }
        Update: {
          created_at?: string
          hours?: number
          id?: string
          lesson_kind?: string
          sort_order?: number
          syllabus_id?: string
          topic_ru?: string | null
          topic_tg?: string
          updated_at?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_topics_syllabus_id_fkey"
            columns: ["syllabus_id"]
            isOneToOne: false
            referencedRelation: "syllabi"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      teacher_availability: {
        Row: {
          created_at: string
          end_time: string
          id: string
          start_time: string
          teacher_id: string
          updated_at: string
          weekday: Database["public"]["Enums"]["weekday"]
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          start_time: string
          teacher_id: string
          updated_at?: string
          weekday: Database["public"]["Enums"]["weekday"]
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          teacher_id?: string
          updated_at?: string
          weekday?: Database["public"]["Enums"]["weekday"]
        }
        Relationships: []
      }
      teacher_awards: {
        Row: {
          created_at: string
          description: string | null
          id: string
          issuer: string | null
          teacher_id: string
          title: string
          year: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          issuer?: string | null
          teacher_id: string
          title: string
          year?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          issuer?: string | null
          teacher_id?: string
          title?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_awards_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_book_submissions: {
        Row: {
          author: string | null
          book_id: string | null
          category_id: string | null
          created_at: string
          description: string | null
          file_url: string | null
          id: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["book_submission_status"]
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          author?: string | null
          book_id?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["book_submission_status"]
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          author?: string | null
          book_id?: string | null
          category_id?: string | null
          created_at?: string
          description?: string | null
          file_url?: string | null
          id?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["book_submission_status"]
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_book_submissions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_book_submissions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "book_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_book_submissions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      teacher_educations: {
        Row: {
          created_at: string
          degree: string
          diploma_number: string | null
          end_year: number | null
          field: string | null
          id: string
          institution: string
          start_year: number | null
          teacher_id: string
        }
        Insert: {
          created_at?: string
          degree: string
          diploma_number?: string | null
          end_year?: number | null
          field?: string | null
          id?: string
          institution: string
          start_year?: number | null
          teacher_id: string
        }
        Update: {
          created_at?: string
          degree?: string
          diploma_number?: string | null
          end_year?: number | null
          field?: string | null
          id?: string
          institution?: string
          start_year?: number | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_educations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_experiences: {
        Row: {
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          is_current: boolean
          organization: string
          position: string
          start_date: string | null
          teacher_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean
          organization: string
          position: string
          start_date?: string | null
          teacher_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean
          organization?: string
          position?: string
          start_date?: string | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_experiences_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_languages: {
        Row: {
          created_at: string
          id: string
          language: string
          proficiency: string
          teacher_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          language: string
          proficiency?: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          id?: string
          language?: string
          proficiency?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_languages_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_links: {
        Row: {
          created_at: string
          id: string
          platform: string
          teacher_id: string
          url: string
        }
        Insert: {
          created_at?: string
          id?: string
          platform: string
          teacher_id: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          teacher_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_links_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_loads: {
        Row: {
          assigned_by: string | null
          created_at: string
          deleted_at: string | null
          group_id: string
          hours_per_week: number
          id: string
          lab_hours: number
          lecture_hours: number
          semester_id: string
          seminar_hours: number
          status: Database["public"]["Enums"]["assignment_status"]
          subject_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string
          deleted_at?: string | null
          group_id: string
          hours_per_week?: number
          id?: string
          lab_hours?: number
          lecture_hours?: number
          semester_id: string
          seminar_hours?: number
          status?: Database["public"]["Enums"]["assignment_status"]
          subject_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          deleted_at?: string | null
          group_id?: string
          hours_per_week?: number
          id?: string
          lab_hours?: number
          lecture_hours?: number
          semester_id?: string
          seminar_hours?: number
          status?: Database["public"]["Enums"]["assignment_status"]
          subject_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_loads_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_loads_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_loads_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_profiles: {
        Row: {
          academic_degree: Database["public"]["Enums"]["academic_degree"]
          created_at: string
          deleted_at: string | null
          department_id: string | null
          faculty_id: string | null
          id: string
          is_full_time: boolean
          notes: string | null
          position: string | null
          specialization: string | null
          updated_at: string
          user_id: string
          weekly_hours_limit: number
          work_start_date: string | null
        }
        Insert: {
          academic_degree?: Database["public"]["Enums"]["academic_degree"]
          created_at?: string
          deleted_at?: string | null
          department_id?: string | null
          faculty_id?: string | null
          id?: string
          is_full_time?: boolean
          notes?: string | null
          position?: string | null
          specialization?: string | null
          updated_at?: string
          user_id: string
          weekly_hours_limit?: number
          work_start_date?: string | null
        }
        Update: {
          academic_degree?: Database["public"]["Enums"]["academic_degree"]
          created_at?: string
          deleted_at?: string | null
          department_id?: string | null
          faculty_id?: string | null
          id?: string
          is_full_time?: boolean
          notes?: string | null
          position?: string | null
          specialization?: string | null
          updated_at?: string
          user_id?: string
          weekly_hours_limit?: number
          work_start_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_profiles_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_projects: {
        Row: {
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          role: string | null
          start_date: string | null
          teacher_id: string
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          role?: string | null
          start_date?: string | null
          teacher_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          role?: string | null
          start_date?: string | null
          teacher_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_projects_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_publications: {
        Row: {
          created_at: string
          doi: string | null
          id: string
          journal: string | null
          teacher_id: string
          title: string
          url: string | null
          year: number | null
        }
        Insert: {
          created_at?: string
          doi?: string | null
          id?: string
          journal?: string | null
          teacher_id: string
          title: string
          url?: string | null
          year?: number | null
        }
        Update: {
          created_at?: string
          doi?: string | null
          id?: string
          journal?: string | null
          teacher_id?: string
          title?: string
          url?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_publications_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_skills: {
        Row: {
          created_at: string
          id: string
          level: string | null
          skill: string
          teacher_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          level?: string | null
          skill: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string | null
          skill?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_skills_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_attempts: {
        Row: {
          created_at: string
          id: string
          is_passed: boolean | null
          score: number | null
          started_at: string
          student_id: string
          submitted_at: string | null
          test_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_passed?: boolean | null
          score?: number | null
          started_at?: string
          student_id: string
          submitted_at?: string | null
          test_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_passed?: boolean | null
          score?: number | null
          started_at?: string
          student_id?: string
          submitted_at?: string | null
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_attempts_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      test_options: {
        Row: {
          created_at: string
          id: string
          is_correct: boolean
          question_id: string
          sort_order: number
          text: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_correct?: boolean
          question_id: string
          sort_order?: number
          text: string
        }
        Update: {
          created_at?: string
          id?: string
          is_correct?: boolean
          question_id?: string
          sort_order?: number
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_options_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "test_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      test_questions: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          points: number
          sort_order: number
          test_id: string
          text: string
          type: Database["public"]["Enums"]["question_type"]
        }
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          points?: number
          sort_order?: number
          test_id: string
          text: string
          type?: Database["public"]["Enums"]["question_type"]
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          points?: number
          sort_order?: number
          test_id?: string
          text?: string
          type?: Database["public"]["Enums"]["question_type"]
        }
        Relationships: [
          {
            foreignKeyName: "test_questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      tests: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          ends_at: string | null
          group_id: string | null
          id: string
          notes: string | null
          passing_score: number
          semester_id: string | null
          starts_at: string | null
          status: Database["public"]["Enums"]["test_status"]
          subject_id: string | null
          time_limit_min: number
          title: string
          total_questions: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          ends_at?: string | null
          group_id?: string | null
          id?: string
          notes?: string | null
          passing_score?: number
          semester_id?: string | null
          starts_at?: string | null
          status?: Database["public"]["Enums"]["test_status"]
          subject_id?: string | null
          time_limit_min?: number
          title: string
          total_questions?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          ends_at?: string | null
          group_id?: string | null
          id?: string
          notes?: string | null
          passing_score?: number
          semester_id?: string | null
          starts_at?: string | null
          status?: Database["public"]["Enums"]["test_status"]
          subject_id?: string | null
          time_limit_min?: number
          title?: string
          total_questions?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      time_slots: {
        Row: {
          end_time: string
          id: string
          slot_number: number
          start_time: string
        }
        Insert: {
          end_time: string
          id?: string
          slot_number: number
          start_time: string
        }
        Update: {
          end_time?: string
          id?: string
          slot_number?: number
          start_time?: string
        }
        Relationships: []
      }
      transcript_items: {
        Row: {
          created_at: string
          credits: number | null
          exam_score: number | null
          final_result_id: string | null
          final_score: number | null
          id: string
          is_passed: boolean | null
          letter_grade: string | null
          numeric_grade: number | null
          r1_score: number | null
          r2_score: number | null
          semester_id: string
          subject_id: string
          transcript_id: string
          verbal_label: string | null
        }
        Insert: {
          created_at?: string
          credits?: number | null
          exam_score?: number | null
          final_result_id?: string | null
          final_score?: number | null
          id?: string
          is_passed?: boolean | null
          letter_grade?: string | null
          numeric_grade?: number | null
          r1_score?: number | null
          r2_score?: number | null
          semester_id: string
          subject_id: string
          transcript_id: string
          verbal_label?: string | null
        }
        Update: {
          created_at?: string
          credits?: number | null
          exam_score?: number | null
          final_result_id?: string | null
          final_score?: number | null
          id?: string
          is_passed?: boolean | null
          letter_grade?: string | null
          numeric_grade?: number | null
          r1_score?: number | null
          r2_score?: number | null
          semester_id?: string
          subject_id?: string
          transcript_id?: string
          verbal_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transcript_items_final_result_id_fkey"
            columns: ["final_result_id"]
            isOneToOne: false
            referencedRelation: "final_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcript_items_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcript_items_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcript_items_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      transcripts: {
        Row: {
          academic_year_id: string | null
          created_at: string
          created_by: string | null
          document_number: string | null
          id: string
          issued_at: string | null
          issued_by: string | null
          notes: string | null
          status: Database["public"]["Enums"]["transcript_status"]
          student_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          created_at?: string
          created_by?: string | null
          document_number?: string | null
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["transcript_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          created_at?: string
          created_by?: string | null
          document_number?: string | null
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          notes?: string | null
          status?: Database["public"]["Enums"]["transcript_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcripts_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcripts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          department_id: string | null
          faculty_id: string | null
          granted_at: string
          granted_by: string | null
          group_id: string | null
          id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          department_id?: string | null
          faculty_id?: string | null
          granted_at?: string
          granted_by?: string | null
          group_id?: string | null
          id?: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          department_id?: string | null
          faculty_id?: string | null
          granted_at?: string
          granted_by?: string | null
          group_id?: string | null
          id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          actor_email: string | null
          created_at: string
          ended_at: string | null
          events_count: number
          id: string
          ip_address: string | null
          is_active: boolean
          started_at: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          actor_email?: string | null
          created_at?: string
          ended_at?: string | null
          events_count?: number
          id?: string
          ip_address?: string | null
          is_active?: boolean
          started_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          actor_email?: string | null
          created_at?: string
          ended_at?: string | null
          events_count?: number
          id?: string
          ip_address?: string | null
          is_active?: boolean
          started_at?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _calculate_student_risk_ml_core: {
        Args: { p_semester_id: string; p_student_id: string }
        Returns: Database["public"]["Enums"]["risk_level"]
      }
      advance_live_session: {
        Args: {
          p_index: number
          p_session_id: string
          p_status: Database["public"]["Enums"]["live_session_status"]
        }
        Returns: {
          created_at: string
          current_question_index: number
          current_question_started_at: string | null
          finished_at: string | null
          id: string
          quiz_set_id: string
          session_code: string
          status: Database["public"]["Enums"]["live_session_status"]
          teacher_id: string
          time_per_question_sec: number
          total_questions: number
        }
        SetofOptions: {
          from: "*"
          to: "live_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      approve_schedule_version: {
        Args: { p_version_id: string }
        Returns: Json
      }
      calculate_student_risk: {
        Args: { p_semester_id: string; p_student_id: string }
        Returns: Database["public"]["Enums"]["risk_level"]
      }
      calculate_student_risk_ml: {
        Args: { p_semester_id: string; p_student_id: string }
        Returns: Database["public"]["Enums"]["risk_level"]
      }
      can_view_profile_fast: { Args: never; Returns: boolean }
      compute_letter_grade: { Args: { _score: number }; Returns: string }
      compute_numeric_grade: { Args: { _score: number }; Returns: number }
      compute_verbal_label: { Args: { _score: number }; Returns: string }
      create_chat_session: {
        Args: {
          p_context_data?: Json
          p_language?: Database["public"]["Enums"]["chat_language"]
          p_role: string
          p_title?: string
          p_user_id: string
        }
        Returns: string
      }
      create_schedule_version_draft: {
        Args: {
          p_config_id?: string
          p_group_id: string
          p_lessons: Json
          p_notes?: string
          p_selected_weekdays?: Database["public"]["Enums"]["weekday"][]
          p_semester_id: string
          p_shift?: Database["public"]["Enums"]["study_shift"]
        }
        Returns: Json
      }
      curator_group_ids: { Args: { _user_id: string }; Returns: string[] }
      current_user_can_manage_curator_group: {
        Args: { _group_id: string }
        Returns: boolean
      }
      current_user_can_view_curator_group: {
        Args: { _group_id: string }
        Returns: boolean
      }
      current_user_can_view_curator_student: {
        Args: { _student_id: string }
        Returns: boolean
      }
      current_user_can_view_schedule_teacher: {
        Args: { _teacher_user_id: string }
        Returns: boolean
      }
      current_user_dept_ids: { Args: never; Returns: string[] }
      current_user_faculty_ids: { Args: never; Returns: string[] }
      current_user_has_global_view: { Args: never; Returns: boolean }
      current_user_is_dean_of_faculty: {
        Args: { _faculty_id: string }
        Returns: boolean
      }
      current_user_is_super_admin: { Args: never; Returns: boolean }
      data_import_commit: {
        Args: {
          p_conflict_strategy?: string
          p_dataset_key: string
          p_dry_run?: boolean
          p_rows: Json
        }
        Returns: Json
      }
      data_import_rollback: { Args: { p_job_id: string }; Returns: Json }
      detect_message_language: {
        Args: { message_text: string }
        Returns: Database["public"]["Enums"]["chat_language"]
      }
      dorm_activate_priority_policy: {
        Args: { p_policy_id: string }
        Returns: {
          activated_at: string | null
          activated_by: string | null
          campus_lat: number | null
          campus_lng: number | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          is_configured: boolean
          legal_basis: string | null
          name: string
          rules: Json
          updated_at: string
          version: number
          weights: Json
        }
        SetofOptions: {
          from: "*"
          to: "dorm_priority_policies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_allocate_from_waitlist: {
        Args: {
          p_application_id: string
          p_bed_id: string
          p_review_notes?: string
        }
        Returns: {
          application_id: string | null
          bed_id: string
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          data_source: string
          end_date: string | null
          end_reason: string | null
          id: string
          is_active: boolean
          notes: string | null
          previous_bed_id: string | null
          start_date: string
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_cancel_application: {
        Args: { p_application_id: string; p_reason?: string }
        Returns: {
          academic_year_id: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          data_source: string
          deleted_at: string | null
          desired_start_date: string | null
          documents: Json
          extra_notes: string | null
          id: string
          phone: string | null
          preferred_room_type: number | null
          reason: string | null
          rejection_reason: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["dorm_app_status"]
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_check_in: {
        Args: { p_allocation_id: string }
        Returns: {
          application_id: string | null
          bed_id: string
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          data_source: string
          end_date: string | null
          end_reason: string | null
          id: string
          is_active: boolean
          notes: string | null
          previous_bed_id: string | null
          start_date: string
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_evict_resident: {
        Args: { p_allocation_id: string; p_notes?: string }
        Returns: {
          application_id: string | null
          bed_id: string
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          data_source: string
          end_date: string | null
          end_reason: string | null
          id: string
          is_active: boolean
          notes: string | null
          previous_bed_id: string | null
          start_date: string
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_notify_student: {
        Args: {
          _body: string
          _link: string
          _student_id: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      dorm_record_payment: {
        Args: {
          p_allocation_id: string
          p_amount: number
          p_currency?: string
          p_method?: string
          p_notes?: string
          p_payment_date?: string
          p_reference_no?: string
        }
        Returns: {
          allocation_id: string
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          method: string | null
          notes: string | null
          payment_date: string
          reference_no: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_payment_logs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_record_review_decision: {
        Args: {
          p_application_id: string
          p_human_decision: string
          p_notes?: string
          p_override_reason?: string
        }
        Returns: {
          actor_id: string | null
          agreed_with_ai: boolean | null
          ai_policy_version: number | null
          ai_recommendation: string | null
          ai_score: number | null
          application_id: string
          created_at: string
          human_decision: string
          id: string
          notes: string | null
          override_reason: string | null
        }
        SetofOptions: {
          from: "*"
          to: "dorm_review_decisions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_review_application: {
        Args: {
          p_application_id: string
          p_new_status: Database["public"]["Enums"]["dorm_app_status"]
          p_review_notes?: string
        }
        Returns: {
          academic_year_id: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          data_source: string
          deleted_at: string | null
          desired_start_date: string | null
          documents: Json
          extra_notes: string | null
          id: string
          phone: string | null
          preferred_room_type: number | null
          reason: string | null
          rejection_reason: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["dorm_app_status"]
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_save_priority_policy: {
        Args: {
          p_campus_lat?: number
          p_campus_lng?: number
          p_legal_basis?: string
          p_policy_id: string
          p_rules: Json
          p_weights: Json
        }
        Returns: {
          activated_at: string | null
          activated_by: string | null
          campus_lat: number | null
          campus_lng: number | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          is_configured: boolean
          legal_basis: string | null
          name: string
          rules: Json
          updated_at: string
          version: number
          weights: Json
        }
        SetofOptions: {
          from: "*"
          to: "dorm_priority_policies"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_submit_application: {
        Args: {
          p_desired_start_date?: string
          p_documents?: Json
          p_extra_notes?: string
          p_phone?: string
          p_preferred_room_type?: number
          p_reason: string
        }
        Returns: {
          academic_year_id: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          data_source: string
          deleted_at: string | null
          desired_start_date: string | null
          documents: Json
          extra_notes: string | null
          id: string
          phone: string | null
          preferred_room_type: number | null
          reason: string | null
          rejection_reason: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["dorm_app_status"]
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      dorm_transfer_resident: {
        Args: {
          p_allocation_id: string
          p_new_bed_id: string
          p_notes?: string
        }
        Returns: {
          application_id: string | null
          bed_id: string
          checked_in_at: string | null
          checked_out_at: string | null
          created_at: string
          data_source: string
          end_date: string | null
          end_reason: string | null
          id: string
          is_active: boolean
          notes: string | null
          previous_bed_id: string | null
          start_date: string
          student_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "dorm_allocations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_live_session: {
        Args: { p_session_id: string }
        Returns: {
          created_at: string
          current_question_index: number
          current_question_started_at: string | null
          finished_at: string | null
          id: string
          quiz_set_id: string
          session_code: string
          status: Database["public"]["Enums"]["live_session_status"]
          teacher_id: string
          time_per_question_sec: number
          total_questions: number
        }
        SetofOptions: {
          from: "*"
          to: "live_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_group_roster: {
        Args: { p_group_id: string }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          last_name: string
          student_id_number: string
          user_id: string
        }[]
      }
      get_live_question_public: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_teacher_directory: {
        Args: never
        Returns: {
          first_name: string
          last_name: string
          user_id: string
        }[]
      }
      group_curator_user_id: { Args: { _group_id: string }; Returns: string }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_live_participant_score: {
        Args: { p_correct: boolean; p_participant_id: string; p_points: number }
        Returns: {
          correct_count: number
          display_name: string
          id: string
          joined_at: string
          kicked: boolean
          score: number
          session_id: string
          student_id: string
        }
        SetofOptions: {
          from: "*"
          to: "live_session_participants"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_dorm_staff: { Args: { _user_id: string }; Returns: boolean }
      is_live_session_participant: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      is_live_session_teacher: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      join_live_session: { Args: { p_code: string }; Returns: Json }
      log_chat_message: {
        Args: {
          p_language?: Database["public"]["Enums"]["chat_language"]
          p_message_text: string
          p_role: Database["public"]["Enums"]["chat_message_role"]
          p_session_id: string
          p_tokens_used?: number
          p_user_id: string
        }
        Returns: string
      }
      match_book_chunks: {
        Args: {
          filter_book_ids?: string[]
          filter_language?: string
          match_count?: number
          query_embedding: string
          similarity_threshold?: number
        }
        Returns: {
          book_author: string
          book_id: string
          book_title: string
          chapter_title: string
          chunk_index: number
          content: string
          id: string
          page_number: number
          section_title: string
          similarity: number
          source_name: string
          source_url: string
        }[]
      }
      move_schedule_lesson: {
        Args: {
          p_lesson_id: string
          p_time_slot_id: string
          p_weekday: Database["public"]["Enums"]["weekday"]
        }
        Returns: Json
      }
      publish_schedule_version: {
        Args: { p_version_id: string }
        Returns: Json
      }
      publish_scheduled_announcements: { Args: never; Returns: undefined }
      recompute_final_result: {
        Args: { _semester_id: string; _student_id: string; _subject_id: string }
        Returns: undefined
      }
      reject_schedule_version: {
        Args: { p_reason: string; p_version_id: string }
        Returns: Json
      }
      review_schedule_change_request: {
        Args: { p_decision: string; p_note?: string; p_request_id: string }
        Returns: Json
      }
      save_schedule_transaction: {
        Args: {
          p_group_id: string
          p_lessons: Json
          p_mode: string
          p_semester_id: string
        }
        Returns: Json
      }
      search_book_chunks_text: {
        Args: {
          filter_book_ids?: string[]
          filter_language?: string
          match_count?: number
          query_text: string
        }
        Returns: {
          book_author: string
          book_id: string
          book_title: string
          chapter_title: string
          chunk_index: number
          content: string
          id: string
          page_number: number
          rank: number
          section_title: string
          source_name: string
          source_url: string
        }[]
      }
      set_applicant_status: {
        Args: {
          p_applicant_id: string
          p_assigned_department_id?: string
          p_assigned_group_id?: string
          p_converted_student_id?: string
          p_reason?: string
          p_status: string
        }
        Returns: Json
      }
      start_live_session: {
        Args: { p_quiz_set_id: string }
        Returns: {
          created_at: string
          current_question_index: number
          current_question_started_at: string | null
          finished_at: string | null
          id: string
          quiz_set_id: string
          session_code: string
          status: Database["public"]["Enums"]["live_session_status"]
          teacher_id: string
          time_per_question_sec: number
          total_questions: number
        }
        SetofOptions: {
          from: "*"
          to: "live_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_schedule_version_for_approval: {
        Args: { p_version_id: string }
        Returns: Json
      }
      user_can_view_group_schedule: {
        Args: { p_group_id: string }
        Returns: boolean
      }
      user_can_view_student: { Args: { _student_id: string }; Returns: boolean }
    }
    Enums: {
      academic_degree:
        | "none"
        | "bachelor"
        | "specialist"
        | "master"
        | "phd"
        | "professor"
      announcement_audience:
        | "all"
        | "faculty"
        | "group"
        | "role"
        | "students"
        | "teachers"
        | "parents"
        | "staff"
      app_role:
        | "super_admin"
        | "rector"
        | "academic_council"
        | "dean"
        | "vice_dean"
        | "head_of_department"
        | "teacher"
        | "curator"
        | "student"
        | "parent"
        | "registrar"
        | "librarian"
        | "dormitory_manager"
        | "exam_manager"
        | "test_center_admin"
      assignment_status: "draft" | "confirmed" | "archived"
      attendance_status: "present" | "absent" | "late" | "excused"
      bed_status: "free" | "occupied" | "reserved" | "maintenance"
      book_submission_status: "pending" | "approved" | "rejected"
      chat_language: "en" | "ru" | "tg" | "fa" | "uz"
      chat_message_role: "user" | "assistant" | "system"
      chat_session_status: "active" | "archived" | "closed"
      classroom_type:
        | "lecture"
        | "seminar"
        | "laboratory"
        | "computer"
        | "sport"
        | "other"
      contract_status:
        | "not_submitted"
        | "submitted"
        | "verified"
        | "rejected"
        | "pending"
        | "paid"
      curriculum_status: "draft" | "approved" | "archived"
      document_verification_status: "pending" | "verified" | "rejected"
      dorm_app_status:
        | "submitted"
        | "under_review"
        | "approved"
        | "rejected"
        | "waitlisted"
        | "allocated"
      education_level: "bachelor" | "specialist" | "master" | "phd"
      exam_session: "regular" | "retake1" | "retake2" | "commission"
      exam_status:
        | "draft"
        | "scheduled"
        | "active"
        | "completed"
        | "retake"
        | "archived"
      exam_type: "exam" | "differentiated_credit" | "credit" | "coursework"
      funding_type: "budget" | "contract" | "grant"
      grade_kind: "oral" | "written" | "homework" | "control" | "lab" | "srs"
      homework_status: "draft" | "published" | "closed"
      live_session_status: "waiting" | "question" | "results" | "finished"
      notification_status: "unread" | "read" | "archived"
      order_status: "draft" | "issued" | "archived" | "executed"
      order_type:
        | "enroll"
        | "expel"
        | "academic_leave"
        | "reinstate"
        | "transfer"
        | "graduate"
        | "other"
      person_life_status: "alive" | "deceased" | "unknown"
      prior_institution_type: "school" | "lyceum" | "college" | "university"
      question_type: "multiple_choice" | "true_false" | "text" | "drag_drop"
      quiz_attempt_status: "in_progress" | "submitted" | "graded" | "expired"
      quiz_difficulty: "easy" | "medium" | "hard" | "mixed"
      quiz_language: "tg" | "ru" | "en"
      quiz_question_type: "mcq" | "short_answer" | "drag_drop" | "true_false"
      quiz_set_status:
        | "draft"
        | "generating"
        | "ready"
        | "published"
        | "archived"
        | "failed"
      rating_kind: "R1" | "R2"
      rating_period_status: "draft" | "active" | "closed" | "archived"
      risk_level: "low" | "medium" | "high" | "critical"
      schedule_version_status:
        | "draft"
        | "pending_approval"
        | "approved"
        | "published"
        | "rejected"
      semester_type: "autumn" | "spring" | "summer"
      social_category: "none" | "half_orphan" | "orphan" | "disabled"
      student_document_type:
        | "passport"
        | "certificate"
        | "photo"
        | "residence_certificate"
        | "graduation_certificate"
        | "health_form38"
      student_intake_status: "pending" | "submitted" | "confirmed" | "cancelled"
      student_status:
        | "applicant"
        | "active"
        | "academic_leave"
        | "expelled"
        | "graduated"
        | "transferred"
      study_form: "full_time" | "part_time" | "evening" | "distance"
      study_shift: "shift1" | "shift2"
      submission_status:
        | "submitted"
        | "late"
        | "graded"
        | "rejected"
        | "not_submitted"
      syllabus_status:
        | "draft"
        | "submitted"
        | "approved"
        | "rejected"
        | "archived"
      test_status: "draft" | "scheduled" | "active" | "completed" | "cancelled"
      transcript_status:
        | "draft"
        | "issued"
        | "archived"
        | "submitted"
        | "approved"
      user_status: "active" | "blocked" | "archived" | "pending"
      week_type: "weekly" | "odd" | "even"
      weekday: "mon" | "tue" | "wed" | "thu" | "fri" | "sat"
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
      academic_degree: [
        "none",
        "bachelor",
        "specialist",
        "master",
        "phd",
        "professor",
      ],
      announcement_audience: [
        "all",
        "faculty",
        "group",
        "role",
        "students",
        "teachers",
        "parents",
        "staff",
      ],
      app_role: [
        "super_admin",
        "rector",
        "academic_council",
        "dean",
        "vice_dean",
        "head_of_department",
        "teacher",
        "curator",
        "student",
        "parent",
        "registrar",
        "librarian",
        "dormitory_manager",
        "exam_manager",
        "test_center_admin",
      ],
      assignment_status: ["draft", "confirmed", "archived"],
      attendance_status: ["present", "absent", "late", "excused"],
      bed_status: ["free", "occupied", "reserved", "maintenance"],
      book_submission_status: ["pending", "approved", "rejected"],
      chat_language: ["en", "ru", "tg", "fa", "uz"],
      chat_message_role: ["user", "assistant", "system"],
      chat_session_status: ["active", "archived", "closed"],
      classroom_type: [
        "lecture",
        "seminar",
        "laboratory",
        "computer",
        "sport",
        "other",
      ],
      contract_status: [
        "not_submitted",
        "submitted",
        "verified",
        "rejected",
        "pending",
        "paid",
      ],
      curriculum_status: ["draft", "approved", "archived"],
      document_verification_status: ["pending", "verified", "rejected"],
      dorm_app_status: [
        "submitted",
        "under_review",
        "approved",
        "rejected",
        "waitlisted",
        "allocated",
      ],
      education_level: ["bachelor", "specialist", "master", "phd"],
      exam_session: ["regular", "retake1", "retake2", "commission"],
      exam_status: [
        "draft",
        "scheduled",
        "active",
        "completed",
        "retake",
        "archived",
      ],
      exam_type: ["exam", "differentiated_credit", "credit", "coursework"],
      funding_type: ["budget", "contract", "grant"],
      grade_kind: ["oral", "written", "homework", "control", "lab", "srs"],
      homework_status: ["draft", "published", "closed"],
      live_session_status: ["waiting", "question", "results", "finished"],
      notification_status: ["unread", "read", "archived"],
      order_status: ["draft", "issued", "archived", "executed"],
      order_type: [
        "enroll",
        "expel",
        "academic_leave",
        "reinstate",
        "transfer",
        "graduate",
        "other",
      ],
      person_life_status: ["alive", "deceased", "unknown"],
      prior_institution_type: ["school", "lyceum", "college", "university"],
      question_type: ["multiple_choice", "true_false", "text", "drag_drop"],
      quiz_attempt_status: ["in_progress", "submitted", "graded", "expired"],
      quiz_difficulty: ["easy", "medium", "hard", "mixed"],
      quiz_language: ["tg", "ru", "en"],
      quiz_question_type: ["mcq", "short_answer", "drag_drop", "true_false"],
      quiz_set_status: [
        "draft",
        "generating",
        "ready",
        "published",
        "archived",
        "failed",
      ],
      rating_kind: ["R1", "R2"],
      rating_period_status: ["draft", "active", "closed", "archived"],
      risk_level: ["low", "medium", "high", "critical"],
      schedule_version_status: [
        "draft",
        "pending_approval",
        "approved",
        "published",
        "rejected",
      ],
      semester_type: ["autumn", "spring", "summer"],
      social_category: ["none", "half_orphan", "orphan", "disabled"],
      student_document_type: [
        "passport",
        "certificate",
        "photo",
        "residence_certificate",
        "graduation_certificate",
        "health_form38",
      ],
      student_intake_status: ["pending", "submitted", "confirmed", "cancelled"],
      student_status: [
        "applicant",
        "active",
        "academic_leave",
        "expelled",
        "graduated",
        "transferred",
      ],
      study_form: ["full_time", "part_time", "evening", "distance"],
      study_shift: ["shift1", "shift2"],
      submission_status: [
        "submitted",
        "late",
        "graded",
        "rejected",
        "not_submitted",
      ],
      syllabus_status: [
        "draft",
        "submitted",
        "approved",
        "rejected",
        "archived",
      ],
      test_status: ["draft", "scheduled", "active", "completed", "cancelled"],
      transcript_status: [
        "draft",
        "issued",
        "archived",
        "submitted",
        "approved",
      ],
      user_status: ["active", "blocked", "archived", "pending"],
      week_type: ["weekly", "odd", "even"],
      weekday: ["mon", "tue", "wed", "thu", "fri", "sat"],
    },
  },
} as const
