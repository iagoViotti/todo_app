export const IPC_CHANNELS = {
  CATEGORY_LIST: 'categories:list',
  CATEGORY_CREATE: 'categories:create',
  CATEGORY_UPDATE: 'categories:update',
  CATEGORY_DELETE: 'categories:delete',

  TASK_CREATE: 'tasks:create',
  TASK_UPDATE: 'tasks:update',
  TASK_ARCHIVE: 'tasks:archive',
  TASK_DELETE: 'tasks:delete',
  SUBTASK_ADD: 'subtasks:add',
  SUBTASK_REMOVE: 'subtasks:remove',
  SUBTASK_REORDER: 'subtasks:reorder',

  OCCURRENCE_TOGGLE_STATUS: 'occurrences:toggle-status',
  OCCURRENCE_TOGGLE_SUBTASK: 'occurrences:toggle-subtask',

  VIEW_TODAY_AGENDA: 'views:today-agenda',
  VIEW_CALENDAR_RANGE: 'views:calendar-range',

  SYSTEM_GET_STATUS: 'system:get-status',
  SYSTEM_TOGGLE_AUTOSTART: 'system:toggle-autostart',
  SYSTEM_RECONNECT_DB: 'system:reconnect-db',
  SYSTEM_STATUS_EVENT: 'system:status-changed',
  SYSTEM_NAVIGATE_EVENT: 'system:navigate'
} as const