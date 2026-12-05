<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppAlert from '@/components/ui/AppAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppDatePicker from '@/components/ui/AppDatePicker.vue'
import { getReconciliation } from '@/api'
import type { ReconciliationRow } from '@/api'
import { describeError } from '@/i18n/errors'
import { useMastersStore } from '@/stores/masters'
import type { OrderStatus } from '@/types'
import { downloadBlob, downloadText, yen } from '@/utils/download'

/** Drafts are not submitted, so they are never reconciled. */
const SUBMITTED_STATUSES: OrderStatus[] = ['進行中', '決裁済', '差し戻し', '却下', '取消']
/** Same columns as the reconciliation CSV from the backend (reconciliation_csv). */
const CSV_HEADER = [
  '発注番号',
  '倉庫コード',
  '倉庫名',
  '届け先コード',
  '申請日',
  '決裁日',
  '納品希望日',
  '状態',
  '代理',
  '自己決裁',
  '行番号',
  '品目コード',
  '品名',
  '単位',
  '数量',
  '単価',
  '金額',
]

const { t, tm } = useI18n()
const masters = useMastersStore()

const filter = reactive({
  from: '2026-11',
  to: '2026-11',
  warehouseId: '',
  statuses: [...SUBMITTED_STATUSES] as OrderStatus[],
})
const rows = ref<ReconciliationRow[]>([])
const loading = ref(false)
const error = ref('')

const periodOk = computed(
  () =>
    /^\d{4}-\d{2}$/.test(filter.from) &&
    /^\d{4}-\d{2}$/.test(filter.to) &&
    filter.from <= filter.to,
)
const periodError = computed(() =>
  /^\d{4}-\d{2}$/.test(filter.from) && /^\d{4}-\d{2}$/.test(filter.to) && !periodOk.value
    ? t('reconciliation.periodError')
    : '',
)

const orderCount = computed(() => new Set(rows.value.map((r) => r.orderNo)).size)
const totalAmount = computed(() => rows.value.reduce((sum, r) => sum + r.amount, 0))

async function load(): Promise<void> {
  if (!periodOk.value) {
    rows.value = []
    return
  }
  loading.value = true
  error.value = ''
  try {
    rows.value = await getReconciliation({
      from: filter.from,
      to: filter.to,
      warehouseId: filter.warehouseId,
      statuses: [...filter.statuses],
    })
  } catch (err) {
    error.value = describeError(err, t, 'errors.unexpected')
  } finally {
    loading.value = false
  }
}

// Reload when any filter changes (the key changes only then).
watch(
  () => `${filter.from}|${filter.to}|${filter.warehouseId}|${filter.statuses.join(',')}`,
  () => void load(),
)

onMounted(async () => {
  await masters.load()
  await load()
})

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Header and body cells, shared by the CSV and Excel exports (the total row is last). */
function tableCells(): (string | number)[][] {
  const body = rows.value.map((r) => [
    r.orderNo,
    r.warehouseCode,
    r.warehouseName,
    r.destinationCode,
    r.submittedDate,
    r.decidedDate,
    r.dueDate,
    r.status,
    r.proxy ? 'はい' : 'いいえ',
    r.selfApproved ? 'はい' : 'いいえ',
    r.lineNo,
    r.itemCode,
    r.itemName,
    r.unit,
    r.quantity,
    r.unitPrice,
    r.amount,
  ])
  const total: (string | number)[] = ['合計', ...Array(15).fill(''), totalAmount.value]
  return [CSV_HEADER, ...body, total]
}

function fileBase(): string {
  return `照合_${filter.from}_${filter.to}`
}

function saveCsv(): void {
  const lines = tableCells().map((cells) => cells.map(csvCell).join(','))
  downloadText(`${fileBase()}.csv`, lines.join('\r\n') + '\r\n')
}

