/**
 * Components.js — Interactive overlays (toasts & modals)
 */
import { icons } from '../utils/icons.js';
import { createElement } from '../utils/helpers.js';

/**
 * Shows a slide-in Toast Notification.
 * @param {string} title 
 * @param {'success'|'error'|'warning'} [type='success'] 
 * @param {string} [desc=''] 
 */
export function showToast(title, type = 'success', desc = '') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = createElement('div', `toast toast-${type}`);
  
  let icon = icons.info;
  if (type === 'success') icon = icons.check;
  if (type === 'error') icon = icons.warning;
  if (type === 'warning') icon = icons.warning;

  toast.innerHTML = `
    <div class="toast-icon">${icon}</div>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      ${desc ? `<div class="toast-desc">${desc}</div>` : ''}
    </div>
  `;

  container.appendChild(toast);

  // Auto-remove after 4 seconds
  setTimeout(() => {
    toast.style.animation = 'toast-in 300ms ease-out reverse';
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, 4000);
}

/**
 * Opens the app modal overlay.
 * @param {string} title 
 * @param {string} bodyHtml 
 */
export function showModal(title, bodyHtml) {
  const container = document.getElementById('modal-container');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  
  if (!container || !titleEl || !bodyEl) return;

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  
  container.classList.remove('hidden');
  
  const closeBtn = document.getElementById('btn-close-modal');
  if (closeBtn) {
    closeBtn.onclick = hideModal;
  }
  
  // Close on outer click
  container.onclick = (e) => {
    if (e.target === container) {
      hideModal();
    }
  };
}

/**
 * Closes the app modal overlay.
 */
export function hideModal() {
  const container = document.getElementById('modal-container');
  if (container) {
    container.classList.add('hidden');
  }
}
