export function getAppHelpCategories(appName) {
  return [
    {
      id: 'getting-started',
      title: 'Primeiros Passos',
      audience: 'all',
      articles: [
        {
          id: 'overview',
          title: `Visão Geral do ${appName}`,
          summary: `Entenda como o ${appName} funciona e como navegar pelo painel principal.`,
          audience: 'all',
          tags: ['inicio', 'painel', 'visao geral', 'navegacao', 'perfis'],
          purpose: `O ${appName} permite criar formulários interativos pergunta a pergunta com lógica condicional, captura de leads parciais, agendamento automático no Google Agenda e disparo de webhooks em tempo real.`,
          steps: [
            'Na barra lateral esquerda, acesse "Formulários" para visualizar, criar ou editar seus formulários.',
            'Clique em qualquer formulário da listagem para abrir o Editor completo (abas Criar, Design, Integrar, Compartilhar e Resultados).',
            'Use esta "Central de Ajuda" sempre que tiver dúvida sobre algum botão, integração ou comportamento.',
          ],
          tips: [
            'Todas as ações de exclusão pedem confirmação em um pop-up centralizado para evitar remoções acidentais.',
          ],
        },
        {
          id: 'create-first-form',
          title: 'Criando, Importando e Publicando seu Primeiro Formulário',
          summary: 'Passo a passo para criar um novo formulário do zero ou importar um modelo JSON.',
          audience: 'all',
          tags: ['criar formulario', 'novo', 'importar', 'exportar', 'publicar', 'slug'],
          purpose: 'Permite estruturar rapidamente um novo fluxo de captação ou duplicar formulários já validados entre contas via exportação/importação JSON.',
          steps: [
            'Acesse "Formulários" no menu lateral e clique em "+ Novo Formulário".',
            'Digite o título desejado e confirme para abrir o Editor automaticamente.',
            'Para importar um modelo pronto, clique em "Importar" na tela de Formulários e selecione o arquivo .json exportado anteriormente.',
            'Dentro do editor, edite o título no topo e salve suas alterações — o formulário já fica acessível pelo link público (/form/slug).',
          ],
          tips: [
            'Você pode selecionar vários formulários com os checkboxes na listagem para excluí-los em lote.',
          ],
        },
      ],
    },
    {
      id: 'editor-flows',
      title: 'Editor & Fluxos Inteligentes',
      audience: 'all',
      articles: [
        {
          id: 'questions-welcome-ending',
          title: 'Perguntas, Tela de Boas-Vindas e Telas Finais',
          summary: 'Conheça os tipos de perguntas disponíveis e como configurar a entrada e saída do lead.',
          audience: 'all',
          tags: ['perguntas', 'boas vindas', 'welcome', 'tela final', 'campos', 'telefone', 'whatsapp'],
          purpose: 'Organiza a jornada do respondente desde a tela inicial de apresentação até a confirmação final ou redirecionamento externo.',
          steps: [
            'No Editor (aba "Criar"), use o menu esquerdo para ativar ou editar a Tela de Boas-Vindas.',
            'Clique em "+ Adicionar pergunta" para escolher o tipo: texto curto/longo, e-mail, telefone/WhatsApp, múltipla escolha, dropdown, sim/não, data, agendamento ou mensagem de término.',
            'Configure título, descrição, obrigatoriedade e opções no painel lateral direito.',
            'Na parte inferior do menu esquerdo, personalize a Tela Final com mensagem de agradecimento ou URL de redirecionamento automático.',
          ],
          tips: [
            'Perguntas de contato (Nome, E-mail e Telefone/WhatsApp) são reconhecidas automaticamente para preencher os dados do lead nos Resultados e na Google Agenda.',
          ],
        },
        {
          id: 'branching-logic',
          title: 'Fluxos Alternativos, Ramificações e Desqualificação',
          summary: 'Direcione leads para caminhos diferentes conforme a resposta e qualifique contatos automaticamente.',
          audience: 'all',
          tags: ['logica condicional', 'ramificacao', 'fluxos', 'branching', 'desqualificacao', 'pulo', 'salto'],
          purpose: 'Evita perguntas desnecessárias e separa leads qualificados de leads desqualificados com caminhos independentes (Fluxo Principal, Ramificação B, C, etc.).',
          steps: [
            'No menu lateral esquerdo do Editor, crie uma nova ramificação na seção "Fluxos e Ramificações" quando quiser um caminho alternativo.',
            'Selecione uma pergunta da categoria ESCOLHAS (Múltipla Escolha, Dropdown, Escolha com Imagem ou Sim/Não).',
            'No painel direito, abra "Lógica Condicional" e defina para qual fluxo ou pergunta o lead deve pular dependendo da opção marcada.',
            'Para encerrar leads que não têm perfil, adicione o bloco "Mensagem de Término / Desqualificação" (sem campo de texto): nos Resultados ele aparecerá com o selo "Concluído (Não passou)".',
          ],
          tips: [
            'A lógica condicional só é exibida para perguntas da categoria ESCOLHAS (múltipla escolha, dropdown, escolha com imagem e sim/não).',
          ],
        },
        {
          id: 'design-themes',
          title: 'Personalização Visual (Design & Temas)',
          summary: 'Ajuste cores de fundo, botões e textos para combinar com a identidade da sua campanha.',
          audience: 'all',
          tags: ['design', 'tema', 'cores', 'aparencia', 'visual'],
          purpose: 'Permite adaptar a aparência do formulário público sem precisar escrever CSS.',
          steps: [
            'Dentro do Editor, clique na aba "Design" no topo.',
            'Escolha um tema pronto ou personalize individualmente as cores de fundo, texto, destaque e botões.',
            'Confira a prévia instantânea no centro da tela e clique em "Salvar" para publicar o visual.',
          ],
          tips: [
            'Mantenha bom contraste entre a cor de fundo e a cor do texto dos botões para facilitar o preenchimento no celular.',
          ],
        },
      ],
    },
    {
      id: 'sharing-results',
      title: 'Compartilhamento & Resultados',
      audience: 'all',
      articles: [
        {
          id: 'share-form',
          title: 'Como Compartilhar o Link Público do Formulário',
          summary: 'Copie e distribua a URL pública (/form/slug) em anúncios, WhatsApp ou bio.',
          audience: 'all',
          tags: ['compartilhar', 'link', 'url publica', 'slug', 'divulgar'],
          purpose: 'Disponibiliza o formulário responsivo para qualquer pessoa responder sem precisar fazer login.',
          steps: [
            'No Editor, abra a aba "Compartilhar" (ou copie o link diretamente na listagem de Formulários).',
            'Clique em "Copiar Link" para enviar pelo WhatsApp, e-mail ou configurar no botão da sua página de vendas.',
            'Abra o link em uma aba anônima para testar a experiência completa como se fosse um lead.',
          ],
          tips: [
            'O link público conta com cache inteligente para aguentar picos de centenas ou milhares de acessos simultâneos.',
          ],
        },
        {
          id: 'results-partial-export',
          title: 'Resultados, Leads Parciais e Exportação (CSV / PDF)',
          summary: 'Acompanhe respostas concluídas, leads que abandonaram no meio e exporte relatórios.',
          audience: 'all',
          tags: ['resultados', 'respostas', 'parcial', 'concluido', 'nao passou', 'exportar', 'csv', 'pdf'],
          purpose: 'Centraliza todos os contatos capturados, inclusive leads parciais salvos automaticamente a cada pergunta respondida.',
          steps: [
            'No Editor do formulário, acesse a aba "Resultados".',
            'Filtre por status: "Concluído (100%)", "Parcial" (lead que parou no meio) ou "Concluído (Não passou)" (desqualificado).',
            'Clique em qualquer linha para abrir o modal de "Detalhes da Resposta" com todas as perguntas e horário do agendamento em formato brasileiro.',
            'Use os botões de exportação para baixar planilha CSV/Excel ou gerar relatório em PDF.',
          ],
          tips: [
            'Respostas parciais permitem que sua equipe comercial entre em contato mesmo com quem não chegou até a última tela.',
          ],
        },
      ],
    },
    {
      id: 'integrations-calendar',
      title: 'Google Agenda, Lembretes & Webhooks',
      audience: 'all',
      articles: [
        {
          id: 'google-calendar-setup',
          title: 'Conectando e Configurando o Google Agenda',
          summary: 'Configure disponibilidade, turnos com intervalo de almoço, cores e prévia ao vivo.',
          audience: 'all',
          tags: ['google agenda', 'calendar', 'agendamento', 'horarios', 'turnos', 'almoco', 'reuniao', 'cor'],
          purpose: 'Permite que o lead agende reuniões direto no formulário consultando em tempo real os horários livres da sua agenda Google.',
          steps: [
            'No Editor, abra a aba "Integrar" e clique em "Conectar Google Agenda" para autorizar sua conta via OAuth.',
            'Na sub-aba "Horários e Turnos", marque os dias disponíveis, defina a duração (padrão 60 min) e adicione múltiplos turnos (ex.: 09:00–12:00 e 15:00–20:00 — o meio vira intervalo automaticamente).',
            'Na sub-aba "Personalização do Evento", configure título (com tags {nome}, {formulario}), descrição ({email}, {telefone}, {respostas}) e a cor do evento (o sistema adiciona um emoji colorido no título para o convidado ver a mesma cor).',
            'Use a sub-aba "Prévia do Calendário" para testar exatamente como o respondente verá os horários livres e acompanhe as reuniões na sub-aba "Agendamentos".',
          ],
          tips: [
            'Horários que já têm compromisso na sua Google Agenda somem automaticamente para o lead — nunca ocorre agendamento duplo.',
            'Ao excluir um agendamento na sub-aba "Agendamentos", o evento também é cancelado na Google Agenda e os lembretes pendentes são removidos.',
          ],
        },
        {
          id: 'webhooks-and-reminders',
          title: 'Webhooks e Lembretes Automáticos (ZapVoice / n8n)',
          summary: 'Dispare automações no envio do formulário e lembretes antes da reunião.',
          audience: 'all',
          tags: ['webhook', 'lembrete', 'zapvoice', 'zapjords', 'n8n', 'make', 'automacao', 'disparo'],
          purpose: 'Integra automaticamente novos leads e lembretes de reunião com ferramentas de WhatsApp (ZapVoice/ZapJords), n8n, Make ou CRMs.',
          steps: [
            'Na aba "Integrar" do formulário, informe a URL do seu Webhook (HTTPS) e clique em "Testar Webhook" para validar o recebimento.',
            'Na sub-aba "Lembretes" do card Google Agenda, ative independentemente o "Lembrete Matinal" (no dia da reunião, ex.: 09:00) e o "Lembrete de Antecedência" (ex.: 30 min antes).',
            'Personalize o nome do evento enviado no JSON (ex.: lembrete_dia e lembrete_30min) e use "Testar No Dia" / "Testar Antecedência" para mapear no ZapVoice/n8n.',
            'Acompanhe o histórico de disparos (Agendados, Disparados e Erros), podendo editar contato/horário ou disparar manualmente quando necessário.',
          ],
          tips: [
            'Se um lead agendar para hoje às 15:00 quando já forem 11:00, o lembrete matinal das 09:00 é ignorado automaticamente (não dispara atrasado).',
          ],
        },
      ],
    },
  ];
}
