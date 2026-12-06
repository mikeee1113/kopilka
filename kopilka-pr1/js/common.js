'use strict';

/*
 * Общие функции «Копилки» для всех страниц со скриптами:
 * форматирование сумм и дат, разбор суммы из поля ввода,
 * вывод сообщений об ошибках рядом с полем и проверка формы целиком.
 * Файл подключается раньше остальных скриптов страницы.
 */

const MONTHS_GENITIVE = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/* 46960 → «46 960 ₽» */
function formatMoney(rubles) {
  return Math.round(rubles).toLocaleString('ru-RU') + ' ₽';
}

/* 81.5234 → «81,52» */
function formatRate(value) {
  return value.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* «2026-09-18» → «18 сентября»; если год не текущий, он добавляется в конец */
function formatRuDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const text = `${day} ${MONTHS_GENITIVE[month - 1]}`;
  return year === new Date().getFullYear() ? text : `${text} ${year}`;
}

/* Сегодняшняя дата по часам пользователя в виде «ГГГГ-ММ-ДД» — так же записывает дату поле type="date" */
function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/* Склонение по числу: pluralize(3, ['запись', 'записи', 'записей']) → «записи» */
function pluralize(count, forms) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return forms[0];
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return forms[1];
  return forms[2];
}

/* Сумма из текстового поля: «1 250,5» → 1250.5. Если это не число, возвращает NaN. */
function parseAmount(text) {
  const normalized = text.replace(/\s/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}

/* Показывает текст ошибки в абзаце под полем и отмечает поле как неверное */
function showFieldError(field, message) {
  const error = document.getElementById(`${field.id}-error`);
  error.textContent = message;
  error.hidden = false;
  field.setAttribute('aria-invalid', 'true');
}

/* Убирает ошибку у поля */
function clearFieldError(field) {
  const error = document.getElementById(`${field.id}-error`);
  error.textContent = '';
  error.hidden = true;
  field.removeAttribute('aria-invalid');
}

/*
 * Проверяет одно поле. Правило — функция, которая получает значение поля
 * (без пробелов по краям) и само поле, а возвращает текст ошибки
 * или пустую строку, если всё верно.
 */
function checkField(field, rule) {
  const message = rule(field.value.trim(), field);
  if (message) {
    showFieldError(field, message);
  } else {
    clearFieldError(field);
  }
  return message === '';
}

/*
 * Подключает проверку к форме.
 * rules — объект «имя поля → правило», onValid — функция, которая
 * вызывается, только когда все поля заполнены верно.
 */
function setupFormValidation(form, rules, onValid) {
  // Отключаем всплывающие подсказки браузера: ошибки выводим сами, рядом с полем.
  // Без JavaScript атрибуты required продолжат работать как обычно.
  form.noValidate = true;
  const status = form.querySelector('.form-status');

  for (const [name, rule] of Object.entries(rules)) {
    const field = form.elements[name];
    // Ушли с поля — проверяем, но пустое нетронутое поле не ругаем раньше времени
    field.addEventListener('blur', () => {
      if (field.value.trim() !== '' || field.hasAttribute('aria-invalid')) {
        checkField(field, rule);
      }
    });
    // Пользователь исправляет ошибку — сообщение исчезает, как только значение стало верным
    field.addEventListener('input', () => {
      if (field.hasAttribute('aria-invalid')) {
        checkField(field, rule);
      }
    });
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault(); // сервера пока нет: страницу не перезагружаем
    const invalidFields = Object.entries(rules)
      .filter(([name, rule]) => !checkField(form.elements[name], rule))
      .map(([name]) => form.elements[name]);

    if (invalidFields.length > 0) {
      status.className = 'form-status is-error';
      status.textContent = `Проверьте форму: ${invalidFields.length} ${pluralize(invalidFields.length, ['поле заполнено', 'поля заполнены', 'полей заполнено'])} с ошибкой.`;
      invalidFields[0].focus();
      return;
    }
    status.className = 'form-status';
    status.textContent = '';
    onValid(form);
  });
}

/* Счётчик символов под многострочным полем: «12 / 200» */
function setupCharCounter(textarea, counter) {
  const update = () => {
    counter.textContent = `${textarea.value.length} / ${textarea.maxLength}`;
  };
  textarea.addEventListener('input', update);
  textarea.form.addEventListener('reset', () => setTimeout(update));
  update();
}
