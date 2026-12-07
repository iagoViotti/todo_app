CREATE DATABASE IF NOT EXISTS personal_todo_mvp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE personal_todo_mvp;

-- Controle simples de versionamento do banco (sem ORM)
CREATE TABLE schema_migrations (
    version VARCHAR(50) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB;

-- 1. Categorias (Trabalho, Lazer, Vida Pessoal, etc.)
CREATE TABLE categories (
    id CHAR(36) NOT NULL,
    name VARCHAR(80) NOT NULL,
    color_hex CHAR(7) NOT NULL DEFAULT '#3B82F6',
    icon VARCHAR(40) NOT NULL DEFAULT 'folder',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_categories_name (name)
) ENGINE = InnoDB;

-- 2. Definição das Tarefas
CREATE TABLE tasks (
  id CHAR(36) NOT NULL,
  category_id CHAR(36) NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NULL,

-- Alocação de tempo: Janela de Horário vs. Duração Livre
time_mode ENUM(
    'NONE',
    'FLEXIBLE_DURATION',
    'FIXED_WINDOW'
) NOT NULL DEFAULT 'NONE',
estimated_minutes SMALLINT UNSIGNED NULL,
start_time TIME NULL,
end_time TIME NULL,

-- Estratégia de agendamento (Strategy Pattern)
schedule_type ENUM('SINGLE_DATE', 'DAILY') NOT NULL,
schedule_config JSON NOT NULL,
-- Coluna gerada/indexável para acelerar buscas por data única no calendário e atrasadas
due_date DATE GENERATED ALWAYS AS (
    CASE
        WHEN schedule_type = 'SINGLE_DATE' THEN CAST(
            JSON_UNQUOTE(
                JSON_EXTRACT(schedule_config, '$.dueDate')
            ) AS DATE
        )
        ELSE NULL
    END
) STORED,
is_archived TINYINT(1) NOT NULL DEFAULT 0,
created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
PRIMARY KEY (id),
KEY idx_tasks_category (category_id),
KEY idx_tasks_schedule_active (
    is_archived,
    schedule_type,
    due_date
),
CONSTRAINT fk_tasks_category FOREIGN KEY (category_id) REFERENCES categories (id) ON UPDATE CASCADE ON DELETE RESTRICT,

-- Invariantes de integridade no banco espelhando o Value Object TimeAllocation
CONSTRAINT chk_time_allocation CHECK (
    (time_mode = 'NONE' AND start_time IS NULL AND end_time IS NULL AND estimated_minutes IS NULL)
    OR (time_mode = 'FLEXIBLE_DURATION' AND estimated_minutes IS NOT NULL AND estimated_minutes > 0 AND start_time IS NULL AND end_time IS NULL)
    OR (time_mode = 'FIXED_WINDOW' AND start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time)
  )
) ENGINE=InnoDB;

-- 3. Definição das Subtarefas (Checklist da tarefa)
CREATE TABLE subtasks (
    id CHAR(36) NOT NULL,
    task_id CHAR(36) NOT NULL,
    title VARCHAR(180) NOT NULL,
    position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_subtasks_task_pos (task_id, position),
    CONSTRAINT fk_subtasks_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- 4. Lembretes/Alertas (Principalmente para tarefas datadas)
CREATE TABLE reminders (
    id CHAR(36) NOT NULL,
    task_id CHAR(36) NOT NULL,
    offset_minutes INT UNSIGNED NOT NULL COMMENT 'Minutos de antecedencia (ex: 1440 = 1 dia antes, 30 = 30 min antes)',
    last_notified_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_reminders_task (task_id),
    CONSTRAINT fk_reminders_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- 5. Ocorrências (Instância de execução por data - viabiliza recorrentes e histórico)
CREATE TABLE task_occurrences (
    id CHAR(36) NOT NULL,
    task_id CHAR(36) NOT NULL,
    reference_date DATE NOT NULL,
    status ENUM(
        'PENDING',
        'COMPLETED',
        'SKIPPED'
    ) NOT NULL DEFAULT 'PENDING',
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_occurrence_task_date (task_id, reference_date),
    KEY idx_occurrences_date_status (reference_date, status),
    CONSTRAINT fk_occurrences_task FOREIGN KEY (task_id) REFERENCES tasks (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- 6. Estado das Subtarefas por Ocorrência (permite reset automático em tarefas diárias)
CREATE TABLE task_occurrence_subtasks (
    occurrence_id CHAR(36) NOT NULL,
    subtask_id CHAR(36) NOT NULL,
    is_completed TINYINT(1) NOT NULL DEFAULT 0,
    completed_at DATETIME NULL,
    PRIMARY KEY (occurrence_id, subtask_id),
    CONSTRAINT fk_occ_sub_occurrence FOREIGN KEY (occurrence_id) REFERENCES task_occurrences (id) ON DELETE CASCADE,
    CONSTRAINT fk_occ_sub_subtask FOREIGN KEY (subtask_id) REFERENCES subtasks (id) ON DELETE CASCADE
) ENGINE = InnoDB;