export const MENU_DICTIONARY_STORAGE_KEY = 'sppg_menu_dictionary_v1';

export const SLOT_CATEGORY_LABELS: readonly string[] = [
  'Karbohidrat',
  'Lauk Hewani',
  'Lauk Nabati',
  'Sayur',
  'Buah',
];

export interface MenuDictionaryEntry {
  name: string;
  isCustom: boolean;
  usageCount: number;
}

export type MenuDictionaryMap = Record<number, MenuDictionaryEntry[]>;

export const DEFAULT_SLOT_TEMPLATES: Record<number, string[]> = {
  0: ['Nasi Putih', 'Nasi Kuning', 'Nasi Uduk', 'Kentang Rebus', 'Roti Gandum'],
  1: [
    'Ayam Goreng',
    'Ayam Suir Kecap',
    'Telur Balado',
    'Telur Dadar',
    'Ikan Fillet Goreng',
    'Bakso Balado',
    'Daging Teriyaki',
  ],
  2: [
    'Perkedel Tahu',
    'Tempe Orek',
    'Tahu Goreng',
    'Tempe Bacem',
    'Perkedel Jagung',
    'Tahu Isi',
  ],
  3: [
    'Tumis Wortel, Buncis',
    'Capcay Sayur',
    'Sayur Sop',
    'Tumis Kangkung',
    'Tumis Sawi Orek Telur',
    'Sayur Bening Bayam',
  ],
  4: ['Jeruk', 'Kelengkeng', 'Pisang', 'Semangka', 'Melon', 'Anggur', 'Apel'],
};

export function getSlotBucketIndex(slotIndex: number): number {
  if (!Number.isFinite(slotIndex) || slotIndex < 0) return 0;
  return slotIndex % 5;
}

export function getSlotCategoryLabel(slotIndex: number): string {
  const bucket = getSlotBucketIndex(slotIndex);
  return SLOT_CATEGORY_LABELS[bucket] || `Menu ${slotIndex + 1}`;
}

export function buildDefaultMenuDictionary(): MenuDictionaryMap {
  const dict: MenuDictionaryMap = {};
  for (let i = 0; i < 5; i++) {
    dict[i] = (DEFAULT_SLOT_TEMPLATES[i] || []).map((name) => ({
      name,
      isCustom: false,
      usageCount: 0,
    }));
  }
  return dict;
}

function mergeSlotWithDefaults(bucket: number, storedEntries: unknown): MenuDictionaryEntry[] {
  const defaults = DEFAULT_SLOT_TEMPLATES[bucket] || [];
  const defaultLookup = new Map<string, string>();
  defaults.forEach((name) => defaultLookup.set(name.toLowerCase(), name));

  const result: MenuDictionaryEntry[] = [];
  const seen = new Set<string>();

  if (Array.isArray(storedEntries)) {
    for (const raw of storedEntries) {
      if (!raw || typeof raw !== 'object') continue;
      const candidate = raw as Partial<MenuDictionaryEntry>;
      const trimmed = typeof candidate.name === 'string' ? candidate.name.trim() : '';
      if (!trimmed || trimmed === '-') continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const isDefault = defaultLookup.has(key);
      result.push({
        name: isDefault ? defaultLookup.get(key)! : trimmed,
        isCustom: typeof candidate.isCustom === 'boolean' ? candidate.isCustom : !isDefault,
        usageCount:
          typeof candidate.usageCount === 'number' && Number.isFinite(candidate.usageCount) && candidate.usageCount >= 0
            ? candidate.usageCount
            : 0,
      });
    }
  }

  for (const name of defaults) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ name, isCustom: false, usageCount: 0 });
    }
  }

  return result;
}

export function normalizeMenuDictionary(raw: unknown): MenuDictionaryMap {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const normalized: MenuDictionaryMap = {};
  for (let i = 0; i < 5; i++) {
    normalized[i] = mergeSlotWithDefaults(i, obj[String(i)] ?? obj[i]);
  }
  return normalized;
}

