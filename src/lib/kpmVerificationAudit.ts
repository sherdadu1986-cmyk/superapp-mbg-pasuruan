import * as XLSX from 'xlsx'
import {
  calculateKpmPortions,
  getPosyanduBreakdown,
  type PenerimaManfaatBnba
} from './data-helpers'
import { auditIdentityNumber } from '@/utils/nikValidator'
import { normalizeBnba3BFields } from './bnba3b'
import {
  buildGlobalNikLookupMap,
  formatDuplicateMessage,
  validateBnba3BFull,
  type Duplicate3BMatch
} from './bnba3bValidator'

export type SchoolJenjangKey =
  | 'PAUD/TK'
  | 'SD'
  | 'SMP'
  | 'SMA/SMK'
  | 'Pesantren'
  | 'Lainnya'

export type AuditPointStatus = 'valid' | 'shortage' | 'error' | 'empty'

export interface MonitoringGroupItem {
  id: string
  nama: string
  jenis: string
  npsnReg: string
  kecamatan: string
  kelDesa: string
  totalTarget: number
  status: string
  subKategoriRaw?: string
  sd13Laki?: number
  sd13Perem?: number
  sd46Laki?: number
  sd46Perem?: number
  pria?: number
  wanita?: number
  guru?: number
  tendik?: number
  rawKpm?: any
}

export interface AuditedGroupRow {
  groupId: string
  nama: string
  kategoriLabel: string
  is3B: boolean
  schoolJenjang: SchoolJenjangKey | null
  targetKuota: number
  targetPorsiKecil: number
  targetPorsiBesar: number
  bnbaTerinput: number
  validCount: number
  invalidCount: number
  // Valid verified breakdown
  balitaValid: number
  bumilValid: number
  busuiValid: number
  // Total input breakdown (3B)
  balitaInput: number
  bumilInput: number
  busuiInput: number
  // Verified portions (only from Valid rows)
  porsiKecilValid: number
  porsiBesarValid: number
  auditStatus: AuditPointStatus
  statusLabel: string
  groupRef: any
}

export interface KpmVerificationAuditSummary {
  generatedAtIso: string
  // A. Posyandu 3B Summary
  posyanduTotalPoints: number
  posyanduValid100Points: number
  posyanduInProgressPoints: number
  posyanduEmptyPoints: number
  posyanduTargetTotal: number
  posyanduValidBnbaTotal: number
  posyanduCompletionPercent: number
  // B1. Global PM
  totalBnbaGlobal: number
  totalValidGlobal: number
  totalInvalidGlobal: number
  // B2. 3B Breakdown (Input & Valid)
  totalBalitaInput: number
  totalBumilInput: number
  totalBusuiInput: number
  totalBalitaValid: number
  totalBumilValid: number
  totalBusuiValid: number
  // B3. School Breakdown by Jenjang (Input & Valid)
  schoolByJenjang: Record<
    SchoolJenjangKey,
    { points: number; target: number; input: number; valid: number; invalid: number }
  >
  // B4. Kitchen Portion Recap (Verified Valid vs Target Quota)
  porsiKecilValidTotal: number
  porsiBesarValidTotal: number
  porsiTotalValid: number
  porsiKecilFrom3BValid: number
  porsiKecilFromSekolahValid: number
  porsiBesarFrom3BValid: number
  porsiBesarFromSekolahValid: number
  porsiKecilTargetTotal: number
  porsiBesarTargetTotal: number
  porsiTotalTarget: number
  // C. Per-group rows
  rows: AuditedGroupRow[]
}

export function isPosyandu3BGroup(group: {
  jenis?: string
  nama?: string
  kategori?: string
}): boolean {
  const j = `${group?.jenis || ''} ${group?.kategori || ''}`.toUpperCase()
  const n = (group?.nama || '').toUpperCase()
  return (
    j.includes('3B') ||
    j.includes('POSYANDU') ||
    j.includes('IBU HAMIL') ||
    j.includes('IBU MENYUSUI') ||
    j.includes('BAYI') ||
    j.includes('BALITA') ||
    j.includes('BUMIL') ||
    j.includes('BUSUI') ||
    j.includes('KOMUNITAS') ||
    n.includes('POSYANDU')
  )
}

