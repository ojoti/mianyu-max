(function () {
  var stack = document.getElementById('why-stack');
  if (!stack) return;
  var section = stack.closest('.why-section');
  var cards = [].slice.call(stack.querySelectorAll('.why-stack-card'));

  function activate(card) {
    var others = cards.filter(function (c) { return c !== card; });
    var plan = [[card, 0]].concat(others.map(function (c, i) { return [c, i + 1]; }));
    plan.forEach(function (pair, idx) {
      pair[0].style.setProperty('--stack-slot', pair[1]);
      pair[0].style.setProperty('--stack-z', idx ? cards.length - idx : cards.length);
      pair[0].classList.toggle('active', pair[0] === card);
    });
  }
  cards.forEach(function (card) {
    card.addEventListener('click', function () { if (!card.classList.contains('active')) activate(card); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(card); } });
    card.addEventListener('mousemove', function (e) {
      var r = card.getBoundingClientRect();
      var x = ((e.clientX - r.left) / r.width) * 100;
      var y = ((e.clientY - r.top) / r.height) * 100;
      card.style.setProperty('--card-glow-x', x + '%');
      card.style.setProperty('--card-glow-y', y + '%');
      card.style.setProperty('--tilt-x', ((50 - y) / 26) + 'deg');
      card.style.setProperty('--tilt-y', ((x - 50) / 30) + 'deg');
    });
    card.addEventListener('mouseleave', function () {
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
    });
  });
  var wrap = section.querySelector('.particle-field');
  var canvas = wrap ? wrap.querySelector('canvas') : null;
  if (canvas && canvas.getContext && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var dots = [];
    function resize() { canvas.width = canvas.offsetWidth || canvas.parentElement.offsetWidth; canvas.height = canvas.offsetHeight || canvas.parentElement.offsetHeight; }
    resize();
    window.addEventListener('resize', resize);
    for (var i = 0; i < 70; i++) {
      dots.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.6, vx: (Math.random() - 0.5) * 0.00035, vy: (Math.random() - 0.5) * 0.00035, a: 0.12 + Math.random() * 0.3 });
    }
    var frame;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var j = 0; j < dots.length; j++) {
        var d = dots[j];
        d.x += d.vx; d.y += d.vy;
        if (d.x < 0 || d.x > 1) d.vx *= -1;
        if (d.y < 0 || d.y > 1) d.vy *= -1;
        ctx.beginPath();
        ctx.arc(d.x * canvas.width, d.y * canvas.height, d.r, 0, 6.283);
        ctx.fillStyle = 'rgba(120,180,255,' + d.a + ')';
        ctx.fill();
      }
      frame = requestAnimationFrame(tick);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        cancelAnimationFrame(frame);
        if (entries[0].isIntersecting) tick();
      }).observe(canvas);
    } else {
      tick();
    }
    wrap.classList.add('is-ready');
  }
})();
