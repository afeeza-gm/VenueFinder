import fs from 'fs';
import os from 'os';
import path from 'path';
import { getPool, query, execute, initSchema, isDatabaseConfigured } from './mysql';
import {
  INITIAL_HALLS,
  INITIAL_TIME_SLOTS,
  INITIAL_FACILITIES,
  INITIAL_SETTINGS,
  INITIAL_ADMINS,
  INITIAL_SAMPLE_BOOKINGS,
  INITIAL_MAINTENANCE,
} from './mock-data';
import {
  Hall,
  TimeSlot,
  Facility,
  Booking,
  Payment,
  Refund,
  Maintenance,
  Admin,
  AuditLog,
  Setting,
  PaymentStatus,
  BookingStatus,
} from '@/types';
import {
  clampPercentage,
  normalizePaise,
  calculatePercentagePaise,
  calculateCancellationRefund,
  DEFAULT_ADVANCE_PERCENTAGE,
  DEFAULT_CLEANING_DEPOSIT_PAISE,
  DEFAULT_COMMISSION_PERCENTAGE,
} from '@/lib/pricing';

const BUNDLED_STORAGE_FILE = path.join(process.cwd(), 'lib', 'db', 'storage.json');
const TMP_STORAGE_FILE = path.join(os.tmpdir(), 'venuefinder-storage.json');
const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const STORAGE_FILE = IS_SERVERLESS ? TMP_STORAGE_FILE : BUNDLED_STORAGE_FILE;

const INITIAL_PAYMENTS: Payment[] = [
  {
    id: 'pay-1',
    bookingId: 'bk-1',
    razorpayOrderId: 'order_test_987654321',
    razorpayPaymentId: 'pay_test_123456789',
    amountPaise: 625000,
    currency: 'INR',
    status: 'PAID',
    method: 'RAZORPAY',
    paidAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
];

const INITIAL_AUDIT_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    adminId: 'admin-1',
    adminName: 'District Reservation Officer',
    entityType: 'Booking',
    entityId: 'bk-1',
    action: 'APPROVE',
    newValue: { status: 'CONFIRMED', advancePaid: 625000 },
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
];

// Persistent File & In-Memory storage fallback engine
class MemoryStorage {
  halls: Hall[] = [];
  timeSlots: TimeSlot[] = [];
  facilities: Facility[] = [];
  settings: Map<string, string> = new Map();
  admins: Array<Admin & { passwordHash: string }> = [];
  bookings: Booking[] = [];
  payments: Payment[] = [];
  refunds: Refund[] = [];
  maintenance: Maintenance[] = [];
  auditLogs: AuditLog[] = [];
  webhookEvents: Array<{ id: string; providerEventId: string; eventType: string; processedAt: string }> = [];

  constructor() {
    this.load();
  }

  load() {
    try {
      const sourceFile = fs.existsSync(STORAGE_FILE)
        ? STORAGE_FILE
        : fs.existsSync(BUNDLED_STORAGE_FILE)
        ? BUNDLED_STORAGE_FILE
        : null;
      if (sourceFile) {
        const raw = fs.readFileSync(sourceFile, 'utf-8');
        const data = JSON.parse(raw);
        if (data.halls && data.halls.length > 0) {
          this.halls = data.halls.map((h: Hall) => ({
            ...h,
            commissionPercentage: clampPercentage(h.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
            advancePercentage: clampPercentage(h.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
            cleaningDepositPaise: normalizePaise(h.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
          }));
          this.timeSlots = data.timeSlots || [...INITIAL_TIME_SLOTS];
          this.facilities = data.facilities || [...INITIAL_FACILITIES];
          this.settings = new Map(
            data.settings
              ? Object.entries(data.settings)
              : INITIAL_SETTINGS.map((s) => [s.key, s.value])
          );
          this.admins = (data.admins && data.admins.length > 0)
            ? data.admins.map((a: any) => {
                if (!a.passwordHash || !a.passwordHash.startsWith('$2')) {
                  const defaultMatch = INITIAL_ADMINS.find(
                    (ia) => ia.email.toLowerCase() === a.email.toLowerCase()
                  );
                  return { ...a, passwordHash: defaultMatch ? defaultMatch.passwordHash : a.passwordHash };
                }
                return a;
              })
            : [...INITIAL_ADMINS];
          this.bookings = data.bookings || [...INITIAL_SAMPLE_BOOKINGS];
          this.payments = data.payments || [...INITIAL_PAYMENTS];
          this.refunds = data.refunds || [];
          this.maintenance = data.maintenance || [...INITIAL_MAINTENANCE];
          this.auditLogs = data.auditLogs || [...INITIAL_AUDIT_LOGS];
          this.webhookEvents = data.webhookEvents || [];
          return;
        }
      }
    } catch (e) {
      console.error('Failed to load storage.json, initializing from default seeds', e);
    }

    this.halls = INITIAL_HALLS.map((h) => ({
      ...h,
      commissionPercentage: clampPercentage(h.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
      advancePercentage: clampPercentage(h.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
      cleaningDepositPaise: normalizePaise(h.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
    }));
    this.timeSlots = [...INITIAL_TIME_SLOTS];
    this.facilities = [...INITIAL_FACILITIES];
    this.settings = new Map(INITIAL_SETTINGS.map((s) => [s.key, s.value]));
    this.admins = [...INITIAL_ADMINS];
    this.bookings = [...INITIAL_SAMPLE_BOOKINGS];
    this.payments = [...INITIAL_PAYMENTS];
    this.refunds = [];
    this.maintenance = [...INITIAL_MAINTENANCE];
    this.auditLogs = [...INITIAL_AUDIT_LOGS];
    this.save();
  }

  save() {
    try {
      const data = {
        halls: this.halls,
        timeSlots: this.timeSlots,
        facilities: this.facilities,
        settings: Object.fromEntries(this.settings.entries()),
        admins: this.admins,
        bookings: this.bookings,
        payments: this.payments,
        refunds: this.refunds,
        maintenance: this.maintenance,
        auditLogs: this.auditLogs,
        webhookEvents: this.webhookEvents,
      };
      const serialized = JSON.stringify(data, null, 2);
      try {
        fs.writeFileSync(STORAGE_FILE, serialized, 'utf-8');
      } catch {
        if (STORAGE_FILE !== TMP_STORAGE_FILE) {
          fs.writeFileSync(TMP_STORAGE_FILE, serialized, 'utf-8');
        }
      }
    } catch (e) {
      console.error('Failed to write storage.json', e);
    }
  }
}

const globalMemory = global as unknown as { __chms_memory?: MemoryStorage };
if (!globalMemory.__chms_memory || !globalMemory.__chms_memory.halls) {
  globalMemory.__chms_memory = new MemoryStorage();
}
const mem = globalMemory.__chms_memory;

let dbAutoSeeded = false;
let dbInitPromise: Promise<void> | null = null;
let lastHoldReleaseAt = 0;

function normalizeCommission(val: unknown, fallback = DEFAULT_COMMISSION_PERCENTAGE): number {
  return clampPercentage(val, fallback);
}

async function checkDbConnection(): Promise<boolean> {
  const configured = isDatabaseConfigured();

  if (dbAutoSeeded) {
    return true;
  }

  try {
    if (!dbInitPromise) {
      dbInitPromise = (async () => {
        const pool = getPool();
        const conn = await pool.getConnection();
        await conn.ping();
        conn.release();
        await initSchema();
        await autoSeedMysqlIfEmpty();
        dbAutoSeeded = true;
      })().finally(() => {
        dbInitPromise = null;
      });
    }
    await dbInitPromise;
    return true;
  } catch (err: any) {
    console.error('[MySQL] Database connection/initialization failed:', err?.code || err?.message || err);
    if (configured) {
      throw new Error(
        `Database connection failed (${err?.code || 'ERROR'}): ${err?.message || 'Unable to connect to MySQL'}`
      );
    }
    return false;
  }
}

async function autoSeedMysqlIfEmpty() {
  try {
    // Ensure default policy settings exist (never overwrite admin-configured values)
    for (const s of INITIAL_SETTINGS) {
      await execute(
        `INSERT IGNORE INTO vf_settings (\`key\`, value) VALUES (?, ?)`,
        [s.key, s.value]
      );
    }

    // Ensure admins table is populated so the Admin Portal is accessible on a fresh database
    const adminRows = await query<{ count: number }>('SELECT COUNT(*) AS count FROM vf_admins');
    if ((adminRows[0]?.count || 0) === 0) {
      for (const a of INITIAL_ADMINS) {
        await execute(
          `INSERT IGNORE INTO vf_admins (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
          [a.id, a.name, a.email, a.passwordHash, a.role]
        );
      }
    }

    // Repair any corrupted or placeholder password hashes in vf_admins
    for (const a of INITIAL_ADMINS) {
      await execute(
        `UPDATE vf_admins SET password_hash = ? WHERE email = ? AND (password_hash NOT LIKE '$2%')`,
        [a.passwordHash, a.email]
      );
    }
  } catch (seedErr) {
    console.error('[MySQL] Initial schema bootstrap encountered an issue:', seedErr);
    throw seedErr;
  }
}

function parseJsonSafe(val: any): any {
  if (!val) return null;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return val;
  }
}

function formatDateString(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    return val.includes('T') ? val.split('T')[0] : val;
  }
  if (val instanceof Date) {
    return val.toISOString().split('T')[0];
  }
  return String(val);
}

function formatIsoString(val: any): string | null {
  if (!val) return null;
  if (typeof val === 'string') {
    if (val.includes('T')) return val;
    const normalized = val.replace(' ', 'T');
    const parsed = new Date(normalized.endsWith('Z') ? normalized : `${normalized}Z`);
    return Number.isNaN(parsed.getTime()) ? val : parsed.toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  return String(val);
}

export const dbService = {
  // Get all venues with optional filters
  async getHalls(filters?: {
    location?: string;
    search?: string;
    minCapacity?: number;
  }): Promise<Array<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }>> {
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const whereClauses: string[] = ['1=1'];
        const params: any[] = [];

        if (filters?.minCapacity) {
          whereClauses.push('h.capacity >= ?');
          params.push(filters.minCapacity);
        }

        if (filters?.location && filters.location !== 'ALL') {
          whereClauses.push('(h.location LIKE ? OR h.address LIKE ?)');
          const locParam = `%${filters.location}%`;
          params.push(locParam, locParam);
        }

        if (filters?.search) {
          const qParam = `%${filters.search.trim()}%`;
          whereClauses.push('(h.name LIKE ? OR h.location LIKE ? OR h.description LIKE ?)');
          params.push(qParam, qParam, qParam);
        }

        const sql = `
          SELECT 
            h.id, h.name, h.location, h.address, h.capacity, h.description, h.rules,
            h.contact_phone AS contactPhone,
            h.contact_email AS contactEmail,
            h.image_url AS imageUrl,
            COALESCE(h.commission_percentage, 10) AS commissionPercentage,
            COALESCE(h.advance_percentage, 25) AS advancePercentage,
            COALESCE(h.cleaning_deposit_paise, 500000) AS cleaningDepositPaise
          FROM vf_halls h
          WHERE ${whereClauses.join(' AND ')}
          ORDER BY h.name ASC
        `;

        const halls = await query<any>(sql, params);

        if (halls.length === 0) {
          return [];
        }

        const hallIds = halls.map((h) => h.id);
        const placeholders = hallIds.map(() => '?').join(',');

        const [allFacilities, allSlots] = await Promise.all([
          query<any>(
            `SELECT id, hall_id AS hallId, name, description FROM vf_facilities WHERE hall_id IN (${placeholders})`,
            hallIds
          ),
          query<any>(
            `SELECT id, hall_id AS hallId, label, start_time AS startTime, end_time AS endTime, base_price_paise AS basePricePaise
             FROM vf_time_slots WHERE hall_id IN (${placeholders}) ORDER BY start_time ASC`,
            hallIds
          ),
        ]);

        return halls.map((h) => ({
          ...h,
          commissionPercentage: normalizeCommission(h.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
          advancePercentage: clampPercentage(h.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
          cleaningDepositPaise: normalizePaise(h.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
          facilities: allFacilities.filter((f) => f.hallId === h.id),
          timeSlots: allSlots.filter((s) => s.hallId === h.id),
        }));
      } catch (err) {
        console.error('[MySQL] getHalls error:', err);
        throw err;
      }
    }

    // Fallback to memory
    let result = mem.halls.map((h) => ({
      ...h,
      commissionPercentage: normalizeCommission(h.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
      advancePercentage: clampPercentage(h.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
      cleaningDepositPaise: normalizePaise(h.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
      facilities: mem.facilities.filter((f) => f.hallId === h.id),
      timeSlots: mem.timeSlots.filter((s) => s.hallId === h.id),
    }));

    if (filters?.location && filters.location !== 'ALL') {
      const loc = filters.location.toLowerCase();
      result = result.filter(
        (h) => h.location.toLowerCase().includes(loc) || h.address.toLowerCase().includes(loc)
      );
    }

    if (filters?.minCapacity) {
      result = result.filter((h) => h.capacity >= filters.minCapacity!);
    }

    if (filters?.search) {
      const q = filters.search.toLowerCase().trim();
      result = result.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          h.location.toLowerCase().includes(q) ||
          h.address.toLowerCase().includes(q) ||
          h.description.toLowerCase().includes(q)
      );
    }

    return result;
  },

  // Get distinct locations for filtering
  async getLocations(): Promise<string[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<{ location: string }>(
          `SELECT DISTINCT location FROM vf_halls WHERE location IS NOT NULL AND location != '' ORDER BY location ASC`
        );
        return rows.map((r) => r.location);
      } catch (err) {
        console.error('[MySQL] getLocations error:', err);
        throw err;
      }
    }
    const locs = new Set(mem.halls.map((h) => h.location));
    return Array.from(locs);
  },

  // Get specific hall or first default
  async getHall(
    id?: string
  ): Promise<(Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }) | null> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        let sql = `
          SELECT 
            id, name, location, address, capacity, description, rules,
            contact_phone AS contactPhone,
            contact_email AS contactEmail,
            image_url AS imageUrl,
            COALESCE(commission_percentage, 10) AS commissionPercentage,
            COALESCE(advance_percentage, 25) AS advancePercentage,
            COALESCE(cleaning_deposit_paise, 500000) AS cleaningDepositPaise
          FROM vf_halls
        `;
        const params: any[] = [];
        if (id) {
          sql += ' WHERE id = ? LIMIT 1';
          params.push(id);
        } else {
          sql += ' ORDER BY name ASC LIMIT 1';
        }

        const halls = await query<any>(sql, params);
        if (halls.length === 0) {
          return null;
        }
        const h = halls[0];
        const [facilities, timeSlots] = await Promise.all([
          query<any>(
            `SELECT id, hall_id AS hallId, name, description FROM vf_facilities WHERE hall_id = ?`,
            [h.id]
          ),
          query<any>(
            `SELECT id, hall_id AS hallId, label, start_time AS startTime, end_time AS endTime, base_price_paise AS basePricePaise
             FROM vf_time_slots WHERE hall_id = ? ORDER BY start_time ASC`,
            [h.id]
          ),
        ]);
        return {
          ...h,
          commissionPercentage: normalizeCommission(h.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
          advancePercentage: clampPercentage(h.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
          cleaningDepositPaise: normalizePaise(h.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
          facilities,
          timeSlots,
        };
      } catch (err) {
        console.error('[MySQL] getHall error:', err);
        throw err;
      }
    }

    const h = id ? mem.halls.find((x) => x.id === id) : mem.halls[0];
    if (!h) return null;
    return {
      ...h,
      commissionPercentage: normalizeCommission(h.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
      advancePercentage: clampPercentage(h.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
      cleaningDepositPaise: normalizePaise(h.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
      facilities: mem.facilities.filter((f) => f.hallId === h.id),
      timeSlots: mem.timeSlots.filter((s) => s.hallId === h.id),
    };
  },

  // Create new Hall (Admin)
  async createHall(
    data: {
      name: string;
      location: string;
      address: string;
      capacity: number;
      description: string;
      rules: string;
      contactPhone: string;
      contactEmail: string;
      imageUrl?: string;
      commissionPercentage?: number;
      advancePercentage?: number;
      cleaningDepositPaise?: number;
      facilities?: Array<{ name: string; description?: string }>;
      timeSlots?: Array<{
        label: string;
        startTime: string;
        endTime: string;
        basePricePaise: number;
      }>;
    },
    adminId: string,
    adminName: string
  ): Promise<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }> {
    const hallId = `hall-${Date.now()}`;
    const commissionPercentage = normalizeCommission(data.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE);
    const advancePercentage = clampPercentage(data.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE);
    const cleaningDepositPaise = normalizePaise(data.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE);
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        await execute(
          `INSERT INTO vf_halls (id, name, location, address, capacity, description, rules, contact_phone, contact_email, image_url, commission_percentage, advance_percentage, cleaning_deposit_paise)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            hallId,
            data.name,
            data.location,
            data.address,
            data.capacity,
            data.description,
            data.rules,
            data.contactPhone,
            data.contactEmail,
            data.imageUrl || null,
            commissionPercentage,
            advancePercentage,
            cleaningDepositPaise,
          ]
        );

        const createdFacilities: Facility[] = [];
        if (data.facilities && data.facilities.length > 0) {
          for (let i = 0; i < data.facilities.length; i++) {
            const f = data.facilities[i];
            const facId = `fac-${hallId}-${i + 1}`;
            await execute(
              `INSERT INTO vf_facilities (id, hall_id, name, description) VALUES (?, ?, ?, ?)`,
              [facId, hallId, f.name, f.description || null]
            );
            createdFacilities.push({
              id: facId,
              hallId,
              name: f.name,
              description: f.description || null,
            });
          }
        }

        const createdSlots: TimeSlot[] = [];
        if (data.timeSlots && data.timeSlots.length > 0) {
          for (let i = 0; i < data.timeSlots.length; i++) {
            const s = data.timeSlots[i];
            const slotId = `slot-${hallId}-${i + 1}`;
            await execute(
              `INSERT INTO vf_time_slots (id, hall_id, label, start_time, end_time, base_price_paise) VALUES (?, ?, ?, ?, ?, ?)`,
              [slotId, hallId, s.label, s.startTime, s.endTime, s.basePricePaise]
            );
            createdSlots.push({
              id: slotId,
              hallId,
              label: s.label,
              startTime: s.startTime,
              endTime: s.endTime,
              basePricePaise: s.basePricePaise,
            });
          }
        }

        // Audit Log
        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId, adminName, 'Hall', hallId, 'CREATE_HALL', JSON.stringify(data)]
        ).catch(() => {});

        return {
          id: hallId,
          name: data.name,
          location: data.location,
          address: data.address,
          capacity: data.capacity,
          description: data.description,
          rules: data.rules,
          contactPhone: data.contactPhone,
          contactEmail: data.contactEmail,
          imageUrl: data.imageUrl,
          commissionPercentage,
          advancePercentage,
          cleaningDepositPaise,
          facilities: createdFacilities,
          timeSlots: createdSlots,
        };
      } catch (err) {
        console.error('[MySQL] createHall error:', err);
        throw err;
      }
    }

    // Mem fallback
    const newHall: Hall = {
      id: hallId,
      name: data.name,
      location: data.location,
      address: data.address,
      capacity: data.capacity,
      description: data.description,
      rules: data.rules,
      contactPhone: data.contactPhone,
      contactEmail: data.contactEmail,
      imageUrl: data.imageUrl || 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop',
      commissionPercentage,
      advancePercentage,
      cleaningDepositPaise,
    };
    mem.halls.push(newHall);

    const addedFacilities: Facility[] = [];
    if (data.facilities && data.facilities.length > 0) {
      data.facilities.forEach((f, idx) => {
        const newFac: Facility = {
          id: `fac-${hallId}-${idx + 1}`,
          hallId,
          name: f.name,
          description: f.description || null,
        };
        mem.facilities.push(newFac);
        addedFacilities.push(newFac);
      });
    }

    const addedSlots: TimeSlot[] = [];
    if (data.timeSlots && data.timeSlots.length > 0) {
      data.timeSlots.forEach((s, idx) => {
        const newSlot: TimeSlot = {
          id: `slot-${hallId}-${idx + 1}`,
          hallId,
          label: s.label,
          startTime: s.startTime,
          endTime: s.endTime,
          basePricePaise: s.basePricePaise,
        };
        mem.timeSlots.push(newSlot);
        addedSlots.push(newSlot);
      });
    }

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Hall',
      entityId: hallId,
      action: 'CREATE_HALL',
      newValue: data,
      createdAt: new Date().toISOString(),
    });

    mem.save();
    return {
      ...newHall,
      facilities: addedFacilities,
      timeSlots: addedSlots,
    };
  },

  // Update existing Hall
  async updateHall(
    id: string,
    data: {
      name?: string;
      location?: string;
      address?: string;
      capacity?: number;
      description?: string;
      rules?: string;
      contactPhone?: string;
      contactEmail?: string;
      imageUrl?: string;
      commissionPercentage?: number;
      advancePercentage?: number;
      cleaningDepositPaise?: number;
      facilities?: Array<{ id?: string; name: string; description?: string | null }>;
      timeSlots?: Array<{
        id?: string;
        label: string;
        startTime: string;
        endTime: string;
        basePricePaise: number;
      }>;
    },
    adminId?: string,
    adminName?: string
  ): Promise<(Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }) | null> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const fields: string[] = [];
        const params: any[] = [];

