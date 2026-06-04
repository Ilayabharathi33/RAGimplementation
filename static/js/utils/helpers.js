/**
 * Helpers.js — General utilities for RAGbot client.
 */

/**
 * Format bytes to readable string (KB, MB).
 * @param {number} bytes 
 * @returns {string}
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  if (!bytes) return 'N/A';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Formats unix timestamp into a readable date string.
 * @param {number} timestamp 
 * @returns {string}
 */
export function formatTimestamp(timestamp) {
  if (!timestamp) return 'N/A';
  const date = new Date(timestamp * 1000);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

/**
 * Shorthand helper to create DOM elements with attributes and HTML content.
 * @param {string} tag 
 * @param {string} [className] 
 * @param {string} [innerHTML] 
 * @returns {HTMLElement}
 */
export function createElement(tag, className, innerHTML) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (innerHTML !== undefined) el.innerHTML = innerHTML;
  return el;
}

/**
 * Truncate a text string to a max character limit.
 * @param {string} text 
 * @param {number} maxLen 
 * @returns {string}
 */
export function truncateText(text, maxLen) {
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).trimEnd() + '…';
}