export function detectSchoolJenjang(group: {
  jenis?: string
  nama?: string
  kategori?: string
}): SchoolJenjangKey {
  const combined = `${group?.jenis || ''} ${group?.kategori || ''} ${group?.nama || ''}`.toUpperCase()
  if (
    combined.includes('PESANTREN') ||
    combined.includes('PONPES') ||
    combined.includes('SANTRI') ||
    combined.includes('DAYAH')
  ) {
    return 'Pesantren'
  }
  if (
    /\b(KB|TK|PAUD|RA|POS PAUD)\b/.test(combined) ||
    combined.includes('PAUD') ||
    combined.includes('TK/') ||
    combined.includes('KB/')
  ) {
    return 'PAUD/TK'
  }
  if (
    /\b(SD|MI|SDN|MIS|SDI)\b/.test(combined) ||
    combined.includes('SD/') ||
    combined.includes('SDN ') ||
    combined.includes('MIS ')
  ) {
    return 'SD'
  }
  if (
    /\b(SMP|MTS|SMPN|MTSN)\b/.test(combined) ||
    combined.includes('SMP ') ||
    combined.includes('MTS')
  ) {
    return 'SMP'
  }
  if (
    /\b(SMA|SMK|MA|SMAN|SMKN|MAN)\b/.test(combined) ||
    combined.includes('SMA') ||
    combined.includes('SMK')
  ) {
    return 'SMA/SMK'
  }
  return 'Lainnya'
}

/**
 * Extract grade number 1-6 from school class column (`kelas`), supporting numerals & Roman numerals.
 */
function parseSdGradeNumber(rawKelas?: string | null): number | null {
  const s = String(rawKelas || '').trim().toUpperCase()
  if (!s || s === '-' || s === '—') return null

  const digitMatch = s.match(/(?:KELAS|KLS|SD|MI)?\s*([1-6])(?:\b|[A-Z])/)
  if (digitMatch) {
    return Number(digitMatch[1])
  }
  const plainDigit = s.match(/\b([1-6])\b/)
  if (plainDigit) {
    return Number(plainDigit[1])
  }
  if (/\b(III|3)\b/.test(s)) return 3
  if (/\b(II|2)\b/.test(s)) return 2
  if (/\b(I|1)\b/.test(s)) return 1
  if (/\b(VI|6)\b/.test(s)) return 6
  if (/\b(V|5)\b/.test(s)) return 5
  if (/\b(IV|4)\b/.test(s)) return 4
  return null
}

function classifySchoolBnbaPortion(
  row: PenerimaManfaatBnba,
  jenjang: SchoolJenjangKey
): 'kecil' | 'besar' {
  const pos = String(row.posisi || '').toLowerCase()
  if (pos.includes('guru') || pos.includes('tendik')) {
    return 'besar'
  }
  if (jenjang === 'PAUD/TK') {
    return 'kecil'
  }
  if (jenjang === 'SD') {
    const grade = parseSdGradeNumber(row.kelas)
    if (grade !== null && grade >= 1 && grade <= 3) {
      return 'kecil'
    }
    return 'besar'
  }
  return 'besar'
}

function matchGroupBnbaRecords(
  group: MonitoringGroupItem,
  allRecords: PenerimaManfaatBnba[]
): PenerimaManfaatBnba[] {
  if (!allRecords || allRecords.length === 0) return []
  const possibleKeys = new Set<string>()
  if (group.id) possibleKeys.add(String(group.id).trim().toLowerCase())
  if (group.npsnReg) possibleKeys.add(String(group.npsnReg).trim().toLowerCase())
  if (group.nama) {
    const cleanNama = String(group.nama).trim().toLowerCase()
    possibleKeys.add(cleanNama)
    const shortNama = cleanNama.replace(/^(sdn|smpn|mtsn|posyandu|tk|kb|paud)\s+/g, '').trim()
    if (shortNama && shortNama.length >= 3) possibleKeys.add(shortNama)
  }

  const matchedIds = new Set<string>()
  const matched: PenerimaManfaatBnba[] = []

  for (const b of allRecords) {
    const raw = b as any
    const rowKeys = [
      raw.kelompok_id,
      raw.kpm_id,
      raw.npsn,
      raw.kode,
      raw.sekolah_id,
      raw.kode_kelompok,
      raw.nama_sekolah,
      raw.nama_kelompok
    ].filter(Boolean)

    let isMatch = rowKeys.some((k) => possibleKeys.has(String(k).trim().toLowerCase()))

    if (!isMatch && group.nama) {
      const gNama = String(group.nama).trim().toLowerCase()
      const bSekolah = String(raw.nama_sekolah || raw.nama_kelompok || raw.sekolah || '')
        .trim()
        .toLowerCase()
      if (bSekolah && (gNama.includes(bSekolah) || bSekolah.includes(gNama))) {
        isMatch = true
      }
    }

    if (isMatch) {
      const uniq = b.id || `${b.nisn_nik}-${b.nama_lengkap}-${matched.length}`
      if (!matchedIds.has(uniq)) {
        matchedIds.add(uniq)
        matched.push(b)
      }
    }
  }

  return matched
}

