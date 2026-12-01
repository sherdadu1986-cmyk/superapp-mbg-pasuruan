import { supabase } from './supabase'
import {
  buildBnba3BPayloads,
  normalizeSubKategori3B,
  type NormalizedBnba3B
} from './bnba3b'
import {
  ALL_SUB_KATEGORI_KEYS,
  OFFICIAL_POSYANDU_OPTIONS,
  type KaderDraftRow,
  type KaderSubKategoriKey,
  type KaderTabKey,
  type KaderThreeBuckets
} from './kader3b'

export const KADER_STAGING_TABLE = 'kader_3b_staging'

export interface KaderStagingDbRow {
  id: string
  posyandu: string
  nama_lengkap: string | null
  tanggal_lahir: string | null
  gender: string | null
  type: string | null
  identity_code: string | null
  kategori: string | null
  sub_kategori: string | null
  hpht: string | null
  nama_ibu: string | null
  jenis_identitas_ibu: string | null
  nik_ibu: string | null
  nama_anak: string | null
  jenis_identitas_anak: string | null
  nik_anak: string | null
  tgl_lahir_anak: string | null
  status_master?: string | null
  master_synced_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

function isSchemaColumnError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase()
  const code = String(err?.code || '')
  return code === 'PGRST204' || msg.includes('schema cache') || msg.includes('column')
}

export function createEmptyKaderBuckets(): KaderThreeBuckets {
  return {
    'POS - Ibu Hamil': [],
    'POS - Ibu Menyusui': [],
    'POS - Balita': []
  }
}

export function mapStagingDbRowToDraft(dbRow: KaderStagingDbRow): {
  subKat: KaderSubKategoriKey
  row: KaderDraftRow
} {
  const subKat = normalizeSubKategori3B(dbRow.sub_kategori)
  const rawGender = String(dbRow.gender || '').trim().toUpperCase()
  const gender: 'L' | 'P' | '' =
    rawGender === 'L' || rawGender === 'P'
      ? rawGender
      : subKat === 'POS - Ibu Hamil' || subKat === 'POS - Ibu Menyusui'
        ? 'P'
        : ''

  return {
    subKat,
    row: {
      id: dbRow.id,
      nama_lengkap: String(dbRow.nama_lengkap || '').toUpperCase().trim(),
      tanggal_lahir: String(dbRow.tanggal_lahir || '').trim(),
      gender,
      type: String(dbRow.type || 'nik').toLowerCase().trim() || 'nik',
      identity_code: String(dbRow.identity_code || '').trim(),
      hpht: String(dbRow.hpht || '').trim(),
      nama_anak: String(dbRow.nama_anak || '').toUpperCase().trim(),
      type_identity_anak:
        String(dbRow.jenis_identitas_anak || '').toLowerCase().trim() ||
        (subKat === 'POS - Ibu Menyusui' ? 'nik' : ''),
      identity_code_anak: String(dbRow.nik_anak || '').trim(),
      tanggal_lahir_anak: String(dbRow.tgl_lahir_anak || '').trim(),
      nama_ibu: String(dbRow.nama_ibu || '').toUpperCase().trim(),
      type_identity_ibu:
        String(dbRow.jenis_identitas_ibu || '').toLowerCase().trim() ||
        (subKat === 'POS - Balita' ? 'nik' : ''),
      identity_code_ibu: String(dbRow.nik_ibu || '').trim(),
      status_master: dbRow.status_master === 'synced' ? 'synced' : 'draft',
      master_synced_at: dbRow.master_synced_at || null
    }
  }
}

