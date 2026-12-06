'use strict';

/*
 * Страница «Контакты»: проверка формы обратной связи.
 * Сервера пока нет, поэтому при верном заполнении форма не отправляется,
 * а на её месте появляется сводка того, что ввёл пользователь.
 */

const feedbackForm = document.getElementById('feedback-form');
const feedbackResult = document.getElementById('feedback-result');
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё' -]*$/;
const MESSAGE_MIN_LENGTH = 10;

const feedbackRules = {
  name(value) {
    if (value === '') return 'Введите имя.';
    if (value.length < 2) return 'Имя слишком короткое: нужно хотя бы 2 буквы.';
    if (!NAME_PATTERN.test(value)) return 'В имени могут быть только буквы, пробел, дефис и апостроф.';
    return '';
  },
  email(value) {
    if (value === '') return 'Введите адрес электронной почты.';
    if (!EMAIL_PATTERN.test(value)) return 'Проверьте адрес: он должен быть вида name@example.com.';
    return '';
  },
  message(value) {
    if (value === '') return 'Напишите сообщение.';
    if (value.length < MESSAGE_MIN_LENGTH) {
      return `Слишком коротко: нужно хотя бы ${MESSAGE_MIN_LENGTH} символов, сейчас ${value.length}.`;
    }
    return '';
  },
};

/* Прячет форму и показывает, что именно было проверено */
function showFeedbackResult(form) {
  const fields = form.elements;
  const length = fields.message.value.trim().length;
  document.getElementById('result-name').textContent = fields.name.value.trim();
  document.getElementById('result-email').textContent = fields.email.value.trim();
  document.getElementById('result-topic').textContent = fields.topic.selectedOptions[0].textContent;
  document.getElementById('result-length').textContent = `${length} ${pluralize(length, ['символ', 'символа', 'символов'])}`;
  form.hidden = true;
  feedbackResult.hidden = false;
  feedbackResult.focus(); // программа экранного чтения сразу прочитает результат
}

/* Кнопка «Написать ещё одно сообщение»: пустая форма снова на месте */
function showFeedbackFormAgain() {
  feedbackForm.reset();
  feedbackResult.hidden = true;
  feedbackForm.hidden = false;
  feedbackForm.elements.name.focus();
}

setupFormValidation(feedbackForm, feedbackRules, showFeedbackResult);
setupCharCounter(feedbackForm.elements.message, document.getElementById('message-counter'));
document.getElementById('feedback-again').addEventListener('click', showFeedbackFormAgain);
