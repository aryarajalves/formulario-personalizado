const parseJson = async (res, fallbackMsg) => {
  let data = {};
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = { detail: fallbackMsg };
  }
  if (!res.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(' ')
      : data.detail;
    throw new Error(detail || fallbackMsg);
  }
  return data;
};

export const runBackendAuditApi = async (token) => {
  const res = await fetch('/api/v1/system-audit/run', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao executar auditoria de backend.');
};

export const attachUiAuditApi = async (auditId, uiReport, token) => {
  const res = await fetch(`/api/v1/system-audit/history/${auditId}/ui-audit`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(uiReport),
  });
  return parseJson(res, 'Erro ao anexar relatório de interface.');
};

export const fetchAuditHistoryApi = async (page = 1, limit = 10, token) => {
  const res = await fetch(`/api/v1/system-audit/history?page=${page}&limit=${limit}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao carregar histórico de auditorias.');
};

export const deleteAuditRecordApi = async (auditId, token) => {
  const res = await fetch(`/api/v1/system-audit/history/${auditId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao excluir registro de auditoria.');
};
