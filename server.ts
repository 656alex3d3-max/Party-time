import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

type Role = 'admin' | 'trabajador';
type OrderStatus = 'pendiente' | 'en_curso' | 'entregado' | 'recogido' | 'cancelado';
type ItemCategory = 'sillas' | 'mesas' | 'brincabrincas' | 'calentones' | 'carpas' | 'otro';
const VALID_CATEGORIES: ItemCategory[] = [
  'sillas',
  'mesas',
  'brincabrincas',
  'calentones',
  'carpas',
  'otro',
];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  'pendiente',
  'en_curso',
  'entregado',
  'recogido',
  'cancelado',
];

interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  unitPrice: number;
  totalStock: number;
  description: string;
}

interface RentalLineItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

interface RentalOrder {
  id: string;
  folio: string;
  clientName: string;
  clientPhone: string;
  eventType: string;
  address: string;
  deliveryDate: string;
  deliveryTime: string;
  pickupDate: string;
  pickupTime: string;
  items: RentalLineItem[];
  totalAmount: number;
  depositAmount: number;
  status: OrderStatus;
  notes: string;
  alarmEnabled: boolean;
  alarmAckAt: string | null;
  alarmSnoozedUntil: string | null;
  createdAt: string;
}

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  passwordHash: string;
  createdAt: string;
}

interface PackageLineItem {
  itemId: string;
  name: string;
  quantity: number;
}

interface RentalPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  items: PackageLineItem[];
  createdAt: string;
}

interface StoreData {
  users: StoredUser[];
  inventory: InventoryItem[];
  packages: RentalPackage[];
  orders: RentalOrder[];
}

interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
}

interface AuthenticatedRequest extends Request {
  user?: SessionUser;
}

