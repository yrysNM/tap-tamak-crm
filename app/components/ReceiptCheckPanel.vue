<script setup lang="ts">
const props = defineProps<{ check: ReceiptCheck | null; pending: boolean }>();

const view = computed(() => (props.check ? RECEIPT_VERDICT_VIEW[props.check.verdict] : null));

type Line = { label: string; value: string; tone: "ok" | "warn" | "bad" | "muted" };

const lines = computed<Line[]>(() => {
  const c = props.check;
  if (!c || c.verdict === "NOT_CHECKED") return [];
  const found = c.amountsFound.length ? c.amountsFound.map((a) => crmMoney(a)).join(", ") : "не найдена";
  const amount: Record<ReceiptCheck["amount"], Line> = {
    MATCH: { label: "Сумма", value: `${crmMoney(c.expectedAmount)} — совпадает`, tone: "ok" },
    TOTAL: { label: "Сумма", value: "совпадает с итогом заказа, но не с точной суммой", tone: "warn" },
    MISMATCH: { label: "Сумма", value: `в чеке ${found}, ждём ${crmMoney(c.expectedAmount)}`, tone: "bad" },
    NOT_FOUND: { label: "Сумма", value: `не нашли ${crmMoney(c.expectedAmount)}`, tone: "warn" },
  };
  const recipient: Record<ReceiptCheck["recipient"], Line> = {
    MATCH: { label: "Получатель", value: "наш номер или имя есть в чеке", tone: "ok" },
    MISMATCH: { label: "Получатель", value: "наш номер и имя не найдены", tone: "warn" },
    UNKNOWN: { label: "Получатель", value: "не проверялся", tone: "muted" },
  };
  const time: Record<ReceiptCheck["time"], Line> = {
    OK: { label: "Время", value: c.paidAt ? `${crmDate(c.paidAt)} — после создания заказа` : "в порядке", tone: "ok" },
    BEFORE_ORDER: { label: "Время", value: `${crmDate(c.paidAt)} — раньше, чем создан заказ`, tone: "bad" },
    NOT_FOUND: { label: "Время", value: "не найдено", tone: "warn" },
  };
  const out = [amount[c.amount], recipient[c.recipient], time[c.time]];
  if (c.receiptNumber) out.push({ label: "№ квитанции", value: c.receiptNumber, tone: "muted" });
  return out;
});

const TONE_CLASS: Record<Line["tone"], string> = {
  ok: "text-emerald-700",
  warn: "text-amber-700",
  bad: "text-red-700 font-medium",
  muted: "text-neutral-500",
};
</script>

<template>
  <div class="mt-3 rounded-lg border border-neutral-200 bg-white p-3">
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-semibold uppercase tracking-wide text-neutral-500">Автопроверка чека</span>
      <a-tag v-if="view" :color="view.color" class="m-0">{{ view.label }}</a-tag>
      <a-tag v-else-if="pending" class="m-0">Проверяется…</a-tag>
    </div>

    <p v-if="check?.duplicateOrderNumbers.length" class="m-0 mt-2 rounded-md bg-red-50 px-2 py-1.5 text-red-700">
      Этот чек уже прикрепляли к заказу {{ check.duplicateOrderNumbers.join(", ") }}.
    </p>

    <dl v-if="lines.length" class="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      <template v-for="line in lines" :key="line.label">
        <dt class="text-neutral-500">{{ line.label }}</dt>
        <dd class="m-0 min-w-0 break-words" :class="TONE_CLASS[line.tone]">{{ line.value }}</dd>
      </template>
    </dl>
    <p v-else-if="check?.verdict === 'UNREADABLE'" class="m-0 mt-2 text-neutral-500">
      Текст на чеке не распознан. Сверьте вручную.
    </p>

    <p class="m-0 mt-2 text-xs text-neutral-500">
      Это подсказка: скриншот можно подделать. Отмечайте оплату только после поступления в Kaspi Pay.
    </p>
  </div>
</template>
