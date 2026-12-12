import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  calculateKpmPortions,
  getPosyanduBreakdown,
  sortKpmList,
  type KelompokPenerimaManfaat,
  type MenuHarianDB,
  type PenerimaManfaatBnba,
} from './data-helpers'
import {
  runKpmVerificationAudit,
  type MonitoringGroupItem,
} from './kpmVerificationAudit'
import { DIVISI_RELAWAN_OPTIONS, type LaporanRelawanRecord } from './laporan-relawan'
import type { PenerimaanBarangRecord } from './penerimaan-barang'
import type { ArsipMenuGiziRecord } from './arsip-menu-gizi'

export const TV_AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000 // 300.000 ms (5 menit)

let noStoreClient: SupabaseClient | null = null

export function getTvNoStoreSupabase(): SupabaseClient {
  if (noStoreClient) return noStoreClient
  noStoreClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            cache: 'no-store',
          }),
      },
    }
  )
  return noStoreClient
}

export function getJakartaTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export interface TvNutritionMetrics {
  kalori: string
  protein: string
  lemak: string
  karbohidrat: string
  serat: string
}

export interface TvTodayMenuData {
  source: 'arsip_menu_gizi' | 'menu_harian'
  tanggal: string
  hariTanggalLabel: string
  namaMenu: string
  menuItems: string[]
  fotoUrl: string | null
  isPosterPortrait: boolean
  status: string
  nutrition: TvNutritionMetrics
  porsiKecilNutrition: TvNutritionMetrics | null
  porsiBesarNutrition: TvNutritionMetrics | null
  updatedAt: string
}

export interface TvDivisionReportStatus {
  divisi: string
  shortLabel: string
  reported: boolean
  latestTime: string | null
  reporterName: string | null
  reportCount: number
  staffCount: number
}

export interface TvSchoolMatrixRow {
  id: string
  nama: string
  rute: 'Kiri' | 'Kanan'
  porsiKecil: number
  porsiBesar: number
  totalPorsi: number
  bnbaValid: number
  targetKuota: number
  statusData: 'Lengkap' | 'Proses' | 'Belum'
}

export interface TvPosyanduMatrixRow {
  id: string
  nama: string
  rute: 'Kiri' | 'Kanan'
  balita: number
  bumil: number
  busui: number
  totalPorsi: number
  bnbaValid: number
  targetKuota: number
  completionPercent: number
}

export interface TvPenerimaanSummary {
  totalItemsToday: number
  displayTotalItems: number
  showingFallbackRecent: boolean
  uniqueSuppliersCount: number
  layakCount: number
  sortirOrReturCount: number
  latestItems: Array<{
    id: string
    namaBarang: string
    jumlah: number
    satuan: string
    supplier: string
    kondisi: string
    waktuTerima: string
    tanggalTerima: string
    tanggalLabel: string
  }>
}

export interface TvPortionAndFleetSummary {
  totalTargetAlokasi: number
  targetSekolah: number
  targetPosyandu: number
  totalBnbaTerinput: number
  totalBnbaValid: number
  totalBnbaPerluCek: number
  pctKelengkapanValid: number
  totalTitikAktif: number
  sekolahAktifCount: number
  posyanduAktifCount: number
  porsiKecilValid: number
  porsiBesarValid: number
  porsiKecilTarget: number
  porsiBesarTarget: number
  nonTelurAlergiCount: number
  ruteKiriPorsi: number
  ruteKiriTitik: number
  ruteKananPorsi: number
  ruteKananTitik: number
  pctKiri: number
  pctKanan: number
  posyanduTargetTotal: number
  posyanduValidBnbaTotal: number
  posyanduValid100Points: number
  posyanduTotalPoints: number
  posyanduCompletionPercent: number
  sekolahTargetTotal: number
  sekolahValidBnbaTotal: number
  sekolahValid100Points: number
  sekolahTotalPoints: number
  sekolahCompletionPercent: number
  sekolahRows: TvSchoolMatrixRow[]
  posyanduRows: TvPosyanduMatrixRow[]
}

export interface ModeTvSnapshot {
  todayIso: string
  syncedAtIso: string
  menuToday: TvTodayMenuData | null
  metrics: TvPortionAndFleetSummary
  divisionStatuses: TvDivisionReportStatus[]
  reportedDivisionsCount: number
  totalActiveRelawan: number
  managementRelawanCount: number
  latestVolunteerTime: string | null
  penerimaan: TvPenerimaanSummary
}

