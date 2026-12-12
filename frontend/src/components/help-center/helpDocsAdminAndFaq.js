export function getAdminAndFaqHelpCategories(appName) {
  return [
    {
      id: 'settings-team',
      title: 'Configurações & Equipe',
      audience: 'admin',
      articles: [
        {
          id: 'white-label',
          title: 'White Label (Nome, Logo, Favicon e Tela de Login)',
          summary: 'Personalize a identidade visual completa do sistema com a sua marca.',
          audience: 'admin',
          tags: ['white label', 'logo', 'favicon', 'marca', 'tela de login', 'configuracoes'],
          purpose: `Permite substituir o nome "${appName}", o ícone lateral (que também vira o favicon do navegador) e a imagem da tela de login sem mexer em código.`,
          steps: [
            'Acesse "Configurações" no menu lateral (aba "White Label").',
            'Altere o "Nome do Projeto" e clique em "Salvar Nome" — o menu lateral, o login e a aba do navegador atualizam na hora.',
            'Em "Logo & Favicon", clique em "Enviar Nova Logo" (PNG, JPG ou WEBP até 2 MB). Ela será aplicada no menu, no login e no favicon.',
            'Em "Imagem da Tela de Login", envie sua arte horizontal (até 5 MB) ou clique em "Restaurar Padrão" para voltar à ilustração 3D padrão.',
          ],
          tips: [
            'Por segurança, arquivos SVG e HTML são bloqueados no upload — utilize sempre PNG, JPG ou WEBP.',
          ],
        },
        {
          id: 'user-management',
          title: 'Gestão de Usuários: Criar Manualmente vs Convidar por Link',
          summary: 'Adicione membros da equipe rapidamente ou envie links de convite com expiração.',
          audience: 'superadmin',
          tags: ['usuarios', 'criar usuario', 'convite', 'whatsapp', 'senha', 'redefinir senha', 'admin'],
          purpose: 'Controla quem tem acesso ao painel, seus perfis (Usuário comum ou Admin) e contato de WhatsApp.',
          steps: [
            'Acesse "Gestão de Usuário" na seção ADMINISTRAÇÃO.',
            'Para cadastro imediato sem verificação de e-mail, clique em "Criar Usuário Manualmente", preencha Nome, E-mail, Perfil, WhatsApp opcional (DDI + DDD + número) e uma senha forte de 12+ caracteres (ou clique em "Gerar senha forte").',
            'Para que a própria pessoa crie a senha, clique em "Convidar Usuário", escolha o perfil e o tempo de expiração, e copie o link gerado.',
            'Na tabela de "Usuários Criados", você pode editar perfil e WhatsApp, gerar link de "Redefinir Senha" ou excluir contas.',
          ],
          tips: [
            'O perfil Super Admin é protegido e nunca pode ser criado via convite, criação manual ou editado por outros usuários.',
          ],
        },
        {
          id: 'mcp-tokens',
          title: 'Conexão MCP & Tokens de Acesso (Assistentes de IA)',
          summary: 'Conecte agentes de IA (OpenBot, Claude, n8n) via Streamable HTTP com escopos granulares.',
          audience: 'superadmin',
          tags: ['mcp', 'token', 'ia', 'assistente', 'openbot', 'claude', 'n8n', 'escopos'],
          purpose: `Expõe de forma segura 16 ferramentas do ${appName} (usuários, convites, formulários, leads, agendamentos, auditoria e logs) para agentes de IA.`,
          steps: [
            'Acesse "Configurações" → sub-aba "MCP & Tokens".',
            'Copie a "URL do servidor MCP" (terminando em /mcp) e o cabeçalho "Authorization".',
            'Clique em "+ Gerar token", dê um nome, defina a validade e marque exatamente quais ferramentas aquele token poderá executar.',
            'Copie o token completo (prefixo form_...) assim que ele for criado — por segurança, ele só é exibido uma única vez — e configure no cliente MCP como "Bearer <seu token>".',
          ],
          tips: [
            'Para que links de convite e formulários gerados pelo MCP venham com domínio completo, configure PUBLIC_APP_URL no .env do servidor.',
          ],
        },
      ],
    },
    {
      id: 'server-ops',
      title: 'Servidor, Logs & Saúde',
      audience: 'superadmin',
      articles: [
        {
          id: 'infrastructure-monitor',
          title: 'Infraestrutura (RAM, CPU, Pool PostgreSQL e Alertas)',
          summary: 'Monitore recursos do servidor em tempo real e receba alertas antes de qualquer sobrecarga.',
          audience: 'superadmin',
          tags: ['infraestrutura', 'ram', 'cpu', 'pico', 'pool', 'postgresql', 'alerta', 'webhook'],
          purpose: 'Exibe consumo de memória RAM, processamento de CPU, picos de 24h (Horário de Brasília), conexões do banco e tamanho em disco.',
          steps: [
            'Abra "Servidor e Logs" → "Infraestrutura".',
            'Na sub-aba "Recursos do Servidor (RAM & CPU)", acompanhe uso atual e maiores picos do dia.',
            'Na sub-aba "Conexões & Banco (PostgreSQL)", confira o uso do Pool de conexões e o tamanho do banco no disco.',
            'Na sub-aba "Configurações de Alertas (Webhook)", defina as porcentagens de alerta (Pool, RAM, CPU), escolha o Cooldown anti-spam, cole sua URL de Webhook, clique em "Testar Webhook" e salve.',
          ],
          tips: [
            'O monitor verifica os recursos automaticamente a cada 60 segundos em segundo plano e respeita o intervalo anti-spam configurado.',
          ],
        },
        {
          id: 'backup-logs-audit-errors',
          title: 'Backup Automático, Logs, Auditoria de Plataforma e Erros HTTP',
          summary: 'Proteja seus dados na nuvem e diagnostique qualquer problema do sistema em segundos.',
          audience: 'superadmin',
          tags: ['backup', 's3', 'backblaze', 'logs', 'auditoria', 'erros http', '429', '500'],
          purpose: 'Reúne todas as ferramentas de confiabilidade, diagnóstico e recuperação do servidor no menu "Servidor e Logs".',
          steps: [
            'Backup Automático: configure a frequência de dumps do PostgreSQL para o Backblaze B2/S3, faça backups manuais ou restaure um dump salvo.',
            'Gerenciamento de logs: visualize logs dos contêineres (backend, frontend, banco) com filtro por data e nível.',
            'Auditoria de Plataforma: clique em "Executar Auditoria Completa" para validar consultas SQL, integrações e varrer todas as telas e botões automaticamente em segundo plano; use "Copiar Relatório" para compartilhar o diagnóstico.',
            'Erros HTTP: acompanhe todas as falhas 4xx, 429 (Rate Limit) e 5xx capturadas automaticamente, filtre por rota/status ou clique em "Copiar Erros".',
          ],
          tips: [
            'A Auditoria de Plataforma nunca clica em botões destrutivos (excluir, salvar, disparar ou backup) — ela testa apenas navegação segura.',
          ],
        },
      ],
    },
    {
      id: 'faq',
      title: 'Dúvidas Frequentes (FAQ)',
      audience: 'all',
      articles: [
        {
          id: 'faq-common',
          title: 'Perguntas Frequentes & Solução Rápida de Problemas',
          summary: 'Respostas diretas para as dúvidas mais comuns no uso diário da plataforma.',
          audience: 'all',
          tags: ['faq', 'duvidas', 'ajuda', 'erro', 'problema', 'condicional', 'horario', 'sessao'],
          purpose: 'Resolve rapidamente as situações mais frequentes sem precisar abrir chamado técnico.',
          steps: [
            'Por que a Lógica Condicional não aparece na minha pergunta? — Ela é exibida exclusivamente em perguntas da categoria ESCOLHAS (Múltipla Escolha, Dropdown, Escolha com Imagem e Sim/Não).',
            'Por que um horário não apareceu disponível no calendário? — O sistema oculta automaticamente horários que tenham qualquer conflito na sua Google Agenda conectada ou que caiam dentro do intervalo entre turnos (ex.: almoço).',
            'Por que o formulário mostra "Concluído (Não passou)" nos Resultados? — Significa que o lead foi direcionado para um bloco de "Mensagem de Término / Desqualificação" durante o fluxo.',
            'Os leads que não terminaram o formulário são perdidos? — Não! A cada resposta o sistema salva automaticamente um registro "Parcial" na aba Resultados.',
            'Por que o meu usuário não desloga automaticamente? — Quando ACCESS_TOKEN_EXPIRE_MINUTES=0 está definido no servidor, a sessão permanece ativa indefinidamente até clicar em "Sair".',
          ],
          tips: [
            'Se encontrar qualquer erro inesperado em alguma tela, o Super Admin pode conferir o detalhe exato em "Servidor e Logs → Erros HTTP" ou rodar a "Auditoria de Plataforma".',
          ],
        },
      ],
    },
  ];
}
