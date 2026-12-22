import {
  InventoryItem,
  ItemCategory,
  ManagedUser,
  PackageLineItem,
  RentalOrder,
  RentalPackage,
  SessionUser,
  UserRole,
} from '../types/rental';

let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error de servidor (${res.status})`);
  }
  return data;
}

export async function fetchAuthStatus(): Promise<{
  needsSetup: boolean;
  hasWorkerConfigured: boolean;
  envManaged: boolean;
}> {
  return apiRequest('/api/auth/status');
}

export async function setupInitialAccounts(params: {
  adminUsername: string;
  adminPassword: string;
  workerUsername: string;
  workerPassword: string;
}): Promise<{ token: string; user: SessionUser }> {
  const data = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<{ token: string; user: SessionUser }> {
  const data = await apiRequest<{ token: string; user: SessionUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchSharedState(): Promise<{
  orders: RentalOrder[];
  inventory: InventoryItem[];
  packages: RentalPackage[];
}> {
  return apiRequest('/api/state');
}

export async function createServerOrder(
  orderData: Omit<
    RentalOrder,
    'id' | 'folio' | 'createdAt' | 'alarmAckAt' | 'alarmSnoozedUntil'
  >
): Promise<{ order: RentalOrder }> {
  return apiRequest('/api/orders', {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
}

export async function updateServerOrder(
  id: string,
  patch: Partial<RentalOrder>
): Promise<{ order: RentalOrder }> {
  return apiRequest(`/api/orders/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function deleteServerOrder(id: string): Promise<{ ok: boolean }> {
  return apiRequest(`/api/orders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createServerInventoryItem(params: {
  name: string;
  category: ItemCategory;
  unitPrice: number;
  totalStock: number;
  description: string;
}): Promise<{ item: InventoryItem; inventory: InventoryItem[] }> {
  return apiRequest('/api/inventory', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function updateServerInventoryItem(
  id: string,
  patch: {
    name?: string;
    category?: ItemCategory;
    description?: string;
    unitPrice?: number;
    totalStock?: number;
  }
): Promise<{ item: InventoryItem; inventory: InventoryItem[] }> {
  return apiRequest(`/api/inventory/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function deleteServerInventoryItem(
  id: string
): Promise<{ ok: boolean; inventory: InventoryItem[] }> {
  return apiRequest(`/api/inventory/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function createServerPackage(params: {
  name: string;
  description: string;
  price: number;
  items: PackageLineItem[];
}): Promise<{ pkg: RentalPackage; packages: RentalPackage[] }> {
  return apiRequest('/api/packages', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function updateServerPackage(
  id: string,
  patch: {
    name?: string;
    description?: string;
    price?: number;
    items?: PackageLineItem[];
  }
): Promise<{ pkg: RentalPackage; packages: RentalPackage[] }> {
  return apiRequest(`/api/packages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function deleteServerPackage(
  id: string
): Promise<{ ok: boolean; packages: RentalPackage[] }> {
  return apiRequest(`/api/packages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function broadcastServerAlert(params: {
  title: string;
  message: string;
  orderId?: string;
}): Promise<{ ok: boolean; connectedDevices: number }> {
  return apiRequest('/api/alerts/broadcast', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchManagedUsers(): Promise<{ users: ManagedUser[] }> {
  return apiRequest('/api/users');
}

export async function saveManagedUser(params: {
  username: string;
  displayName: string;
  password: string;
  role: UserRole;
}): Promise<{ users: ManagedUser[] }> {
  return apiRequest('/api/users', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
