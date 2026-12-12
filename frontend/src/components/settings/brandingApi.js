const parseResponse = async (res, fallbackMsg) => {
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

export const updateBrandingNameApi = async (appName, token) => {
  const res = await fetch('/api/v1/branding', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ app_name: appName }),
  });
  return parseResponse(res, 'Erro ao salvar nome do projeto.');
};

export const uploadBrandingLogoApi = async (file, token) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/v1/branding/upload-logo', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  return parseResponse(res, 'Erro ao enviar logo.');
};

export const resetBrandingLogoApi = async (token) => {
  const res = await fetch('/api/v1/branding/logo', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(res, 'Erro ao restaurar logo padrão.');
};

export const uploadBrandingLoginImageApi = async (file, token) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/v1/branding/upload-login-image', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  return parseResponse(res, 'Erro ao enviar imagem de login.');
};

export const resetBrandingLoginImageApi = async (token) => {
  const res = await fetch('/api/v1/branding/login-image', {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(res, 'Erro ao restaurar imagem padrão da tela de login.');
};