export function buildStagingInsertPayload(
  posyandu: string,
  subKat: KaderSubKategoriKey,
  row: KaderDraftRow,
  includeStatusMaster = true
): Record<string, any> {
  const isBumil = subKat === 'POS - Ibu Hamil'
  const isBusui = subKat === 'POS - Ibu Menyusui'
  const isBalita = subKat === 'POS - Balita'

  const base: Record<string, any> = {
    posyandu,
    nama_lengkap: String(row.nama_lengkap || '').toUpperCase().trim(),
    tanggal_lahir: String(row.tanggal_lahir || '').trim(),
    gender: row.gender || (isBumil || isBusui ? 'P' : ''),
    type: String(row.type || 'nik').toLowerCase().trim() || 'nik',
    identity_code: String(row.identity_code || '').trim(),
    kategori: '3B',
    sub_kategori: subKat,
    hpht: isBumil ? String(row.hpht || '').trim() : '',
    nama_ibu: isBalita ? String(row.nama_ibu || '').toUpperCase().trim() : '',
    jenis_identitas_ibu: isBalita
      ? String(row.type_identity_ibu || 'nik').toLowerCase().trim() || 'nik'
      : 'nik',
    nik_ibu: isBalita ? String(row.identity_code_ibu || '').trim() : '',
    nama_anak: isBusui ? String(row.nama_anak || '').toUpperCase().trim() : '',
    jenis_identitas_anak: isBusui
      ? String(row.type_identity_anak || 'nik').toLowerCase().trim() || 'nik'
      : 'nik',
    nik_anak: isBusui ? String(row.identity_code_anak || '').trim() : '',
    tgl_lahir_anak: isBusui ? String(row.tanggal_lahir_anak || '').trim() : ''
  }

  if (includeStatusMaster) {
    base.status_master = row.status_master || 'draft'
  }

  return base
}

export async function fetchKaderStagingByPosyandu(
  posyandu: string
): Promise<KaderThreeBuckets> {
  const buckets = createEmptyKaderBuckets()
  const { data, error } = await supabase
    .from(KADER_STAGING_TABLE)
    .select('*')
    .eq('posyandu', posyandu)
    .order('created_at', { ascending: true })

  if (error) {
    throw error
  }

  for (const raw of (data || []) as KaderStagingDbRow[]) {
    const { subKat, row } = mapStagingDbRowToDraft(raw)
    buckets[subKat].push(row)
  }

  return buckets
}

/**
 * Fetch ALL staging rows across every Posyandu in `kader_3b_staging`.
 */
export async function fetchAllPosyanduStaging(): Promise<
  Record<string, KaderThreeBuckets>
> {
  const byPosyandu: Record<string, KaderThreeBuckets> = {}
  for (const pos of OFFICIAL_POSYANDU_OPTIONS) {
    byPosyandu[pos] = createEmptyKaderBuckets()
  }

  const allRows: KaderStagingDbRow[] = []
  const pageSize = 1000
  let page = 0
  let hasMore = true

  while (hasMore && page < 20) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await supabase
      .from(KADER_STAGING_TABLE)
      .select('*')
      .order('created_at', { ascending: true })
      .range(from, to)

    if (error) {
      throw error
    }

    const chunk = (data || []) as KaderStagingDbRow[]
    allRows.push(...chunk)
    if (chunk.length < pageSize) {
      hasMore = false
    } else {
      page += 1
    }
  }

  for (const raw of allRows) {
    const posName = String(raw.posyandu || '').trim().toUpperCase() || OFFICIAL_POSYANDU_OPTIONS[0]
    if (!byPosyandu[posName]) {
      byPosyandu[posName] = createEmptyKaderBuckets()
    }
    const { subKat, row } = mapStagingDbRowToDraft(raw)
    byPosyandu[posName][subKat].push(row)
  }

  return byPosyandu
}

/**
 * Fetch Master NIK sets per official Posyandu from `kelompok_penerima_manfaat` + `penerima_manfaat_bnba`
 * to compute exact upload progress to Master KPM.
 */
