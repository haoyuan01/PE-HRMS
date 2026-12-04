export interface Position {
  uuid: string;
  name: string;
  is_manager: boolean;
  description: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_by: string;
  updated_at: string;
}
