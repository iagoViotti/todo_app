CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT(datetime('now'))
);

-- 1. Categorias
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    color_hex TEXT NOT NULL DEFAULT '#3B82F6',
    icon TEXT NOT NULL DEFAULT 'folder',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- 2. Definição das Tarefas
CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NULL,
    time_mode TEXT NOT NULL DEFAULT 'NONE' CHECK (
        time_mode IN (
            'NONE',
            'FLEXIBLE_DURATION',
            'FIXED_WINDOW'
        )
    ),
    estimated_minutes INTEGER NULL,
    start_time TEXT NULL,
    end_time TEXT NULL,
    schedule_type TEXT NOT NULL CHECK (
        schedule_type IN ('SINGLE_DATE', 'DAILY')
    ),
    schedule_config TEXT NOT NULL,
    due_date TEXT NULL,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories (id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (
        (
            time_mode = 'NONE'
            AND start_time IS NULL
            AND end_time IS NULL
            AND estimated_minutes IS NULL
        )
        OR (
            time_mode = 'FLEXIBLE_DURATION'
            AND estimated_minutes IS NOT NULL
            AND estimated_minutes > 0
            AND start_time IS NULL
            AND end_time IS NULL
        )
        OR (
            time_mode = 'FIXED_WINDOW'
            AND start_time IS NOT NULL
            AND end_time IS NOT NULL
            AND end_time > start_time
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_tasks_category ON tasks (category_id);

CREATE INDEX IF NOT EXISTS idx_tasks_schedule_active ON tasks (
    is_archived,
    schedule_type,
    due_date
);

-- 3. Definição das Subtarefas
CREATE TABLE IF NOT EXISTS subtasks (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    title TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_subtasks_task_pos ON subtasks (task_id, position);

-- 4. Lembretes
CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    offset_minutes INTEGER NOT NULL CHECK (offset_minutes >= 0),
    last_notified_at TEXT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_reminders_task ON reminders (task_id);

-- 5. Ocorrências por data
CREATE TABLE IF NOT EXISTS task_occurrences (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    reference_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (
        status IN (
            'PENDING',
            'COMPLETED',
            'SKIPPED'
        )
    ),
    completed_at TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (task_id, reference_date),
    FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_occurrences_date_status ON task_occurrences (reference_date, status);

-- 6. Estado das Subtarefas por Ocorrência
CREATE TABLE IF NOT EXISTS task_occurrence_subtasks (
    occurrence_id TEXT NOT NULL,
    subtask_id TEXT NOT NULL,
    is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
    completed_at TEXT NULL,
    PRIMARY KEY (occurrence_id, subtask_id),
    FOREIGN KEY (occurrence_id) REFERENCES task_occurrences (id) ON DELETE CASCADE,
    FOREIGN KEY (subtask_id) REFERENCES subtasks (id) ON DELETE CASCADE
);