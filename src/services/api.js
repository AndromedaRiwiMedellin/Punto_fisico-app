export const API_URL = import.meta.env.VITE_API_URL;

export const getImageUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${API_URL}${path.startsWith('/') ? '' : '/'}${path}`;
};

export const fetchEvents = async () => {
  const response = await fetch(`${API_URL}/events`);
  if (!response.ok) throw new Error('Failed to fetch events');
  const data = await response.json();
  // Normalize EventSummaryResponse { event, areas } -> flat event object with eventAreas
  return data.map(item => {
    if (item && item.event) {
      return { ...item.event, eventAreas: item.areas ?? [] };
    }
    return item; // already flat (backward compat)
  });
};

export const fetchEventDetails = async (id) => {
  const response = await fetch(`${API_URL}/events/${id}`);
  if (!response.ok) throw new Error('Failed to fetch event details');
  return response.json();
};

export const checkEmail = async (email) => {
  const response = await fetch(`${API_URL}/auth/check-email?email=${encodeURIComponent(email)}`);
  if (!response.ok) throw new Error('Failed to check email');
  return response.json();
};

export const purchasePosTickets = async (email, fullName, phone, eventId, areaId, seats, sellerId) => {
  const response = await fetch(`${API_URL}/tickets/purchase-pos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, fullName, phone, eventId, areaId, seats, sellerId })
  });
  if (!response.ok) throw new Error('Failed to purchase tickets');
  return response.json();
};

export const fetchTicket = async (id) => {
  const response = await fetch(`${API_URL}/tickets/${id}`);
  if (!response.ok) throw new Error('Failed to fetch ticket');
  return response.json();
};

export const printTicketDirect = async (id) => {
  const response = await fetch(`${API_URL}/tickets/${id}/print`, { method: 'POST' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Error al imprimir');
  return data;
};

export const posLogin = async (email, password) => {
  const response = await fetch(`${API_URL}/auth/pos-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Error en el login');
  return data;
};

export const fetchDailySales = async (sellerId, date = null) => {
  let url = `${API_URL}/tickets/daily-sales?sellerId=${sellerId}`;
  if (date) url += `&date=${date}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to fetch daily sales');
  return response.json();
};