interface ConnectedClientMeta {
  clientId: string;
  userId: string;
  username: string;
  displayName: string;
  role: Role;
  connectedAt: string;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

// Ephemeral in-memory fallback if SESSION_SECRET is not set in environment
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

function isValidCategory(value: unknown): value is ItemCategory {
  return typeof value === 'string' && VALID_CATEGORIES.includes(value as ItemCategory);
}

function isValidOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && VALID_ORDER_STATUSES.includes(value as OrderStatus);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeCompareSecret(input: string, envSecret: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envSecret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function loadStore(): StoreData {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      users: [],
      inventory: [],
      packages: [],
      orders: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      packages: Array.isArray(parsed.packages) ? parsed.packages : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return {
      users: [],
      inventory: [],
      packages: [],
      orders: [],
    };
  }
}

function saveStore(store: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.tmp.json`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep) || !STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function signSessionToken(user: SessionUser): string {
  const payload = {
    sub: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 días
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sigB64] = token.split('.');
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub: string;
      username: string;
      displayName: string;
      role: Role;
      exp: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.role !== 'admin' && parsed.role !== 'trabajador') return null;
    return {
      id: parsed.sub,
      username: parsed.username,
      displayName: parsed.displayName,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

async function startServer(): Promise<void> {
  const store = loadStore();
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Map<WebSocket, ConnectedClientMeta>();

  function getOnlineDevices() {
    return Array.from(clients.values()).map((c) => ({
      clientId: c.clientId,
      username: c.username,
      displayName: c.displayName,
      role: c.role,
      connectedAt: c.connectedAt,
    }));
  }

  function broadcastWs(eventPayload: Record<string, unknown>): void {
    const serialized = JSON.stringify(eventPayload);
    for (const ws of clients.keys()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }

  server.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost';
      const url = new URL(request.url || '/', `http://${host}`);
      if (url.pathname !== '/ws') {
        return;
      }

      const token = url.searchParams.get('token') || undefined;
      const user = verifySessionToken(token);
      if (!user) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, user);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, user: SessionUser) => {
    const meta: ConnectedClientMeta = {
      clientId: `dev-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      connectedAt: new Date().toISOString(),
    };
    clients.set(ws, meta);

    ws.send(
      JSON.stringify({
        type: 'init',
        orders: store.orders,
        inventory: store.inventory,
        packages: store.packages,
        devices: getOnlineDevices(),
      })
    );

    broadcastWs({
      type: 'presence:update',
      devices: getOnlineDevices(),
    });

    ws.on('close', () => {
      clients.delete(ws);
      broadcastWs({
        type: 'presence:update',
        devices: getOnlineDevices(),
      });
    });

    ws.on('error', () => {
      clients.delete(ws);
    });
  });

  // Heartbeat to detect dropped mobile/browser sockets
  setInterval(() => {
    for (const ws of clients.keys()) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }
  }, 25000);

  function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const user = verifySessionToken(token);
    if (!user) {
      res.status(401).json({ error: 'Sesión no válida o expirada. Inicia sesión.' });
      return;
    }
    req.user = user;
    next();
  }

  function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    if (!req.user || req.user.role !== 'admin') {
      res.status(403).json({ error: 'Acción permitida solo para el usuario administrador.' });
      return;
    }
    next();
  }

  function needsInitialSetup(): boolean {
    const envAdmin = (process.env.ADMIN_PASSCODE || '').trim();
    if (envAdmin.length > 0) return false;
    return !store.users.some((u) => u.role === 'admin');
  }

  // --- Auth Routes ---
  app.get('/api/auth/status', (_req, res) => {
    const envAdminSet = (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    const envWorkerSet = (process.env.WORKER_PASSCODE || '').trim().length > 0;
    res.json({
      needsSetup: needsInitialSetup(),
      hasWorkerConfigured:
        envWorkerSet || store.users.some((u) => u.role === 'trabajador'),
      envManaged: envAdminSet,
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (!needsInitialSetup()) {
      res.status(403).json({ error: 'La configuración inicial ya fue completada.' });
      return;
    }

    const body = req.body as {
      adminUsername?: unknown;
      adminPassword?: unknown;
      workerUsername?: unknown;
      workerPassword?: unknown;
    };

    const adminUsername =
      typeof body.adminUsername === 'string' && body.adminUsername.trim()
        ? body.adminUsername.trim().toLowerCase()
        : 'admin';
    const adminPassword = typeof body.adminPassword === 'string' ? body.adminPassword : '';

    if (adminPassword.length < 4) {
      res.status(400).json({ error: 'La contraseña de administrador debe tener al menos 4 caracteres.' });
      return;
    }

    const adminUser: StoredUser = {
      id: `usr-admin-${Date.now()}`,
      username: adminUsername,
      displayName: 'Administrador',
      role: 'admin',
      passwordHash: hashPassword(adminPassword),
      createdAt: new Date().toISOString(),
    };

    const nextUsers: StoredUser[] = [adminUser];

    const workerPassword = typeof body.workerPassword === 'string' ? body.workerPassword : '';
    if (workerPassword.length > 0) {
      if (workerPassword.length < 4) {
        res.status(400).json({ error: 'La contraseña del trabajador debe tener al menos 4 caracteres.' });
        return;
      }
      const workerUsername =
        typeof body.workerUsername === 'string' && body.workerUsername.trim()
          ? body.workerUsername.trim().toLowerCase()
          : 'trabajador';
      if (workerUsername === adminUsername) {
        res.status(400).json({ error: 'El usuario trabajador debe ser distinto al usuario administrador.' });
        return;
      }
      nextUsers.push({
        id: `usr-worker-${Date.now()}`,
        username: workerUsername,
        displayName: 'Trabajador (Bodega y Entregas)',
        role: 'trabajador',
        passwordHash: hashPassword(workerPassword),
        createdAt: new Date().toISOString(),
      });
    }

    store.users = nextUsers;
    saveStore(store);

    const sessionUser: SessionUser = {
      id: adminUser.id,
      username: adminUser.username,
      displayName: adminUser.displayName,
      role: 'admin',
    };
    const token = signSessionToken(sessionUser);
    res.status(201).json({ token, user: sessionUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Ingresa tu usuario y contraseña.' });
      return;
    }

    const envAdmin = (process.env.ADMIN_PASSCODE || '').trim();
    const envWorker = (process.env.WORKER_PASSCODE || '').trim();

    if (username === 'admin' && envAdmin.length > 0) {
      if (safeCompareSecret(password, envAdmin)) {
        const sessionUser: SessionUser = {
          id: 'env-admin',
          username: 'admin',
          displayName: 'Administrador',
          role: 'admin',
        };
        res.json({ token: signSessionToken(sessionUser), user: sessionUser });
        return;
      }
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    if (username === 'trabajador' && envWorker.length > 0) {
      if (safeCompareSecret(password, envWorker)) {
        const sessionUser: SessionUser = {
          id: 'env-worker',
          username: 'trabajador',
          displayName: 'Trabajador (Bodega y Entregas)',
          role: 'trabajador',
        };
        res.json({ token: signSessionToken(sessionUser), user: sessionUser });
        return;
      }
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const found = store.users.find((u) => u.username === username);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
      return;
    }

    const sessionUser: SessionUser = {
      id: found.id,
      username: found.username,
      displayName: found.displayName,
      role: found.role,
    };
    res.json({ token: signSessionToken(sessionUser), user: sessionUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  // --- Admin User Management ---
  app.get('/api/users', requireAuth, requireAdmin, (_req, res) => {
    res.json({
      users: store.users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        createdAt: u.createdAt,
      })),
    });
  });

  app.post('/api/users', requireAuth, requireAdmin, (req, res) => {
    const body = req.body as {
      username?: unknown;
      displayName?: unknown;
      password?: unknown;
      role?: unknown;
    };

    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim()
        : username;
    const password = typeof body.password === 'string' ? body.password : '';
    const role: Role = body.role === 'admin' ? 'admin' : 'trabajador';

    if (!username || username.length < 2) {
      res.status(400).json({ error: 'El nombre de usuario debe tener al menos 2 caracteres.' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
      return;
    }

    const existingIdx = store.users.findIndex((u) => u.username === username);
    if (existingIdx >= 0) {
      store.users[existingIdx] = {
        ...store.users[existingIdx],
        displayName,
        role,
        passwordHash: hashPassword(password),
      };
    } else {
      store.users.push({
        id: `usr-${Date.now()}`,
        username,
        displayName,
        role,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      });
    }
    saveStore(store);
    res.json({
      users: store.users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        createdAt: u.createdAt,
      })),
    });
  });

  // --- Shared Operational State ---
  app.get('/api/state', requireAuth, (_req, res) => {
    res.json({
      orders: store.orders,
      inventory: store.inventory,
      packages: store.packages,
      devices: getOnlineDevices(),
    });
  });

  // --- Orders API ---
  app.post('/api/orders', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<RentalOrder>;
    if (!body.clientName || typeof body.clientName !== 'string' || !body.clientName.trim()) {
      res.status(400).json({ error: 'Falta el nombre del cliente.' });
      return;
    }
    if (!body.address || typeof body.address !== 'string' || !body.address.trim()) {
      res.status(400).json({ error: 'Falta la dirección de entrega.' });
      return;
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      res.status(400).json({ error: 'Debes incluir al menos un artículo.' });
      return;
    }

    const nextNum = 1045 + store.orders.length;
    const newOrder: RentalOrder = {
      id: `ord-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
      folio: `PT-${nextNum}`,
      clientName: body.clientName.trim(),
      clientPhone: typeof body.clientPhone === 'string' && body.clientPhone.trim() ? body.clientPhone.trim() : 'Sin teléfono',
      eventType: typeof body.eventType === 'string' && body.eventType.trim() ? body.eventType.trim() : 'Fiesta',
      address: body.address.trim(),
      deliveryDate: typeof body.deliveryDate === 'string' ? body.deliveryDate : toLocalDateString(new Date()),
      deliveryTime: typeof body.deliveryTime === 'string' ? body.deliveryTime : '10:00',
      pickupDate: typeof body.pickupDate === 'string' ? body.pickupDate : toLocalDateString(new Date()),
      pickupTime: typeof body.pickupTime === 'string' ? body.pickupTime : '11:00',
      items: body.items.map((it) => ({
        itemId: String(it.itemId),
        name: String(it.name),
        quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      })),
      totalAmount: Math.max(0, Number(body.totalAmount) || 0),
      depositAmount: Math.max(0, Number(body.depositAmount) || 0),
      status: 'pendiente',
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      alarmEnabled: body.alarmEnabled !== false,
      alarmAckAt: null,
      alarmSnoozedUntil: null,
      createdAt: new Date().toISOString(),
    };

    store.orders.unshift(newOrder);
    saveStore(store);

    broadcastWs({
      type: 'order:created',
      order: newOrder,
      actor: req.user?.displayName || req.user?.username || 'Equipo',
      actorRole: req.user?.role,
    });

    res.status(201).json({ order: newOrder });
  });

  app.put('/api/orders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = req.params.id;
    const idx = store.orders.findIndex((o) => o.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }

    const existing = store.orders[idx];
    const body = req.body as Partial<RentalOrder>;

    // Workers can update status and alarm ack/snooze; full edits require admin
    if (req.user?.role !== 'admin') {
      const allowedStatus: OrderStatus[] = ['pendiente', 'en_curso', 'entregado', 'recogido'];
      const nextStatus =
        body.status && allowedStatus.includes(body.status) ? body.status : existing.status;

      const updated: RentalOrder = {
        ...existing,
        status: nextStatus,
        alarmAckAt: body.alarmAckAt !== undefined ? body.alarmAckAt : existing.alarmAckAt,
        alarmSnoozedUntil:
          body.alarmSnoozedUntil !== undefined ? body.alarmSnoozedUntil : existing.alarmSnoozedUntil,
      };
      store.orders[idx] = updated;
      saveStore(store);

      broadcastWs({
        type: 'order:updated',
        order: updated,
        actor: req.user?.displayName || 'Trabajador',
        notifySound: nextStatus !== existing.status,
      });
      res.json({ order: updated });
      return;
    }

    const updated: RentalOrder = {
      ...existing,
      clientName: typeof body.clientName === 'string' ? body.clientName.trim() : existing.clientName,
      clientPhone: typeof body.clientPhone === 'string' ? body.clientPhone.trim() : existing.clientPhone,
      eventType: typeof body.eventType === 'string' ? body.eventType.trim() : existing.eventType,
      address: typeof body.address === 'string' ? body.address.trim() : existing.address,
      deliveryDate: typeof body.deliveryDate === 'string' ? body.deliveryDate : existing.deliveryDate,
      deliveryTime: typeof body.deliveryTime === 'string' ? body.deliveryTime : existing.deliveryTime,
      pickupDate: typeof body.pickupDate === 'string' ? body.pickupDate : existing.pickupDate,
      pickupTime: typeof body.pickupTime === 'string' ? body.pickupTime : existing.pickupTime,
      items: Array.isArray(body.items) ? body.items : existing.items,
      totalAmount: body.totalAmount !== undefined ? Math.max(0, Number(body.totalAmount) || 0) : existing.totalAmount,
      depositAmount: body.depositAmount !== undefined ? Math.max(0, Number(body.depositAmount) || 0) : existing.depositAmount,
      status: isValidOrderStatus(body.status) ? body.status : existing.status,
      notes: typeof body.notes === 'string' ? body.notes : existing.notes,
      alarmEnabled: body.alarmEnabled !== undefined ? Boolean(body.alarmEnabled) : existing.alarmEnabled,
      alarmAckAt: body.alarmAckAt !== undefined ? body.alarmAckAt : existing.alarmAckAt,
      alarmSnoozedUntil:
        body.alarmSnoozedUntil !== undefined ? body.alarmSnoozedUntil : existing.alarmSnoozedUntil,
    };

    store.orders[idx] = updated;
    saveStore(store);

    broadcastWs({
      type: 'order:updated',
      order: updated,
      actor: req.user?.displayName || 'Administrador',
      notifySound:
        body.status !== undefined && body.status !== existing.status,
    });

    res.json({ order: updated });
  });

  app.delete('/api/orders/:id', requireAuth, requireAdmin, (req, res) => {
    const id = req.params.id;
    const before = store.orders.length;
    store.orders = store.orders.filter((o) => o.id !== id);
    if (store.orders.length === before) {
      res.status(404).json({ error: 'Pedido no encontrado.' });
      return;
    }
    saveStore(store);

    broadcastWs({
      type: 'order:deleted',
      orderId: id,
    });
    res.json({ ok: true });
  });

  // --- Inventory API (Admin creates, edits & deletes custom items) ---
  app.post('/api/inventory', requireAuth, requireAdmin, (req, res) => {
    const body = req.body as {
      name?: unknown;
      category?: unknown;
      unitPrice?: unknown;
      totalStock?: unknown;
      description?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Ingresa un nombre válido para el artículo (mínimo 2 caracteres).' });
      return;
    }

    const category: ItemCategory = isValidCategory(body.category) ? body.category : 'otro';
    const rawPrice = Number(body.unitPrice);
    const unitPrice = Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0;
    const rawStock = Number(body.totalStock);
    const totalStock = Number.isFinite(rawStock) ? Math.max(0, Math.floor(rawStock)) : 0;
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 220) : '';

    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);

    const newItem: InventoryItem = {
      id: `${slug || 'articulo'}-${crypto.randomUUID().slice(0, 6)}`,
      name: name.slice(0, 100),
      category,
      unitPrice,
      totalStock,
      description,
    };

    store.inventory.push(newItem);
    saveStore(store);

    broadcastWs({
      type: 'inventory:updated',
      inventory: store.inventory,
    });
    res.status(201).json({ item: newItem, inventory: store.inventory });
  });

  app.patch('/api/inventory/:id', requireAuth, requireAdmin, (req, res) => {
    const id = req.params.id;
    const idx = store.inventory.findIndex((i) => i.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Artículo no encontrado.' });
      return;
    }

    const body = req.body as {
      name?: unknown;
      category?: unknown;
      description?: unknown;
      unitPrice?: unknown;
      totalStock?: unknown;
    };
    const current = store.inventory[idx];
    const nextName =
      typeof body.name === 'string' && body.name.trim().length >= 2
        ? body.name.trim().slice(0, 100)
        : current.name;
    const nextCategory =
      body.category !== undefined && isValidCategory(body.category)
        ? body.category
        : current.category;
    const nextDescription =
      typeof body.description === 'string'
        ? body.description.trim().slice(0, 220)
        : current.description;
    const rawPrice = Number(body.unitPrice);
    const rawStock = Number(body.totalStock);

    const updated: InventoryItem = {
      ...current,
      name: nextName,
      category: nextCategory,
      description: nextDescription,
      unitPrice:
        body.unitPrice !== undefined && Number.isFinite(rawPrice)
          ? Math.max(0, rawPrice)
          : current.unitPrice,
      totalStock:
        body.totalStock !== undefined && Number.isFinite(rawStock)
          ? Math.max(0, Math.floor(rawStock))
          : current.totalStock,
    };

    store.inventory[idx] = updated;
    saveStore(store);

    broadcastWs({
      type: 'inventory:updated',
      inventory: store.inventory,
    });
    res.json({ item: updated, inventory: store.inventory });
  });

  app.delete('/api/inventory/:id', requireAuth, requireAdmin, (req, res) => {
    const id = req.params.id;
    const before = store.inventory.length;
    store.inventory = store.inventory.filter((i) => i.id !== id);
    if (store.inventory.length === before) {
      res.status(404).json({ error: 'Artículo no encontrado.' });
      return;
    }
    saveStore(store);

    broadcastWs({
      type: 'inventory:updated',
      inventory: store.inventory,
    });
    res.json({ ok: true, inventory: store.inventory });
  });

  // --- Custom Packages API (Admin creates, edits & deletes custom packages) ---
  function sanitizePackageItems(rawItems: unknown): PackageLineItem[] {
    if (!Array.isArray(rawItems)) return [];
    const map = new Map<string, PackageLineItem>();
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const entry = raw as { itemId?: unknown; name?: unknown; quantity?: unknown };
      const itemId = typeof entry.itemId === 'string' ? entry.itemId.trim() : '';
      const qtyNum = Number(entry.quantity);
      const quantity = Number.isFinite(qtyNum) ? Math.floor(qtyNum) : 0;
      if (!itemId || quantity <= 0) continue;
      const invItem = store.inventory.find((i) => i.id === itemId);
      const name =
        invItem?.name ||
        (typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim().slice(0, 100) : 'Artículo');
      const existing = map.get(itemId);
      if (existing) {
        existing.quantity += quantity;
      } else {
        map.set(itemId, { itemId, name, quantity });
      }
    }
    return Array.from(map.values());
  }

  app.post('/api/packages', requireAuth, requireAdmin, (req, res) => {
    const body = req.body as {
      name?: unknown;
      description?: unknown;
      price?: unknown;
      items?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Escribe un nombre para el paquete (mínimo 2 caracteres).' });
      return;
    }

    const items = sanitizePackageItems(body.items);
    if (items.length === 0) {
      res.status(400).json({ error: 'Incluye al menos un artículo dentro del paquete.' });
      return;
    }

    const rawPrice = Number(body.price);
    const price = Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0;
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 220) : '';

    const newPackage: RentalPackage = {
      id: `pkg-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`,
      name: name.slice(0, 100),
      description,
      price,
      items,
      createdAt: new Date().toISOString(),
    };

    store.packages.push(newPackage);
    saveStore(store);

    broadcastWs({
      type: 'packages:updated',
      packages: store.packages,
    });
    res.status(201).json({ pkg: newPackage, packages: store.packages });
  });

  app.patch('/api/packages/:id', requireAuth, requireAdmin, (req, res) => {
    const id = req.params.id;
    const idx = store.packages.findIndex((p) => p.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Paquete no encontrado.' });
      return;
    }

    const current = store.packages[idx];
    const body = req.body as {
      name?: unknown;
      description?: unknown;
      price?: unknown;
      items?: unknown;
    };

    const nextName =
      typeof body.name === 'string' && body.name.trim().length >= 2
        ? body.name.trim().slice(0, 100)
        : current.name;
    const nextDescription =
      typeof body.description === 'string'
        ? body.description.trim().slice(0, 220)
        : current.description;
    const rawPrice = Number(body.price);
    const nextPrice =
      body.price !== undefined && Number.isFinite(rawPrice)
        ? Math.max(0, rawPrice)
        : current.price;
    const nextItems =
      body.items !== undefined ? sanitizePackageItems(body.items) : current.items;

    if (nextItems.length === 0) {
      res.status(400).json({ error: 'El paquete debe incluir al menos un artículo.' });
      return;
    }

    const updated: RentalPackage = {
      ...current,
      name: nextName,
      description: nextDescription,
      price: nextPrice,
      items: nextItems,
    };

    store.packages[idx] = updated;
    saveStore(store);

    broadcastWs({
      type: 'packages:updated',
      packages: store.packages,
    });
    res.json({ pkg: updated, packages: store.packages });
  });

  app.delete('/api/packages/:id', requireAuth, requireAdmin, (req, res) => {
    const id = req.params.id;
    const before = store.packages.length;
    store.packages = store.packages.filter((p) => p.id !== id);
    if (store.packages.length === before) {
      res.status(404).json({ error: 'Paquete no encontrado.' });
      return;
    }
    saveStore(store);

    broadcastWs({
      type: 'packages:updated',
      packages: store.packages,
    });
    res.json({ ok: true, packages: store.packages });
  });

  // --- Multi-Device Real-Time Alert Broadcast ---
  app.post('/api/alerts/broadcast', requireAuth, (req: AuthenticatedRequest, res) => {
    const body = req.body as { title?: unknown; message?: unknown; orderId?: unknown };
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : '¡Alerta de pedido Party Time!';
    const message =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim()
        : 'Revisar pedido pendiente para comenzar preparación de equipo.';
    const orderId = typeof body.orderId === 'string' ? body.orderId : undefined;

    broadcastWs({
      type: 'alarm:broadcast',
      title,
      message,
      orderId,
      fromUser: req.user?.displayName || req.user?.username || 'Equipo',
      sentAt: new Date().toISOString(),
    });

    res.json({ ok: true, connectedDevices: clients.size });
  });

  // --- Vite / Static Frontend Serving ---
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Party Time server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Party Time server:', err);
  process.exit(1);
});
