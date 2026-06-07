/**
 * Profile.js — User Profile View & Account Actions
 */
import * as api from '../api.js';
import { showToast } from './components.js';

export async function renderProfile() {
  const container = document.getElementById('main-content');
  if (!container) return;

  // Render loading skeleton
  container.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 24px; max-width: 1000px; margin: 0 auto;">
      <div>
        <h1>User Profile</h1>
        <p class="subtitle">Manage your account credentials and view tenant statistics.</p>
      </div>
      <div class="glass-card" style="display: flex; align-items: center; justify-content: center; min-height: 250px;">
        <div class="typing-indicator">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    </div>
  `;

  try {
    const stats = await api.getUserStats();
    container.innerHTML = getProfileHtml(stats);
    attachEvents();
  } catch (err) {
    container.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 24px; max-width: 1000px; margin: 0 auto;">
        <div>
          <h1>User Profile</h1>
          <p class="subtitle">Manage your account credentials and view tenant statistics.</p>
        </div>
        <div class="glass-card" style="border-left: 4px solid var(--error); padding: 30px;">
          <h3 style="color: var(--error); margin-bottom: 12px; font-size: 1.25rem;">Failed to load profile details</h3>
          <p style="color: var(--text-secondary); margin-bottom: 20px;">${err.message || 'Server error. Please try logging in again.'}</p>
          <button class="btn btn-primary" onclick="window.location.reload()">Retry</button>
        </div>
      </div>
    `;
  }
}

function getProfileHtml(stats) {
  const initials = stats.username.slice(0, 2).toUpperCase();
  return `
    <div style="display: flex; flex-direction: column; gap: 24px; max-width: 1000px; margin: 0 auto;">
      <div>
        <h1>User Profile</h1>
        <p class="subtitle">Manage your account credentials and view tenant statistics.</p>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1.2fr; gap: 32px; align-items: start;">
        <!-- Left Column: Identity & Statistics -->
        <div style="display: flex; flex-direction: column; gap: 24px;">
          <!-- Profile Badge Card -->
          <div class="glass-card" style="display: flex; align-items: center; gap: 20px; padding: 28px;">
            <div style="width: 64px; height: 64px; background-color: var(--olive-primary); color: var(--white); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; font-weight: 700; font-family: var(--font-heading); box-shadow: var(--shadow-sm);">
              ${initials}
            </div>
            <div style="display: flex; flex-direction: column; overflow: hidden;">
              <h2 style="font-size: 1.45rem; text-transform: capitalize; margin-bottom: 2px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${stats.username}</h2>
              <span class="badge badge-xlsx" style="align-self: flex-start; margin-bottom: 4px; padding: 3px 8px; font-weight: 600;">Active Tenant</span>
              <p style="font-size: 0.8rem; color: var(--text-muted);">Session token securely signed</p>
            </div>
          </div>

          <!-- Account Statistics Card -->
          <div class="glass-card" style="padding: 28px;">
            <h3 style="margin-bottom: 18px; border-bottom: 1px solid var(--border-color); padding-bottom: 10px; font-size: 1.15rem; color: var(--olive-dark);">Tenant Statistics</h3>
            
            <div style="display: flex; flex-direction: column; gap: 16px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-secondary); font-size: 0.9rem;">Documents Indexed:</span>
                <span style="font-weight: 700; font-family: var(--font-heading); font-size: 1.1rem; color: var(--olive-dark);">${stats.num_documents}</span>
              </div>
              
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-secondary); font-size: 0.9rem;">Total Database Chunks:</span>
                <span style="font-weight: 700; font-family: var(--font-heading); font-size: 1.1rem; color: var(--olive-dark);">${stats.num_chunks}</span>
              </div>
              
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-secondary); font-size: 0.9rem;">LLM Provider:</span>
                <span class="badge badge-txt" style="text-transform: capitalize; font-weight: 600;">${stats.llm_provider}</span>
              </div>
              
              <div style="display: flex; justify-content: space-between; align-items: center; overflow: hidden; gap: 10px;">
                <span style="color: var(--text-secondary); font-size: 0.9rem; flex-shrink: 0;">LLM Model:</span>
                <code style="font-family: var(--font-mono); font-size: 0.75rem; background: var(--bg-secondary); padding: 3px 8px; border-radius: var(--radius-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${stats.llm_model}</code>
              </div>
              
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="color: var(--text-secondary); font-size: 0.9rem;">Embedding Provider:</span>
                <span class="badge badge-pdf" style="text-transform: capitalize; font-weight: 600;">${stats.embedding_provider}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column: Change Password Card -->
        <div class="glass-card" style="padding: 28px;">
          <h3 style="margin-bottom: 8px; font-size: 1.15rem; color: var(--olive-dark);">Change Password</h3>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 24px;">Ensure your account remains secure by updating your credentials.</p>
          
          <form id="change-password-form" style="display: flex; flex-direction: column; gap: 18px;">
            <div class="form-group">
              <label for="old-password" class="form-label">Current Password</label>
              <input type="password" id="old-password" class="form-input" placeholder="Enter current password" required autocomplete="current-password">
            </div>

            <div class="form-group">
              <label for="new-password" class="form-label">New Password</label>
              <input type="password" id="new-password" class="form-input" placeholder="Enter new password (min 4 chars)" required minlength="4" autocomplete="new-password">
            </div>

            <div class="form-group">
              <label for="confirm-password" class="form-label">Confirm New Password</label>
              <input type="password" id="confirm-password" class="form-input" placeholder="Confirm new password" required minlength="4" autocomplete="new-password">
            </div>

            <button type="submit" class="btn btn-primary" id="btn-submit-password" style="padding: 12px 24px; align-self: flex-start; margin-top: 6px;">
              Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  `;
}

function attachEvents() {
  const form = document.getElementById('change-password-form');
  if (!form) return;

  form.onsubmit = async (e) => {
    e.preventDefault();
    const oldPassword = document.getElementById('old-password').value;
    const newPassword = document.getElementById('new-password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    if (newPassword !== confirmPassword) {
      showToast('Validation Error', 'error', 'New passwords do not match.');
      return;
    }

    if (oldPassword === newPassword) {
      showToast('Validation Error', 'error', 'New password must be different from current password.');
      return;
    }

    const submitBtn = document.getElementById('btn-submit-password');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Updating...';

    try {
      await api.changePassword(oldPassword, newPassword);
      showToast('Success!', 'success', 'Your password has been updated.');
      form.reset();
    } catch (err) {
      showToast('Failed to Update', 'error', err.message || 'Incorrect old password.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Update Password';
    }
  };
}