const DIVISION_MATCH_RULES: ReadonlyArray<{
  divisi: string
  shortLabel: string
  keywords: string[]
}> = [
  { divisi: DIVISI_RELAWAN_OPTIONS[0], shortLabel: 'Persiapan', keywords: ['persiapan'] },
  { divisi: DIVISI_RELAWAN_OPTIONS[1], shortLabel: 'Pengolahan', keywords: ['pengolahan', 'masak'] },
  { divisi: DIVISI_RELAWAN_OPTIONS[2], shortLabel: 'Pemorsian', keywords: ['pemorsian', 'packing'] },
  { divisi: DIVISI_RELAWAN_OPTIONS[3], shortLabel: 'Distribusi', keywords: ['distribusi'] },
  { divisi: DIVISI_RELAWAN_OPTIONS[4], shortLabel: 'Cuci Ompreng', keywords: ['cuci', 'ompreng'] },
  { divisi: DIVISI_RELAWAN_OPTIONS[5], shortLabel: 'Kebersihan', keywords: ['kebersihan', 'sanitasi'] },
  { divisi: DIVISI_RELAWAN_OPTIONS[6], shortLabel: 'Umum', keywords: ['umum', 'keamanan'] },
]

function cleanNumericString(val: unknown, fallback = '0'): string {
  if (val === null || val === undefined) return fallback
  const s = String(val).replace(/[^\d.,]/g, '').trim()
  return s || fallback
}

function appendCacheBuster(url: string | null | undefined, versionSeed: string): string | null {
  const clean = String(url || '').trim()
  if (!clean) return null
  if (clean.startsWith('data:')) return clean
  if (clean.includes('opengraph-image.png')) return null
  const sep = clean.includes('?') ? '&' : '?'
  return `${clean}${sep}v=${encodeURIComponent(versionSeed)}`
}

