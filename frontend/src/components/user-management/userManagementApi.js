export const createManualUserApi = async (payload, token) => {
  const res = await fetch('/api/v1/auth/users/manual', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  let data = {};
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = { detail: 'Erro interno no servidor ao criar usuário.' };
  }
  if (!res.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(' ')
      : data.detail;
    throw new Error(detail || 'Erro ao criar usuário manualmente.');
  }
  return data;
};

export const updateUserApi = async (userId, payload, token) => {
  const res = await fetch(`/api/v1/auth/users/${userId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(' ')
      : data.detail;
    throw new Error(detail || 'Erro ao atualizar usuário.');
  }
  return data;
};

export const deleteUserApi = async (userId, token) => {
  const res = await fetch(`/api/v1/auth/users/${userId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Erro ao excluir usuário.');
  return data;
};

export const bulkDeleteUsersApi = async (selectedUserIds, token) => {
  const res = await fetch('/api/v1/auth/users/bulk-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ids: selectedUserIds }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Erro ao excluir usuários.');
  return data;
};

export const deleteInviteApi = async (inviteId, token) => {
  const res = await fetch(`/api/v1/auth/invites/${inviteId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Erro ao excluir convite.');
  return data;
};

export const bulkDeleteInvitesApi = async (selectedInviteIds, token) => {
  const res = await fetch('/api/v1/auth/invites/bulk-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ids: selectedInviteIds }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Erro ao excluir convites.');
  return data;
};
