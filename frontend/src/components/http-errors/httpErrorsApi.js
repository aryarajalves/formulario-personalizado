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

export const fetchHttpErrorsApi = async ({ page = 1, limit = 20, search = '', statusFilter = 'all' }, token) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    status_filter: statusFilter,
  });
  if (search.trim()) {
    params.set('search', search.trim());
  }
  const res = await fetch(`/api/v1/http-errors?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao carregar registros de erros HTTP.');
};

export const deleteHttpErrorApi = async (errorId, token) => {
  const res = await fetch(`/api/v1/http-errors/${errorId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao excluir registro HTTP.');
};

export const bulkDeleteHttpErrorsApi = async (ids, token) => {
  const res = await fetch('/api/v1/http-errors/bulk-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ids }),
  });
  return parseJson(res, 'Erro ao excluir registros selecionados.');
};

export const clearAllHttpErrorsApi = async (token) => {
  const res = await fetch('/api/v1/http-errors', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao limpar histórico de erros HTTP.');
};