export function buildTvMenuToday(
  todayIso: string,
  menuHarianRow: MenuHarianDB | null,
  arsipRow: ArsipMenuGiziRecord | null
): TvTodayMenuData | null {
  const effectiveMenuHarian =
    menuHarianRow && String(menuHarianRow.status || '').toLowerCase() !== 'draft'
      ? menuHarianRow
      : null
  const effectiveArsip =
    arsipRow && String(arsipRow.status || 'published').toLowerCase() !== 'draft'
      ? arsipRow
      : null

  if (!effectiveMenuHarian && !effectiveArsip) return null

  const menuHarianTs = effectiveMenuHarian?.created_at
    ? new Date(effectiveMenuHarian.created_at).getTime()
    : 0
  const arsipTs = effectiveArsip?.updated_at
    ? new Date(effectiveArsip.updated_at).getTime()
    : effectiveArsip?.created_at
      ? new Date(effectiveArsip.created_at).getTime()
      : 0

  const useArsipPrimary = Boolean(effectiveArsip) && (!effectiveMenuHarian || arsipTs >= menuHarianTs)

  const arsipItems = Array.isArray(effectiveArsip?.items)
    ? effectiveArsip!.items.map((x) => String(x).trim()).filter((x) => x && x !== '-')
    : []
  const dbMenuItems = Array.isArray(effectiveMenuHarian?.menu_items)
    ? effectiveMenuHarian!.menu_items.map((x) => String(x).trim()).filter((x) => x && x !== '-')
    : String(effectiveMenuHarian?.deskripsi_komponen || '')
        .split(/[,;\n]+/)
        .map((x) => x.trim())
        .filter((x) => x && x !== '-')

  const combinedItems =
    (useArsipPrimary ? arsipItems : dbMenuItems).length > 0
      ? useArsipPrimary
        ? arsipItems
        : dbMenuItems
      : arsipItems.length > 0
        ? arsipItems
        : dbMenuItems

  const rawTitle =
    String(effectiveMenuHarian?.nama_menu || '').trim() ||
    (combinedItems.length > 0 ? combinedItems.slice(0, 3).join(', ') : 'Menu Bergizi Gratis Hari Ini')

  const porsiKecilFromArsip: TvNutritionMetrics | null = effectiveArsip?.porsi_kecil
    ? {
        kalori: cleanNumericString(effectiveArsip.porsi_kecil.energi),
        protein: cleanNumericString(effectiveArsip.porsi_kecil.protein),
        lemak: cleanNumericString(effectiveArsip.porsi_kecil.lemak),
        karbohidrat: cleanNumericString(effectiveArsip.porsi_kecil.karbohidrat),
        serat: cleanNumericString(effectiveArsip.porsi_kecil.serat),
      }
    : effectiveMenuHarian?.analisa_gizi?.porsi_kecil
      ? {
          kalori: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_kecil.energi ??
              effectiveMenuHarian.analisa_gizi.porsi_kecil.energi_kkal
          ),
          protein: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_kecil.protein ??
              effectiveMenuHarian.analisa_gizi.porsi_kecil.protein_gr
          ),
          lemak: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_kecil.lemak ??
              effectiveMenuHarian.analisa_gizi.porsi_kecil.lemak_gr
          ),
          karbohidrat: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_kecil.karbohidrat ??
              effectiveMenuHarian.analisa_gizi.porsi_kecil.karbohidrat_gr
          ),
          serat: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_kecil.serat ??
              effectiveMenuHarian.analisa_gizi.porsi_kecil.serat_gr
          ),
        }
      : null

  const porsiBesarFromArsip: TvNutritionMetrics | null = effectiveArsip?.porsi_besar
    ? {
        kalori: cleanNumericString(effectiveArsip.porsi_besar.energi),
        protein: cleanNumericString(effectiveArsip.porsi_besar.protein),
        lemak: cleanNumericString(effectiveArsip.porsi_besar.lemak),
        karbohidrat: cleanNumericString(effectiveArsip.porsi_besar.karbohidrat),
        serat: cleanNumericString(effectiveArsip.porsi_besar.serat),
      }
    : effectiveMenuHarian?.analisa_gizi?.porsi_besar
      ? {
          kalori: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_besar.energi ??
              effectiveMenuHarian.analisa_gizi.porsi_besar.energi_kkal
          ),
          protein: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_besar.protein ??
              effectiveMenuHarian.analisa_gizi.porsi_besar.protein_gr
          ),
          lemak: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_besar.lemak ??
              effectiveMenuHarian.analisa_gizi.porsi_besar.lemak_gr
          ),
          karbohidrat: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_besar.karbohidrat ??
              effectiveMenuHarian.analisa_gizi.porsi_besar.karbohidrat_gr
          ),
          serat: cleanNumericString(
            effectiveMenuHarian.analisa_gizi.porsi_besar.serat ??
              effectiveMenuHarian.analisa_gizi.porsi_besar.serat_gr
          ),
        }
      : null

  const fallbackKandungan: TvNutritionMetrics = {
    kalori: cleanNumericString(
      effectiveMenuHarian?.kandungan_gizi?.energi_kkal ?? effectiveMenuHarian?.kalori
    ),
    protein: cleanNumericString(effectiveMenuHarian?.kandungan_gizi?.protein_g),
    lemak: cleanNumericString(effectiveMenuHarian?.kandungan_gizi?.lemak_g),
    karbohidrat: cleanNumericString(effectiveMenuHarian?.kandungan_gizi?.karbohidrat_g),
    serat: cleanNumericString(effectiveMenuHarian?.kandungan_gizi?.serat_g),
  }

  const primaryNutrition =
    useArsipPrimary && porsiBesarFromArsip
      ? porsiBesarFromArsip
      : porsiBesarFromArsip || porsiKecilFromArsip || fallbackKandungan

  const versionSeed = String(Math.max(arsipTs, menuHarianTs, Date.now()))
  const menuFoto = appendCacheBuster(effectiveMenuHarian?.foto_url, versionSeed)
  const arsipPoster = appendCacheBuster(effectiveArsip?.poster_url, versionSeed)

  const fotoUrl = useArsipPrimary
    ? arsipPoster || menuFoto
    : menuFoto || arsipPoster
  const isPosterPortrait = Boolean(fotoUrl && fotoUrl === arsipPoster && (!menuFoto || useArsipPrimary))

  return {
    source: useArsipPrimary ? 'arsip_menu_gizi' : 'menu_harian',
    tanggal: todayIso,
    hariTanggalLabel: effectiveArsip?.hari_tanggal_label || todayIso,
    namaMenu: rawTitle,
    menuItems: combinedItems,
    fotoUrl,
    isPosterPortrait,
    status: effectiveMenuHarian?.status || 'Aktif Hari Ini',
    nutrition: primaryNutrition,
    porsiKecilNutrition: porsiKecilFromArsip,
    porsiBesarNutrition: porsiBesarFromArsip,
    updatedAt: effectiveArsip?.updated_at || effectiveMenuHarian?.created_at || new Date().toISOString(),
  }
}

export function resolveKpmRoute(
  kpm: KelompokPenerimaManfaat,
  idx: number,
  totalCount: number,
  distribusiSettings: Record<string, { rute: 'Kiri' | 'Kanan'; no_hp_pic?: string }> = {}
): 'Kiri' | 'Kanan' {
  const keys = [kpm.id, kpm.kode, kpm.identitas_npsn_tmp].filter(Boolean) as string[]
  for (const key of keys) {
    const saved = distribusiSettings[key]?.rute
    if (saved === 'Kiri' || saved === 'Kanan') return saved
  }

  let dbRute = String(kpm.rute || '').trim()
  if (!dbRute && typeof kpm.sub_kategori === 'string' && kpm.sub_kategori.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(kpm.sub_kategori)
      if (parsed?.rute) dbRute = String(parsed.rute)
    } catch {
      // ignore
    }
  }
  if (dbRute) {
    return dbRute.toLowerCase().includes('kanan') ? 'Kanan' : 'Kiri'
  }

  const nameUpper = String(kpm.nama || '').toUpperCase()
  const isKiri =
    nameUpper.includes('KB PERTIWI') ||
    nameUpper.includes('RA USWATUN') ||
    nameUpper.includes('TK PGRI') ||
    nameUpper.includes('AL ALAWIYAH') ||
    nameUpper.includes('BUDI RAHAYU') ||
    nameUpper.includes('PAKIJANGAN') ||
    nameUpper.includes('WONOREJO 4') ||
    nameUpper.includes('MTSN 4')
  if (isKiri) return 'Kiri'

  const isKanan =
    nameUpper.includes('HARAPAN') ||
    nameUpper.includes('AL-FALAH') ||
    nameUpper.includes('MELATI') ||
    nameUpper.includes('DARUN') ||
    nameUpper.includes('PKK IV') ||
    nameUpper.includes('WONOREJO 5') ||
    nameUpper.includes('WONOSARI') ||
    nameUpper.includes('TAMANSARI') ||
    nameUpper.includes('KARANGMENGGAH') ||
    nameUpper.includes('SMPN 2')
  if (isKanan) return 'Kanan'

  return idx < Math.ceil(totalCount / 2) ? 'Kiri' : 'Kanan'
}

