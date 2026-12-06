'use strict';

/*
 * Страница «Расходы»: фильтр по категории и периоду и сортировка списка
 * без перезагрузки страницы. Список пересобирается при каждом изменении
 * условий; под ним пересчитывается итог по показанным записям.
 */

const filterForm = document.getElementById('filter-form');
const expenseList = document.getElementById('expense-list');
const allItems = [...expenseList.children]; // все записи в исходном порядке (от новых к старым)
allItems.forEach((item, index) => { item.dataset.order = index; });

/* Способы сортировки: функция сравнения двух записей для Array.sort */
const SORTERS = {
  'date-desc': (a, b) => b.dataset.date.localeCompare(a.dataset.date) || a.dataset.order - b.dataset.order,
  'date-asc': (a, b) => a.dataset.date.localeCompare(b.dataset.date) || b.dataset.order - a.dataset.order,
  'amount-desc': (a, b) => b.dataset.amount - a.dataset.amount,
  'amount-asc': (a, b) => a.dataset.amount - b.dataset.amount,
};

function readFilter() {
  const fields = filterForm.elements;
  return {
    category: fields.category.value,
    from: fields.from.value,
    to: fields.to.value,
    sort: fields.sort.value,
  };
}

/* Начало периода не может быть позже конца — иначе фильтр ничего не покажет */
function validatePeriod() {
  const fields = filterForm.elements;
  clearFieldError(fields.from);
  clearFieldError(fields.to);
  if (fields.from.validity.badInput) {
    showFieldError(fields.from, 'Дата введена не полностью.');
    return false;
  }
  if (fields.to.validity.badInput) {
    showFieldError(fields.to, 'Дата введена не полностью.');
    return false;
  }
  if (fields.from.value && fields.to.value && fields.from.value > fields.to.value) {
    showFieldError(fields.to, 'Конец периода раньше начала. Выберите дату не раньше той, что в поле «С даты».');
    return false;
  }
  return true;
}

function matchesFilter(item, filter) {
  const { category, date } = item.dataset;
  return (filter.category === '' || category === filter.category)
    && (filter.from === '' || date >= filter.from)
    && (filter.to === '' || date <= filter.to);
}

/* Строка над списком и итог под ним */
function showFilterResult(shownItems) {
  const total = shownItems.reduce((sum, item) => sum + Number(item.dataset.amount), 0);
  const count = shownItems.length;
  const words = ['запись', 'записи', 'записей'];
  const result = document.getElementById('filter-result');
  result.textContent = count === allItems.length
    ? `Показаны все ${count} ${pluralize(count, words)}.`
    : `Показано ${count} ${pluralize(count, words)} из ${allItems.length} на сумму ${formatMoney(total)}.`;
  document.getElementById('empty-state').hidden = count > 0;
  document.getElementById('total-label').textContent = count === allItems.length ? 'Итого за месяц' : 'Итого по выбранным';
  document.getElementById('total-amount').textContent = formatMoney(total);
}

function applyFilter() {
  if (!validatePeriod()) return;
  const filter = readFilter();
  const shownItems = allItems
    .filter((item) => matchesFilter(item, filter))
    .sort(SORTERS[filter.sort]);
  expenseList.replaceChildren(...shownItems);
  showFilterResult(shownItems);
}

filterForm.addEventListener('change', applyFilter);
filterForm.addEventListener('submit', (event) => {
  event.preventDefault(); // фильтр работает на месте, перезагружать страницу не нужно
  applyFilter();
});
// событие reset приходит до того, как поля вернулись к начальным значениям,
// поэтому применяем фильтр на следующем шаге
filterForm.addEventListener('reset', () => setTimeout(applyFilter));
