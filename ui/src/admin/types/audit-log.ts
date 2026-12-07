export interface IAuditChange {
  field?: string;
  old_value?: string;
  new_value?: string;
  value?: string;
}

export interface IAuditLogEntry {
  id: number;
  date: string;
  model: string;
  object: string;
  action_id: string;
  actor: string;
  details: string;
  changes: IAuditChange[];
  summary: string;
}