export function computeTvPortionAndFleetMetrics(
  kpmList: KelompokPenerimaManfaat[],
  bnbaList: PenerimaManfaatBnba[],
  options?: {
    liburKpmIds?: string[]
    distribusiSettings?: Record<string, { rute: 'Kiri' | 'Kanan'; no_hp_pic?: string }>
  }
): TvPortionAndFleetSummary {
  const liburSet = new Set(options?.liburKpmIds || [])
  const distSettings = options?.distribusiSettings || {}

  const activeKpm = sortKpmList(kpmList).filter((item, idx) => {
    const statusLower = String(item.status || 'Aktif').trim().toLowerCase()
    if (statusLower === 'libur' || statusLower === 'nonaktif' || statusLower === 'non-aktif') {
      return false
    }
    const keys = [item.id, item.kode, item.identitas_npsn_tmp, String(idx)].filter(Boolean) as string[]
    return !keys.some((k) => liburSet.has(k))
  })

  const monitoringGroups: MonitoringGroupItem[] = activeKpm.map((kpm, idx) => {
    let sd13Laki: number | undefined
    let sd13Perem: number | undefined
    let sd46Laki: number | undefined
    let sd46Perem: number | undefined
    if (typeof kpm.sub_kategori === 'string' && kpm.sub_kategori.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(kpm.sub_kategori)
        sd13Laki = parsed.sd13Laki
        sd13Perem = parsed.sd13Perem
        sd46Laki = parsed.sd46Laki
        sd46Perem = parsed.sd46Perem
      } catch {
        // ignore
      }
    }
    const totalTarget =
      Number(kpm.jumlah_penerima) ||
      Number(kpm.alokasi_total) ||
      Number(kpm.total) ||
      (Number(kpm.target_pria || 0) +
        Number(kpm.target_wanita || 0) +
        Number(kpm.target_guru || 0) +
        Number(kpm.target_tendik || 0)) ||
      0

    return {
      id: kpm.id || kpm.kode || `kpm-${idx + 1}`,
      nama: kpm.nama || '-',
      jenis: String(kpm.kategori || ''),
      npsnReg: kpm.identitas_npsn_tmp || kpm.kode || '',
      kecamatan: kpm.kecamatan || '-',
      kelDesa: kpm.kel_desa || '-',
      totalTarget,
      status: kpm.status || 'Aktif',
      subKategoriRaw: typeof kpm.sub_kategori === 'string' ? kpm.sub_kategori : undefined,
      sd13Laki,
      sd13Perem,
      sd46Laki,
      sd46Perem,
      pria: kpm.target_pria ?? 0,
      wanita: kpm.target_wanita ?? 0,
      guru: kpm.target_guru ?? 0,
      tendik: kpm.target_tendik ?? 0,
      rawKpm: kpm,
    }
  })

  const auditSummary = runKpmVerificationAudit(monitoringGroups, bnbaList)

  let targetSekolah = 0
  let targetPosyandu = 0
  let sekolahAktifCount = 0
  let posyanduAktifCount = 0
  let ruteKiriPorsi = 0
  let ruteKiriTitik = 0
  let ruteKananPorsi = 0
  let ruteKananTitik = 0
  let kpmAllergySum = 0

  activeKpm.forEach((item, idx) => {
    const nama = String(item.nama || '').toUpperCase()
    const jenis = String(item.kategori || '').toUpperCase()
    const isPosy =
      jenis.includes('3B') ||
      jenis.includes('POSYANDU') ||
      nama.includes('POSYANDU') ||
      nama.includes('DUSUN')

    let total = 0
    if (isPosy) {
      const pos = getPosyanduBreakdown(item)
      total = pos.total
      targetPosyandu += total
      posyanduAktifCount += 1
    } else {
      const breakdown = calculateKpmPortions(item)
      total = breakdown.total
      targetSekolah += total
      sekolahAktifCount += 1
    }

    const rawAny = item as unknown as Record<string, unknown>
    const groupNonTelurNum = Number(
      rawAny.non_telur ?? rawAny.porsi_non_telur ?? rawAny.jumlah_alergi ?? 0
    )
    if (Number.isFinite(groupNonTelurNum) && groupNonTelurNum > 0) {
      kpmAllergySum += groupNonTelurNum
    }

    const rute = resolveKpmRoute(item, idx, activeKpm.length, distSettings)
    if (rute === 'Kiri') {
      ruteKiriPorsi += total
      ruteKiriTitik += 1
    } else {
      ruteKananPorsi += total
      ruteKananTitik += 1
    }
  })

  // Count BNBA records explicitly marked as Non-Telur / Alergi
  const activeGroupKeys = new Set<string>()
  for (const g of monitoringGroups) {
    if (g.id) activeGroupKeys.add(g.id.toLowerCase())
    if (g.npsnReg) activeGroupKeys.add(g.npsnReg.toLowerCase())
    if (g.nama) activeGroupKeys.add(g.nama.toLowerCase())
  }

  let bnbaAllergyCount = 0
  for (const row of bnbaList) {
    const raw = row as unknown as Record<string, unknown>
    const gKey = String(raw.kelompok_id || raw.npsn || raw.kode || '').trim().toLowerCase()
    if (activeGroupKeys.size > 0 && gKey && !activeGroupKeys.has(gKey)) {
      // Allow rows matching group names as well if needed, or count if group lookup uncertain
    }
    const allergyText = [
      raw.catatan_alergi,
      raw.alergi,
      raw.pantangan,
      raw.catatan,
      raw.keterangan,
      raw.kondisi_khusus,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    const hasNegativeAllergy =
      allergyText.includes('tidak ada') ||
      allergyText.includes('tidak alergi') ||
      allergyText.includes('nihil') ||
      allergyText === 'tidak' ||
      allergyText === 'normal'

    if (
      allergyText &&
      allergyText !== '-' &&
      !hasNegativeAllergy &&
      (allergyText.includes('alergi') ||
        allergyText.includes('telur') ||
        allergyText.includes('pantang') ||
        allergyText.includes('khusus'))
    ) {
      bnbaAllergyCount += 1
    }
  }

  const nonTelurAlergiCount = Math.max(bnbaAllergyCount, kpmAllergySum)
  const totalTargetAlokasi = targetSekolah + targetPosyandu
  const pctKelengkapanValid =
    totalTargetAlokasi > 0
      ? Math.min(100, Math.round((auditSummary.totalValidGlobal / totalTargetAlokasi) * 1000) / 10)
      : 0

  const totalFleetPorsi = ruteKiriPorsi + ruteKananPorsi
  const pctKiri = totalFleetPorsi > 0 ? Math.round((ruteKiriPorsi / totalFleetPorsi) * 100) : 50
  const pctKanan = totalFleetPorsi > 0 ? 100 - pctKiri : 50

  let sekolahTargetTotal = 0
  let sekolahValidBnbaTotal = 0
  let sekolahValid100Points = 0
  let sekolahTotalPoints = 0

  const auditRowById = new Map(auditSummary.rows.map((r) => [r.groupId, r]))
  const sekolahRows: TvSchoolMatrixRow[] = []
  const posyanduAgg = new Map<string, TvPosyanduMatrixRow>()

  const normalizePosyanduGroupName = (rawName: string): string => {
    const cleaned = String(rawName || '')
      .replace(/\s*[-–(]\s*(balita|bumil|busui|ibu\s*hamil|ibu\s*menyusui|3b)\s*\)?$/i, '')
      .replace(/\s+/g, ' ')
      .trim()
    return cleaned || rawName || 'Posyandu 3B'
  }

  activeKpm.forEach((item, idx) => {
    const gId = item.id || item.kode || `kpm-${idx + 1}`
    const auditRow = auditRowById.get(gId)
    const rute = resolveKpmRoute(item, idx, activeKpm.length, distSettings)
    const nama = String(item.nama || '-')
    const jenisUpper = String(item.kategori || '').toUpperCase()
    const namaUpper = nama.toUpperCase()
    const isPosy =
      jenisUpper.includes('3B') ||
      jenisUpper.includes('POSYANDU') ||
      namaUpper.includes('POSYANDU') ||
      namaUpper.includes('DUSUN')

    if (!isPosy) {
      const breakdown = calculateKpmPortions(item)
      const bnbaValid = auditRow?.validCount ?? 0
      const targetKuota = auditRow?.targetKuota ?? breakdown.total
      const statusData: TvSchoolMatrixRow['statusData'] =
        (auditRow?.auditStatus === 'valid' || (targetKuota > 0 && bnbaValid >= targetKuota))
          ? 'Lengkap'
          : (auditRow?.bnbaTerinput || bnbaValid) > 0
            ? 'Proses'
            : 'Belum'

      sekolahRows.push({
        id: gId,
        nama,
        rute,
        porsiKecil: breakdown.porsiKecil,
        porsiBesar: breakdown.siswaBesar + breakdown.tendik,
        totalPorsi: breakdown.total,
        bnbaValid,
        targetKuota,
        statusData,
      })
    } else {
      const pos = getPosyanduBreakdown(item)
      const baseName = normalizePosyanduGroupName(nama)
      const key = baseName.toUpperCase()
      const existing = posyanduAgg.get(key)
      const balitaVal = pos.balita > 0 ? pos.balita : (auditRow?.balitaInput ?? 0)
      const bumilVal = pos.bumil > 0 ? pos.bumil : (auditRow?.bumilInput ?? 0)
      const busuiVal = pos.busui > 0 ? pos.busui : (auditRow?.busuiInput ?? 0)
      const bnbaValid = auditRow?.validCount ?? 0
      const targetKuota = auditRow?.targetKuota ?? pos.total

      if (existing) {
        existing.balita += balitaVal
        existing.bumil += bumilVal
        existing.busui += busuiVal
        existing.totalPorsi += pos.total
        existing.bnbaValid += bnbaValid
        existing.targetKuota += targetKuota
        existing.completionPercent =
          existing.targetKuota > 0
            ? Math.min(100, Math.round((existing.bnbaValid / existing.targetKuota) * 100))
            : 0
      } else {
        posyanduAgg.set(key, {
          id: gId,
          nama: baseName,
          rute,
          balita: balitaVal,
          bumil: bumilVal,
          busui: busuiVal,
          totalPorsi: pos.total,
          bnbaValid,
          targetKuota,
          completionPercent:
            targetKuota > 0 ? Math.min(100, Math.round((bnbaValid / targetKuota) * 100)) : 0,
        })
      }
    }
  })

  const posyanduRows = Array.from(posyanduAgg.values())

  for (const r of auditSummary.rows) {
    if (!r.is3B) {
      sekolahTotalPoints += 1
      sekolahTargetTotal += r.targetKuota
      sekolahValidBnbaTotal += r.validCount
      if (r.auditStatus === 'valid') sekolahValid100Points += 1
    }
  }
  const sekolahCompletionPercent =
    sekolahTargetTotal > 0
      ? Math.min(100, Math.round((sekolahValidBnbaTotal / sekolahTargetTotal) * 100))
      : sekolahTotalPoints > 0
        ? Math.round((sekolahValid100Points / sekolahTotalPoints) * 100)
        : 0

  return {
    totalTargetAlokasi,
    targetSekolah,
    targetPosyandu,
    totalBnbaTerinput: auditSummary.totalBnbaGlobal,
    totalBnbaValid: auditSummary.totalValidGlobal,
    totalBnbaPerluCek: auditSummary.totalInvalidGlobal,
    pctKelengkapanValid,
    totalTitikAktif: sekolahAktifCount + posyanduAktifCount,
    sekolahAktifCount,
    posyanduAktifCount,
    porsiKecilValid: auditSummary.porsiKecilValidTotal,
    porsiBesarValid: auditSummary.porsiBesarValidTotal,
    porsiKecilTarget: auditSummary.porsiKecilTargetTotal,
    porsiBesarTarget: auditSummary.porsiBesarTargetTotal,
    nonTelurAlergiCount,
    ruteKiriPorsi,
    ruteKiriTitik,
    ruteKananPorsi,
    ruteKananTitik,
    pctKiri,
    pctKanan,
    posyanduTargetTotal: auditSummary.posyanduTargetTotal,
    posyanduValidBnbaTotal: auditSummary.posyanduValidBnbaTotal,
    posyanduValid100Points: auditSummary.posyanduValid100Points,
    posyanduTotalPoints: auditSummary.posyanduTotalPoints,
    posyanduCompletionPercent: auditSummary.posyanduCompletionPercent,
    sekolahTargetTotal,
    sekolahValidBnbaTotal,
    sekolahValid100Points,
    sekolahTotalPoints,
    sekolahCompletionPercent,
    sekolahRows,
    posyanduRows,
  }
}