export function loadMenuDictionary(storage?: Storage | null): MenuDictionaryMap {
  const targetStorage = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!targetStorage) return buildDefaultMenuDictionary();
  try {
    const raw = targetStorage.getItem(MENU_DICTIONARY_STORAGE_KEY);
    if (!raw) {
      const seeded = buildDefaultMenuDictionary();
      targetStorage.setItem(MENU_DICTIONARY_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return normalizeMenuDictionary(parsed);
  } catch {
    return buildDefaultMenuDictionary();
  }
}

export function saveMenuDictionary(dict: MenuDictionaryMap, storage?: Storage | null): void {
  const targetStorage = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!targetStorage) return;
  try {
    targetStorage.setItem(MENU_DICTIONARY_STORAGE_KEY, JSON.stringify(dict));
  } catch {
    // ignore storage quota failures
  }
}

export function sortEntriesForDisplay(entries: MenuDictionaryEntry[]): MenuDictionaryEntry[] {
  return [...entries].sort((a, b) => {
    const aPriority = a.isCustom && a.usageCount > 0 ? 2 : a.usageCount >= 2 ? 1 : 0;
    const bPriority = b.isCustom && b.usageCount > 0 ? 2 : b.usageCount >= 2 ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;
    if (a.usageCount !== b.usageCount) return b.usageCount - a.usageCount;
    return 0;
  });
}

export function learnMenuItem(
  dict: MenuDictionaryMap,
  slotIndex: number,
  rawName: string,
  options?: { incrementExisting?: boolean; storage?: Storage | null }
): { nextDict: MenuDictionaryMap; addedNew: boolean; matchedName: string | null } {
  const trimmed = rawName.trim();
  if (!trimmed || trimmed === '-') {
    return { nextDict: dict, addedNew: false, matchedName: null };
  }

  const bucket = getSlotBucketIndex(slotIndex);
  const currentList = dict[bucket] ? [...dict[bucket]] : buildDefaultMenuDictionary()[bucket];
  const lower = trimmed.toLowerCase();
  const existingIdx = currentList.findIndex((entry) => entry.name.trim().toLowerCase() === lower);
  const incrementExisting = options?.incrementExisting ?? true;

  if (existingIdx !== -1) {
    const existing = currentList[existingIdx];
    const updatedList = [...currentList];
    if (incrementExisting) {
      updatedList[existingIdx] = {
        ...existing,
        usageCount: existing.usageCount + 1,
      };
    }
    const nextDict: MenuDictionaryMap = {
      ...dict,
      [bucket]: updatedList,
    };
    saveMenuDictionary(nextDict, options?.storage);
    return { nextDict, addedNew: false, matchedName: existing.name };
  }

  const newEntry: MenuDictionaryEntry = {
    name: trimmed,
    isCustom: true,
    usageCount: 1,
  };
  const nextDict: MenuDictionaryMap = {
    ...dict,
    [bucket]: [newEntry, ...currentList],
  };
  saveMenuDictionary(nextDict, options?.storage);
  return { nextDict, addedNew: true, matchedName: trimmed };
}

export function learnAllMenuItems(
  dict: MenuDictionaryMap,
  items: string[],
  options?: { incrementExisting?: boolean; storage?: Storage | null }
): { nextDict: MenuDictionaryMap; newlyAdded: string[] } {
  let working = dict;
  const newlyAdded: string[] = [];

  items.forEach((item, idx) => {
    const res = learnMenuItem(working, idx, item, {
      incrementExisting: options?.incrementExisting ?? false,
      storage: null,
    });
    working = res.nextDict;
    if (res.addedNew && res.matchedName) {
      newlyAdded.push(res.matchedName);
    }
  });

  if (newlyAdded.length > 0 || options?.incrementExisting) {
    saveMenuDictionary(working, options?.storage);
  }
  return { nextDict: working, newlyAdded };
}

export function removeCustomMenuItem(
  dict: MenuDictionaryMap,
  slotIndex: number,
  itemName: string,
  storage?: Storage | null
): MenuDictionaryMap {
  const bucket = getSlotBucketIndex(slotIndex);
  const lower = itemName.trim().toLowerCase();
  const currentList = dict[bucket] || [];
  const filtered = currentList.filter(
    (entry) => !(entry.isCustom && entry.name.trim().toLowerCase() === lower)
  );
  const nextDict: MenuDictionaryMap = {
    ...dict,
    [bucket]: filtered,
  };
  saveMenuDictionary(nextDict, storage);
  return nextDict;
}