export async function fetchMasterPosyanduNikSets(): Promise<{
  masterNiksByPosyandu: Record<string, Set<string>>
  masterCountByPosyandu: Record<string, number>
}> {
  const masterNiksByPosyandu: Record<string, Set<string>> = {}
  const masterCountByPosyandu: Record<string, number> = {}

  for (const pos of OFFICIAL_POSYANDU_OPTIONS) {
    masterNiksByPosyandu[pos] = new Set<string>()
    masterCountByPosyandu[pos] = 0
  }

  try {
    const [{ data: kpmGroups }, { data: bnbaRows }] = await Promise.all([
      supabase.from('kelompok_penerima_manfaat').select('id, nama, kategori, kode, identitas_npsn_tmp'),
      supabase.from('penerima_manfaat_bnba').select('id, kelompok_id, identity_code, nisn_nik')
    ])

    const groupToPosyandu = new Map<string, string>()
    for (const g of kpmGroups || []) {
      const gName = String(g.nama || '').trim().toUpperCase()
      const matchedPos = OFFICIAL_POSYANDU_OPTIONS.find((pos) => {
        const kw = pos.replace(/^POSYANDU\s+/i, '').trim()
        return gName === pos || (gName.includes('POSYANDU') && gName.includes(kw))
      })
      if (matchedPos && g.id) {
        groupToPosyandu.set(g.id, matchedPos)
        if (g.kode) groupToPosyandu.set(String(g.kode), matchedPos)
        if (g.identitas_npsn_tmp) groupToPosyandu.set(String(g.identitas_npsn_tmp), matchedPos)
      }
    }

    for (const b of bnbaRows || []) {
      const posName = groupToPosyandu.get(String(b.kelompok_id || ''))
      if (!posName) continue
      masterCountByPosyandu[posName] = (masterCountByPosyandu[posName] || 0) + 1
      const nik = String(b.identity_code || b.nisn_nik || '').trim()
      if (nik) {
        masterNiksByPosyandu[posName].add(nik)
      }
    }
  } catch (err) {
    console.warn('fetchMasterPosyanduNikSets warning:', err)
  }

  return { masterNiksByPosyandu, masterCountByPosyandu }
}

export async function insertKaderStagingRow(
  posyandu: string,
  subKat: KaderSubKategoriKey,
  row: KaderDraftRow
): Promise<KaderDraftRow> {
  const payload = buildStagingInsertPayload(posyandu, subKat, row, true)
  let { data, error } = await supabase
    .from(KADER_STAGING_TABLE)
    .insert(payload)
    .select()
    .single()

  if (error && isSchemaColumnError(error)) {
    const fallback = buildStagingInsertPayload(posyandu, subKat, row, false)
    const retry = await supabase
      .from(KADER_STAGING_TABLE)
      .insert(fallback)
      .select()
      .single()
    data = retry.data
    error = retry.error
  }

  if (error) throw error
  return mapStagingDbRowToDraft(data as KaderStagingDbRow).row
}

export async function bulkInsertKaderStagingRows(
  posyandu: string,
  rowsBySubKat: KaderThreeBuckets
): Promise<number> {
  const payloadsWithStatus: Record<string, any>[] = []
  const payloadsFallback: Record<string, any>[] = []

  for (const subKat of ALL_SUB_KATEGORI_KEYS) {
    for (const row of rowsBySubKat[subKat] || []) {
      payloadsWithStatus.push(buildStagingInsertPayload(posyandu, subKat, row, true))
      payloadsFallback.push(buildStagingInsertPayload(posyandu, subKat, row, false))
    }
  }

  if (payloadsWithStatus.length === 0) return 0

  let { error } = await supabase
    .from(KADER_STAGING_TABLE)
    .insert(payloadsWithStatus)

  if (error && isSchemaColumnError(error)) {
    const retry = await supabase
      .from(KADER_STAGING_TABLE)
      .insert(payloadsFallback)
    error = retry.error
  }

  if (error) throw error
  return payloadsWithStatus.length
}

export async function updateKaderStagingRow(
  posyandu: string,
  subKat: KaderSubKategoriKey,
  row: KaderDraftRow
): Promise<KaderDraftRow> {
  const payload = {
    ...buildStagingInsertPayload(posyandu, subKat, row, true),
    updated_at: new Date().toISOString()
  }

  let { data, error } = await supabase
    .from(KADER_STAGING_TABLE)
    .update(payload)
    .eq('id', row.id)
    .select()
    .single()

  if (error && isSchemaColumnError(error)) {
    const fallback = {
      ...buildStagingInsertPayload(posyandu, subKat, row, false),
      updated_at: new Date().toISOString()
    }
    const retry = await supabase
      .from(KADER_STAGING_TABLE)
      .update(fallback)
      .eq('id', row.id)
      .select()
      .single()
    data = retry.data
    error = retry.error
  }

  if (error) throw error
  return mapStagingDbRowToDraft(data as KaderStagingDbRow).row
}

export async function deleteKaderStagingRow(rowId: string): Promise<void> {
  const { error } = await supabase
    .from(KADER_STAGING_TABLE)
    .delete()
    .eq('id', rowId)
  if (error) throw error
}

export async function clearKaderStagingByTab(
  posyandu: string,
  activeTab: KaderTabKey
): Promise<void> {
  let query = supabase
    .from(KADER_STAGING_TABLE)
    .delete()
    .eq('posyandu', posyandu)

  if (activeTab !== 'ALL_3B') {
    query = query.eq('sub_kategori', activeTab)
  }

  const { error } = await query
  if (error) throw error
}