const RELAWAN_DIVISION_BUCKET_RULES: ReadonlyArray<{
  shortLabel: string
  keywords: string[]
}> = [
  { shortLabel: 'Persiapan', keywords: ['PERSIAPAN'] },
  { shortLabel: 'Pengolahan', keywords: ['PENGOLAHAN', 'MASAK', 'KOKI'] },
  { shortLabel: 'Pemorsian', keywords: ['PEMORSIAN', 'PACKING'] },
  { shortLabel: 'Distribusi', keywords: ['DISTRIBUSI', 'DRIVER', 'HELPER'] },
  { shortLabel: 'Cuci Ompreng', keywords: ['CUCI', 'OMPRENG'] },
  { shortLabel: 'Kebersihan', keywords: ['KEBERSIHAN', 'SANITASI'] },
  { shortLabel: 'Umum', keywords: ['KEAMANAN', 'UMUM'] },
]

const LEGACY_DUMMY_RELAWAN_NIKS = new Set([
  '3514121508960001',
  '3514122003920002',
  '3514125211950003',
  '3514121004980004',
  '3514126507970005',
  '3514121809930006',
  '3514124505000007',
  '3514121206910008',
  '3514122508940009',
])

export function buildDivisionReportStatuses(
  todayReports: LaporanRelawanRecord[],
  relawanRows: Array<{
    nik?: string
    divisi_penugasan?: string
    status_keaktifan?: string
    divisi?: string
    status?: string
  }> = []
): {
  divisionStatuses: TvDivisionReportStatus[]
  reportedDivisionsCount: number
  totalActiveRelawan: number
  managementRelawanCount: number
  latestVolunteerTime: string | null
} {
  const activeRelawan = relawanRows.filter((r) => {
    if (r.nik && LEGACY_DUMMY_RELAWAN_NIKS.has(String(r.nik).trim())) return false
    const st = String(r.status_keaktifan ?? r.status ?? 'Aktif').trim().toLowerCase()
    return st !== 'non-aktif' && st !== 'nonaktif' && st !== 'cuti'
  })

  const staffCountByShortLabel = new Map<string, number>()
  let managementRelawanCount = 0

  for (const rel of activeRelawan) {
    const divUpper = String(rel.divisi_penugasan ?? rel.divisi ?? '').toUpperCase()
    const matched = RELAWAN_DIVISION_BUCKET_RULES.find((b) =>
      b.keywords.some((kw) => divUpper.includes(kw))
    )
    if (matched) {
      staffCountByShortLabel.set(
        matched.shortLabel,
        (staffCountByShortLabel.get(matched.shortLabel) || 0) + 1
      )
    } else {
      managementRelawanCount += 1
    }
  }

  const sortedNewestFirst = [...todayReports].sort((a, b) =>
    String(b.created_at || '').localeCompare(String(a.created_at || ''))
  )

  const divisionStatuses: TvDivisionReportStatus[] = DIVISION_MATCH_RULES.map((rule) => {
    const matches = sortedNewestFirst.filter((r) => {
      const divLower = String(r.divisi || '').toLowerCase()
      return (
        divLower === rule.divisi.toLowerCase() ||
        rule.keywords.some((kw) => divLower.includes(kw))
      )
    })
    const latest = matches[0]
    return {
      divisi: rule.divisi,
      shortLabel: rule.shortLabel,
      reported: matches.length > 0,
      latestTime: latest ? String(latest.waktu_laporan || '').slice(0, 5) || null : null,
      reporterName: latest ? String(latest.nama_relawan || '').trim() || null : null,
      reportCount: matches.length,
      staffCount: staffCountByShortLabel.get(rule.shortLabel) || 0,
    }
  })

  const reportedDivisionsCount = divisionStatuses.filter((d) => d.reported).length
  const latestGlobal = sortedNewestFirst[0]
  const latestVolunteerTime = latestGlobal
    ? String(latestGlobal.waktu_laporan || '').slice(0, 5) || null
    : null

  return {
    divisionStatuses,
    reportedDivisionsCount,
    totalActiveRelawan: activeRelawan.length,
    managementRelawanCount,
    latestVolunteerTime,
  }
}