function computeGroupTargetPortions(group: MonitoringGroupItem, is3B: boolean): {
  kecil: number
  besar: number
} {
  const source = group.rawKpm || {
    nama: group.nama,
    kategori: is3B ? 'POSYANDU_3B' : group.jenis,
    jenis: group.jenis,
    sub_kategori: group.subKategoriRaw,
    jumlah_penerima: group.totalTarget,
    target_pria: group.pria ?? 0,
    target_wanita: group.wanita ?? 0,
    target_guru: group.guru ?? 0,
    target_tendik: group.tendik ?? 0,
    sd13Laki: group.sd13Laki,
    sd13Perem: group.sd13Perem,
    sd46Laki: group.sd46Laki,
    sd46Perem: group.sd46Perem
  }
  if (is3B) {
    const pos = getPosyanduBreakdown(source)
    return {
      kecil: pos.balita || 0,
      besar: (pos.bumil || 0) + (pos.busui || 0)
    }
  }
  const calc = calculateKpmPortions(source)
  return {
    kecil: calc.porsiKecil || 0,
    besar: calc.porsiBesar || 0
  }
}

/**
 * Full on-demand verification & portion audit across all KPM groups and BNBA records.
 */
export function runKpmVerificationAudit(
  groups: MonitoringGroupItem[],
  allBnbaRecords: PenerimaManfaatBnba[]
): KpmVerificationAuditSummary {
  const refDate = new Date()
  const globalNikMap = buildGlobalNikLookupMap(
    allBnbaRecords,
    groups.map((g) => ({ id: g.id, nama: g.nama }))
  )

  // Fast global duplicate ID map for school records (matching page-level duplicateNikMap)
  const seenSchoolNik = new Map<string, { id: string; nama: string; groupNama: string }>()
  const groupNameById = new Map<string, string>()
  for (const g of groups) {
    groupNameById.set(g.id, g.nama)
    if (g.npsnReg) groupNameById.set(g.npsnReg, g.nama)
  }

  const schoolDupIds = new Set<string>()
  for (const rec of allBnbaRecords) {
    const cleanId = String(rec.identity_code || rec.nisn_nik || rec.nik || rec.nisn || '').trim()
    if (!cleanId) continue
    const prev = seenSchoolNik.get(cleanId)
    if (prev && prev.id !== rec.id) {
      schoolDupIds.add(rec.id)
      schoolDupIds.add(prev.id)
    } else if (!prev) {
      seenSchoolNik.set(cleanId, {
        id: rec.id,
        nama: rec.nama_lengkap || '-',
        groupNama: groupNameById.get(rec.kelompok_id) || '-'
      })
    }
  }

  const schoolByJenjang: KpmVerificationAuditSummary['schoolByJenjang'] = {
    'PAUD/TK': { points: 0, target: 0, input: 0, valid: 0, invalid: 0 },
    SD: { points: 0, target: 0, input: 0, valid: 0, invalid: 0 },
    SMP: { points: 0, target: 0, input: 0, valid: 0, invalid: 0 },
    'SMA/SMK': { points: 0, target: 0, input: 0, valid: 0, invalid: 0 },
    Pesantren: { points: 0, target: 0, input: 0, valid: 0, invalid: 0 },
    Lainnya: { points: 0, target: 0, input: 0, valid: 0, invalid: 0 }
  }

  let posyanduTotalPoints = 0
  let posyanduValid100Points = 0
  let posyanduInProgressPoints = 0
  let posyanduEmptyPoints = 0
  let posyanduTargetTotal = 0
  let posyanduValidBnbaTotal = 0

  let totalBnbaGlobal = 0
  let totalValidGlobal = 0
  let totalInvalidGlobal = 0

  let totalBalitaInput = 0
  let totalBumilInput = 0
  let totalBusuiInput = 0
  let totalBalitaValid = 0
  let totalBumilValid = 0
  let totalBusuiValid = 0

  let porsiKecilFrom3BValid = 0
  let porsiKecilFromSekolahValid = 0
  let porsiBesarFrom3BValid = 0
  let porsiBesarFromSekolahValid = 0

  let porsiKecilTargetTotal = 0
  let porsiBesarTargetTotal = 0

  const rows: AuditedGroupRow[] = []

  for (const group of groups) {
    const is3B = isPosyandu3BGroup(group)
    const schoolJenjang = is3B ? null : detectSchoolJenjang(group)
    const groupRecords = matchGroupBnbaRecords(group, allBnbaRecords)

    const targetPortions = computeGroupTargetPortions(group, is3B)
    porsiKecilTargetTotal += targetPortions.kecil
    porsiBesarTargetTotal += targetPortions.besar

    let validCount = 0
    let invalidCount = 0
    let balitaValid = 0
    let bumilValid = 0
    let busuiValid = 0
    let balitaInput = 0
    let bumilInput = 0
    let busuiInput = 0
    let porsiKecilValid = 0
    let porsiBesarValid = 0

    if (is3B) {
      for (const rec of groupRecords) {
        const norm = normalizeBnba3BFields(rec)
        const dupMatches = norm.identity_code
          ? (globalNikMap.get(norm.identity_code) || []).filter((m) => m.id !== rec.id)
          : []
        const dupMatch: Duplicate3BMatch | null =
          dupMatches.length > 0
            ? { ...dupMatches[0], message: formatDuplicateMessage(dupMatches[0]) }
            : null

        const res = validateBnba3BFull(norm, { duplicateMatch: dupMatch, refDate })
        const rowIsValid = res.isValid && !dupMatch

        if (norm.sub_kategori === 'POS - Balita') balitaInput += 1
        else if (norm.sub_kategori === 'POS - Ibu Hamil') bumilInput += 1
        else if (norm.sub_kategori === 'POS - Ibu Menyusui') busuiInput += 1

        if (rowIsValid) {
          validCount += 1
          if (norm.sub_kategori === 'POS - Balita') {
            balitaValid += 1
            porsiKecilValid += 1
          } else if (norm.sub_kategori === 'POS - Ibu Hamil') {
            bumilValid += 1
            porsiBesarValid += 1
          } else if (norm.sub_kategori === 'POS - Ibu Menyusui') {
            busuiValid += 1
            porsiBesarValid += 1
          }
        } else {
          invalidCount += 1
        }
      }

      posyanduTotalPoints += 1
      posyanduTargetTotal += group.totalTarget || 0
      posyanduValidBnbaTotal += validCount
      totalBalitaInput += balitaInput
      totalBumilInput += bumilInput
      totalBusuiInput += busuiInput
      totalBalitaValid += balitaValid
      totalBumilValid += bumilValid
      totalBusuiValid += busuiValid
      porsiKecilFrom3BValid += porsiKecilValid
      porsiBesarFrom3BValid += porsiBesarValid
    } else if (schoolJenjang) {
      for (const rec of groupRecords) {
        const idStr = String(rec.nisn_nik || rec.identity_code || rec.nik || rec.nisn || '').trim()
        const idAudit = auditIdentityNumber(idStr)
        const hasName = Boolean(String(rec.nama_lengkap || rec.nama_penerima || rec.nama || '').trim())
        const isDup = schoolDupIds.has(rec.id)
        const rowIsValid = hasName && idAudit.status === 'VALID' && !isDup

        if (rowIsValid) {
          validCount += 1
          const pType = classifySchoolBnbaPortion(rec, schoolJenjang)
          if (pType === 'kecil') {
            porsiKecilValid += 1
          } else {
            porsiBesarValid += 1
          }
        } else {
          invalidCount += 1
        }
      }

      const jenjangBucket = schoolByJenjang[schoolJenjang]
      jenjangBucket.points += 1
      jenjangBucket.target += group.totalTarget || 0
      jenjangBucket.input += groupRecords.length
      jenjangBucket.valid += validCount
      jenjangBucket.invalid += invalidCount

      porsiKecilFromSekolahValid += porsiKecilValid
      porsiBesarFromSekolahValid += porsiBesarValid
    }

    const bnbaTerinput = groupRecords.length
    totalBnbaGlobal += bnbaTerinput
    totalValidGlobal += validCount
    totalInvalidGlobal += invalidCount

    const targetKuota = group.totalTarget || 0
    let auditStatus: AuditPointStatus = 'valid'
    let statusLabel = '✓ Valid 100%'

    if (bnbaTerinput === 0) {
      auditStatus = 'empty'
      statusLabel = 'Belum Input'
      if (is3B) posyanduEmptyPoints += 1
    } else if (invalidCount > 0) {
      auditStatus = 'error'
      statusLabel = `✕ ${invalidCount} Perlu Cek`
      if (is3B) posyanduInProgressPoints += 1
    } else if (targetKuota > 0 && bnbaTerinput < targetKuota) {
      auditStatus = 'shortage'
      statusLabel = `⚠ Kurang ${targetKuota - bnbaTerinput} Data`
      if (is3B) posyanduInProgressPoints += 1
    } else {
      auditStatus = 'valid'
      statusLabel = '✓ Valid 100%'
      if (is3B) posyanduValid100Points += 1
    }

    rows.push({
      groupId: group.id,
      nama: group.nama,
      kategoriLabel: is3B ? 'Posyandu 3B' : schoolJenjang || group.jenis,
      is3B,
      schoolJenjang,
      targetKuota,
      targetPorsiKecil: targetPortions.kecil,
      targetPorsiBesar: targetPortions.besar,
      bnbaTerinput,
      validCount,
      invalidCount,
      balitaValid,
      bumilValid,
      busuiValid,
      balitaInput,
      bumilInput,
      busuiInput,
      porsiKecilValid,
      porsiBesarValid,
      auditStatus,
      statusLabel,
      groupRef: group.rawKpm ? group : group
    })
  }

  const posyanduCompletionPercent =
    posyanduTargetTotal > 0
      ? Math.min(100, Math.round((posyanduValidBnbaTotal / posyanduTargetTotal) * 100))
      : posyanduTotalPoints > 0
        ? Math.round((posyanduValid100Points / posyanduTotalPoints) * 100)
        : 0

  const porsiKecilValidTotal = porsiKecilFrom3BValid + porsiKecilFromSekolahValid
  const porsiBesarValidTotal = porsiBesarFrom3BValid + porsiBesarFromSekolahValid

  return {
    generatedAtIso: refDate.toISOString(),
    posyanduTotalPoints,
    posyanduValid100Points,
    posyanduInProgressPoints,
    posyanduEmptyPoints,
    posyanduTargetTotal,
    posyanduValidBnbaTotal,
    posyanduCompletionPercent,
    totalBnbaGlobal,
    totalValidGlobal,
    totalInvalidGlobal,
    totalBalitaInput,
    totalBumilInput,
    totalBusuiInput,
    totalBalitaValid,
    totalBumilValid,
    totalBusuiValid,
    schoolByJenjang,
    porsiKecilValidTotal,
    porsiBesarValidTotal,
    porsiTotalValid: porsiKecilValidTotal + porsiBesarValidTotal,
    porsiKecilFrom3BValid,
    porsiKecilFromSekolahValid,
    porsiBesarFrom3BValid,
    porsiBesarFromSekolahValid,
    porsiKecilTargetTotal,
    porsiBesarTargetTotal,
    porsiTotalTarget: porsiKecilTargetTotal + porsiBesarTargetTotal,
    rows
  }
}

