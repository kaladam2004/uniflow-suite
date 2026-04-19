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
      classrooms: {
        Row: {
          building: string
          capacity: number
          created_at: string
          deleted_at: string | null
          faculty_id: string | null
          id: string
          is_active: boolean
          notes: string | null
          number: string
          type: Database["public"]["Enums"]["classroom_type"]
          updated_at: string
        }
        Insert: {
          building: string
          capacity?: number
          created_at?: string
          deleted_at?: string | null
          faculty_id?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          number: string
          type?: Database["public"]["Enums"]["classroom_type"]
          updated_at?: string
        }
        Update: {
          building?: string
          capacity?: number
          created_at?: string
          deleted_at?: string | null
          faculty_id?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          number?: string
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
          r1_score: number | null
          r2_score: number | null
          semester_id: string
          student_id: string
          subject_id: string
          updated_at: string
        }
        Insert: {
          computed_at?: string
          created_at?: string
          exam_score?: number | null
          final_score?: number | null
          id?: string
          is_passed?: boolean | null
          letter_grade?: string | null
          r1_score?: number | null
          r2_score?: number | null
          semester_id: string
          student_id: string
          subject_id: string
          updated_at?: string
        }
        Update: {
          computed_at?: string
          created_at?: string
          exam_score?: number | null
          final_score?: number | null
          id?: string
          is_passed?: boolean | null
          letter_grade?: string | null
          r1_score?: number | null
          r2_score?: number | null
          semester_id?: string
          student_id?: string
          subject_id?: string
          updated_at?: string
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
      groups: {
        Row: {
          code: string
          course: number
          created_at: string
          deleted_at: string | null
          enrollment_year: number | null
          faculty_id: string
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          code: string
          course: number
          created_at?: string
          deleted_at?: string | null
          enrollment_year?: number | null
          faculty_id: string
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          course?: number
          created_at?: string
          deleted_at?: string | null
          enrollment_year?: number | null
          faculty_id?: string
          id?: string
          is_active?: boolean
          name?: string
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
            foreignKeyName: "schedule_lessons_time_slot_id_fkey"
            columns: ["time_slot_id"]
            isOneToOne: false
            referencedRelation: "time_slots"
            referencedColumns: ["id"]
          },
        ]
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
      students: {
        Row: {
          address: string | null
          admission_year: number
          birth_date: string | null
          citizenship: string | null
          course: number
          created_at: string
          deleted_at: string | null
          faculty_id: string
          funding_type: Database["public"]["Enums"]["funding_type"]
          group_id: string
          id: string
          notes: string | null
          passport_number: string | null
          status: Database["public"]["Enums"]["student_status"]
          student_id_number: string
          study_form: Database["public"]["Enums"]["study_form"]
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          admission_year: number
          birth_date?: string | null
          citizenship?: string | null
          course: number
          created_at?: string
          deleted_at?: string | null
          faculty_id: string
          funding_type?: Database["public"]["Enums"]["funding_type"]
          group_id: string
          id?: string
          notes?: string | null
          passport_number?: string | null
          status?: Database["public"]["Enums"]["student_status"]
          student_id_number: string
          study_form?: Database["public"]["Enums"]["study_form"]
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          admission_year?: number
          birth_date?: string | null
          citizenship?: string | null
          course?: number
          created_at?: string
          deleted_at?: string | null
          faculty_id?: string
          funding_type?: Database["public"]["Enums"]["funding_type"]
          group_id?: string
          id?: string
          notes?: string | null
          passport_number?: string | null
          status?: Database["public"]["Enums"]["student_status"]
          student_id_number?: string
          study_form?: Database["public"]["Enums"]["study_form"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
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
      teacher_loads: {
        Row: {
          created_at: string
          group_id: string
          id: string
          lab_hours: number
          lecture_hours: number
          semester_id: string
          seminar_hours: number
          subject_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          lab_hours?: number
          lecture_hours?: number
          semester_id: string
          seminar_hours?: number
          subject_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          lab_hours?: number
          lecture_hours?: number
          semester_id?: string
          seminar_hours?: number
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      compute_letter_grade: { Args: { _score: number }; Returns: string }
      current_user_is_super_admin: { Args: never; Returns: boolean }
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
      recompute_final_result: {
        Args: { _semester_id: string; _student_id: string; _subject_id: string }
        Returns: undefined
      }
      user_can_view_student: { Args: { _student_id: string }; Returns: boolean }
    }
    Enums: {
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
      attendance_status: "present" | "absent" | "late" | "excused"
      classroom_type:
        | "lecture"
        | "seminar"
        | "laboratory"
        | "computer"
        | "sport"
        | "other"
      curriculum_status: "draft" | "approved" | "archived"
      exam_session: "regular" | "retake1" | "retake2" | "commission"
      exam_type: "exam" | "differentiated_credit" | "credit" | "coursework"
      funding_type: "budget" | "contract" | "grant"
      grade_kind: "oral" | "written" | "homework" | "control" | "lab" | "srs"
      rating_kind: "R1" | "R2"
      semester_type: "autumn" | "spring" | "summer"
      student_status:
        | "active"
        | "academic_leave"
        | "expelled"
        | "graduated"
        | "transferred"
      study_form: "full_time" | "part_time" | "evening" | "distance"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      attendance_status: ["present", "absent", "late", "excused"],
      classroom_type: [
        "lecture",
        "seminar",
        "laboratory",
        "computer",
        "sport",
        "other",
      ],
      curriculum_status: ["draft", "approved", "archived"],
      exam_session: ["regular", "retake1", "retake2", "commission"],
      exam_type: ["exam", "differentiated_credit", "credit", "coursework"],
      funding_type: ["budget", "contract", "grant"],
      grade_kind: ["oral", "written", "homework", "control", "lab", "srs"],
      rating_kind: ["R1", "R2"],
      semester_type: ["autumn", "spring", "summer"],
      student_status: [
        "active",
        "academic_leave",
        "expelled",
        "graduated",
        "transferred",
      ],
      study_form: ["full_time", "part_time", "evening", "distance"],
      user_status: ["active", "blocked", "archived", "pending"],
      week_type: ["weekly", "odd", "even"],
      weekday: ["mon", "tue", "wed", "thu", "fri", "sat"],
    },
  },
} as const
