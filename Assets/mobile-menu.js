(() => {
  const links = document.getElementById('section-links');
  const mobile = window.matchMedia('(max-width: 820px)');
  const contact = document.querySelector('.tags a[href="#contatti"]');
  const controls = contact?.parentElement;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'menu-toggle';
  toggle.setAttribute('aria-label', 'Menu');
  toggle.setAttribute('aria-controls', links.id);
  toggle.setAttribute('aria-expanded', 'false');
  links.before(toggle);

  function closeMenu() {
    toggle.setAttribute('aria-expanded', 'false');
  }

  function updateLayout() {
    closeMenu();
    links.parentElement.classList.toggle('compact-nav', mobile.matches);
    // On the homepage the contact link normally sits next to the theme switch.
    if (contact) (mobile.matches ? links : controls).append(contact);
  }

  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) closeMenu();
  });
  document.addEventListener('focusin', event => {
    if (event.target !== toggle && !links.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      toggle.focus();
    }
  });
  mobile.addEventListener('change', updateLayout);
  window.addEventListener('pageshow', closeMenu);
  updateLayout();
})();