/**
 * Export multi-sheet Excel audit & portion recap report.
 */
export function exportKpmMonitoringExcel(summary: KpmVerificationAuditSummary): string {
  const wb = XLSX.utils.book_new()

  // Sheet 1: Ringkasan Audit & Rekap Porsi Dapur
  const summaryRows: any[][] = [
    ['LAPORAN MONITORING VERIFIKASI BNBA & REKAPITULASI PORSI SPPG'],
    ['Tanggal Ekspor', new Date(summary.generatedAtIso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })],
    [],
    ['A. RINGKASAN STATUS VERIFIKASI POSYANDU (3B)', 'Nilai'],
    ['Total Titik Posyandu Terdaftar', summary.posyanduTotalPoints],
    ['Posyandu Sudah Valid 100%', summary.posyanduValid100Points],
    ['Posyandu Belum Valid / Dalam Proses', summary.posyanduInProgressPoints],
    ['Posyandu Belum Input (0 Data)', summary.posyanduEmptyPoints],
    ['Kelengkapan Verifikasi 3B (%)', `${summary.posyanduCompletionPercent}% (${summary.posyanduValidBnbaTotal} / ${summary.posyanduTargetTotal})`],
    [],
    ['B. RINGKASAN PENERIMA MANFAAT GLOBAL & 3B', 'Terinput', 'Valid (Lolos)', 'Perlu Cek (Error)'],
    ['Total PM Global', summary.totalBnbaGlobal, summary.totalValidGlobal, summary.totalInvalidGlobal],
    ['3B - Balita (6-59 bln)', summary.totalBalitaInput, summary.totalBalitaValid, summary.totalBalitaInput - summary.totalBalitaValid],
    ['3B - Ibu Hamil (Bumil)', summary.totalBumilInput, summary.totalBumilValid, summary.totalBumilInput - summary.totalBumilValid],
    ['3B - Ibu Menyusui (Busui)', summary.totalBusuiInput, summary.totalBusuiValid, summary.totalBusuiInput - summary.totalBusuiValid],
    [],
    ['C. REKAPITULASI PORSI DAPUR', 'Target Kuota', 'BNBA Valid Terverifikasi', 'Selisih (Valid - Target)'],
    [
      'TOTAL PORSI KECIL (Balita + PAUD/TK + SD Kls 1-3)',
      summary.porsiKecilTargetTotal,
      summary.porsiKecilValidTotal,
      summary.porsiKecilValidTotal - summary.porsiKecilTargetTotal
    ],
    [
      'TOTAL PORSI BESAR (Bumil + Busui + SD Kls 4-6/SMP/SMA/Santri/Tendik)',
      summary.porsiBesarTargetTotal,
      summary.porsiBesarValidTotal,
      summary.porsiBesarValidTotal - summary.porsiBesarTargetTotal
    ],
    [
      'TOTAL GABUNGAN PORSI',
      summary.porsiTotalTarget,
      summary.porsiTotalValid,
      summary.porsiTotalValid - summary.porsiTotalTarget
    ]
  ]

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows)
  wsSummary['!cols'] = [{ wch: 52 }, { wch: 18 }, { wch: 24 }, { wch: 22 }]
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Porsi & Status')

  // Sheet 2: Rincian Audit Per Titik
  const detailHeaders = [
    'No',
    'Nama Posyandu / Lembaga',
    'Kategori',
    'Target Kuota',
    'BNBA Terinput',
    'Valid (Lolos)',
    'Perlu Cek (Error)',
    'Balita (Valid)',
    'Bumil (Valid)',
    'Busui (Valid)',
    'Porsi Kecil (Valid)',
    'Porsi Besar (Valid)',
    'Target Porsi Kecil',
    'Target Porsi Besar',
    'Status Verifikasi'
  ]

  const detailData = summary.rows.map((r, idx) => [
    idx + 1,
    r.nama,
    r.kategoriLabel,
    r.targetKuota,
    r.bnbaTerinput,
    r.validCount,
    r.invalidCount,
    r.is3B ? r.balitaValid : '-',
    r.is3B ? r.bumilValid : '-',
    r.is3B ? r.busuiValid : '-',
    r.porsiKecilValid,
    r.porsiBesarValid,
    r.targetPorsiKecil,
    r.targetPorsiBesar,
    r.statusLabel
  ])

  const wsDetail = XLSX.utils.aoa_to_sheet([detailHeaders, ...detailData])
  wsDetail['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 16 },
    { wch: 13 },
    { wch: 14 },
    { wch: 13 },
    { wch: 15 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 17 },
    { wch: 17 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 }
  ]
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Rincian Audit Per Titik')

  const dateStr = new Date().toISOString().slice(0, 10)
  const filename = `Laporan_Verifikasi_Porsi_SPPG_${dateStr}.xlsx`
  XLSX.writeFile(wb, filename)
  return filename
}