function formatShortIndoDate(isoDate: string, todayIso: string): string {
  if (!isoDate) return '-'
  if (isoDate === todayIso) return 'Hari Ini'
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return isoDate
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  return `${Number(m[3])} ${months[Number(m[2]) - 1] || m[2]}`
}

export function buildPenerimaanSummary(
  recentGoods: PenerimaanBarangRecord[],
  todayIso: string = getJakartaTodayIso()
): TvPenerimaanSummary {
  const sorted = [...recentGoods].sort((a, b) => {
    const dA = String(a.tanggal_terima || '')
    const dB = String(b.tanggal_terima || '')
    if (dA !== dB) return dB.localeCompare(dA)
    return String(b.created_at || '').localeCompare(String(a.created_at || ''))
  })

  const todayOnly = sorted.filter((r) => String(r.tanggal_terima || '').slice(0, 10) === todayIso)
  const showingFallbackRecent = todayOnly.length === 0 && sorted.length > 0
  const sourceRows = todayOnly.length > 0 ? todayOnly : sorted.slice(0, 5)

  const supplierSet = new Set(
    sourceRows
      .map((r) => String(r.supplier || '').trim().toUpperCase())
      .filter((s) => s && s !== '-')
  )

  let layakCount = 0
  let sortirOrReturCount = 0
  for (const r of sourceRows) {
    const k = String(r.kondisi || '').toLowerCase()
    if (k.includes('layak') || k.includes('segar')) {
      if (k.includes('kurang')) sortirOrReturCount += 1
      else layakCount += 1
    } else if (k.includes('retur') || k.includes('tolak')) {
      sortirOrReturCount += 1
    } else {
      layakCount += 1
    }
  }

  return {
    totalItemsToday: todayOnly.length,
    displayTotalItems: sourceRows.length,
    showingFallbackRecent,
    uniqueSuppliersCount: supplierSet.size,
    layakCount,
    sortirOrReturCount,
    latestItems: sourceRows.slice(0, 5).map((r) => {
      const tgl = String(r.tanggal_terima || '').slice(0, 10)
      return {
        id: r.id,
        namaBarang: r.nama_barang || '-',
        jumlah: Number(r.jumlah || 0),
        satuan: r.satuan || 'kg',
        supplier: r.supplier || '-',
        kondisi: r.kondisi || 'Layak / Segar',
        waktuTerima: String(r.waktu_terima || '').slice(0, 5),
        tanggalTerima: tgl,
        tanggalLabel: formatShortIndoDate(tgl, todayIso),
      }
    }),
  }
}