export async function markKaderStagingSyncedToMaster(
  rowIds: string[]
): Promise<{ supported: boolean }> {
  if (rowIds.length === 0) return { supported: true }

  const { error } = await supabase
    .from(KADER_STAGING_TABLE)
    .update({
      status_master: 'synced',
      master_synced_at: new Date().toISOString()
    })
    .in('id', rowIds)

  if (error) {
    if (isSchemaColumnError(error)) {
      return { supported: false }
    }
    throw error
  }

  return { supported: true }
}

/**
 * Resolve or auto-create matching Posyandu group UUID in Master `kelompok_penerima_manfaat`.
 */
async function resolveMasterPosyanduKelompokId(
  posyanduName: string,
  expectedTotalCount: number
): Promise<{ kelompokId: string; kelompokNama: string }> {
  const cleanName = String(posyanduName || '').trim().toUpperCase()
  const keyword = cleanName.replace(/^POSYANDU\s+/i, '').trim()

  const { data: existingGroups, error: fetchErr } = await supabase
    .from('kelompok_penerima_manfaat')
    .select('id, nama, kategori')

  if (!fetchErr && Array.isArray(existingGroups)) {
    // 1. Exact case-insensitive match first
    const exact = existingGroups.find(
      (g) => String(g.nama || '').trim().toUpperCase() === cleanName
    )
    if (exact?.id) {
      return { kelompokId: exact.id, kelompokNama: exact.nama }
    }

    // 2. Partial match on Posyandu keyword among Posyandu / 3B groups
    const posyanduMatch = existingGroups.find((g) => {
      const gName = String(g.nama || '').toUpperCase()
      const gKat = String(g.kategori || '').toUpperCase()
      const is3BGroup =
        gKat.includes('POSYANDU') || gKat.includes('3B') || gName.includes('POSYANDU')
      return is3BGroup && keyword && gName.includes(keyword)
    })
    if (posyanduMatch?.id) {
      return { kelompokId: posyanduMatch.id, kelompokNama: posyanduMatch.nama }
    }
  }

  // 3. Auto-create official Posyandu group in Master if not present yet
  const randomCode = `POS3B-${keyword.slice(0, 6).replace(/[^A-Z0-9]/g, '')}-${Math.floor(
    1000 + Math.random() * 9000
  )}`
  const { data: created, error: createErr } = await supabase
    .from('kelompok_penerima_manfaat')
    .insert({
      nama: cleanName,
      kategori: 'POSYANDU_3B',
      identitas_npsn_tmp: 'POS-3B',
      kode: randomCode,
      wilayah: `JAWA TIMUR · PASURUAN · WONOREJO · ${keyword}`,
      kel_desa: keyword || 'WONOREJO',
      kecamatan: 'WONOREJO',
      jumlah_penerima: Math.max(expectedTotalCount, 0),
      status: 'Aktif'
    })
    .select('id, nama')
    .single()

  if (createErr || !created?.id) {
    throw new Error(
      createErr?.message || `Gagal menemukan atau membuat grup Master untuk ${cleanName}.`
    )
  }

  return { kelompokId: created.id, kelompokNama: created.nama }
}

/**
 * Bulk push ALL Valid Kader 3B rows into Master `penerima_manfaat_bnba`.
 * Updates existing rows matching the same NIK inside that Posyandu group, and inserts new rows.
 */
