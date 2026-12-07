const bookingDialog = document.getElementById('booking-dialog');
const bookingForm = document.getElementById('booking-form');
const bookingStatus = document.getElementById('booking-status');
const search = new URLSearchParams(window.location.search);
const preferredRoomKey = 'hotel-comfort.preferred-room';
const roomField = bookingForm.elements.room;

function isRoomOption(value) {
    return Array.from(roomField.options).some((option) => option.value === value);
}

function readPreferredRoom() {
    try {
        const stored = localStorage.getItem(preferredRoomKey);
        if (isRoomOption(stored)) return stored;
        const preference = JSON.parse(stored);
        return preference?.version === 1 && isRoomOption(preference.room)
            ? preference.room
            : null;
    } catch {
        return null;
    }
}

function rememberPreferredRoom() {
    const preference = { version: 1, room: roomField.value };
    try {
        localStorage.setItem(preferredRoomKey, JSON.stringify(preference));
    } catch {
        // Booking form validation remains available without browser storage.
    }
}

function updateDateValidity(checkin, checkout) {
    checkout.min = checkin.value;
    const invalid = checkin.value && checkout.value && checkout.value <= checkin.value;
    checkout.setCustomValidity(invalid ? 'Выезд должен быть позже заезда.' : '');
}

function updateInputValidity(field) {
    if (field.type === 'tel') {
        const digits = field.value.replace(/\D/g, '');
        const tooFewDigits = digits.length < 7;
        const tooManyDigits = digits.length > 15;
        const invalid = field.value && (tooFewDigits || tooManyDigits ||
            !/^\+?[\d\s().-]+$/.test(field.value));
        field.setCustomValidity(invalid ? 'Укажите телефон: от 7 до 15 цифр.' : '');
    }
}

function fieldMessage(field) {
    if (field.validity.valueMissing) {
        return field.type === 'date' ? 'Выберите дату.' : 'Заполните это поле.';
    }
    if (field.validity.typeMismatch && field.type === 'email') {
        return 'Введите адрес в формате name@example.com.';
    }
    return field.validationMessage;
}

document.querySelectorAll('[data-open-booking]').forEach((button) => {
    button.addEventListener('click', () => {
        const room = button.dataset.room || readPreferredRoom();
        if (isRoomOption(room)) roomField.value = room;
        ['checkin', 'checkout'].forEach((name) => {
            const value = search.get(name);
            if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
                bookingForm.elements[name].value = value;
            }
        });
        updateDateValidity(bookingForm.elements.checkin, bookingForm.elements.checkout);
        bookingStatus.hidden = true;
        bookingDialog.showModal();
        document.body.classList.add('modal-open');
    });
});

document.querySelector('[data-close-booking]').addEventListener('click', () => {
    bookingDialog.close();
});

bookingDialog.addEventListener('click', (event) => {
    const rect = bookingDialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom;
    if (event.target === bookingDialog && outside) bookingDialog.close();
});

bookingDialog.addEventListener('close', () => {
    document.body.classList.remove('modal-open');
});

document.querySelectorAll('form').forEach((form, formIndex) => {
    const checkin = form.elements.checkin;
    const checkout = form.elements.checkout;
    const errors = new Map();

    function showFieldError(field) {
        const error = errors.get(field);
        error.textContent = fieldMessage(field);
        error.hidden = field.validity.valid;
        if (error.hidden) field.removeAttribute('aria-invalid');
        else field.setAttribute('aria-invalid', 'true');
    }

    function updateField(field) {
        updateInputValidity(field);
        if (checkin && checkout && field.type === 'date') {
            updateDateValidity(checkin, checkout);
            if (checkout !== field && checkout.hasAttribute('aria-invalid')) {
                showFieldError(checkout);
            }
        }
    }

    form.querySelectorAll('.field :is(input, select, textarea)').forEach((field, fieldIndex) => {
        const error = document.createElement('small');
        error.id = `form-${formIndex}-error-${fieldIndex}`;
        error.className = 'field-error';
        error.hidden = true;
        field.after(error);
        const label = field.closest('.field').querySelector('span');
        label.id ||= `form-${formIndex}-label-${fieldIndex}`;
        field.setAttribute('aria-labelledby', label.id);
        const description = field.getAttribute('aria-describedby');
        field.setAttribute('aria-describedby', description ? `${description} ${error.id}` : error.id);
        errors.set(field, error);

        field.addEventListener('input', () => {
            updateField(field);
            if (field.hasAttribute('aria-invalid')) showFieldError(field);
        });
        field.addEventListener('blur', () => {
            updateField(field);
            if (field.value || field.hasAttribute('aria-invalid')) showFieldError(field);
        });
        field.addEventListener('invalid', () => showFieldError(field));
    });

    form.addEventListener('reset', () => {
        for (const [field, error] of errors) {
            field.removeAttribute('aria-invalid');
            field.setCustomValidity('');
            error.textContent = '';
            error.hidden = true;
        }
    });
    form.addEventListener('submit', (event) => {
        for (const field of errors.keys()) updateInputValidity(field);
        if (checkin && checkout) updateDateValidity(checkin, checkout);
        if (form.checkValidity()) return;
        event.preventDefault();
        form.querySelector('.field :invalid')?.focus();
    });
    form.noValidate = true;
});

bookingForm.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    rememberPreferredRoom();
    bookingStatus.textContent = 'Данные проверены. Это учебная форма, бронирование не создаётся.';
    bookingStatus.hidden = false;
    bookingForm.reset();
    updateDateValidity(bookingForm.elements.checkin, bookingForm.elements.checkout);
    bookingDialog.close();
});

const contactForm = document.querySelector('.contact-form');
if (contactForm) {
    contactForm.addEventListener('submit', (event) => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        const status = contactForm.querySelector('[role="status"]');
        status.textContent = 'Данные проверены. Отправка сообщения в учебном макете не выполняется.';
        status.hidden = false;
        contactForm.reset();
    });
}

const summary = document.querySelector('.search-summary');
const checkin = search.get('checkin');
const checkout = search.get('checkout');
if (summary && /^\d{4}-\d{2}-\d{2}$/.test(checkin || '') && /^\d{4}-\d{2}-\d{2}$/.test(checkout || '')) {
    const from = checkin.split('-').reverse().join('.');
    const to = checkout.split('-').reverse().join('.');
    summary.textContent = `Выбранные даты: ${from} — ${to}.`;
    summary.hidden = false;
}
