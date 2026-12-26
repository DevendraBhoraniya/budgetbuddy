import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ClientResponseError } from 'pocketbase';
import { recurringService } from '@/services/recurring.service';

const mocks = vi.hoisted(() => ({
  getFullList: vi.fn(),
  create: vi.fn(),
  isOnline: vi.fn(() => true),
}));

vi.mock('@/lib/pocketbase', () => ({
  pb: {
    filter: (filter: string, params: Record<string, string>) => {
      let result = filter;
      for (const [key, value] of Object.entries(params)) {
        result = result.replace(new RegExp(`{:${key}}`, 'g'), `'${value}'`);
      }
      return result;
    },
    collection: vi.fn(() => ({
      getFullList: mocks.getFullList,
      create: mocks.create,
    })),
  },
}));

vi.mock('@/lib/db', () => ({
  isOnline: mocks.isOnline,
}));

vi.mock('@/utils/dateHelpers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/dateHelpers')>()),
  todayISO: () => '2026-12-26',
}));

const templateRecord = {
  id: 'tpl1',
  userId: 'u1',
  type: 'expense',
  amount: 50,
  currency: 'INR',
  categoryId: 'c1',
  categoryName: 'Food',
  paymentMethod: 'cash',
  note: '',
  date: '2026-12-25',
  isRecurring: true,
  recurrencePattern: 'daily',
  recurrenceEndDate: '2026-12-26',
  parentTransactionId: '',
  created: '2026-12-25T00:00:00.000Z',
  updated: '2026-12-25T00:00:00.000Z',
  deletedAt: '',
};

const instanceRecord = (data: Record<string, unknown>, index = 0) => ({
  id: `inst${index}`,
  ...data,
  created: '2026-12-26T00:00:00.000Z',
  updated: '2026-12-26T00:00:00.000Z',
  deletedAt: '',
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isOnline.mockReturnValue(true);
});

afterEach(() => {
  mocks.isOnline.mockReset();
});

describe('recurringService.generateInstances', () => {
  it('skips generation while offline without calling PocketBase', async () => {
    mocks.isOnline.mockReturnValue(false);

    await expect(recurringService.generateInstances('u1')).resolves.toEqual([]);
    expect(mocks.getFullList).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('deduplicates concurrent generation requests for the same user', async () => {
    mocks.getFullList.mockResolvedValue([]);

    const first = recurringService.generateInstances('u1');
    const second = recurringService.generateInstances('u1');

    expect(second).toBe(first);
    await expect(first).resolves.toEqual([]);
    expect(mocks.getFullList).toHaveBeenCalledTimes(2);
  });

  it('treats duplicate instances as already generated and keeps creating others', async () => {
    mocks.getFullList.mockResolvedValueOnce([templateRecord]).mockResolvedValueOnce([]);
    mocks.create
      .mockRejectedValueOnce(new ClientResponseError({ status: 400, response: { data: { parentTransactionId: { code: 'validation_not_unique' } } } }))
      .mockImplementationOnce((data: Record<string, unknown>) => Promise.resolve(instanceRecord(data, 2)));

    const created = await recurringService.generateInstances('u1');

    expect(created).toHaveLength(1);
    expect(mocks.create).toHaveBeenCalledTimes(2);
  });

  it('generates the same daily instances for a template backdated one year with bounded concurrency', async () => {
    const template = { ...templateRecord, date: '2025-12-26', recurrenceEndDate: '' };
    mocks.getFullList.mockResolvedValueOnce([template]).mockResolvedValueOnce([]);
    let active = 0;
    let maxActive = 0;
    let calls = 0;
    mocks.create.mockImplementation(async (data: Record<string, unknown>) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      return instanceRecord(data, calls++);
    });

    const created = await recurringService.generateInstances('u1');

    const dates = created.map((t) => t.date);
    expect(dates).toHaveLength(366);
    expect(new Set(dates).size).toBe(366);
    expect(dates[0]).toBe('2025-12-26');
    expect(dates[dates.length - 1]).toBe('2026-12-26');
    expect(mocks.create).toHaveBeenCalledTimes(366);
    expect(mocks.create.mock.calls[0][1]).toEqual({ requestKey: null });
    expect(maxActive).toBe(5);
  });

  it('creates remaining instances and reports a partial failure', async () => {
    mocks.getFullList.mockResolvedValueOnce([templateRecord]).mockResolvedValueOnce([]);
    mocks.create
      .mockRejectedValueOnce(new Error('server down'))
      .mockImplementationOnce((data: Record<string, unknown>) => Promise.resolve(instanceRecord(data, 2)));

    await expect(recurringService.generateInstances('u1')).rejects.toThrow(
      '1 recurring transaction could not be generated. server down Please try again.'
    );
    expect(mocks.create).toHaveBeenCalledTimes(2);
  });
});
