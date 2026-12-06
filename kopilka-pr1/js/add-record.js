'use strict';

/*
 * Страница «Добавить запись»: проверка формы, пересчёт суммы из другой
 * валюты по курсу ЦБ, добавление записи в список последних и пересчёт
 * итога за месяц — всё без перезагрузки страницы.
 * Сервера пока нет, поэтому запись живёт только до перезагрузки.
 */

const addForm = document.getElementById('add-form');
const amountField = addForm.elements.amount;
const currencyField = addForm.elements.currency;
const amountHint = document.getElementById('amount-hint');
const MAX_AMOUNT = 1000000;
const RECENT_LIMIT = 5;

let currentRates = null; // ответ ЦБ; null — курсы ещё не загружены или не загрузились

/* ---------- правила проверки полей ---------- */

const addRules = {
  amount(value) {
    if (value === '') return 'Введите сумму.';
    const amount = parseAmount(value);
    if (Number.isNaN(amount)) return 'Сумма — это число, например 350 или 12,50.';
    if (amount <= 0) return 'Сумма должна быть больше нуля.';
    if (amount > MAX_AMOUNT) return `Слишком большая сумма: не больше ${MAX_AMOUNT.toLocaleString('ru-RU')}.`;
    if (!/^\d+([.,]\d{1,2})?$/.test(value.replace(/\s/g, ''))) return 'После запятой — не больше двух цифр.';
    return '';
  },
  currency(value) {
    if (value === 'RUB' || (currentRates && currentRates.Valute[value])) return '';
    return 'Курс этой валюты сейчас недоступен — выберите рубли.';
  },
  category(value) {
    return value === '' ? 'Выберите категорию.' : '';
  },
  date(value, field) {
    if (field.validity.badInput) return 'Дата введена не полностью.';
    if (value === '') return 'Укажите дату.';
    if (value > todayIso()) return 'Дата не может быть позже сегодняшней.';
    if (value < field.min) return 'Слишком давняя дата: не раньше 1 января 2020 года.';
    return '';
  },
  title(value) {
    return value.length > 80 ? 'Название — не длиннее 80 символов.' : '';
  },
  note(value) {
    return value.length > 200 ? 'Комментарий — не длиннее 200 символов.' : '';
  },
};

/* ---------- пересчёт из другой валюты ---------- */

/* Сумма в рублях; для рублей возвращает исходную сумму */
function toRubles(amount, currencyCode) {
  if (currencyCode === 'RUB') return amount;
  return amount * rateForOne(currentRates.Valute[currencyCode]);
}

/* Подсказка под суммой: «≈ 1 008 ₽ по курсу ЦБ: 1 USD (доллар США) = 80,68 ₽» */
function updateConversionHint() {
  const code = currencyField.value;
  if (code === 'RUB' || !currentRates) {
    amountHint.hidden = true;
    return;
  }
  const currency = currentRates.Valute[code];
  const rateText = `${currency.Nominal} ${code} (${CURRENCY_NAMES[code]}) = ${formatRate(currency.Value)} ₽`;
  const amount = parseAmount(amountField.value.trim());
  amountHint.textContent = addRules.amount(amountField.value.trim()) === ''
    ? `≈ ${formatMoney(toRubles(amount, code))} по курсу ЦБ: ${rateText}`
    : `Курс ЦБ: ${rateText}`;
  amountHint.hidden = false;
}

/* Заполняет список валют, когда курсы загрузились, или объясняет, почему валют нет */
function handleRates(data) {
  currentRates = data;
  const selected = currencyField.value;
  // при повторной загрузке сначала убираем старые варианты, кроме рублей
  for (const option of [...currencyField.options]) {
    if (option.value !== 'RUB') option.remove();
  }
  if (data) {
    for (const code of Object.keys(CURRENCY_NAMES)) {
      if (data.Valute[code]) {
        currencyField.add(new Option(code, code));
      }
    }
  }
  currencyField.value = [...currencyField.options].some((option) => option.value === selected) ? selected : 'RUB';
  updateConversionHint();
}

/* ---------- добавление записи ---------- */