export async function pushValidKaderRowsToMaster(
  posyanduName: string,
  validItems: Array<{ row: KaderDraftRow; subKat: KaderSubKategoriKey }>
): Promise<{
  kelompokId: string
  kelompokNama: string
  insertedCount: number
  updatedCount: number
  uploadedRowIds: string[]
}> {
  if (validItems.length === 0) {
    throw new Error('Tidak ada data Valid yang dapat diupload ke Master.')
  }

  const { kelompokId, kelompokNama } = await resolveMasterPosyanduKelompokId(
    posyanduName,
    validItems.length
  )

  // Fetch existing BNBA records in that Posyandu group to upsert cleanly by NIK (identity_code / nisn_nik)
  const { data: existingMasterRows, error: existingErr } = await supabase
    .from('penerima_manfaat_bnba')
    .select('id, identity_code, nisn_nik')
    .eq('kelompok_id', kelompokId)

  if (existingErr) {
    throw new Error(`Gagal memeriksa data Master eksisting: ${existingErr.message}`)
  }

  const existingByNik = new Map<string, string>()
  for (const m of existingMasterRows || []) {
    const nikKey = String(m.identity_code || m.nisn_nik || '').trim()
    if (nikKey && m.id) {
      existingByNik.set(nikKey, m.id)
    }
  }

  const toInsertFull: any[] = []
  const toInsertFallback: any[] = []
  const toUpdatePairs: Array<{ id: string; fullPayload: any; fallbackPayload: any }> = []

  for (const { row, subKat } of validItems) {
    const normalized: NormalizedBnba3B = {
      nama_lengkap: String(row.nama_lengkap || '').toUpperCase().trim(),
      tanggal_lahir: String(row.tanggal_lahir || '').trim(),
      gender:
        row.gender === 'L' || row.gender === 'P'
          ? row.gender
          : subKat === 'POS - Ibu Hamil' || subKat === 'POS - Ibu Menyusui'
            ? 'P'
            : 'L',
      type: String(row.type || 'nik').toLowerCase().trim() || 'nik',
      identity_code: String(row.identity_code || '').trim(),
      kategori: 'POS',
      sub_kategori: subKat,
      hpht: subKat === 'POS - Ibu Hamil' ? String(row.hpht || '').trim() : '',
      nama_anak:
        subKat === 'POS - Ibu Menyusui'
          ? String(row.nama_anak || '').toUpperCase().trim()
          : '',
      type_identity_anak:
        subKat === 'POS - Ibu Menyusui'
          ? String(row.type_identity_anak || 'nik').toLowerCase().trim() || 'nik'
          : '',
      identity_code_anak:
        subKat === 'POS - Ibu Menyusui'
          ? String(row.identity_code_anak || '').trim()
          : '',
      tanggal_lahir_anak:
        subKat === 'POS - Ibu Menyusui'
          ? String(row.tanggal_lahir_anak || '').trim()
          : '',
      nama_ibu:
        subKat === 'POS - Balita'
          ? String(row.nama_ibu || '').toUpperCase().trim()
          : '',
      type_identity_ibu:
        subKat === 'POS - Balita'
          ? String(row.type_identity_ibu || 'nik').toLowerCase().trim() || 'nik'
          : '',
      identity_code_ibu:
        subKat === 'POS - Balita'
          ? String(row.identity_code_ibu || '').trim()
          : ''
    }

    const built = buildBnba3BPayloads(kelompokId, normalized)
    const matchedMasterId = existingByNik.get(normalized.identity_code)

    if (matchedMasterId) {
      toUpdatePairs.push({
        id: matchedMasterId,
        fullPayload: built.fullPayload,
        fallbackPayload: built.fallbackPayload
      })
    } else {
      toInsertFull.push(built.fullPayload)
      toInsertFallback.push(built.fallbackPayload)
    }
  }

  let insertedCount = 0
  if (toInsertFull.length > 0) {
    let { error: insErr } = await supabase
      .from('penerima_manfaat_bnba')
      .insert(toInsertFull)

    if (insErr && isSchemaColumnError(insErr)) {
      const retry = await supabase
        .from('penerima_manfaat_bnba')
        .insert(toInsertFallback)
      insErr = retry.error
    }

    if (insErr) {
      throw new Error(`Gagal insert massal ke Master BNBA: ${insErr.message}`)
    }
    insertedCount = toInsertFull.length
  }

  let updatedCount = 0
  for (const item of toUpdatePairs) {
    let { error: updErr } = await supabase
      .from('penerima_manfaat_bnba')
      .update(item.fullPayload)
      .eq('id', item.id)

    if (updErr && isSchemaColumnError(updErr)) {
      const retry = await supabase
        .from('penerima_manfaat_bnba')
        .update(item.fallbackPayload)
        .eq('id', item.id)
      updErr = retry.error
    }

    if (updErr) {
      throw new Error(`Gagal memperbarui data Master eksisting: ${updErr.message}`)
    }
    updatedCount += 1
  }

  return {
    kelompokId,
    kelompokNama,
    insertedCount,
    updatedCount,
    uploadedRowIds: validItems.map((i) => i.row.id)
  }
}
