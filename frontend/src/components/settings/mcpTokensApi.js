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

export const fetchMcpInfoApi = async (token) => {
  const res = await fetch('/api/v1/mcp-tokens/info', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao carregar informações do servidor MCP.');
};

export const fetchMcpTokensApi = async (token) => {
  const res = await fetch('/api/v1/mcp-tokens', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao carregar tokens MCP.');
};

export const createMcpTokenApi = async (payload, token) => {
  const res = await fetch('/api/v1/mcp-tokens', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJson(res, 'Erro ao gerar token MCP.');
};

export const deleteMcpTokenApi = async (tokenId, token) => {
  const res = await fetch(`/api/v1/mcp-tokens/${tokenId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJson(res, 'Erro ao revogar token MCP.');
};