/* Собирает запись из полей формы */
function readRecord(form) {
  const categoryOption = form.elements.category.selectedOptions[0];
  const amount = parseAmount(form.elements.amount.value.trim());
  const currency = form.elements.currency.value;
  const rubles = Math.round(toRubles(amount, currency));
  let note = form.elements.note.value.trim();
  if (currency !== 'RUB') {
    const original = `${amount.toLocaleString('ru-RU')} ${currency} по курсу ЦБ`;
    note = note ? `${note}; ${original}` : original;
  }
  return {
    rubles,
    category: categoryOption.value,
    categoryName: categoryOption.textContent,
    categoryAlt: categoryOption.dataset.alt,
    date: form.elements.date.value,
    title: form.elements.title.value.trim() || categoryOption.textContent,
    note,
  };
}

/* Строит пункт списка из заготовки <template>. Текст пользователя вставляется
   через textContent, поэтому любые символы в названии показываются как текст. */
function createExpenseItem(record) {
  const item = document.getElementById('expense-template').content.firstElementChild.cloneNode(true);
  const icon = item.querySelector('img');
  icon.src = `img/categories/${record.category}.svg`;
  icon.alt = record.categoryAlt;
  item.querySelector('.expense-name').textContent = record.title;
  const time = item.querySelector('time');
  time.dateTime = record.date;
  time.textContent = formatRuDate(record.date);
  const link = item.querySelector('.expense-meta a');
  link.href = `category-${record.category}.html`;
  link.textContent = record.categoryName;
  item.querySelector('.expense-note').textContent = record.note ? `, ${record.note}` : '';
  item.querySelector('.amount').textContent = formatMoney(record.rubles);
  return item;
}

/* Новая запись — первой в списке последних; лишние записи снизу убираются */
function addToRecentList(record) {
  const list = document.getElementById('recent-list');
  list.querySelectorAll('.is-new').forEach((item) => item.classList.remove('is-new'));
  list.prepend(createExpenseItem(record));
  while (list.children.length > RECENT_LIMIT) {
    list.lastElementChild.remove();
  }
}

/* Пересчитывает итог за месяц. Возвращает false, если запись не из этого месяца. */
function addToSummary(record) {
  const summary = document.getElementById('summary');
  if (!record.date.startsWith(summary.dataset.period)) return false;

  const row = summary.querySelector(`li[data-category="${record.category}"]`);
  const spent = Number(row.dataset.spent) + record.rubles;
  row.dataset.spent = spent;
  const meter = row.querySelector('meter');
  meter.value = Math.min(spent, meter.max);
  meter.title = `${formatMoney(spent)} из ${formatMoney(meter.max)}`;
  meter.textContent = meter.title;
  row.querySelector('.amount').textContent = formatMoney(spent);

  const total = document.getElementById('period-total');
  total.dataset.total = Number(total.dataset.total) + record.rubles;
  total.textContent = formatMoney(Number(total.dataset.total));

  // категории по убыванию суммы — как при открытии страницы
  const list = document.getElementById('summary-list');
  const rows = [...list.children].sort((a, b) => Number(b.dataset.spent) - Number(a.dataset.spent));
  list.append(...rows);
  list.querySelectorAll('.is-updated').forEach((item) => item.classList.remove('is-updated'));
  row.classList.add('is-updated');
  return true;
}

function showAddResult(record, countedInSummary) {
  const status = document.getElementById('add-status');
  const [year, month] = record.date.split('-').map(Number);
  const monthName = new Date(year, month - 1).toLocaleString('ru-RU', { month: 'long' });
  const summaryText = countedInSummary
    ? 'Итог за сентябрь пересчитан.'
    : `Запись за ${monthName} ${year} года, поэтому в итог за сентябрь она не вошла.`;
  status.className = 'form-status is-success';
  status.textContent = `Запись «${record.title}» на ${formatMoney(record.rubles)} добавлена в список. ${summaryText} `
    + 'Сервера у сайта пока нет, поэтому после перезагрузки страницы запись пропадёт.';
}

function handleValidRecord(form) {
  const record = readRecord(form);
  addToRecentList(record);
  const counted = addToSummary(record);
  showAddResult(record, counted);
  // очищаем поля для следующей записи, дату и валюту оставляем
  for (const name of ['amount', 'category', 'title', 'note']) {
    form.elements[name].value = '';
  }
  form.elements.note.dispatchEvent(new Event('input'));
  updateConversionHint();
  amountField.focus();
}

/* ---------- запуск ---------- */

addForm.elements.date.max = todayIso(); // в календаре нельзя выбрать будущую дату
setupFormValidation(addForm, addRules, handleValidRecord);
setupCharCounter(addForm.elements.note, document.getElementById('note-counter'));
amountField.addEventListener('input', updateConversionHint);
currencyField.addEventListener('change', updateConversionHint);
initRates(handleRates);
