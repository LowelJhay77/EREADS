// Student-related types

export type Sex = 'Male' | 'Female';
export type Suffix = 'Jr.' | 'Sr.' | 'III' | null;

export interface Student {
  id: string;
  teacher_id: string;
  first_name: string;
  middle_initial?: string;
  last_name: string;
  suffix?: Suffix;
  grade_level: string;
  section: string;
  age: number;
  sex: Sex;
  external_id: string; // Auto-generated: STU1, STU2, etc.
  has_completed_assessment: boolean;
  created_at: string;
  is_deleted: boolean;
  deleted_at?: string;  // Timestamp when deleted
  deleted_by?: string;  // User ID who deleted the record
}

export interface StudentFormData {
  first_name: string;
  middle_initial?: string;
  last_name: string;
  suffix?: Suffix;
  grade_level: string;
  section: string;
  age: number;
  sex: Sex;
}
