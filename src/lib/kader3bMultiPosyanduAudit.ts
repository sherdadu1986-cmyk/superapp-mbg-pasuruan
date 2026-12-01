import * as XLSX from 'xlsx'
import {
  OFFICIAL_POSYANDU_OPTIONS,
  validateAll3BBuckets,
  type KaderThreeBuckets
} from './kader3b'

export type PosyanduMonitorStatus = 'valid' | 'error' | 'empty'

export interface PosyanduMonitorRow {
  posyanduName: string
  isOfficial: boolean
  balitaTotal: number
  balitaValid: number
  bumilTotal: number
  bumilValid: number
  busuiTotal: number
  busuiValid: number
  totalPm: number
  validCount: number
  invalidCount: number
  porsiKecil: number // Valid Balita (6-59 bln)
  porsiBesar: number // Valid Bumil + Busui
  uploadedToMasterCount: number
  pendingStagingCount: number
  masterRecordCount: number
  status: PosyanduMonitorStatus
}

export interface MultiPosyanduMonitoringSummary {
  generatedAtIso: string
  // 1. Status Posyandu
  totalPosyandu: number
  posyanduValid100: number
  posyanduWithError: number
  posyanduEmpty: number
  // 2. Total PM Pra-Verifikasi
  totalPmAll: number
  totalValidAll: number
  totalInvalidAll: number
  totalBalitaAll: number
  totalBalitaValid: number
  totalBumilAll: number
  totalBumilValid: number
  totalBusuiAll: number
  totalBusuiValid: number
  // 3. Kebutuhan Porsi (Valid)
  totalPorsiKecil: number
  totalPorsiBesar: number
  // 4. Progres Upload ke Master KPM
  posyanduUploadedCount: number
  totalUploadedToMasterPm: number
  totalPendingStagingPm: number
  masterUploadProgressPercent: number
  // Table Rows
  rows: PosyanduMonitorRow[]
}

export function computeMultiPosyanduMonitoringSummary(
  byPosyandu: Record<string, KaderThreeBuckets>,
  masterNiksByPosyandu: Record<string, Set<string>> = {},
  masterCountByPosyandu: Record<string, number> = {}
): MultiPosyanduMonitoringSummary {
  const officialSet = new Set<string>(OFFICIAL_POSYANDU_OPTIONS)
  const extraNames = Object.keys(byPosyandu)
    .filter((k) => !officialSet.has(k))
    .sort((a, b) => a.localeCompare(b, 'id'))

  const orderedPosyandu = [...OFFICIAL_POSYANDU_OPTIONS, ...extraNames]

  let posyanduValid100 = 0
  let posyanduWithError = 0
  let posyanduEmpty = 0

  let totalPmAll = 0
  let totalValidAll = 0
  let totalInvalidAll = 0
  let totalBalitaAll = 0
  let totalBalitaValid = 0
  let totalBumilAll = 0
  let totalBumilValid = 0
  let totalBusuiAll = 0
  let totalBusuiValid = 0

  let totalPorsiKecil = 0
  let totalPorsiBesar = 0

  let posyanduUploadedCount = 0
  let totalUploadedToMasterPm = 0
  let totalPendingStagingPm = 0

  const refDate = new Date()
  const rows: PosyanduMonitorRow[] = []

  for (const posyanduName of orderedPosyandu) {
    const buckets: KaderThreeBuckets = byPosyandu[posyanduName] || {
      'POS - Ibu Hamil': [],
      'POS - Ibu Menyusui': [],
      'POS - Balita': []
    }

    const validated = validateAll3BBuckets(buckets, refDate)
    const balitaList = validated.bySubKat['POS - Balita']
    const bumilList = validated.bySubKat['POS - Ibu Hamil']
    const busuiList = validated.bySubKat['POS - Ibu Menyusui']

    const balitaValid = balitaList.filter((r) => r.validation.isValid).length
    const bumilValid = bumilList.filter((r) => r.validation.isValid).length
    const busuiValid = busuiList.filter((r) => r.validation.isValid).length

    const totalPm = validated.combined.length
    const validCount = balitaValid + bumilValid + busuiValid
    const invalidCount = totalPm - validCount

    const porsiKecil = balitaValid
    const porsiBesar = bumilValid + busuiValid

    const masterNikSet = masterNiksByPosyandu[posyanduName] || new Set<string>()
    let uploadedToMasterCount = 0
    for (const item of validated.combined) {
      const nik = String(item.row.identity_code || '').trim()
      if (item.row.status_master === 'synced' || (nik && masterNikSet.has(nik))) {
        uploadedToMasterCount += 1
      }
    }
    const pendingStagingCount = Math.max(0, totalPm - uploadedToMasterCount)
    const masterRecordCount = masterCountByPosyandu[posyanduName] || 0

    let status: PosyanduMonitorStatus = 'empty'
    if (totalPm === 0) {
      status = 'empty'
      posyanduEmpty += 1
    } else if (invalidCount === 0) {
      status = 'valid'
      posyanduValid100 += 1
    } else {
      status = 'error'
      posyanduWithError += 1
    }

    if (uploadedToMasterCount > 0 || masterRecordCount > 0) {
      posyanduUploadedCount += 1
    }

    totalPmAll += totalPm
    totalValidAll += validCount
    totalInvalidAll += invalidCount
    totalBalitaAll += balitaList.length
    totalBalitaValid += balitaValid
    totalBumilAll += bumilList.length
    totalBumilValid += bumilValid
    totalBusuiAll += busuiList.length
    totalBusuiValid += busuiValid
    totalPorsiKecil += porsiKecil
    totalPorsiBesar += porsiBesar
    totalUploadedToMasterPm += uploadedToMasterCount
    totalPendingStagingPm += pendingStagingCount

    rows.push({
      posyanduName,
      isOfficial: officialSet.has(posyanduName),
      balitaTotal: balitaList.length,
      balitaValid,
      bumilTotal: bumilList.length,
      bumilValid,
      busuiTotal: busuiList.length,
      busuiValid,
      totalPm,
      validCount,
      invalidCount,
      porsiKecil,
      porsiBesar,
      uploadedToMasterCount,
      pendingStagingCount,
      masterRecordCount,
      status
    })
  }

  const masterUploadProgressPercent =
    totalPmAll > 0 ? Math.min(100, Math.round((totalUploadedToMasterPm / totalPmAll) * 100)) : 0

  return {
    generatedAtIso: refDate.toISOString(),
    totalPosyandu: orderedPosyandu.length,
    posyanduValid100,
    posyanduWithError,
    posyanduEmpty,
    totalPmAll,
    totalValidAll,
    totalInvalidAll,
    totalBalitaAll,
    totalBalitaValid,
    totalBumilAll,
    totalBumilValid,
    totalBusuiAll,
    totalBusuiValid,
    totalPorsiKecil,
    totalPorsiBesar,
    posyanduUploadedCount,
    totalUploadedToMasterPm,
    totalPendingStagingPm,
    masterUploadProgressPercent,
    rows
  }
}

