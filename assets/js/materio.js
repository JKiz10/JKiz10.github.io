/* Jennifer's enquiry form is a Materio placement, the same questions her HoneyBook form
   asked. Materio serves the form inside an iframe and posts its height back out as the
   visitor fills it in, so this file does two things: size the frame to its contents, and
   tell the fallback underneath whether the form ever actually arrived.

   This file exists instead of an inline <script> so the Content-Security-Policy can stay
   on 'self' plus named hosts, with no 'unsafe-inline'. Materio hands out the same logic
   inline in its own snippet; this is that logic, externalised and origin-checked.

   Materio's snippet accepts a message from any origin and only checks the org id. This one
   also checks the sender, and replies to Materio's origin rather than '*', because the org
   id travels in the page source and is not a secret.

   The form is someone else's code on someone else's server. Until it says it is ready, the
   visitor keeps a real way to reach the studio, and if it never says so that way stays put.
   Nothing here ever reports success it has not seen. */
(function () {
  var mount = document.querySelector('[data-materio]');
  if (!mount) return;

  var orgId = mount.getAttribute('data-materio');
  var frame = mount.querySelector('iframe');
  var fallback = document.querySelector('[data-materio-fallback]');
  if (!orgId || !frame) return;

  var ORIGIN = 'https://app.materio.co';
  var settled = false;

  function settle(loaded) {
    if (settled) return;
    settled = true;
    mount.removeAttribute('data-loading');
    if (!fallback) return;
    if (loaded) fallback.hidden = true;                   // the form is here, the fallback steps aside
    else fallback.setAttribute('data-only-way', 'true');  // it is not coming, so say so plainly
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN) return;
    if (!e.data || e.data.orgId !== orgId) return;

    if (e.data.type === 'materio:form-height') {
      // A height means it has rendered something, which is the only proof worth acting on.
      if (e.data.height) frame.style.height = e.data.height + 'px';
      settle(true);
    } else if (e.data.type === 'materio:form-ready') {
      settle(true);
      if (frame.contentWindow) {
        frame.contentWindow.postMessage(
          { type: 'materio:page-url', orgId: orgId, href: location.href }, ORIGIN);
      }
    }
  });

  mount.setAttribute('data-loading', 'true');
  // If the frame never speaks, the panel would sit blank. Hand the visitor the email instead.
  setTimeout(function () { settle(false); }, 9000);
})();
