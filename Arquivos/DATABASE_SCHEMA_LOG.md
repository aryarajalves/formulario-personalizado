# Log de Integridade e Histórico de Esquema do Banco de Dados

Registro de migrações e atualizações estruturais do banco de dados (PostgreSQL/SQLite) do **Projeto Base**.

---

### [24/09/2026] - Criação Inicial do Esquema de Usuários e Autenticação
- **Tabelas Criadas:**
  - `users`: Armazena os usuários do sistema com criptografia Argon2id + Pepper.
  - `invites`: Gerenciamento de convites com tempo de expiração e role.
  - `password_reset_tokens`: Tokens seguros para redefinição de senha com validade de 24h.
  - `registration_verifications`: Verificação OTP de 6 dígitos via Brevo API para validação de e-mail.

---

### [24/09/2026] - Sistema de Backup Automático e Histórico (Backblaze B2 / S3)
- **Tabelas Criadas:**
  - `backup_schedules`: Armazena a rotina de agendamento automático de backups (`is_active`, `frequency`, `destination_folder`, `retention_max`, `last_run_at`, `next_run_at`, `updated_at`).
  - `backup_histories`: Histórico de dumps gerados, baixados, restaurados e importados (`filename`, `s3_key`, `file_size_bytes`, `backup_type`, `status`, `error_message`, `created_at`).
- **Script de Migração:** `backend/scripts/migrate_backup_tables.py`

---

### [16/10/2026] - Criação do Módulo de Formulários
- **Tabelas Criadas:**
  - `forms`: Gerenciamento e listagem dos formulários criados (`id`, `title`, `slug`, `status`, `responses_count`, `completion_rate`, `questions`, `webhook_url`, `user_id`, `created_at`, `updated_at`).
  - `form_responses`: Armazenamento individual de submissões de formulários com dados de contato e respostas em JSON (`id`, `form_id`, `contact_name`, `contact_email`, `contact_phone`, `answers`, `created_at`).
- **Script de Migração:** `backend/scripts/create_forms_table.py`, `backend/scripts/add_questions_column.py`, `backend/scripts/add_webhook_column.py`, `backend/scripts/create_form_responses_table.py`---

### [16/10/2026] - Integração com Google Agenda (Google Calendar - OAuth 2.0 Tokens)
- **Tabelas Afetadas:**
  - `forms`: Adicionadas colunas `google_calendar_access_token` (TEXT), `google_calendar_refresh_token` (TEXT) e `google_calendar_token_expiry` (TIMESTAMP).
- **Script de Migração:** `backend/scripts/add_google_calendar_tokens_columns.py`

---

### [16/10/2026] - Telas Finais com Redirecionamento Personalizado
- **Tabelas Afetadas:**
  - `forms`: Adicionada coluna `ending_screens` (JSON DEFAULT '[]').
- **Script de Migração:** `backend/scripts/add_ending_screens_column.py`

---

### [16/10/2026] - Tela de Boas-Vindas (Welcome Screen) com Botão de Início
- **Tabelas Afetadas:**
  - `forms`: Adicionada coluna `welcome_screen` (JSON DEFAULT '{}').
- **Script de Migração:** `backend/scripts/add_welcome_screen_column.py`

---

### [16/10/2026] - Captura de Respostas Parciais, Status de Conclusão e Exportação
- **Tabelas Afetadas:**
  - `form_responses`: Adicionadas colunas `status` (VARCHAR DEFAULT 'CONCLUIDO'), `completion_percent` (FLOAT DEFAULT 100.0) e `updated_at` (TIMESTAMP DEFAULT CURRENT_TIMESTAMP).
- **Script de Migração:** `backend/scripts/add_response_status_and_completion_columns.py`

---

### [17/10/2026] - Personalização de Cores e Temas do Formulário (Design)
- **Tabelas Afetadas:**
  - `forms`: Adicionada coluna `theme` (JSON DEFAULT '{}').
- **Script de Migração:** `backend/scripts/add_theme_column.py`

---

### [17/10/2026] - Otimização de Escalabilidade e Índices de Alta Performance
- **Tabelas Afetadas:**
  - `form_responses`: Criação de índices compostos `idx_form_responses_form_status (form_id, status)` e `idx_form_responses_form_created (form_id, created_at)`.
- **Script de Migração:** `backend/scripts/add_performance_indexes.py`

---

### [17/10/2026] - Histórico e Auditoria de Disparos de Webhook
- **Tabelas Criadas:**
  - `webhook_delivery_logs`: Armazenamento de logs de envio de webhook (`id`, `form_id`, `response_id`, `webhook_url`, `status_code`, `success`, `error_message`, `duration_ms`, `created_at`).
  - Criação do índice `idx_webhook_logs_form_created (form_id, created_at)`.
- **Script de Migração:** `backend/scripts/create_webhook_logs_table.py`








---

### [20/10/2026] - Suporte a Múltiplos Fluxos e Ramificações (Branching)
- **Tabelas Afetadas:**
  - `forms`: Adicionada coluna `flows` (JSON DEFAULT '[]').
- **Script de Migração:** `backend/scripts/add_flows_column.py`

---

### [20/10/2026] - Configurações de Atendimento e Disponibilidade do Expert (Google Calendar)
- **Tabelas Afetadas:**
  - `forms`: Adicionada coluna `google_calendar_settings` (JSON DEFAULT '{}').