        if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
        if (data.location !== undefined) { fields.push('location = ?'); params.push(data.location); }
        if (data.address !== undefined) { fields.push('address = ?'); params.push(data.address); }
        if (data.capacity !== undefined) { fields.push('capacity = ?'); params.push(data.capacity); }
        if (data.description !== undefined) { fields.push('description = ?'); params.push(data.description); }
        if (data.rules !== undefined) { fields.push('rules = ?'); params.push(data.rules); }
        if (data.contactPhone !== undefined) { fields.push('contact_phone = ?'); params.push(data.contactPhone); }
        if (data.contactEmail !== undefined) { fields.push('contact_email = ?'); params.push(data.contactEmail); }
        if (data.imageUrl !== undefined) { fields.push('image_url = ?'); params.push(data.imageUrl); }
        if (data.commissionPercentage !== undefined) {
          fields.push('commission_percentage = ?');
          params.push(normalizeCommission(data.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE));
        }
        if (data.advancePercentage !== undefined) {
          fields.push('advance_percentage = ?');
          params.push(clampPercentage(data.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE));
        }
        if (data.cleaningDepositPaise !== undefined) {
          fields.push('cleaning_deposit_paise = ?');
          params.push(normalizePaise(data.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE));
        }

        if (fields.length > 0) {
          params.push(id);
          await execute(`UPDATE vf_halls SET ${fields.join(', ')} WHERE id = ?`, params);
        }

        // Persist updated facilities
        if (data.facilities !== undefined) {
          await execute('DELETE FROM vf_facilities WHERE hall_id = ?', [id]);
          for (let i = 0; i < data.facilities.length; i++) {
            const f = data.facilities[i];
            const facId = f.id && !f.id.startsWith('fac-new-') ? f.id : `fac-${id}-${i + 1}`;
            await execute(
              `INSERT INTO vf_facilities (id, hall_id, name, description) VALUES (?, ?, ?, ?)`,
              [facId, id, f.name, f.description || null]
            );
          }
        }

