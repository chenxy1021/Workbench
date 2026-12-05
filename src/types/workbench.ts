export type NavTab = "dashboard" | "launcher" | "kanban" | "notes" | "workspace";

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface Bookmark {
  id: number;
  title: string;
  url: string;
  icon?: string;
  category: string;
  sort_order: number;
  clicks: number;
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  tags: string;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  category: string;
  is_snippet: number; // 0 or 1
  language: string;
  is_pinned: number; // 0 or 1
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: number;
  name: string;
  path: string;
  description: string;
  category: string;
  ide: string;
  last_opened?: string | null;
  created_at: string;
  exists?: boolean;
}

export interface AIPrompt {
  id: number;
  title: string;
  prompt: string;
  category: string;
  tags: string;
  created_at: string;
}

export interface SystemStats {
  cpu: {
    model: string;
    cores: number;
    usagePercent: number;
  };
  memory: {
    totalGb: string;
    usedGb: string;
    freeGb: string;
    usagePercent: number;
  };
  system: {
    platform: string;
    hostname: string;
    uptimeHours: string;
  };
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
