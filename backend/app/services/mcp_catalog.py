"""
Catálogo oficial de ferramentas (tools) expostas pelo servidor MCP do Formulario.
"""
from typing import Any, Dict, List

MCP_TOOLS_CATALOG: List[Dict[str, Any]] = [
    # 1. Gestão de Usuários & Convites
    {
        "name": "list_users",
        "label": "Listar Usuários",
        "group": "users",
        "group_label": "Gestão de Usuários & Convites",
        "description": "Lista os usuários cadastrados (nome, e-mail, WhatsApp, perfil e status).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "role": {"type": "string", "enum": ["superadmin", "admin", "user"]},
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50},
            },
        },
    },
    {
        "name": "create_user_manual",
        "label": "Criar Usuário Manualmente",
        "group": "users",
        "group_label": "Gestão de Usuários & Convites",
        "description": "Cria um usuário ativo imediatamente (sem verificação de e-mail). Requer senha forte de 12+ caracteres.",
        "inputSchema": {
            "type": "object",
            "required": ["name", "email", "password"],
            "properties": {
                "name": {"type": "string", "minLength": 2, "maxLength": 120},
                "email": {"type": "string", "format": "email"},
                "password": {"type": "string", "minLength": 12, "maxLength": 128},
                "role": {"type": "string", "enum": ["user", "admin"], "default": "user"},
                "whatsapp": {"type": "string", "maxLength": 30},
            },
        },
    },
    {
        "name": "list_invites",
        "label": "Listar Convites",
        "group": "users",
        "group_label": "Gestão de Usuários & Convites",
        "description": "Lista os convites gerados, status de uso, e-mail que utilizou e expiração.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50},
            },
        },
    },
    {
        "name": "create_invite_link",
        "label": "Gerar Link de Convite",
        "group": "users",
        "group_label": "Gestão de Usuários & Convites",
        "description": "Gera um link de convite para cadastro de usuário comum ou admin.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "role": {"type": "string", "enum": ["user", "admin"], "default": "user"},
                "duration_hours": {"type": "integer", "minimum": 1, "maximum": 720, "default": 24},
            },
        },
    },
    {
        "name": "generate_password_reset_link",
        "label": "Gerar Link de Redefinição de Senha",
        "group": "users",
        "group_label": "Gestão de Usuários & Convites",
        "description": "Gera um link seguro (validade 24h) para redefinição de senha de um usuário não-superadmin.",
        "inputSchema": {
            "type": "object",
            "required": ["user_id"],
            "properties": {
                "user_id": {"type": "integer", "minimum": 1},
            },
        },
    },
    # 2. Formulários
    {
        "name": "list_forms",
        "label": "Listar Formulários",
        "group": "forms",
        "group_label": "Formulários",
        "description": "Lista os formulários com título, slug, status, total de respostas e link público.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 50},
            },
        },
    },
    {
        "name": "get_form",
        "label": "Detalhes do Formulário",
        "group": "forms",
        "group_label": "Formulários",
        "description": "Retorna os detalhes completos de um formulário (perguntas, fluxos, webhook e status).",
        "inputSchema": {
            "type": "object",
            "required": ["form_id"],
            "properties": {
                "form_id": {"type": "integer", "minimum": 1},
            },
        },
    },
    {
        "name": "create_form",
        "label": "Criar Formulário",
        "group": "forms",
        "group_label": "Formulários",
        "description": "Cria um novo formulário com título e opcionalmente URL de webhook.",
        "inputSchema": {
            "type": "object",
            "required": ["title"],
            "properties": {
                "title": {"type": "string", "minLength": 2, "maxLength": 150},
                "webhook_url": {"type": "string", "maxLength": 500},
            },
        },
    },
    {
        "name": "update_form",
        "label": "Atualizar Formulário",
        "group": "forms",
        "group_label": "Formulários",
        "description": "Atualiza título, status ou URL de webhook de um formulário existente.",
        "inputSchema": {
            "type": "object",
            "required": ["form_id"],
            "properties": {
                "form_id": {"type": "integer", "minimum": 1},
                "title": {"type": "string", "minLength": 2, "maxLength": 150},
                "status": {"type": "string", "enum": ["PUBLICADO", "RASCUNHO", "PAUSADO"]},
                "webhook_url": {"type": "string", "maxLength": 500},
            },
        },
    },
    # 3. Respostas & Leads
    {
        "name": "list_form_responses",
        "label": "Listar Respostas / Leads",
        "group": "responses",
        "group_label": "Respostas & Leads",
        "description": "Lista leads e respostas de um formulário com paginação e filtro de status.",
        "inputSchema": {
            "type": "object",
            "required": ["form_id"],
            "properties": {
                "form_id": {"type": "integer", "minimum": 1},
                "status": {"type": "string", "enum": ["CONCLUIDO", "PARCIAL", "DESQUALIFICADO"]},
                "page": {"type": "integer", "minimum": 1, "default": 1},
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
            },
        },
    },
    {
        "name": "list_webhook_logs",
        "label": "Histórico de Webhooks",
        "group": "responses",
        "group_label": "Respostas & Leads",
        "description": "Consulta os últimos disparos de webhook de um formulário (sucessos e erros).",
        "inputSchema": {
            "type": "object",
            "required": ["form_id"],
            "properties": {
                "form_id": {"type": "integer", "minimum": 1},
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
            },
        },
    },
    # 4. Google Agenda & Lembretes
    {
        "name": "list_form_bookings",
        "label": "Listar Agendamentos",
        "group": "calendar",
        "group_label": "Google Agenda & Lembretes",
        "description": "Lista reuniões/agendamentos realizados em um formulário.",
        "inputSchema": {
            "type": "object",
            "required": ["form_id"],
            "properties": {
                "form_id": {"type": "integer", "minimum": 1},
                "page": {"type": "integer", "minimum": 1, "default": 1},
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
            },
        },
    },
    {
        "name": "list_form_reminders",
        "label": "Listar Lembretes Agendados",
        "group": "calendar",
        "group_label": "Google Agenda & Lembretes",
        "description": "Lista lembretes de reunião agendados ou disparados de um formulário.",
        "inputSchema": {
            "type": "object",
            "required": ["form_id"],
            "properties": {
                "form_id": {"type": "integer", "minimum": 1},
                "status": {"type": "string", "enum": ["PENDING", "SENT", "FAILED"]},
                "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
            },
        },
    },
    {
        "name": "dispatch_reminder",
        "label": "Disparar Lembrete Manualmente",
        "group": "calendar",
        "group_label": "Google Agenda & Lembretes",
        "description": "Dispara imediatamente o webhook de um lembrete agendado específico.",
        "inputSchema": {
            "type": "object",
            "required": ["reminder_id"],
            "properties": {
                "reminder_id": {"type": "integer", "minimum": 1},
            },
        },
    },
    # 5. Auditoria & Logs
    {
        "name": "run_system_audit",
        "label": "Executar Auditoria de Plataforma",
        "group": "ops",
        "group_label": "Auditoria & Logs",
        "description": "Executa a auditoria de backend (Profiler SQL, Savepoint e Saúde das Integrações).",
        "inputSchema": {
            "type": "object",
            "properties": {},
        },
    },
    {
        "name": "get_container_logs",
        "label": "Ler Logs dos Contêineres",
        "group": "ops",
        "group_label": "Auditoria & Logs",
        "description": "Lê as últimas linhas de log do backend, frontend ou banco de dados.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "service": {"type": "string", "enum": ["backend", "frontend", "db"], "default": "backend"},
                "tail": {"type": "integer", "minimum": 10, "maximum": 300, "default": 80},
            },
        },
    },
]

MCP_TOOL_NAMES = {tool["name"] for tool in MCP_TOOLS_CATALOG}
MCP_TOOL_BY_NAME = {tool["name"]: tool for tool in MCP_TOOLS_CATALOG}