export function exportMultiPosyanduMonitoringExcel(
  summary: MultiPosyanduMonitoringSummary
): string {
  const wb = XLSX.utils.book_new()

  const summaryRows: any[][] = [
    ['REKAP MONITORING PRA-VERIFIKASI SELURUH POSYANDU (PORTAL KADER 3B)'],
    [
      'Waktu Rekap',
      new Date(summary.generatedAtIso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
    ],
    [],
    ['1. STATUS POSYANDU', 'Jumlah'],
    ['Total Posyandu Terdaftar', summary.totalPosyandu],
    ['Posyandu Sudah Valid 100%', summary.posyanduValid100],
    ['Posyandu Belum Valid / Ada Error', summary.posyanduWithError],
    ['Posyandu Belum Input (0 Data)', summary.posyanduEmpty],
    [],
    ['2. TOTAL PM PRA-VERIFIKASI', 'Total Masuk', 'Valid', 'Perlu Cek'],
    ['Seluruh PM 3B', summary.totalPmAll, summary.totalValidAll, summary.totalInvalidAll],
    ['Balita (6-59 bln)', summary.totalBalitaAll, summary.totalBalitaValid, summary.totalBalitaAll - summary.totalBalitaValid],
    ['Ibu Hamil (Bumil)', summary.totalBumilAll, summary.totalBumilValid, summary.totalBumilAll - summary.totalBumilValid],
    ['Ibu Menyusui (Busui)', summary.totalBusuiAll, summary.totalBusuiValid, summary.totalBusuiAll - summary.totalBusuiValid],
    [],
    ['3. KEBUTUHAN PORSI (BERDASARKAN DATA VALID)', 'Jumlah Porsi'],
    ['TOTAL PORSI KECIL (Balita 6-59 bln Valid)', summary.totalPorsiKecil],
    ['TOTAL PORSI BESAR (Bumil + Busui Valid)', summary.totalPorsiBesar],
    ['TOTAL PORSI 3B GABUNGAN', summary.totalPorsiKecil + summary.totalPorsiBesar],
    [],
    ['4. PROGRES UPLOAD KE MASTER KPM', 'Nilai'],
    ['Posyandu Sudah Upload ke Master', `${summary.posyanduUploadedCount} / ${summary.totalPosyandu}`],
    ['Data Sudah Masuk Master', summary.totalUploadedToMasterPm],
    ['Data Masih Tertahan di Pra-Verifikasi', summary.totalPendingStagingPm],
    ['Persentase Sinkronisasi Master', `${summary.masterUploadProgressPercent}%`]
  ]

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows)
  wsSummary['!cols'] = [{ wch: 46 }, { wch: 16 }, { wch: 14 }, { wch: 14 }]
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Pra-Verifikasi')

  const detailHeaders = [
    'No',
    'Nama Posyandu',
    'Balita (Total)',
    'Balita (Valid)',
    'Bumil (Total)',
    'Bumil (Valid)',
    'Busui (Total)',
    'Busui (Valid)',
    'Total PM',
    'Valid',
    'Perlu Cek',
    'Porsi Kecil',
    'Porsi Besar',
    'Masuk Master',
    'Tertahan Staging',
    'Status'
  ]

  const detailRows = summary.rows.map((r, idx) => [
    idx + 1,
    r.posyanduName,
    r.balitaTotal,
    r.balitaValid,
    r.bumilTotal,
    r.bumilValid,
    r.busuiTotal,
    r.busuiValid,
    r.totalPm,
    r.validCount,
    r.invalidCount,
    r.porsiKecil,
    r.porsiBesar,
    r.uploadedToMasterCount,
    r.pendingStagingCount,
    r.status === 'valid'
      ? 'Sudah Valid 100%'
      : r.status === 'error'
        ? 'Perlu Cek'
        : 'Belum Input'
  ])

  const wsDetail = XLSX.utils.aoa_to_sheet([detailHeaders, ...detailRows])
  wsDetail['!cols'] = [
    { wch: 5 },
    { wch: 24 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 10 },
    { wch: 10 },
    { wch: 11 },
    { wch: 12 },
    { wch: 12 },
    { wch: 13 },
    { wch: 16 },
    { wch: 18 }
  ]
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Rincian Per Posyandu')

  const dateStr = new Date().toISOString().slice(0, 10)
  const filename = `Rekap_Pra_Verifikasi_3B_Posyandu_${dateStr}.xlsx`
  XLSX.writeFile(wb, filename)
  return filename
}