async function fetchAllBnbaNoStore(client: SupabaseClient): Promise<PenerimaManfaatBnba[]> {
  const allRows: PenerimaManfaatBnba[] = []
  const pageSize = 1000
  let page = 0

  while (page < 25) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await client
      .from('penerima_manfaat_bnba')
      .select('*')
      .order('created_at', { ascending: false })
      .range(from, to)

    if (error || !data || data.length === 0) break
    allRows.push(...(data as PenerimaManfaatBnba[]))
    if (data.length < pageSize) break
    page += 1
  }

  return allRows
}

export async function fetchModeTvSnapshot(options?: {
  liburKpmIds?: string[]
  distribusiSettings?: Record<string, { rute: 'Kiri' | 'Kanan'; no_hp_pic?: string }>
}): Promise<ModeTvSnapshot> {
  const client = getTvNoStoreSupabase()
  const todayIso = getJakartaTodayIso()

  const [
    kpmRes,
    bnbaRows,
    menuHarianRes,
    arsipMenuRes,
    laporanRes,
    penerimaanRes,
    relawanRes,
  ] = await Promise.all([
    client
      .from('kelompok_penerima_manfaat')
      .select('*')
      .order('urutan', { ascending: true }),
    fetchAllBnbaNoStore(client),
    client
      .from('menu_harian')
      .select('*')
      .eq('tanggal', todayIso)
      .order('created_at', { ascending: false })
      .limit(5),
    client
      .from('arsip_menu_gizi')
      .select('*')
      .eq('tanggal_menu', todayIso)
      .order('updated_at', { ascending: false })
      .limit(5),
    client
      .from('laporan_relawan')
      .select('*')
      .eq('tanggal_laporan', todayIso)
      .order('created_at', { ascending: false })
      .limit(100),
    client
      .from('penerimaan_barang')
      .select('*')
      .order('tanggal_terima', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50),
    client
      .from('relawan_sppg')
      .select('nik, divisi_penugasan, status_keaktifan')
      .limit(200),
  ])

  const kpmList = (kpmRes.data || []) as KelompokPenerimaManfaat[]
  const menuHarianRows = (menuHarianRes.data || []) as MenuHarianDB[]
  const menuHarianRow =
    menuHarianRows.find((m) => String(m.status || '').toLowerCase() !== 'draft') || null
  const arsipRows = (arsipMenuRes.data || []) as ArsipMenuGiziRecord[]
  const arsipRow =
    arsipRows.find((r) => String(r.status || 'published').toLowerCase() !== 'draft') || null
  const laporanRows = (laporanRes.data || []) as LaporanRelawanRecord[]
  const penerimaanRows = (penerimaanRes.data || []) as PenerimaanBarangRecord[]
  const relawanRows = (relawanRes.data || []) as Array<{
    nik?: string
    divisi_penugasan?: string
    status_keaktifan?: string
  }>

  const menuToday = buildTvMenuToday(todayIso, menuHarianRow, arsipRow)
  const metrics = computeTvPortionAndFleetMetrics(kpmList, bnbaRows, options)
  const {
    divisionStatuses,
    reportedDivisionsCount,
    totalActiveRelawan,
    managementRelawanCount,
    latestVolunteerTime,
  } = buildDivisionReportStatuses(laporanRows, relawanRows)
  const penerimaan = buildPenerimaanSummary(penerimaanRows, todayIso)

  return {
    todayIso,
    syncedAtIso: new Date().toISOString(),
    menuToday,
    metrics,
    divisionStatuses,
    reportedDivisionsCount,
    totalActiveRelawan,
    managementRelawanCount,
    latestVolunteerTime,
    penerimaan,
  }
}
