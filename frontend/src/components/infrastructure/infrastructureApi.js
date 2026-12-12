const parseJsonResponse = async (res, fallbackMessage) => {
  let data = {};
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = { detail: fallbackMessage };
  }
  if (!res.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(' ')
      : data.detail;
    throw new Error(detail || fallbackMessage);
  }
  return data;
};

export const fetchInfrastructureMetricsApi = async (token) => {
  const res = await fetch('/api/v1/infrastructure/metrics', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonResponse(res, 'Erro ao carregar métricas de infraestrutura.');
};

export const saveInfrastructureAlertsApi = async (payload, token) => {
  const res = await fetch('/api/v1/infrastructure/alerts', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res, 'Erro ao salvar configurações de alertas.');
};

export const testInfrastructureWebhookApi = async (webhookUrl, token) => {
  const res = await fetch('/api/v1/infrastructure/alerts/test-webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ webhook_url: webhookUrl }),
  });
  return parseJsonResponse(res, 'Erro ao disparar webhook de teste.');
};