/** Excel workbook: one sheet, bold header, amounts with thousands separators. ExcelJS loads on demand. */
async function saveExcel(): Promise<void> {
  const ExcelJS = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('照合')
  const cells = tableCells()
  sheet.addRows(cells)
  const header = sheet.getRow(1)
  header.font = { bold: true }
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
  sheet.getRow(cells.length).font = { bold: true }
  sheet.columns.forEach((column, index) => {
    column.width = [14, 12, 16, 14, 12, 12, 12, 12, 8, 10, 8, 12, 24, 8, 10, 10, 12][index] ?? 12
  })
  // Quantity, unit price and amount columns (15 to 17) use thousands separators.
  for (let row = 2; row <= cells.length; row++) {
    for (const column of [15, 16, 17]) sheet.getCell(row, column).numFmt = '#,##0'
  }
  sheet.views = [{ state: 'frozen', ySplit: 1 }]
  const buffer = await workbook.xlsx.writeBuffer()
  downloadBlob(
    `${fileBase()}.xlsx`,
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
}
</script>

<template>
  <section class="flex flex-col gap-4">
    <h1 class="text-2xl font-bold">{{ t('reconciliation.title') }}</h1>

    <div class="grid gap-4 rounded border border-slate-400 bg-white p-4 md:grid-cols-4">
      <AppDatePicker
        id="rec-from"
        v-model="filter.from"
        mode="month"
        compact
        :label="t('reconciliation.from')"
      />
      <AppDatePicker
        id="rec-to"
        v-model="filter.to"
        mode="month"
        compact
        :label="t('reconciliation.to')"
      />
      <label class="flex flex-col gap-1 text-sm">
        <span class="font-bold">{{ t('reconciliation.warehouse') }}</span>
        <select
          id="rec-warehouse"
          v-model="filter.warehouseId"
          class="min-h-9 border border-slate-500 bg-white px-2 py-1 text-sm"
        >
          <option value="">{{ t('reconciliation.allWarehouses') }}</option>
          <option v-for="w in masters.warehouses" :key="w.id" :value="w.id">{{ w.name }}</option>
        </select>
      </label>
      <fieldset class="flex flex-col gap-1 text-sm">
        <legend class="font-bold">{{ t('reconciliation.statusLabel') }}</legend>
        <label v-for="s in SUBMITTED_STATUSES" :key="s" class="flex items-center gap-2">
          <input v-model="filter.statuses" type="checkbox" :value="s" />
          {{ t(`status.${s}`) }}
        </label>
      </fieldset>
    </div>

    <AppAlert v-if="periodError" tone="error">{{ periodError }}</AppAlert>
    <AppAlert v-if="error" tone="error">{{ error }}</AppAlert>

    <div
      class="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-400 bg-slate-100 p-3 text-sm"
    >
      <span>{{ t('reconciliation.count', { lines: rows.length, orders: orderCount }) }}</span>
      <div class="flex flex-wrap gap-2">
        <AppButton variant="secondary" compact :disabled="!rows.length" @click="saveCsv">{{
          t('reconciliation.saveCsv')
        }}</AppButton>
        <AppButton variant="secondary" compact :disabled="!rows.length" @click="saveExcel">{{
          t('reconciliation.saveExcel')
        }}</AppButton>
      </div>
    </div>

    <p v-if="loading" class="text-slate-600">{{ t('common.loading') }}</p>
    <div v-else class="overflow-x-auto rounded border border-slate-400 bg-white">
      <table class="w-full min-w-[860px] border-collapse text-sm">
        <thead class="bg-slate-100">
          <tr>
            <th
              v-for="(head, index) in tm('reconciliation.cols') as string[]"
              :key="index"
              class="border border-slate-300 px-3 py-2 text-left"
            >
              {{ head }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="`${r.orderNo}-${r.lineNo}`">
            <td class="border border-slate-300 px-3 py-2 font-mono">{{ r.orderNo }}</td>
            <td class="border border-slate-300 px-3 py-2">{{ r.warehouseName }}</td>
            <td class="border border-slate-300 px-3 py-2 font-mono">{{ r.destinationCode }}</td>
            <td class="border border-slate-300 px-3 py-2 tabular-nums">{{ r.submittedDate }}</td>
            <td class="border border-slate-300 px-3 py-2">{{ t(`status.${r.status}`) }}</td>
            <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">
              {{ r.lineNo }}
            </td>
            <td class="border border-slate-300 px-3 py-2">
              <span class="font-mono">{{ r.itemCode }}</span> {{ r.itemName }}
            </td>
            <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">
              {{ r.quantity.toLocaleString('ja-JP') }} {{ r.unit }}
            </td>
            <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">
              {{ yen(r.unitPrice) }}
            </td>
            <td class="border border-slate-300 px-3 py-2 text-right font-bold tabular-nums">
              {{ yen(r.amount) }}
            </td>
          </tr>
          <tr v-if="!rows.length">
            <td colspan="10" class="border border-slate-300 px-3 py-3 text-center text-slate-600">
              {{ t('reconciliation.empty') }}
            </td>
          </tr>
          <tr v-else class="bg-slate-50 font-bold">
            <td colspan="9" class="border border-slate-300 px-3 py-2 text-right">
              {{ t('reconciliation.total') }}
            </td>
            <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">
              {{ yen(totalAmount) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="text-sm text-slate-600">{{ t('reconciliation.note') }}</p>
  </section>
</template>
