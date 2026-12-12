---
trigger: always_on
---

# Regra de Reinício e Validação de Serviços

1. **Atualizações com Hot Reload (HMR / Watcher):**
   - Apenas quando o serviço estiver rodando com volume mapeado e hot reload real ativo, o código sincroniza sem precisar recriar o contêiner.

2. **Rebuild e reinício automático (obrigatório inclusive no Modo Rápido):**
   - Sempre que uma alteração no backend ou frontend exigir rebuild da imagem ou reinício do contêiner para refletir para o usuário (como o `formulario_frontend` em Nginx/build estático, backend sem reload ativo, dependências, Dockerfile ou variáveis de ambiente), reconstrua e/ou reinicie automaticamente os contêineres afetados antes de responder.
   - Sempre validar após o reinício se as portas afetadas estão respondendo (HTTP 200).