- **Script de Migração:** `backend/scripts/add_google_calendar_settings_column.py`

---

### [21/10/2026] - Lembretes e Webhooks Agendados de Reunião
- **Tabelas Criadas:**
  - `scheduled_webhooks`: Armazenamento de disparos de webhook programados (`id`, `form_id`, `response_id`, `reminder_type`, `scheduled_for`, `webhook_url`, `payload`, `status`, `status_code`, `sent_at`, `error_message`, `created_at`).
  - Índices criados: `idx_scheduled_webhooks_pending (status, scheduled_for)` e `idx_scheduled_webhooks_form_id (form_id)`.
- **Script de Migração:** `backend/scripts/add_scheduled_webhooks_table.py`, `backend/scripts/add_status_code_to_scheduled_webhooks.py`

---

### [21/10/2026] - ID de Evento da Google Agenda para Cancelamento / Exclusão
- **Tabelas Afetadas:**
  - `form_responses`: Adicionada coluna `google_calendar_event_id` (VARCHAR(255) NULL) para rastrear e permitir o cancelamento do evento no calendário primário do Google Calendar quando um agendamento for excluído.
- **Script de Migração:** `backend/scripts/add_google_calendar_event_id_column.py`

---

### [11/12/2026] - WhatsApp Opcional e Criação Manual de Usuários
- **Tabelas Afetadas:**
  - `users`: Adicionada coluna `whatsapp` (VARCHAR(30) NULL) para armazenar opcionalmente o número de WhatsApp com DDI + DDD + número dos usuários.
- **Auto-migração no Startup:** Incluída em `backend/app/main.py` (compatível com PostgreSQL e SQLite).
- **Script de Migração:** `backend/scripts/2026_12_11_add_whatsapp_to_users.py`

---

### [11/12/2026] - Monitoramento de Infraestrutura, Picos Diários e Alertas Webhook
- **Tabelas Criadas:**
  - `infrastructure_alert_configs`: Armazena limites e flags de alerta para Pool do Banco, RAM (VPS) e CPU, intervalo anti-spam (`cooldown_minutes`), `webhook_url` e timestamps dos últimos disparos.
  - `infrastructure_daily_peaks`: Armazena os maiores picos diários (RAM, CPU e Pool do PostgreSQL) indexados por `peak_date` (Horário Oficial de Brasília, UTC-3).
- **Auto-migração no Startup:** Garantida via `Base.metadata.create_all` em `backend/app/main.py` (compatível com PostgreSQL e SQLite).
- **Script de Migração:** `backend/scripts/2026_12_11_create_infrastructure_tables.py`

---

### [11/12/2026] - Auditoria de Plataforma (Saúde, Profiler SQL, Integrações e UI Audit)
- **Tabelas Criadas:**
  - `system_health_audits`: Armazena execuções de auditoria (`trigger_type`, `status`, `triggered_by_user_id`, `duration_ms`, `error_count`, `warning_count`, `avg_db_query_ms`, `max_db_query_ms`, `total_sql_queries`, `issues_json`, `perf_metrics_json`, `created_at`) com índice composto `idx_system_health_audits_created_id (created_at, id)`.
- **Auto-migração no Startup:** Garantida via `Base.metadata.create_all` em `backend/app/main.py` (compatível com PostgreSQL e SQLite).
- **Script de Migração:** `backend/scripts/2026_12_11_create_system_health_audits_table.py`

---

### [11/12/2026] - Sistema de White Label (Identidade Visual)
- **Tabelas Criadas:**
  - `branding_settings`: Armazena `app_name`, `logo_filename`, `login_image_filename` e `updated_at`.
- **Auto-migração no Startup:** Garantida via `Base.metadata.create_all` em `backend/app/main.py` (compatível com PostgreSQL e SQLite).
- **Script de Migração:** `backend/scripts/2026_12_11_create_branding_settings_table.py`

---

### [11/12/2026] - Servidor MCP (Model Context Protocol) e Tokens de Acesso
- **Tabelas Criadas:**
  - `mcp_tokens`: Armazena tokens de acesso MCP com hash SHA-256 (`name`, `token_prefix`, `token_hash`, `scopes_json`, `expires_at`, `last_used_at`, `is_active`, `created_by_user_id`, `created_at`).
- **Auto-migração no Startup:** Garantida via `Base.metadata.create_all` em `backend/app/main.py` (compatível com PostgreSQL e SQLite).
- **Script de Migração:** `backend/scripts/2026_12_11_create_mcp_tokens_table.py`

---

### [11/12/2026] - Monitoramento de Erros HTTP (4xx / 429 / 5xx)
- **Tabelas Criadas:**
  - `http_error_logs`: Armazena todos os erros HTTP (`>= 400`) capturados automaticamente pelo middleware (`method`, `path`, `status_code`, `detail`, `client_ip`, `duration_ms`, `created_at`) com índice composto `idx_http_error_logs_created_id (created_at, id)` e índices em `path` e `status_code`.
- **Auto-migração no Startup:** Garantida via `Base.metadata.create_all` em `backend/app/main.py` (compatível com PostgreSQL e SQLite).
- **Script de Migração:** `backend/scripts/2026_12_11_create_http_error_logs_table.py`




