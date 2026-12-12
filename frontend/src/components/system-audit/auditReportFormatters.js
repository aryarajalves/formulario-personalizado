export function formatUiAuditReportForCopy(audit) {
  if (!audit) return '';
  const uiAudit = audit.perf_metrics_json?.ui_audit;
  const sections = uiAudit?.sections || [];
  const errored = sections.filter((s) => s.status === 'error' || (s.errors && s.errors.length > 0));

  const lines = [
    `=== RELATÓRIO DE AUDITORIA DE PLATAFORMA (#${audit.id}) ===`,
    `Status: ${String(audit.status || '').toUpperCase()} | Erros: ${audit.error_count} | Avisos: ${audit.warning_count} | Duração: ${audit.duration_ms} ms`,
    '',
  ];

  if (errored.length > 0) {
    lines.push('--- ERROS ENCONTRADOS NA VARREDURA DE TELAS ---');
    errored.forEach((sec) => {
      lines.push(`• ${sec.label} (${sec.buttons_tested} botões, ${sec.duration_ms} ms):`);
      (sec.errors || []).forEach((err) => {
        lines.push(`   - [${(err.kind || 'erro').toUpperCase()}] ${err.message}`);
      });
    });
    lines.push('');
  }

  lines.push('--- DETALHAMENTO POR SEÇÃO ---');
  sections.forEach((sec) => {
    lines.push(
      `• [${sec.status === 'ok' ? 'OK' : 'ERRO'}] ${sec.label} — ${sec.buttons_tested} botão(ões) testado(s) em ${sec.duration_ms} ms`
    );
  });

  return lines.join('\n');
}

export function formatIssuesForCopy(issues = [], filterLabel = 'Todos') {
  if (!issues.length) {
    return `Nenhum problema encontrado no filtro "${filterLabel}".`;
  }

  const lines = [`=== PROBLEMAS DETECTADOS (Filtro: ${filterLabel}) ===`, ''];
  issues.forEach((issue, idx) => {
    const entityInfo = issue.entity_title
      ? ` | Entidade: ${issue.entity_title} (ID: ${issue.entity_id || '—'})`
      : '';
    lines.push(
      `${idx + 1}. [${String(issue.severity || 'warning').toUpperCase()}] ${issue.category} — ${issue.section}${entityInfo}`
    );
    lines.push(`   Problema: ${issue.message}`);
    lines.push(`   Como resolver: ${issue.recommendation}`);
    lines.push('');
  });
  return lines.join('\n');
}