        // Persist updated time slots & tariffs
        if (data.timeSlots !== undefined) {
          await execute('DELETE FROM vf_time_slots WHERE hall_id = ?', [id]);
          for (let i = 0; i < data.timeSlots.length; i++) {
            const s = data.timeSlots[i];
            const slotId = s.id && !s.id.startsWith('slot-new-') ? s.id : `slot-${id}-${i + 1}`;
            await execute(
              `INSERT INTO vf_time_slots (id, hall_id, label, start_time, end_time, base_price_paise) VALUES (?, ?, ?, ?, ?, ?)`,
              [slotId, id, s.label, s.startTime, s.endTime, s.basePricePaise]
            );
          }
        }

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, 'Hall', id, 'UPDATE_HALL', JSON.stringify(data)]
        ).catch(() => {});

        const updated = await this.getHall(id);
        return updated;
      } catch (err) {
        console.error('[MySQL] updateHall error:', err);
        throw err;
      }
    }

    const idx = mem.halls.findIndex((h) => h.id === id);
    if (idx === -1) return null;

    mem.halls[idx] = {
      ...mem.halls[idx],
      name: data.name !== undefined ? data.name : mem.halls[idx].name,
      location: data.location !== undefined ? data.location : mem.halls[idx].location,
      address: data.address !== undefined ? data.address : mem.halls[idx].address,
      capacity: data.capacity !== undefined ? data.capacity : mem.halls[idx].capacity,
      description: data.description !== undefined ? data.description : mem.halls[idx].description,
      rules: data.rules !== undefined ? data.rules : mem.halls[idx].rules,
      contactPhone: data.contactPhone !== undefined ? data.contactPhone : mem.halls[idx].contactPhone,
      contactEmail: data.contactEmail !== undefined ? data.contactEmail : mem.halls[idx].contactEmail,
      imageUrl: data.imageUrl !== undefined ? data.imageUrl : mem.halls[idx].imageUrl,
      commissionPercentage:
        data.commissionPercentage !== undefined
          ? normalizeCommission(data.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE)
          : normalizeCommission(mem.halls[idx].commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE),
      advancePercentage:
        data.advancePercentage !== undefined
          ? clampPercentage(data.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE)
          : clampPercentage(mem.halls[idx].advancePercentage, DEFAULT_ADVANCE_PERCENTAGE),
      cleaningDepositPaise:
        data.cleaningDepositPaise !== undefined
          ? normalizePaise(data.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE)
          : normalizePaise(mem.halls[idx].cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE),
    };

    if (data.facilities !== undefined) {
      mem.facilities = mem.facilities.filter((f) => f.hallId !== id);
      data.facilities.forEach((f, i) => {
        const facId = f.id && !f.id.startsWith('fac-new-') ? f.id : `fac-${id}-${i + 1}`;
        mem.facilities.push({
          id: facId,
          hallId: id,
          name: f.name,
          description: f.description || null,
        });
      });
    }

    if (data.timeSlots !== undefined) {
      mem.timeSlots = mem.timeSlots.filter((s) => s.hallId !== id);
      data.timeSlots.forEach((s, i) => {
        const slotId = s.id && !s.id.startsWith('slot-new-') ? s.id : `slot-${id}-${i + 1}`;
        mem.timeSlots.push({
          id: slotId,
          hallId: id,
          label: s.label,
          startTime: s.startTime,
          endTime: s.endTime,
          basePricePaise: s.basePricePaise,
        });
      });
    }

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Hall',
      entityId: id,
      action: 'UPDATE_HALL',
      newValue: data,
      createdAt: new Date().toISOString(),
    });

    mem.save();
    return {
      ...mem.halls[idx],
      facilities: mem.facilities.filter((f) => f.hallId === id),
      timeSlots: mem.timeSlots.filter((s) => s.hallId === id),
    };
  },

  // Delete a Hall
  async deleteHall(id: string, adminId?: string, adminName?: string): Promise<{ success: boolean; error?: string }> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        await execute('DELETE FROM vf_facilities WHERE hall_id = ?', [id]);
        await execute('DELETE FROM vf_time_slots WHERE hall_id = ?', [id]);
        await execute('DELETE FROM vf_halls WHERE id = ?', [id]);

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, 'Hall', id, 'DELETE_HALL', JSON.stringify({ deletedHallId: id })]
        ).catch(() => {});

        return { success: true };
      } catch (err: any) {
        console.error('[MySQL] deleteHall error:', err);
        throw err;
      }
    }

    const idx = mem.halls.findIndex((h) => h.id === id);
    if (idx === -1) return { success: false, error: 'Venue not found' };

    mem.halls.splice(idx, 1);
    mem.facilities = mem.facilities.filter((f) => f.hallId !== id);
    mem.timeSlots = mem.timeSlots.filter((s) => s.hallId !== id);

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Hall',
      entityId: id,
      action: 'DELETE_HALL',
      newValue: { deletedHallId: id },
      createdAt: new Date().toISOString(),
    });

    mem.save();
    return { success: true };
  },

  // Get time slots
  async getTimeSlots(hallId?: string): Promise<TimeSlot[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        let sql = `
          SELECT 
            id, hall_id AS hallId, label, start_time AS startTime, end_time AS endTime,
            base_price_paise AS basePricePaise
          FROM vf_time_slots
        `;
        const params: any[] = [];
        if (hallId) {
          sql += ' WHERE hall_id = ?';
          params.push(hallId);
        }
        sql += ' ORDER BY start_time ASC';

        const slots = await query<TimeSlot>(sql, params);
        if (slots.length > 0) return slots;
      } catch (err) {
        console.error('[MySQL] getTimeSlots error:', err);
        throw err;
      }
    }
    if (!hallId) return mem.timeSlots;
    return mem.timeSlots.filter((s) => s.hallId === hallId);
  },

  // Get availability for a specific date and hall
  async getAvailability(dateStr: string, hallId?: string) {
    // Proactively auto-release any expired holds so calendar availability is instant & accurate
    await this.autoReleaseExpiredHolds();

    const isDb = await checkDbConnection();
    const effectiveHallId = hallId || (mem.halls[0]?.id ?? 'hall-ansariya');

    if (isDb) {
      try {
        const [slots, bookings, maintenance] = await Promise.all([
          query<TimeSlot>(
            `SELECT id, hall_id AS hallId, label, start_time AS startTime, end_time AS endTime, base_price_paise AS basePricePaise
             FROM vf_time_slots WHERE hall_id = ? ORDER BY start_time ASC`,
            [effectiveHallId]
          ),
          query<{ slotId: string; status: string }>(
            `SELECT slot_id AS slotId, status FROM vf_bookings
             WHERE hall_id = ? AND event_date = ? AND status IN ('APPROVED_AWAITING_PAYMENT', 'CONFIRMED')`,
            [effectiveHallId, dateStr]
          ),
          query<{ slotId: string | null; status: string }>(
            `SELECT slot_id AS slotId, status FROM vf_maintenance
             WHERE hall_id = ? AND start_date <= ? AND end_date >= ? AND status IN ('SCHEDULED', 'IN_PROGRESS')`,
            [effectiveHallId, dateStr, dateStr]
          ),
        ]);

        const slotStatus = slots.map((s) => {
          const booked = bookings.find((b) => b.slotId === s.id);
          const maint = maintenance.find((m) => !m.slotId || m.slotId === s.id);

          let isAvailable = true;
          let statusReason = 'Available';

          if (maint) {
            isAvailable = false;
            statusReason = 'Under Maintenance';
          } else if (booked) {
            isAvailable = false;
            statusReason = booked.status === 'CONFIRMED' ? 'Confirmed Booking' : 'Held (Awaiting Payment)';
          }

          return { slot: s, isAvailable, statusReason };
        });

        const hasAvailable = slotStatus.some((s) => s.isAvailable);
        const hasBooked = slotStatus.some((s) => !s.isAvailable);

        let overallStatus = 'AVAILABLE';
        if (maintenance.some((m) => !m.slotId)) {
          overallStatus = 'MAINTENANCE';
        } else if (slotStatus.length > 0 && !hasAvailable) {
          overallStatus = 'BOOKED';
        } else if (hasBooked) {
          overallStatus = 'PARTIAL';
        }

        return {
          date: dateStr,
          hallId: effectiveHallId,
          status: overallStatus,
          slots: slotStatus,
        };
      } catch (err) {
        console.error('[MySQL] getAvailability error:', err);
        throw err;
      }
    }

    // Mem Fallback
    const slots = mem.timeSlots.filter((s) => s.hallId === effectiveHallId);
    const bookings = mem.bookings.filter(
      (b) =>
        b.hallId === effectiveHallId &&
        b.eventDate === dateStr &&
        ['APPROVED_AWAITING_PAYMENT', 'CONFIRMED'].includes(b.status)
    );
    const maintenance = mem.maintenance.filter(
      (m) =>
        m.hallId === effectiveHallId &&
        m.startDate <= dateStr &&
        m.endDate >= dateStr &&
        ['SCHEDULED', 'IN_PROGRESS'].includes(m.status)
    );

    const slotStatus = slots.map((s) => {
      const booked = bookings.find((b) => b.slotId === s.id);
      const maint = maintenance.find((m) => !m.slotId || m.slotId === s.id);

      let isAvailable = true;
      let statusReason = 'Available';

      if (maint) {
        isAvailable = false;
        statusReason = 'Under Maintenance';
      } else if (booked) {
        isAvailable = false;
        statusReason = booked.status === 'CONFIRMED' ? 'Confirmed Booking' : 'Held (Awaiting Payment)';
      }

      return { slot: s, isAvailable, statusReason };
    });

    const hasAvailable = slotStatus.some((s) => s.isAvailable);
    const hasBooked = slotStatus.some((s) => !s.isAvailable);

    let overallStatus = 'AVAILABLE';
    if (maintenance.some((m) => !m.slotId)) {
      overallStatus = 'MAINTENANCE';
    } else if (!hasAvailable) {
      overallStatus = 'BOOKED';
    } else if (hasBooked) {
      overallStatus = 'PARTIAL';
    }

    return {
      date: dateStr,
      hallId: effectiveHallId,
      status: overallStatus,
      slots: slotStatus,
    };
  },

  // Monthly calendar (batched: 3 parallel queries for the entire month instead of 31 sequential lookups)
  async getMonthlyCalendar(
    year: number,
    month: number,
    hallId?: string
  ): Promise<
    Array<{
      date: string;
      day: number;
      status: 'AVAILABLE' | 'MAINTENANCE' | 'BOOKED' | 'PARTIAL';
    }>
  > {
    await this.autoReleaseExpiredHolds();

    const isDb = await checkDbConnection();
    const effectiveHallId = hallId || (mem.halls[0]?.id ?? '');
    const daysInMonth = new Date(year, month, 0).getDate();
    const mm = String(month).padStart(2, '0');
    const monthStart = `${year}-${mm}-01`;
    const monthEnd = `${year}-${mm}-${String(daysInMonth).padStart(2, '0')}`;

    const computeDays = (
      slots: Array<{ id: string }>,
      bookings: Array<{ slotId: string; eventDate: string; status: string }>,
      maintenance: Array<{ slotId: string | null; startDate: string; endDate: string; status: string }>
    ) => {
      const bookingsByDate = new Map<string, Set<string>>();
      for (const b of bookings) {
        const dKey = formatDateString(b.eventDate);
        let set = bookingsByDate.get(dKey);
        if (!set) {
          set = new Set<string>();
          bookingsByDate.set(dKey, set);
        }
        set.add(b.slotId);
      }

      const normalizedMaint = maintenance.map((m) => ({
        slotId: m.slotId,
        startDate: formatDateString(m.startDate),
        endDate: formatDateString(m.endDate),
      }));

      const days: Array<{
        date: string;
        day: number;
        status: 'AVAILABLE' | 'MAINTENANCE' | 'BOOKED' | 'PARTIAL';
      }> = [];

      for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${mm}-${String(day).padStart(2, '0')}`;
        const dayBookings = bookingsByDate.get(dateStr);
        const dayMaint = normalizedMaint.filter((m) => m.startDate <= dateStr && m.endDate >= dateStr);

        let overallStatus: 'AVAILABLE' | 'MAINTENANCE' | 'BOOKED' | 'PARTIAL' = 'AVAILABLE';
        if (dayMaint.some((m) => !m.slotId)) {
          overallStatus = 'MAINTENANCE';
        } else if (slots.length > 0) {
          let availableCount = 0;
          let unavailableCount = 0;
          for (const s of slots) {
            const isMaint = dayMaint.some((m) => m.slotId === s.id);
            const isBooked = dayBookings?.has(s.id) ?? false;
            if (isMaint || isBooked) unavailableCount++;
            else availableCount++;
          }
          if (availableCount === 0) overallStatus = 'BOOKED';
          else if (unavailableCount > 0) overallStatus = 'PARTIAL';
        }

        days.push({ date: dateStr, day, status: overallStatus });
      }

      return days;
    };

    if (isDb) {
      if (!effectiveHallId) {
        return computeDays([], [], []);
      }
      try {
        const [slots, bookings, maintenance] = await Promise.all([
          query<{ id: string }>(
            `SELECT id FROM vf_time_slots WHERE hall_id = ?`,
            [effectiveHallId]
          ),
          query<{ slotId: string; eventDate: string; status: string }>(
            `SELECT slot_id AS slotId, event_date AS eventDate, status
             FROM vf_bookings
             WHERE hall_id = ? AND event_date >= ? AND event_date <= ?
               AND status IN ('APPROVED_AWAITING_PAYMENT', 'CONFIRMED')`,
            [effectiveHallId, monthStart, monthEnd]
          ),
          query<{ slotId: string | null; startDate: string; endDate: string; status: string }>(
            `SELECT slot_id AS slotId, start_date AS startDate, end_date AS endDate, status
             FROM vf_maintenance
             WHERE hall_id = ? AND start_date <= ? AND end_date >= ?
               AND status IN ('SCHEDULED', 'IN_PROGRESS')`,
            [effectiveHallId, monthEnd, monthStart]
          ),
        ]);

        return computeDays(slots, bookings, maintenance);
      } catch (err) {
        console.error('[MySQL] getMonthlyCalendar error:', err);
        throw err;
      }
    }

    const slots = mem.timeSlots.filter((s) => s.hallId === effectiveHallId);
    const bookings = mem.bookings
      .filter(
        (b) =>
          b.hallId === effectiveHallId &&
          b.eventDate >= monthStart &&
          b.eventDate <= monthEnd &&
          ['APPROVED_AWAITING_PAYMENT', 'CONFIRMED'].includes(b.status)
      )
      .map((b) => ({ slotId: b.slotId, eventDate: b.eventDate, status: b.status }));
    const maintenance = mem.maintenance
      .filter(
        (m) =>
          m.hallId === effectiveHallId &&
          m.startDate <= monthEnd &&
          m.endDate >= monthStart &&
          ['SCHEDULED', 'IN_PROGRESS'].includes(m.status)
      )
      .map((m) => ({
        slotId: m.slotId || null,
        startDate: m.startDate,
        endDate: m.endDate,
        status: m.status,
      }));

    return computeDays(slots, bookings, maintenance);
  },

  // Create applicant booking request
  async createBookingRequest(data: {
    hallId?: string;
    slotId: string;
    eventDate: string;
    applicantName: string;
    applicantPhone: string;
    applicantEmail: string;
    organisation?: string;
    eventType: string;
    guestCount: number;
    notes?: string;
  }): Promise<{ success: boolean; booking?: Booking; error?: string }> {
    const isDb = await checkDbConnection();

    let hallId = data.hallId;
    if (!hallId) {
      const allSlots = await this.getTimeSlots();
      const s = allSlots.find((x) => x.id === data.slotId);
      if (s) hallId = s.hallId;
    }
    if (!hallId) {
      return { success: false, error: 'Could not determine venue for selected slot.' };
    }

    // Check availability & venue constraints
    const hall = await this.getHall(hallId);
    if (!hall) {
      return { success: false, error: 'Selected venue could not be found.' };
    }
    if (data.guestCount <= 0 || data.guestCount > hall.capacity) {
      return {
        success: false,
        error: `Guest count must be between 1 and ${hall.capacity} for ${hall.name}.`,
      };
    }

    const avail = await this.getAvailability(data.eventDate, hallId);
    const targetSlot = avail.slots.find((s) => s.slot.id === data.slotId);

    if (!targetSlot || !targetSlot.isAvailable) {
      return { success: false, error: 'The selected time slot is unavailable on this date.' };
    }

    const slot = targetSlot.slot;
    const totalAmount = normalizePaise(slot.basePricePaise, 0);
    const advancePct = clampPercentage(hall.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE);
    const advanceAmount = calculatePercentagePaise(totalAmount, advancePct);
    const reference = `DK-${data.eventDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const newId = `bk-${Date.now()}`;
    const nowIso = new Date().toISOString();

    if (isDb) {
      try {
        await execute(
          `INSERT INTO vf_bookings (
            id, reference, hall_id, slot_id, event_date, applicant_name, applicant_phone, applicant_email,
            organisation, event_type, guest_count, notes, status, total_amount_paise, advance_amount_paise,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, NOW(), NOW())`,
          [
            newId,
            reference,
            hallId,
            data.slotId,
            data.eventDate,
            data.applicantName,
            data.applicantPhone,
            data.applicantEmail,
            data.organisation || null,
            data.eventType,
            data.guestCount,
            data.notes || null,
            totalAmount,
            advanceAmount,
          ]
        );

        const createdBooking: Booking = {
          id: newId,
          reference,
          hallId,
          slotId: data.slotId,
          eventDate: data.eventDate,
          applicantName: data.applicantName,
          applicantPhone: data.applicantPhone,
          applicantEmail: data.applicantEmail,
          organisation: data.organisation,
          eventType: data.eventType,
          guestCount: data.guestCount,
          notes: data.notes,
          status: 'PENDING',
          holdExpiresAt: null,
          totalAmountPaise: totalAmount,
          advanceAmountPaise: advanceAmount,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        return { success: true, booking: createdBooking };
      } catch (err: any) {
        console.error('[MySQL] createBookingRequest error:', err);
        throw err;
      }
    }

    const newBooking: Booking = {
      id: newId,
      reference,
      hallId,
      slotId: data.slotId,
      eventDate: data.eventDate,
      applicantName: data.applicantName,
      applicantPhone: data.applicantPhone,
      applicantEmail: data.applicantEmail,
      organisation: data.organisation,
      eventType: data.eventType,
      guestCount: data.guestCount,
      notes: data.notes,
      status: 'PENDING',
      holdExpiresAt: null,
      totalAmountPaise: totalAmount,
      advanceAmountPaise: advanceAmount,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    mem.bookings.push(newBooking);
    mem.save();
    return { success: true, booking: newBooking };
  },

  // Lookup booking
  async getBookingByReference(
    reference: string,
    phone?: string
  ): Promise<(Booking & { hall?: Hall; slot?: TimeSlot }) | null> {
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        let sql = `
          SELECT 
            b.id, b.reference, b.hall_id AS hallId, b.slot_id AS slotId,
            b.event_date AS eventDate,
            b.applicant_name AS applicantName, b.applicant_phone AS applicantPhone, b.applicant_email AS applicantEmail,
            b.organisation, b.event_type AS eventType, b.guest_count AS guestCount, b.notes,
            b.status, b.rejection_reason AS rejectionReason,
            b.hold_expires_at AS holdExpiresAt,
            b.total_amount_paise AS totalAmountPaise, b.advance_amount_paise AS advanceAmountPaise,
            b.active_slot_key AS activeSlotKey,
            b.created_at AS createdAt, b.updated_at AS updatedAt
          FROM vf_bookings b
          WHERE UPPER(TRIM(b.reference)) = UPPER(TRIM(?))
        `;
        const params: any[] = [reference];

        if (phone) {
          sql += ' AND b.applicant_phone LIKE ?';
          params.push(`%${phone.trim()}%`);
        }
        sql += ' LIMIT 1';

        const rows = await query<any>(sql, params);
        if (rows.length > 0) {
          const b = rows[0];
          const [hall, allSlots, payments] = await Promise.all([
            this.getHall(b.hallId),
            this.getTimeSlots(b.hallId),
            query<any>(
              `SELECT id, booking_id AS bookingId, razorpay_order_id AS razorpayOrderId,
                      razorpay_payment_id AS razorpayPaymentId, amount_paise AS amountPaise,
                      currency, status, method, paid_at AS paidAt, created_at AS createdAt
               FROM vf_payments WHERE booking_id = ? ORDER BY created_at DESC`,
              [b.id]
            ),
          ]);
          const slot = allSlots.find((s) => s.id === b.slotId);

          return {
            ...b,
            eventDate: formatDateString(b.eventDate),
            holdExpiresAt: formatIsoString(b.holdExpiresAt),
            createdAt: formatIsoString(b.createdAt) || '',
            updatedAt: formatIsoString(b.updatedAt) || '',
            hall: hall || undefined,
            slot,
            payments: payments.map((p) => ({
              ...p,
              paidAt: formatIsoString(p.paidAt),
              createdAt: formatIsoString(p.createdAt) || '',
            })),
          };
        }
      } catch (err) {
        console.error('[MySQL] getBookingByReference error:', err);
        throw err;
      }
    }

    const b = mem.bookings.find(
      (x) =>
        x.reference.toUpperCase() === reference.toUpperCase().trim() &&
        (!phone || x.applicantPhone.replace(/\D/g, '') === phone.replace(/\D/g, ''))
    );
    if (!b) return null;

    const hall = mem.halls.find((h) => h.id === b.hallId);
    const slot = mem.timeSlots.find((s) => s.id === b.slotId);
    const payments = mem.payments.filter((p) => p.bookingId === b.id);

    return { ...b, hall, slot, payments };
  },

  // Lookup booking by ID
  async getBookingById(
    id: string
  ): Promise<(Booking & { hall?: Hall; slot?: TimeSlot; payments?: Payment[] }) | null> {
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const sql = `
          SELECT 
            b.id, b.reference, b.hall_id AS hallId, b.slot_id AS slotId,
            b.event_date AS eventDate,
            b.applicant_name AS applicantName, b.applicant_phone AS applicantPhone, b.applicant_email AS applicantEmail,
            b.organisation, b.event_type AS eventType, b.guest_count AS guestCount, b.notes,
            b.status, b.rejection_reason AS rejectionReason,
            b.hold_expires_at AS holdExpiresAt,
            b.total_amount_paise AS totalAmountPaise, b.advance_amount_paise AS advanceAmountPaise,
            b.active_slot_key AS activeSlotKey,
            b.created_at AS createdAt, b.updated_at AS updatedAt
          FROM vf_bookings b
          WHERE b.id = ?
          LIMIT 1
        `;
        const rows = await query<any>(sql, [id]);
        if (rows.length > 0) {
          const b = rows[0];
          const [hall, allSlots, payments] = await Promise.all([
            this.getHall(b.hallId),
            this.getTimeSlots(b.hallId),
            query<any>(
              `SELECT id, booking_id AS bookingId, razorpay_order_id AS razorpayOrderId,
                      razorpay_payment_id AS razorpayPaymentId, amount_paise AS amountPaise,
                      currency, status, method, paid_at AS paidAt, created_at AS createdAt
               FROM vf_payments WHERE booking_id = ? ORDER BY created_at DESC`,
              [b.id]
            ),
          ]);
          const slot = allSlots.find((s) => s.id === b.slotId);

          return {
            ...b,
            eventDate: formatDateString(b.eventDate),
            holdExpiresAt: formatIsoString(b.holdExpiresAt),
            createdAt: formatIsoString(b.createdAt) || '',
            updatedAt: formatIsoString(b.updatedAt) || '',
            hall: hall || undefined,
            slot,
            payments: payments.map((p) => ({
              ...p,
              paidAt: formatIsoString(p.paidAt),
              createdAt: formatIsoString(p.createdAt) || '',
            })),
          };
        }
      } catch (err) {
        console.error('[MySQL] getBookingById error:', err);
        throw err;
      }
    }

    const b = mem.bookings.find((x) => x.id === id);
    if (!b) return null;

    const hall = mem.halls.find((h) => h.id === b.hallId);
    const slot = mem.timeSlots.find((s) => s.id === b.slotId);
    const payments = mem.payments.filter((p) => p.bookingId === b.id);

    return { ...b, hall, slot, payments };
  },

  // Rehydrate a verified booking snapshot when running across stateless serverless instances
  async ensureBookingExists(booking: Booking): Promise<(Booking & { hall?: Hall; slot?: TimeSlot; payments?: Payment[] }) | null> {
    const existing = await this.getBookingById(booking.id);
    if (existing) return existing;

    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        await execute(
          `INSERT IGNORE INTO vf_bookings (
            id, reference, hall_id, slot_id, event_date, applicant_name, applicant_phone, applicant_email,
            organisation, event_type, guest_count, notes, status, total_amount_paise, advance_amount_paise,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            booking.id,
            booking.reference,
            booking.hallId,
            booking.slotId,
            booking.eventDate,
            booking.applicantName,
            booking.applicantPhone,
            booking.applicantEmail,
            booking.organisation || null,
            booking.eventType,
            booking.guestCount,
            booking.notes || null,
            booking.status,
            booking.totalAmountPaise,
            booking.advanceAmountPaise,
          ]
        );
        const created = await this.getBookingById(booking.id);
        if (created) return created;
      } catch (err) {
        console.error('[MySQL] ensureBookingExists error:', err);
        throw err;
      }
    }

    if (!mem.bookings.some((x) => x.id === booking.id)) {
      mem.bookings.push({ ...booking });
      mem.save();
    }
    return this.getBookingById(booking.id);
  },

  // Get all bookings (Admin Queue)
  async getBookings(filters?: {
    status?: string;
    hallId?: string;
    fromDate?: string;
    toDate?: string;
    startDate?: string;
    endDate?: string;
    preloadedHalls?: Array<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }>;
  }): Promise<Array<Booking & { hall?: Hall; slot?: TimeSlot }>> {
    const isDb = await checkDbConnection();
    const fromDate = filters?.fromDate || filters?.startDate;
    const toDate = filters?.toDate || filters?.endDate;

    if (isDb) {
      try {
        const whereClauses: string[] = ['1=1'];
        const params: any[] = [];

        if (filters?.status && filters.status !== 'ALL') {
          whereClauses.push('b.status = ?');
          params.push(filters.status);
        }
        if (filters?.hallId && filters.hallId !== 'ALL') {
          whereClauses.push('b.hall_id = ?');
          params.push(filters.hallId);
        }
        if (fromDate) {
          whereClauses.push('b.event_date >= ?');
          params.push(fromDate);
        }
        if (toDate) {
          whereClauses.push('b.event_date <= ?');
          params.push(toDate);
        }

        const sql = `
          SELECT 
            b.id, b.reference, b.hall_id AS hallId, b.slot_id AS slotId,
            b.event_date AS eventDate,
            b.applicant_name AS applicantName, b.applicant_phone AS applicantPhone, b.applicant_email AS applicantEmail,
            b.organisation, b.event_type AS eventType, b.guest_count AS guestCount, b.notes,
            b.status, b.rejection_reason AS rejectionReason,
            b.hold_expires_at AS holdExpiresAt,
            b.total_amount_paise AS totalAmountPaise, b.advance_amount_paise AS advanceAmountPaise,
            b.active_slot_key AS activeSlotKey,
            b.created_at AS createdAt, b.updated_at AS updatedAt
          FROM vf_bookings b
          WHERE ${whereClauses.join(' AND ')}
          ORDER BY b.created_at DESC
        `;

        const [bookings, allPayments, halls] = await Promise.all([
          query<any>(sql, params),
          query<any>(
            `SELECT id, booking_id AS bookingId, razorpay_order_id AS razorpayOrderId,
                    razorpay_payment_id AS razorpayPaymentId, amount_paise AS amountPaise,
                    currency, status, method, paid_at AS paidAt, created_at AS createdAt
             FROM vf_payments ORDER BY created_at DESC`
          ),
          filters?.preloadedHalls ? Promise.resolve(filters.preloadedHalls) : this.getHalls(),
        ]);
        const slots = halls.flatMap((h) => h.timeSlots);

        return bookings.map((b) => ({
          ...b,
          eventDate: formatDateString(b.eventDate),
          holdExpiresAt: formatIsoString(b.holdExpiresAt),
          createdAt: formatIsoString(b.createdAt) || '',
          updatedAt: formatIsoString(b.updatedAt) || '',
          hall: halls.find((h) => h.id === b.hallId),
          slot: slots.find((s) => s.id === b.slotId),
          payments: allPayments
            .filter((p) => p.bookingId === b.id)
            .map((p) => ({
              ...p,
              paidAt: formatIsoString(p.paidAt),
              createdAt: formatIsoString(p.createdAt) || '',
            })),
        }));
      } catch (err) {
        console.error('[MySQL] getBookings error:', err);
        throw err;
      }
    }

    let result = mem.bookings.map((b) => ({
      ...b,
      hall: mem.halls.find((h) => h.id === b.hallId),
      slot: mem.timeSlots.find((s) => s.id === b.slotId),
      payments: mem.payments.filter((p) => p.bookingId === b.id),
    }));

    if (filters?.status && filters.status !== 'ALL') {
      result = result.filter((b) => b.status === filters.status);
    }
    if (filters?.hallId && filters.hallId !== 'ALL') {
      result = result.filter((b) => b.hallId === filters.hallId);
    }
    if (fromDate) {
      result = result.filter((b) => b.eventDate >= fromDate);
    }
    if (toDate) {
      result = result.filter((b) => b.eventDate <= toDate);
    }

    return result.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  // Approve booking request (Admin)
  async approveBooking(
    bookingId: string,
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; booking?: Booking; error?: string }> {
    const settingsList = await this.getSettings();
    const holdSetting = settingsList.find((s) => s.key.toUpperCase() === 'HOLD_HOURS' || s.key.toUpperCase() === 'HOLD_WINDOW_HOURS');
    const parsedHold = holdSetting ? parseInt(holdSetting.value, 10) : 48;
    const holdHours = Number.isFinite(parsedHold) && parsedHold > 0 ? parsedHold : 48;
    const holdExpiresAt = new Date(Date.now() + holdHours * 3600000);
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const rows = await query<any>(`SELECT * FROM vf_bookings WHERE id = ?`, [bookingId]);
        if (rows.length === 0) return { success: false, error: 'Booking not found' };

        const b = rows[0];
        if (b.status !== 'PENDING') {
          return { success: false, error: `Only PENDING bookings can be approved (current status: ${b.status}).` };
        }
        const eventDateStr = formatDateString(b.event_date);
        const activeKey = `${b.hall_id}_${eventDateStr}_${b.slot_id}`;

        // Verify slot lock
        const conflicts = await query<any>(
          `SELECT id FROM vf_bookings WHERE id != ? AND active_slot_key = ?`,
          [bookingId, activeKey]
        );

        if (conflicts.length > 0) {
          return { success: false, error: 'Slot is already locked by another confirmed or held booking.' };
        }

        await execute(
          `UPDATE vf_bookings SET status = 'APPROVED_AWAITING_PAYMENT', active_slot_key = ?, hold_expires_at = ?, updated_at = NOW() WHERE id = ?`,
          [activeKey, holdExpiresAt, bookingId]
        );

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, 'Booking', bookingId, 'APPROVE', JSON.stringify({ status: 'APPROVED_AWAITING_PAYMENT', holdExpiresAt })]
        ).catch(() => {});

        const updated = await this.getBookingByReference(b.reference);
        return {
          success: true,
          booking: updated || undefined,
        };
      } catch (err: any) {
        console.error('[MySQL] approveBooking error:', err);
        throw err;
      }
    }

    const b = mem.bookings.find((x) => x.id === bookingId);
    if (!b) return { success: false, error: 'Booking not found' };
    if (b.status !== 'PENDING') {
      return { success: false, error: `Only PENDING bookings can be approved (current status: ${b.status}).` };
    }

    const activeKey = `${b.hallId}_${b.eventDate}_${b.slotId}`;
    const conflict = mem.bookings.find(
      (x) => x.id !== bookingId && x.activeSlotKey === activeKey
    );

    if (conflict) {
      return { success: false, error: 'Slot is already locked by another held or confirmed booking.' };
    }

    b.status = 'APPROVED_AWAITING_PAYMENT';
    b.activeSlotKey = activeKey;
    b.holdExpiresAt = holdExpiresAt.toISOString();
    b.updatedAt = new Date().toISOString();

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Booking',
      entityId: bookingId,
      action: 'APPROVE',
      newValue: { status: b.status, holdExpiresAt: b.holdExpiresAt },
      createdAt: new Date().toISOString(),
    });

    mem.save();
    return { success: true, booking: b };
  },

  // Reject booking request
  async rejectBooking(
    bookingId: string,
    reason: string,
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; booking?: Booking; error?: string }> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(`SELECT reference FROM vf_bookings WHERE id = ?`, [bookingId]);
        if (rows.length === 0) return { success: false, error: 'Booking not found' };

        await execute(
          `UPDATE vf_bookings SET status = 'REJECTED', rejection_reason = ?, active_slot_key = NULL, hold_expires_at = NULL, updated_at = NOW() WHERE id = ?`,
          [reason, bookingId]
        );

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, 'Booking', bookingId, 'REJECT', JSON.stringify({ reason })]
        ).catch(() => {});

        const updated = await this.getBookingByReference(rows[0].reference);
        return {
          success: true,
          booking: updated || undefined,
        };
      } catch (err: any) {
        console.error('[MySQL] rejectBooking error:', err);
        throw err;
      }
    }

    const b = mem.bookings.find((x) => x.id === bookingId);
    if (!b) return { success: false, error: 'Booking not found' };

    b.status = 'REJECTED';
    b.rejectionReason = reason;
    b.activeSlotKey = undefined;
    b.holdExpiresAt = null;
    b.updatedAt = new Date().toISOString();

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Booking',
      entityId: bookingId,
      action: 'REJECT',
      newValue: { reason },
      createdAt: new Date().toISOString(),
    });

    mem.save();
    return { success: true, booking: b };
  },

  // Create manual / walk-in booking (Admin)
  async createManualBooking(
    formData: {
      hallId?: string;
      slotId: string;
      eventDate: string;
      applicantName: string;
      applicantPhone: string;
      applicantEmail: string;
      organisation?: string;
      eventType: string;
      guestCount: number;
      notes?: string;
      markAsPaid?: boolean;
      paymentMethod?: string;
      amountCollectedPaise?: number;
      adminId?: string;
      adminName?: string;
    },
    adminIdArg?: string,
    adminNameArg?: string
  ): Promise<{ success: boolean; booking?: Booking; error?: string }> {
    const adminId = adminIdArg || formData.adminId || 'admin-1';
    const adminName = adminNameArg || formData.adminName || 'District Reservation Officer';

    let hallId = formData.hallId;
    if (!hallId) {
      const allSlots = await this.getTimeSlots();
      const s = allSlots.find((x) => x.id === formData.slotId);
      if (s) hallId = s.hallId;
    }
    if (!hallId) {
      return { success: false, error: 'Venue not found for selected slot.' };
    }

    const hall = await this.getHall(hallId);
    if (!hall) {
      return { success: false, error: 'Venue not found.' };
    }
    if (formData.guestCount <= 0 || formData.guestCount > hall.capacity) {
      return { success: false, error: `Guest count must be between 1 and ${hall.capacity}.` };
    }

    const activeKey = `${hallId}_${formData.eventDate}_${formData.slotId}`;
    const advancePct = clampPercentage(hall.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE);
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const conflict = await query<any>(
          `SELECT id FROM vf_bookings WHERE active_slot_key = ?`,
          [activeKey]
        );

        if (conflict.length > 0) {
          return { success: false, error: 'Slot is already locked on this date.' };
        }

        const slotRows = await query<any>(`SELECT base_price_paise FROM vf_time_slots WHERE id = ?`, [formData.slotId]);
        const totalAmount = normalizePaise(slotRows[0]?.base_price_paise, 2000000);
        const advanceAmount = calculatePercentagePaise(totalAmount, advancePct);
        const reference = `MAN-${formData.eventDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
        const newId = `bk-${Date.now()}`;
        const isPaid = Boolean(formData.markAsPaid || (formData.amountCollectedPaise !== undefined && formData.amountCollectedPaise > 0));
        const maxCollectable = totalAmount + normalizePaise(hall.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE);
        const requestedCollected = normalizePaise(formData.amountCollectedPaise, advanceAmount);
        if (isPaid && requestedCollected > maxCollectable) {
          return { success: false, error: 'Collected amount cannot exceed total slot tariff plus deposit.' };
        }
        const collectedAmount = isPaid ? (formData.amountCollectedPaise !== undefined && formData.amountCollectedPaise > 0 ? requestedCollected : advanceAmount) : advanceAmount;
        const holdExpiresAt = isPaid ? null : new Date(Date.now() + 48 * 3600000);
        const status = isPaid ? 'CONFIRMED' : 'APPROVED_AWAITING_PAYMENT';

        await execute(
          `INSERT INTO vf_bookings (
            id, reference, hall_id, slot_id, event_date, applicant_name, applicant_phone, applicant_email,
            organisation, event_type, guest_count, notes, status, active_slot_key, hold_expires_at,
            total_amount_paise, advance_amount_paise, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [
            newId,
            reference,
            hallId,
            formData.slotId,
            formData.eventDate,
            formData.applicantName,
            formData.applicantPhone,
            formData.applicantEmail,
            formData.organisation || null,
            formData.eventType,
            formData.guestCount,
            formData.notes || null,
            status,
            activeKey,
            holdExpiresAt,
            totalAmount,
            collectedAmount,
          ]
        );

        if (isPaid) {
          await execute(
            `INSERT INTO vf_payments (id, booking_id, amount_paise, currency, status, method, paid_at, created_at)
             VALUES (?, ?, ?, 'INR', 'PAID', ?, NOW(), NOW())`,
            [
              `pay-${Date.now()}`,
              newId,
              collectedAmount,
              formData.paymentMethod || 'CASH_OFFLINE',
            ]
          );
        }

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId, adminName, 'Booking', newId, 'MANUAL_BOOKING', JSON.stringify({ reference, status, totalAmount, advancePaid: isPaid ? collectedAmount : 0 })]
        ).catch(() => {});

        const created = await this.getBookingByReference(reference);
        return {
          success: true,
          booking: created || undefined,
        };
      } catch (err: any) {
        console.error('[MySQL] createManualBooking error:', err);
        throw err;
      }
    }

    // Mem fallback
    const conflict = mem.bookings.find((b) => b.activeSlotKey === activeKey);
    if (conflict) {
      return { success: false, error: 'Slot is already locked on this date.' };
    }

    const slot = mem.timeSlots.find((s) => s.id === formData.slotId);
    const totalAmount = normalizePaise(slot?.basePricePaise, 2000000);
    const advanceAmount = calculatePercentagePaise(totalAmount, advancePct);
    const reference = `MAN-${formData.eventDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const isPaid = Boolean(formData.markAsPaid || (formData.amountCollectedPaise !== undefined && formData.amountCollectedPaise > 0));
    const maxCollectable = totalAmount + normalizePaise(hall.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE);
    const requestedCollected = normalizePaise(formData.amountCollectedPaise, advanceAmount);
    if (isPaid && requestedCollected > maxCollectable) {
      return { success: false, error: 'Collected amount cannot exceed total slot tariff plus deposit.' };
    }
    const collectedAmount = isPaid ? (formData.amountCollectedPaise !== undefined && formData.amountCollectedPaise > 0 ? requestedCollected : advanceAmount) : advanceAmount;

    const newBooking: Booking = {
      id: `bk-${Date.now()}`,
      reference,
      hallId,
      slotId: formData.slotId,
      eventDate: formData.eventDate,
      applicantName: formData.applicantName,
      applicantPhone: formData.applicantPhone,
      applicantEmail: formData.applicantEmail,
      organisation: formData.organisation,
      eventType: formData.eventType,
      guestCount: formData.guestCount,
      notes: formData.notes,
      status: isPaid ? 'CONFIRMED' : 'APPROVED_AWAITING_PAYMENT',
      activeSlotKey: activeKey,
      holdExpiresAt: isPaid ? null : new Date(Date.now() + 48 * 3600000).toISOString(),
      totalAmountPaise: totalAmount,
      advanceAmountPaise: collectedAmount,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mem.bookings.push(newBooking);

    if (isPaid) {
      mem.payments.push({
        id: `pay-${Date.now()}`,
        bookingId: newBooking.id,
        amountPaise: collectedAmount,
        currency: 'INR',
        status: 'PAID',
        method: formData.paymentMethod || 'CASH',
        paidAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });
    }

    mem.save();
    return { success: true, booking: newBooking };
  },

  // Track created Razorpay order prior to checkout completion
  async recordOrderCreated(data: {
    bookingId: string;
    razorpayOrderId: string;
    amountPaise: number;
  }): Promise<Payment> {
    const isDb = await checkDbConnection();
    const paymentId = `pay-${Date.now()}`;
    const nowIso = new Date().toISOString();

    if (isDb) {
      try {
        await execute(
          `INSERT INTO vf_payments (id, booking_id, razorpay_order_id, amount_paise, currency, status, method, created_at)
           VALUES (?, ?, ?, ?, 'INR', 'CREATED', 'RAZORPAY', NOW())
           ON DUPLICATE KEY UPDATE amount_paise = VALUES(amount_paise)`,
          [paymentId, data.bookingId, data.razorpayOrderId, data.amountPaise]
        );
      } catch (err) {
        console.error('[MySQL] recordOrderCreated error:', err);
        throw err;
      }
    }

    const existingIdx = mem.payments.findIndex((p) => p.razorpayOrderId === data.razorpayOrderId);
    if (existingIdx !== -1) {
      mem.payments[existingIdx].amountPaise = data.amountPaise;
      mem.save();
      return mem.payments[existingIdx];
    }

    const created: Payment = {
      id: paymentId,
      bookingId: data.bookingId,
      razorpayOrderId: data.razorpayOrderId,
      amountPaise: data.amountPaise,
      currency: 'INR',
      status: 'CREATED',
      method: 'RAZORPAY',
      createdAt: nowIso,
    };
    mem.payments.push(created);
    mem.save();
    return created;
  },

  async getPaymentByOrderId(razorpayOrderId: string): Promise<Payment | null> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(
          `SELECT id, booking_id AS bookingId, razorpay_order_id AS razorpayOrderId,
                  razorpay_payment_id AS razorpayPaymentId, amount_paise AS amountPaise,
                  currency, status, method, paid_at AS paidAt, raw_event AS rawEvent, created_at AS createdAt
           FROM vf_payments WHERE razorpay_order_id = ? LIMIT 1`,
          [razorpayOrderId]
        );
        if (rows.length > 0) {
          const p = rows[0];
          return {
            ...p,
            paidAt: formatIsoString(p.paidAt),
            createdAt: formatIsoString(p.createdAt) || '',
          };
        }
      } catch (err) {
        console.error('[MySQL] getPaymentByOrderId error:', err);
        throw err;
      }
    }
    return mem.payments.find((p) => p.razorpayOrderId === razorpayOrderId) || null;
  },

  async markPaymentFailed(data: {
    bookingId?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    rawEvent?: any;
  }) {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        if (data.razorpayOrderId) {
          await execute(
            `UPDATE vf_payments SET status = 'FAILED', razorpay_payment_id = COALESCE(?, razorpay_payment_id), raw_event = ?
             WHERE razorpay_order_id = ? AND status = 'CREATED'`,
            [data.razorpayPaymentId || null, data.rawEvent ? JSON.stringify(data.rawEvent) : null, data.razorpayOrderId]
          );
        }
      } catch (err) {
        console.error('[MySQL] markPaymentFailed error:', err);
        throw err;
      }
      return;
    }
    if (data.razorpayOrderId) {
      const p = mem.payments.find((x) => x.razorpayOrderId === data.razorpayOrderId && x.status === 'CREATED');
      if (p) {
        p.status = 'FAILED';
        if (data.razorpayPaymentId) p.razorpayPaymentId = data.razorpayPaymentId;
        if (data.rawEvent) p.rawEvent = data.rawEvent;
        mem.save();
      }
    }
  },

  async hasWebhookEventProcessed(providerEventId: string): Promise<boolean> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(
          `SELECT id FROM vf_webhook_events WHERE provider_event_id = ? LIMIT 1`,
          [providerEventId]
        );
        return rows.length > 0;
      } catch (err) {
        console.error('[MySQL] hasWebhookEventProcessed error:', err);
        throw err;
      }
    }
    return mem.webhookEvents.some((e) => e.providerEventId === providerEventId);
  },

  async recordWebhookEvent(providerEventId: string, eventType: string): Promise<void> {
    const isDb = await checkDbConnection();
    const id = `wh-${Date.now()}`;
    if (isDb) {
      try {
        await execute(
          `INSERT IGNORE INTO vf_webhook_events (id, provider_event_id, event_type, processed_at)
           VALUES (?, ?, ?, NOW())`,
          [id, providerEventId, eventType]
        );
      } catch (err) {
        console.error('[MySQL] recordWebhookEvent error:', err);
        throw err;
      }
      return;
    }
    if (!mem.webhookEvents.some((e) => e.providerEventId === providerEventId)) {
      mem.webhookEvents.push({
        id,
        providerEventId,
        eventType,
        processedAt: new Date().toISOString(),
      });
      mem.save();
    }
  },

  // Confirm payment via Razorpay
  async confirmPayment(data: {
    bookingId: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    amountPaise?: number;
    method?: string;
    rawEvent?: any;
  }): Promise<{ success: boolean; booking?: Booking; error?: string }> {
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const rows = await query<any>(`SELECT * FROM vf_bookings WHERE id = ?`, [data.bookingId]);
        if (rows.length === 0) return { success: false, error: 'Booking not found' };

        const b = rows[0];

        // Idempotency: If this payment was already recorded, return confirmed booking without duplicating
        if (data.razorpayPaymentId) {
          const existing = await query<any>(
            `SELECT id FROM vf_payments WHERE razorpay_payment_id = ? AND status = 'PAID' LIMIT 1`,
            [data.razorpayPaymentId]
          );
          if (existing.length > 0) {
            const updated = await this.getBookingByReference(b.reference);
            return { success: true, booking: updated || undefined };
          }
        }

        if (b.status !== 'APPROVED_AWAITING_PAYMENT' && b.status !== 'PENDING') {
          return {
            success: false,
            error: `Booking cannot accept payment in status ${b.status}.`,
          };
        }

        const holdIso = formatIsoString(b.hold_expires_at);
        if (b.status === 'APPROVED_AWAITING_PAYMENT' && holdIso && new Date(holdIso).getTime() < Date.now()) {
          await this.autoReleaseExpiredHolds();
          return { success: false, error: 'Payment hold window has expired.' };
        }

        const expectedAmount = normalizePaise(b.advance_amount_paise, 0);
        const paymentAmount = data.amountPaise !== undefined ? normalizePaise(data.amountPaise, 0) : expectedAmount;
        if (paymentAmount < expectedAmount) {
          return {
            success: false,
            error: `Paid amount (${paymentAmount} paise) is less than required advance (${expectedAmount} paise).`,
          };
        }

        const eventDateStr = formatDateString(b.event_date);
        const activeKey = `${b.hall_id}_${eventDateStr}_${b.slot_id}`;

        const conflicts = await query<any>(
          `SELECT id FROM vf_bookings WHERE id != ? AND active_slot_key = ? LIMIT 1`,
          [data.bookingId, activeKey]
        );
        if (conflicts.length > 0) {
          return { success: false, error: 'Slot lock conflict detected with another booking.' };
        }

        await execute(
          `UPDATE vf_bookings SET status = 'CONFIRMED', active_slot_key = ?, hold_expires_at = NULL, updated_at = NOW() WHERE id = ?`,
          [activeKey, data.bookingId]
        );

        const paymentId = `pay-${Date.now()}`;

        await execute(
          `INSERT INTO vf_payments (id, booking_id, razorpay_order_id, razorpay_payment_id, amount_paise, currency, status, method, paid_at, raw_event, created_at)
           VALUES (?, ?, ?, ?, ?, 'INR', 'PAID', ?, NOW(), ?, NOW())
           ON DUPLICATE KEY UPDATE
             razorpay_payment_id = VALUES(razorpay_payment_id),
             amount_paise = VALUES(amount_paise),
             status = 'PAID',
             method = VALUES(method),
             paid_at = NOW(),
             raw_event = VALUES(raw_event)`,
          [
            paymentId,
            data.bookingId,
            data.razorpayOrderId || null,
            data.razorpayPaymentId || null,
            paymentAmount,
            data.method || 'RAZORPAY',
            data.rawEvent ? JSON.stringify(data.rawEvent) : null,
          ]
        );

        // Record Audit Log for payment confirmation
        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, NULL, 'Razorpay Payment Gateway', 'Booking', ?, 'PAYMENT_CONFIRMED', ?)`,
          [
            `log-${Date.now()}`,
            data.bookingId,
            JSON.stringify({
              paymentId: data.razorpayPaymentId || paymentId,
              orderId: data.razorpayOrderId,
              amountPaise: paymentAmount,
              status: 'CONFIRMED',
            }),
          ]
        ).catch(() => {});

        const updated = await this.getBookingByReference(b.reference);
        return {
          success: true,
          booking: updated || undefined,
        };
      } catch (err: any) {
        console.error('[MySQL] confirmPayment error:', err);
        if (err?.code === 'ER_DUP_ENTRY') {
          return { success: false, error: 'Slot lock conflict detected with another booking.' };
        }
        throw err;
      }
    }

    const b = mem.bookings.find((x) => x.id === data.bookingId);
    if (!b) return { success: false, error: 'Booking not found' };

    // Idempotency check for memory fallback
    if (data.razorpayPaymentId) {
      const existing = mem.payments.find(
        (p) => p.razorpayPaymentId === data.razorpayPaymentId && p.status === 'PAID'
      );
      if (existing) {
        return { success: true, booking: b };
      }
    }

    if (b.status !== 'APPROVED_AWAITING_PAYMENT' && b.status !== 'PENDING') {
      return {
        success: false,
        error: `Booking cannot accept payment in status ${b.status}.`,
      };
    }

    if (b.status === 'APPROVED_AWAITING_PAYMENT' && b.holdExpiresAt && new Date(b.holdExpiresAt).getTime() < Date.now()) {
      await this.autoReleaseExpiredHolds();
      return { success: false, error: 'Payment hold window has expired.' };
    }

    const expectedAmount = normalizePaise(b.advanceAmountPaise, 0);
    const paymentAmount = data.amountPaise !== undefined ? normalizePaise(data.amountPaise, 0) : expectedAmount;
    if (paymentAmount < expectedAmount) {
      return {
        success: false,
        error: `Paid amount (${paymentAmount} paise) is less than required advance (${expectedAmount} paise).`,
      };
    }

    const activeKey = `${b.hallId}_${b.eventDate}_${b.slotId}`;
    const conflict = mem.bookings.find((x) => x.id !== b.id && x.activeSlotKey === activeKey);
    if (conflict) {
      return { success: false, error: 'Slot lock conflict detected with another booking.' };
    }

    b.status = 'CONFIRMED';
    b.activeSlotKey = activeKey;
    b.holdExpiresAt = null;
    b.updatedAt = new Date().toISOString();

    const nowIso = new Date().toISOString();
    const existingOrderPayment = data.razorpayOrderId
      ? mem.payments.find((p) => p.razorpayOrderId === data.razorpayOrderId)
      : undefined;

    const paymentId = existingOrderPayment?.id || `pay-${Date.now()}`;
    if (existingOrderPayment) {
      existingOrderPayment.razorpayPaymentId = data.razorpayPaymentId;
      existingOrderPayment.amountPaise = paymentAmount;
      existingOrderPayment.status = 'PAID';
      existingOrderPayment.method = data.method || 'RAZORPAY';
      existingOrderPayment.paidAt = nowIso;
      existingOrderPayment.rawEvent = data.rawEvent;
    } else {
      mem.payments.push({
        id: paymentId,
        bookingId: b.id,
        razorpayOrderId: data.razorpayOrderId,
        razorpayPaymentId: data.razorpayPaymentId,
        amountPaise: paymentAmount,
        currency: 'INR',
        status: 'PAID',
        method: data.method || 'RAZORPAY',
        paidAt: nowIso,
        rawEvent: data.rawEvent,
        createdAt: nowIso,
      });
    }

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminName: 'Razorpay Payment Gateway',
      entityType: 'Booking',
      entityId: b.id,
      action: 'PAYMENT_CONFIRMED',
      newValue: {
        paymentId: data.razorpayPaymentId || paymentId,
        orderId: data.razorpayOrderId,
        amountPaise: paymentAmount,
        status: 'CONFIRMED',
      },
      createdAt: new Date().toISOString(),
    });

    mem.save();
    return { success: true, booking: b };
  },

  // Payments lookup
  async getPayments(): Promise<Payment[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(
          `SELECT 
             p.id, p.booking_id AS bookingId, b.reference AS bookingReference,
             p.razorpay_order_id AS razorpayOrderId, p.razorpay_payment_id AS razorpayPaymentId,
             p.amount_paise AS amountPaise, p.currency, p.status, p.method,
             p.paid_at AS paidAt, p.raw_event AS rawEvent, p.created_at AS createdAt
           FROM vf_payments p
           LEFT JOIN vf_bookings b ON p.booking_id = b.id
           ORDER BY p.created_at DESC`
        );
        return rows.map((p) => ({
          ...p,
          paidAt: formatIsoString(p.paidAt),
          createdAt: formatIsoString(p.createdAt) || '',
        }));
      } catch (err) {
        console.error('[MySQL] getPayments error:', err);
        throw err;
      }
    }

    return mem.payments
      .map((p) => {
        const b = mem.bookings.find((bk) => bk.id === p.bookingId);
        return { ...p, bookingReference: b?.reference };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getRefunds(): Promise<Refund[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(
          `SELECT id, payment_id AS paymentId, razorpay_refund_id AS razorpayRefundId,
                  amount_paise AS amountPaise, status, reason, created_at AS createdAt
           FROM vf_refunds ORDER BY created_at DESC`
        );
        return rows.map((r) => ({
          ...r,
          createdAt: formatIsoString(r.createdAt) || '',
        }));
      } catch (err) {
        console.error('[MySQL] getRefunds error:', err);
        throw err;
      }
    }
    return [...mem.refunds].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // Cancel booking with refund calculation
  async cancelBooking(
    bookingId: string,
    cancelledBy: string = 'APPLICANT',
    roleOrAdminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; error?: string; refundEligibility?: any }> {
    const settingsList = await this.getSettings();
    const fullDaysSetting = settingsList.find(
      (s) => s.key.toUpperCase() === 'CANCELLATION_FULL_DAYS' || s.key.toUpperCase() === 'CANCELLATION_FULL_REFUND_DAYS'
    );
    const partialDaysSetting = settingsList.find(
      (s) => s.key.toUpperCase() === 'CANCELLATION_PARTIAL_DAYS' || s.key.toUpperCase() === 'CANCELLATION_PARTIAL_REFUND_DAYS'
    );
    const fullRefundDays = fullDaysSetting ? parseInt(fullDaysSetting.value, 10) : 7;
    const partialRefundDays = partialDaysSetting ? parseInt(partialDaysSetting.value, 10) : 3;

    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const rows = await query<any>(`SELECT * FROM vf_bookings WHERE id = ?`, [bookingId]);
        if (rows.length === 0) return { success: false, error: 'Booking not found' };

        const b = rows[0];
        if (['CANCELLED', 'REJECTED', 'EXPIRED', 'COMPLETED'].includes(b.status)) {
          return { success: false, error: `Booking is already ${b.status} and cannot be cancelled.` };
        }
        const eventDateStr = formatDateString(b.event_date);
        const daysUntilEvent = Math.ceil(
          (new Date(eventDateStr).getTime() - Date.now()) / 86400000
        );

        const paidRows = await query<any>(
          `SELECT COALESCE(SUM(amount_paise), 0) AS totalPaid FROM vf_payments WHERE booking_id = ? AND status = 'PAID'`,
          [bookingId]
        );
        const actualPaidPaise = normalizePaise(paidRows[0]?.totalPaid, 0);

        const { refundPercentage, eligibleRefundPaise, policyNote } = calculateCancellationRefund({
          advancePaidPaise: actualPaidPaise > 0 ? actualPaidPaise : normalizePaise(b.advance_amount_paise, 0),
          daysUntilEvent,
          fullRefundDays,
          partialRefundDays,
        });

        await execute(
          `UPDATE vf_bookings SET status = 'CANCELLED', active_slot_key = NULL, hold_expires_at = NULL, updated_at = NOW() WHERE id = ?`,
          [bookingId]
        );

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            `log-${Date.now()}`,
            roleOrAdminId || null,
            adminName || cancelledBy,
            'Booking',
            bookingId,
            'CANCEL',
            JSON.stringify({ cancelledBy, refundPercentage, eligibleRefundPaise }),
          ]
        ).catch(() => {});

        return {
          success: true,
          refundEligibility: {
            daysUntilEvent,
            refundPercentage,
            eligibleRefundPaise,
            policyNote,
          },
        };
      } catch (err: any) {
        console.error('[MySQL] cancelBooking error:', err);
        throw err;
      }
    }

    // Mem fallback
    const b = mem.bookings.find((x) => x.id === bookingId);
    if (!b) return { success: false, error: 'Booking not found' };
    if (['CANCELLED', 'REJECTED', 'EXPIRED', 'COMPLETED'].includes(b.status)) {
      return { success: false, error: `Booking is already ${b.status} and cannot be cancelled.` };
    }

    const daysUntilEvent = Math.ceil(
      (new Date(b.eventDate).getTime() - Date.now()) / 86400000
    );

    const actualPaidPaise = mem.payments
      .filter((p) => p.bookingId === bookingId && p.status === 'PAID')
      .reduce((sum, p) => sum + normalizePaise(p.amountPaise, 0), 0);

    const { refundPercentage, eligibleRefundPaise, policyNote } = calculateCancellationRefund({
      advancePaidPaise: actualPaidPaise > 0 ? actualPaidPaise : normalizePaise(b.advanceAmountPaise, 0),
      daysUntilEvent,
      fullRefundDays,
      partialRefundDays,
    });

    b.status = 'CANCELLED';
    b.activeSlotKey = undefined;
    b.holdExpiresAt = null;
    b.updatedAt = new Date().toISOString();

    mem.save();
    return {
      success: true,
      refundEligibility: {
        daysUntilEvent,
        refundPercentage,
        eligibleRefundPaise,
        policyNote,
      },
    };
  },

  // Issue refund (Admin)
  async issueRefund(
    paymentIdOrData:
      | string
      | {
          paymentId?: string;
          bookingId?: string;
          amountPaise: number;
          reason: string;
          adminId?: string;
          adminName?: string;
        },
    amountPaise?: number,
    reason?: string,
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; refund?: any; error?: string }> {
    const paymentId = typeof paymentIdOrData === 'string' ? paymentIdOrData : paymentIdOrData.paymentId;
    const effectiveAmount = normalizePaise(
      typeof paymentIdOrData === 'string' ? (amountPaise || 0) : paymentIdOrData.amountPaise,
      0
    );
    const effectiveReason = typeof paymentIdOrData === 'string' ? (reason || 'Admin refund') : paymentIdOrData.reason;

    if (effectiveAmount <= 0) {
      return { success: false, error: 'Refund amount must be greater than zero.' };
    }

    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        let pId = paymentId;
        if (!pId && typeof paymentIdOrData === 'object' && paymentIdOrData.bookingId) {
          const pays = await query<any>(`SELECT id FROM vf_payments WHERE booking_id = ? AND status = 'PAID' LIMIT 1`, [paymentIdOrData.bookingId]);
          if (pays.length > 0) pId = pays[0].id;
        }

        if (!pId) {
          return { success: false, error: 'Payment record not found.' };
        }

        const payRows = await query<any>(`SELECT * FROM vf_payments WHERE id = ? LIMIT 1`, [pId]);
        if (payRows.length === 0) {
          return { success: false, error: 'Payment record not found.' };
        }
        const payRow = payRows[0];
        if (payRow.status !== 'PAID') {
          return { success: false, error: `Only PAID payments can be refunded (current status: ${payRow.status}).` };
        }

        const existingRefunds = await query<any>(
          `SELECT COALESCE(SUM(amount_paise), 0) AS refundedTotal FROM vf_refunds WHERE payment_id = ? AND status = 'PROCESSED'`,
          [pId]
        );
        const alreadyRefunded = normalizePaise(existingRefunds[0]?.refundedTotal, 0);
        const maxRefundable = Math.max(0, normalizePaise(payRow.amount_paise, 0) - alreadyRefunded);
        if (effectiveAmount > maxRefundable) {
          return {
            success: false,
            error: `Refund amount (${effectiveAmount} paise) exceeds remaining refundable balance (${maxRefundable} paise).`,
          };
        }

        const refundId = `ref-${Date.now()}`;
        await execute(
          `INSERT INTO vf_refunds (id, payment_id, amount_paise, status, reason, created_at)
           VALUES (?, ?, ?, 'PROCESSED', ?, NOW())`,
          [refundId, pId, effectiveAmount, effectiveReason]
        );

        // Mark payment REFUNDED
        await execute(
          `UPDATE vf_payments SET status = 'REFUNDED' WHERE id = ?`,
          [pId]
        );

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, 'Refund', refundId, 'REFUND', JSON.stringify({ paymentId: pId, amountPaise: effectiveAmount, reason: effectiveReason })]
        ).catch(() => {});

        return {
          success: true,
          refund: {
            id: refundId,
            paymentId: pId,
            amountPaise: effectiveAmount,
            reason: effectiveReason,
            status: 'PROCESSED',
            createdAt: new Date().toISOString(),
          },
        };
      } catch (err: any) {
        console.error('[MySQL] issueRefund error:', err);
        throw err;
      }
    }

    const targetPayment = mem.payments.find((p) => p.id === paymentId);
    if (!targetPayment) {
      return { success: false, error: 'Payment record not found.' };
    }
    if (targetPayment.status !== 'PAID') {
      return { success: false, error: `Only PAID payments can be refunded (current status: ${targetPayment.status}).` };
    }

    const alreadyRefunded = mem.refunds
      .filter((r) => r.paymentId === targetPayment.id && r.status === 'PROCESSED')
      .reduce((sum, r) => sum + normalizePaise(r.amountPaise, 0), 0);
    const maxRefundable = Math.max(0, normalizePaise(targetPayment.amountPaise, 0) - alreadyRefunded);
    if (effectiveAmount > maxRefundable) {
      return {
        success: false,
        error: `Refund amount (${effectiveAmount} paise) exceeds remaining refundable balance (${maxRefundable} paise).`,
      };
    }

    targetPayment.status = 'REFUNDED';

    const ref = {
      id: `ref-${Date.now()}`,
      paymentId: targetPayment.id,
      amountPaise: effectiveAmount,
      reason: effectiveReason,
      status: 'PROCESSED',
      processedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    mem.refunds.push(ref as any);
    mem.save();
    return { success: true, refund: ref };
  },

  // Update payment amount, status, method (Admin)
  async updatePayment(
    paymentId: string,
    data: {
      amountPaise?: number;
      status?: PaymentStatus;
      method?: string;
      reason?: string;
    },
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; payment?: Payment; refund?: Refund; error?: string }> {
    if (data.amountPaise !== undefined && (!Number.isFinite(data.amountPaise) || data.amountPaise < 0)) {
      return { success: false, error: 'Payment amount must be a valid non-negative value.' };
    }
    const normalizedAmount = data.amountPaise !== undefined ? normalizePaise(data.amountPaise, 0) : undefined;
    const isDb = await checkDbConnection();
    const nowIso = new Date().toISOString();

    if (isDb) {
      try {
        const existingRows = await query<any>(
          `SELECT p.*, b.reference AS booking_reference, b.hall_id, b.event_date, b.slot_id
           FROM vf_payments p
           LEFT JOIN vf_bookings b ON p.booking_id = b.id
           WHERE p.id = ? LIMIT 1`,
          [paymentId]
        );
        if (existingRows.length === 0) return { success: false, error: 'Payment record not found.' };
        const existing = existingRows[0];

        if (data.status === 'PAID' && existing.booking_id) {
          const eventDateStr = formatDateString(existing.event_date);
          const activeKey = `${existing.hall_id}_${eventDateStr}_${existing.slot_id}`;
          const conflicts = await query<any>(
            `SELECT id FROM vf_bookings WHERE id != ? AND active_slot_key = ? LIMIT 1`,
            [existing.booking_id, activeKey]
          );
          if (conflicts.length > 0) {
            return { success: false, error: 'Cannot mark as PAID: slot is already locked by another booking.' };
          }
        }

        const fields: string[] = [];
        const params: any[] = [];
        if (normalizedAmount !== undefined) {
          fields.push('amount_paise = ?');
          params.push(normalizedAmount);
        }
        if (data.status !== undefined) {
          fields.push('status = ?');
          params.push(data.status);
          if (data.status === 'PAID') {
            fields.push('paid_at = NOW()');
          }
        }
        if (data.method !== undefined) {
          fields.push('method = ?');
          params.push(data.method);
        }

        if (fields.length > 0) {
          params.push(paymentId);
          await execute(`UPDATE vf_payments SET ${fields.join(', ')} WHERE id = ?`, params);
        }

        const pays = await query<any>(
          `SELECT p.*, b.reference AS booking_reference, b.hall_id, b.event_date, b.slot_id
           FROM vf_payments p
           LEFT JOIN vf_bookings b ON p.booking_id = b.id
           WHERE p.id = ? LIMIT 1`,
          [paymentId]
        );
        const p = pays[0];
        let createdRefund: Refund | undefined;

        // Synchronize associated booking status & advance payment
        if (p.booking_id) {
          if (data.status === 'PAID') {
            const eventDateStr = formatDateString(p.event_date);
            const activeKey = `${p.hall_id}_${eventDateStr}_${p.slot_id}`;
            await execute(
              `UPDATE vf_bookings SET status = 'CONFIRMED', active_slot_key = ?, hold_expires_at = NULL, advance_amount_paise = ?, updated_at = NOW() WHERE id = ?`,
              [activeKey, normalizedAmount !== undefined ? normalizedAmount : p.amount_paise, p.booking_id]
            );
          } else if (data.status === 'REFUNDED') {
            const existingRefundRows = await query<any>(
              `SELECT id FROM vf_refunds WHERE payment_id = ? AND status = 'PROCESSED' LIMIT 1`,
              [paymentId]
            );
            if (existingRefundRows.length === 0) {
              const refId = `ref-${Date.now()}`;
              const refAmt = normalizedAmount !== undefined ? normalizedAmount : p.amount_paise;
              const refReason = data.reason || 'Admin marked payment as REFUNDED';
              await execute(
                `INSERT INTO vf_refunds (id, payment_id, amount_paise, status, reason, created_at)
                 VALUES (?, ?, ?, 'PROCESSED', ?, NOW())`,
                [refId, paymentId, refAmt, refReason]
              ).catch(() => {});
              createdRefund = {
                id: refId,
                paymentId,
                amountPaise: refAmt,
                status: 'PROCESSED',
                reason: refReason,
                createdAt: nowIso,
              };
            }
          }
        }

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, 'Payment', ?, 'UPDATE_PAYMENT', ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, paymentId, JSON.stringify(data)]
        ).catch(() => {});

        return {
          success: true,
          payment: {
            id: p.id,
            bookingId: p.booking_id,
            bookingReference: p.booking_reference,
            razorpayOrderId: p.razorpay_order_id,
            razorpayPaymentId: p.razorpay_payment_id,
            amountPaise: p.amount_paise,
            currency: p.currency,
            status: p.status,
            method: p.method,
            paidAt: formatIsoString(p.paid_at),
            createdAt: formatIsoString(p.created_at) || nowIso,
          },
          refund: createdRefund,
        };
      } catch (err: any) {
        console.error('[MySQL] updatePayment error:', err);
        throw err;
      }
    }

    // Mem fallback
    const p = mem.payments.find((x) => x.id === paymentId);
    if (!p) return { success: false, error: 'Payment not found.' };

    const b = mem.bookings.find((bk) => bk.id === p.bookingId);
    if (data.status === 'PAID' && b) {
      const activeKey = `${b.hallId}_${b.eventDate}_${b.slotId}`;
      const conflict = mem.bookings.find((x) => x.id !== b.id && x.activeSlotKey === activeKey);
      if (conflict) {
        return { success: false, error: 'Cannot mark as PAID: slot is already locked by another booking.' };
      }
    }

    if (normalizedAmount !== undefined) p.amountPaise = normalizedAmount;
    if (data.status !== undefined) {
      p.status = data.status;
      if (data.status === 'PAID' && !p.paidAt) p.paidAt = nowIso;
    }
    if (data.method !== undefined) p.method = data.method;

    if (b) {
      if (data.status === 'PAID') {
        b.status = 'CONFIRMED';
        b.activeSlotKey = `${b.hallId}_${b.eventDate}_${b.slotId}`;
        b.holdExpiresAt = null;
        if (normalizedAmount !== undefined) {
          b.advanceAmountPaise = normalizedAmount;
        }
        b.updatedAt = nowIso;
      }
    }

    let createdRefund: Refund | undefined;
    if (data.status === 'REFUNDED') {
      const existingRefund = mem.refunds.find(
        (r) => r.paymentId === paymentId && r.status === 'PROCESSED'
      );
      if (!existingRefund) {
        createdRefund = {
          id: `ref-${Date.now()}`,
          paymentId,
          amountPaise: normalizedAmount !== undefined ? normalizedAmount : p.amountPaise,
          status: 'PROCESSED',
          reason: data.reason || 'Admin marked payment as REFUNDED',
          createdAt: nowIso,
        };
        mem.refunds.push(createdRefund);
      }
    }

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Payment',
      entityId: paymentId,
      action: 'UPDATE_PAYMENT',
      newValue: data,
      createdAt: nowIso,
    });

    mem.save();
    return {
      success: true,
      payment: { ...p, bookingReference: b?.reference },
      refund: createdRefund,
    };
  },

  // Record an offline payment for a booking
  async recordBookingPayment(
    bookingId: string,
    data: {
      amountPaise: number;
      method: string;
      notes?: string;
    },
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; booking?: Booking; payment?: Payment; error?: string }> {
    const amountPaise = normalizePaise(data.amountPaise, 0);
    if (!Number.isFinite(data.amountPaise) || amountPaise <= 0) {
      return { success: false, error: 'Collected payment amount must be greater than zero.' };
    }

    const isDb = await checkDbConnection();
    const paymentId = `pay-${Date.now()}`;
    const nowIso = new Date().toISOString();

    if (isDb) {
      try {
        const rows = await query<any>(`SELECT * FROM vf_bookings WHERE id = ?`, [bookingId]);
        if (rows.length === 0) return { success: false, error: 'Booking not found.' };
        const b = rows[0];

        if (['CANCELLED', 'REJECTED', 'EXPIRED'].includes(b.status)) {
          return { success: false, error: `Cannot record payment for a ${b.status} booking.` };
        }

        const eventDateStr = formatDateString(b.event_date);
        const activeKey = `${b.hall_id}_${eventDateStr}_${b.slot_id}`;
        const conflicts = await query<any>(
          `SELECT id FROM vf_bookings WHERE id != ? AND active_slot_key = ? LIMIT 1`,
          [bookingId, activeKey]
        );
        if (conflicts.length > 0) {
          return { success: false, error: 'Slot is already locked by another booking.' };
        }

        await execute(
          `INSERT INTO vf_payments (id, booking_id, amount_paise, currency, status, method, paid_at, raw_event, created_at)
           VALUES (?, ?, ?, 'INR', 'PAID', ?, NOW(), ?, NOW())`,
          [
            paymentId,
            bookingId,
            amountPaise,
            data.method || 'CASH_OFFLINE',
            data.notes ? JSON.stringify({ notes: data.notes, recordedBy: adminName || 'Admin' }) : null,
          ]
        );

        await execute(
          `UPDATE vf_bookings SET status = 'CONFIRMED', active_slot_key = ?, hold_expires_at = NULL, advance_amount_paise = ?, updated_at = NOW() WHERE id = ?`,
          [activeKey, amountPaise, bookingId]
        );

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, 'Booking', ?, 'RECORD_OFFLINE_PAYMENT', ?)`,
          [
            `log-${Date.now()}`,
            adminId || null,
            adminName || null,
            bookingId,
            JSON.stringify({ paymentId, amountPaise, method: data.method, notes: data.notes }),
          ]
        ).catch(() => {});

        const updatedBooking = await this.getBookingById(bookingId);
        const newPayment: Payment = {
          id: paymentId,
          bookingId,
          bookingReference: b.reference,
          amountPaise,
          currency: 'INR',
          status: 'PAID',
          method: data.method,
          paidAt: nowIso,
          createdAt: nowIso,
        };
        return { success: true, booking: updatedBooking || undefined, payment: newPayment };
      } catch (err: any) {
        console.error('[MySQL] recordBookingPayment error:', err);
        throw err;
      }
    }

    // Mem fallback
    const bk = mem.bookings.find((b) => b.id === bookingId);
    if (!bk) return { success: false, error: 'Booking not found.' };

    if (['CANCELLED', 'REJECTED', 'EXPIRED'].includes(bk.status)) {
      return { success: false, error: `Cannot record payment for a ${bk.status} booking.` };
    }

    const activeKey = `${bk.hallId}_${bk.eventDate}_${bk.slotId}`;
    const conflict = mem.bookings.find((x) => x.id !== bk.id && x.activeSlotKey === activeKey);
    if (conflict) {
      return { success: false, error: 'Slot is already locked by another booking.' };
    }

    bk.status = 'CONFIRMED';
    bk.activeSlotKey = activeKey;
    bk.holdExpiresAt = null;
    bk.advanceAmountPaise = amountPaise;
    bk.updatedAt = nowIso;

    const newPayment: Payment = {
      id: paymentId,
      bookingId,
      bookingReference: bk.reference,
      amountPaise,
      currency: 'INR',
      status: 'PAID',
      method: data.method,
      paidAt: nowIso,
      rawEvent: data.notes ? { notes: data.notes, recordedBy: adminName || 'Admin' } : undefined,
      createdAt: nowIso,
    };
    mem.payments.push(newPayment);

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Booking',
      entityId: bookingId,
      action: 'RECORD_OFFLINE_PAYMENT',
      newValue: { paymentId, amountPaise, method: data.method, notes: data.notes },
      createdAt: nowIso,
    });

    mem.save();
    return { success: true, booking: bk, payment: newPayment };
  },

  // Update booking amounts & status (Admin)
  async updateBooking(
    bookingId: string,
    data: {
      totalAmountPaise?: number;
      advanceAmountPaise?: number;
      status?: BookingStatus;
    },
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; booking?: Booking; error?: string }> {
    if (data.totalAmountPaise !== undefined && (!Number.isFinite(data.totalAmountPaise) || data.totalAmountPaise < 0)) {
      return { success: false, error: 'Total tariff must be a valid non-negative amount.' };
    }
    if (data.advanceAmountPaise !== undefined && (!Number.isFinite(data.advanceAmountPaise) || data.advanceAmountPaise < 0)) {
      return { success: false, error: 'Advance amount must be a valid non-negative amount.' };
    }
    if (
      data.totalAmountPaise !== undefined &&
      data.advanceAmountPaise !== undefined &&
      data.advanceAmountPaise > data.totalAmountPaise
    ) {
      return { success: false, error: 'Advance amount cannot exceed total slot tariff.' };
    }

    const isDb = await checkDbConnection();
    const nowIso = new Date().toISOString();

    if (isDb) {
      try {
        const rows = await query<any>(`SELECT * FROM vf_bookings WHERE id = ? LIMIT 1`, [bookingId]);
        if (rows.length === 0) return { success: false, error: 'Booking not found.' };
        const existing = rows[0];

        const nextTotal =
          data.totalAmountPaise !== undefined
            ? normalizePaise(data.totalAmountPaise, 0)
            : normalizePaise(existing.total_amount_paise, 0);
        const nextAdvance =
          data.advanceAmountPaise !== undefined
            ? normalizePaise(data.advanceAmountPaise, 0)
            : normalizePaise(existing.advance_amount_paise, 0);
        if (nextAdvance > nextTotal) {
          return { success: false, error: 'Advance amount cannot exceed total slot tariff.' };
        }

        const fields: string[] = ['updated_at = NOW()'];
        const params: any[] = [];
        if (data.totalAmountPaise !== undefined) {
          fields.push('total_amount_paise = ?');
          params.push(nextTotal);
        }
        if (data.advanceAmountPaise !== undefined) {
          fields.push('advance_amount_paise = ?');
          params.push(nextAdvance);
        }
        if (data.status !== undefined) {
          const eventDateStr = formatDateString(existing.event_date);
          const activeKey = `${existing.hall_id}_${eventDateStr}_${existing.slot_id}`;

          if (['APPROVED_AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED'].includes(data.status)) {
            const conflicts = await query<any>(
              `SELECT id FROM vf_bookings WHERE id != ? AND active_slot_key = ? LIMIT 1`,
              [bookingId, activeKey]
            );
            if (conflicts.length > 0) {
              return { success: false, error: 'Slot is already locked by another booking.' };
            }
            fields.push('active_slot_key = ?');
            params.push(activeKey);
            if (data.status === 'CONFIRMED' || data.status === 'COMPLETED') {
              fields.push('hold_expires_at = NULL');
            } else if (!existing.hold_expires_at) {
              fields.push('hold_expires_at = ?');
              params.push(new Date(Date.now() + 48 * 3600000));
            }
          } else {
            fields.push('active_slot_key = NULL', 'hold_expires_at = NULL');
          }

          fields.push('status = ?');
          params.push(data.status);
        }

        params.push(bookingId);
        await execute(`UPDATE vf_bookings SET ${fields.join(', ')} WHERE id = ?`, params);

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, 'Booking', ?, 'UPDATE_BOOKING_AMOUNTS', ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, bookingId, JSON.stringify(data)]
        ).catch(() => {});

        const bk = await this.getBookingById(bookingId);
        return { success: true, booking: bk || undefined };
      } catch (err: any) {
        console.error('[MySQL] updateBooking error:', err);
        throw err;
      }
    }

    // Mem fallback
    const bk = mem.bookings.find((b) => b.id === bookingId);
    if (!bk) return { success: false, error: 'Booking not found.' };

    const nextTotal =
      data.totalAmountPaise !== undefined ? normalizePaise(data.totalAmountPaise, 0) : bk.totalAmountPaise;
    const nextAdvance =
      data.advanceAmountPaise !== undefined ? normalizePaise(data.advanceAmountPaise, 0) : bk.advanceAmountPaise;
    if (nextAdvance > nextTotal) {
      return { success: false, error: 'Advance amount cannot exceed total slot tariff.' };
    }

    if (data.status !== undefined) {
      const activeKey = `${bk.hallId}_${bk.eventDate}_${bk.slotId}`;
      if (['APPROVED_AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED'].includes(data.status)) {
        const conflict = mem.bookings.find((x) => x.id !== bk.id && x.activeSlotKey === activeKey);
        if (conflict) {
          return { success: false, error: 'Slot is already locked by another booking.' };
        }
        bk.activeSlotKey = activeKey;
        if (data.status === 'CONFIRMED' || data.status === 'COMPLETED') {
          bk.holdExpiresAt = null;
        } else if (!bk.holdExpiresAt) {
          bk.holdExpiresAt = new Date(Date.now() + 48 * 3600000).toISOString();
        }
      } else {
        bk.activeSlotKey = undefined;
        bk.holdExpiresAt = null;
      }
      bk.status = data.status;
    }

    if (data.totalAmountPaise !== undefined) bk.totalAmountPaise = nextTotal;
    if (data.advanceAmountPaise !== undefined) bk.advanceAmountPaise = nextAdvance;
    bk.updatedAt = nowIso;

    mem.auditLogs.push({
      id: `log-${Date.now()}`,
      adminId,
      adminName,
      entityType: 'Booking',
      entityId: bookingId,
      action: 'UPDATE_BOOKING_AMOUNTS',
      newValue: data,
      createdAt: nowIso,
    });

    mem.save();
    return { success: true, booking: bk };
  },

  // Get maintenance schedules
  async getMaintenance(hallId?: string): Promise<Maintenance[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        let sql = `
          SELECT 
            id, hall_id AS hallId, slot_id AS slotId,
            start_date AS startDate, end_date AS endDate,
            description, status, created_by AS createdBy,
            created_at AS createdAt
          FROM vf_maintenance
        `;
        const params: any[] = [];
        if (hallId) {
          sql += ' WHERE hall_id = ?';
          params.push(hallId);
        }
        sql += ' ORDER BY start_date DESC';

        const rows = await query<any>(sql, params);
        return rows.map((m) => ({
          ...m,
          startDate: formatDateString(m.startDate),
          endDate: formatDateString(m.endDate),
          createdAt: formatIsoString(m.createdAt) || '',
        }));
      } catch (err) {
        console.error('[MySQL] getMaintenance error:', err);
        throw err;
      }
    }

    if (!hallId) return mem.maintenance;
    return mem.maintenance.filter((m) => m.hallId === hallId);
  },

  // Create maintenance window
  async createMaintenance(
    formData: {
      hallId?: string;
      slotId?: string | null;
      startDate: string;
      endDate: string;
      description?: string;
      reason?: string;
    },
    adminId?: string,
    adminName?: string
  ): Promise<{ success: boolean; maintenance?: Maintenance; warnings?: string[]; error?: string }> {
    const hallId = formData.hallId || (await this.getHalls())[0]?.id;
    if (!hallId) return { success: false, error: 'No venue specified' };
    const description = formData.description || formData.reason || 'Scheduled Maintenance';
    const isDb = await checkDbConnection();

    if (isDb) {
      try {
        const maintId = `maint-${Date.now()}`;
        await execute(
          `INSERT INTO vf_maintenance (id, hall_id, slot_id, start_date, end_date, description, status, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'SCHEDULED', ?, NOW())`,
          [
            maintId,
            hallId,
            formData.slotId || null,
            formData.startDate,
            formData.endDate,
            description,
            adminName || 'District Reservation Officer',
          ]
        );

        await execute(
          `INSERT INTO vf_audit_logs (id, admin_id, admin_name, entity_type, entity_id, action, new_value)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`log-${Date.now()}`, adminId || null, adminName || null, 'Maintenance', maintId, 'CREATE_MAINTENANCE', JSON.stringify(formData)]
        ).catch(() => {});

        return {
          success: true,
          maintenance: {
            id: maintId,
            hallId,
            slotId: formData.slotId || null,
            startDate: formData.startDate,
            endDate: formData.endDate,
            description,
            reason: description,
            status: 'SCHEDULED',
            createdBy: adminName || 'District Reservation Officer',
            createdAt: new Date().toISOString(),
          },
          warnings: [],
        };
      } catch (err: any) {
        console.error('[MySQL] createMaintenance error:', err);
        throw err;
      }
    }

    const newMaint: Maintenance = {
      id: `maint-${Date.now()}`,
      hallId,
      slotId: formData.slotId,
      startDate: formData.startDate,
      endDate: formData.endDate,
      description,
      reason: description,
      status: 'SCHEDULED',
      createdBy: adminName || 'District Reservation Officer',
      createdAt: new Date().toISOString(),
    };

    mem.maintenance.push(newMaint);
    mem.save();
    return { success: true, maintenance: newMaint, warnings: [] };
  },

  // Auto release holds (throttled to avoid redundant writes during parallel calendar/card checks)
  async autoReleaseExpiredHolds(): Promise<number> {
    const isDb = await checkDbConnection();
    const nowMs = Date.now();
    if (nowMs - lastHoldReleaseAt < 10_000) {
      return 0;
    }
    lastHoldReleaseAt = nowMs;

    if (isDb) {
      try {
        const res = await execute(
          `UPDATE vf_bookings
           SET status = 'EXPIRED', active_slot_key = NULL, updated_at = UTC_TIMESTAMP()
           WHERE status = 'APPROVED_AWAITING_PAYMENT' AND hold_expires_at <= UTC_TIMESTAMP()`
        );
        return res.affectedRows;
      } catch (err) {
        console.error('[MySQL] autoReleaseExpiredHolds error:', err);
        throw err;
      }
    }

    const now = new Date().toISOString();
    let released = 0;

    mem.bookings.forEach((b) => {
      if (
        b.status === 'APPROVED_AWAITING_PAYMENT' &&
        b.holdExpiresAt &&
        b.holdExpiresAt <= now
      ) {
        b.status = 'EXPIRED';
        b.activeSlotKey = undefined;
        b.updatedAt = now;
        released++;
      }
    });

    if (released > 0) mem.save();
    return released;
  },

  // Audit Logs
  async getAuditLogs(): Promise<AuditLog[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(
          `SELECT 
            id, admin_id AS adminId, admin_name AS adminName,
            entity_type AS entityType, entity_id AS entityId,
            action, old_value AS oldValue, new_value AS newValue,
            created_at AS createdAt
          FROM vf_audit_logs
          ORDER BY created_at DESC
          LIMIT 100`
        );
        return rows.map((l) => ({
          ...l,
          oldValue: parseJsonSafe(l.oldValue),
          newValue: parseJsonSafe(l.newValue),
          createdAt: formatIsoString(l.createdAt) || '',
        }));
      } catch (err) {
        console.error('[MySQL] getAuditLogs error:', err);
        throw err;
      }
    }
    return mem.auditLogs;
  },

  // Settings
  async getSettings(): Promise<Setting[]> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<{ key: string; value: string }>(
          `SELECT \`key\`, value FROM vf_settings`
        );
        return rows.map((r, idx) => ({
          id: `s-${idx}`,
          key: r.key,
          value: r.value,
        }));
      } catch (err) {
        console.error('[MySQL] getSettings error:', err);
        throw err;
      }
    }
    return Array.from(mem.settings.entries()).map(([key, value], idx) => ({
      id: `s-${idx}`,
      key,
      value,
    }));
  },

  // Update setting
  async updateSetting(key: string, value: string, adminId: string, adminName: string) {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        await execute(
          `INSERT INTO vf_settings (\`key\`, value, updated_at) VALUES (?, ?, NOW())
           ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = NOW()`,
          [key, value]
        );
      } catch (err) {
        console.error('[MySQL] updateSetting error:', err);
        throw err;
      }
      return;
    }
    mem.settings.set(key, value);
    mem.save();
  },

  // Admin Auth lookup
  async findAdminByEmail(email: string): Promise<(Admin & { passwordHash: string }) | null> {
    const isDb = await checkDbConnection();
    if (isDb) {
      try {
        const rows = await query<any>(
          `SELECT id, name, email, role, password_hash AS passwordHash,
                  last_login_at AS lastLoginAt, created_at AS createdAt
           FROM vf_admins
           WHERE LOWER(TRIM(email)) = LOWER(TRIM(?))
           LIMIT 1`,
          [email]
        );
        if (rows.length === 0) {
          return null;
        }
        const a = rows[0];
        return {
          id: a.id,
          name: a.name,
          email: a.email,
          role: a.role,
          passwordHash: a.passwordHash,
          lastLoginAt: formatIsoString(a.lastLoginAt),
          createdAt: formatIsoString(a.createdAt) || undefined,
        };
      } catch (err) {
        console.error('[MySQL] findAdminByEmail error:', err);
        throw err;
      }
    }
    const admin = mem.admins.find((a) => a.email.toLowerCase() === email.toLowerCase().trim());
    return admin || null;
  },
};
