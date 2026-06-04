/**
 * Router.js — Hash-based SPA Router.
 */

import { setState } from './store.js';

const routes = [];
const routerListeners = new Map();

/**
 * Register a route pattern and its handler.
 * @param {string} pattern - e.g. "/" or "/documents"
 * @param {Function} handler 
 */
export function addRoute(pattern, handler) {
  routes.push({ pattern, handler });
}

/**
 * Navigate to a path.
 * @param {string} path 
 */
export function navigate(path) {
  window.location.hash = '#' + path;
}

/**
 * Parse current path from hash.
 */
export function getCurrentRoute() {
  const hash = window.location.hash.slice(1) || '/';
  return hash;
}

function matchRoute(pattern, path) {
  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = path.split('/').filter(Boolean);

  if (patternParts.length !== pathParts.length) return false;

  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i] !== pathParts[i]) {
      return false;
    }
  }
  return true;
}

function handleRouteChange() {
  const hash = window.location.hash.slice(1) || '/';

  for (const { pattern, handler } of routes) {
    if (matchRoute(pattern, hash)) {
      setState({ currentRoute: hash });
      handler();
      
      // Update sidebar nav highlights
      updateSidebarActiveLink(hash);
      return;
    }
  }

  // Fallback
  navigate('/');
}

function updateSidebarActiveLink(path) {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    const href = item.getAttribute('href');
    if (href === '#' + path || (path === '/' && href === '#/')) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
}

/**
 * Initialize routing.
 */
export function init() {
  window.addEventListener('hashchange', handleRouteChange);
  handleRouteChange(); // Trigger initial routing
}

export default { addRoute, navigate, getCurrentRoute, init };
