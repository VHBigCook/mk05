(() => {
  const byId = id => document.getElementById(id);
  const gallery = byId('gallery');
  const links = [...document.querySelectorAll('.shot')];
  const photo = byId('photo');
  const img = photo.querySelector('img');
  let current = 0;
  function zoom(on) {
    photo.classList.toggle('big', on);
    byId('zoom').textContent = on ? 'Вписать' : 'Увеличить';
    if (on) {
      photo.scrollLeft = (photo.scrollWidth - photo.clientWidth) / 2;
      photo.scrollTop = (photo.scrollHeight - photo.clientHeight) / 2;
    }
  }
  function show(i) {
    current = (i + links.length) % links.length;
    const link = links[current];
    zoom(false);
    img.src = link.href;
    img.alt = link.querySelector('img').alt;
    byId('caption').textContent = link.nextElementSibling.querySelector('strong').textContent;
    byId('counter').textContent = (current + 1) + ' / ' + links.length;
    if (!gallery.open) gallery.showModal();
  }
  links.forEach((link,i) => link.addEventListener('click', e => {
    e.preventDefault();
    show(i);
  }));
  byId('dismiss').onclick = () => gallery.close();
  byId('zoom').onclick = img.onclick = () => zoom(!photo.classList.contains('big'));
  byId('prev').onclick = () => show(current - 1);
  byId('next').onclick = () => show(current + 1);
  gallery.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });
  let start;
  photo.addEventListener('touchstart', e => {start = e.touches[0]}, {passive:true});
  photo.addEventListener('touchend', e => {
    if (!start || photo.classList.contains('big')) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    if (Math.abs(dx) > Math.max(55,Math.abs(e.changedTouches[0].clientY - start.clientY))) {
      show(current + (dx < 0 ? 1 : -1));
    }
    start = null;
  });
  let force = false, layers = false;
  function draw() {
    const parallel = force === layers;
    byId('force').textContent = 'Нагрузка ' + (force ? '↕' : '↔');
    byId('layers').textContent = 'Слои ' + (layers ? '↕' : '↔');
    document.querySelectorAll('.layer-lab .force').forEach(el =>
      el.setAttribute('transform', force ? 'rotate(90)' : 'rotate(0)'));
    document.querySelectorAll('.layer-lab .layers').forEach((el,i) => {
      const vertical = i ? !layers : layers;
      el.setAttribute('transform', vertical ? 'rotate(90)' : 'rotate(0)');
      document.querySelectorAll('.layer-labels span')[i].textContent =
        vertical === force ? 'Вдоль слоёв' : 'Поперёк слоёв';
    });
    byId('layer-result').textContent = (parallel ? 'Слева' : 'Справа') +
      ' растяжение воспринимают непрерывные нити в слое. ' + (parallel ? 'Справа' : 'Слева') +
      ' оно раскрывает границы между слоями, повышая риск расслоения.';
  }
  byId('force').onclick = () => {force = !force; draw()};
  byId('layers').onclick = () => {layers = !layers; draw()};
  draw();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        entries[0].target.classList.add('visible');
        observer.disconnect();
      }
    });
    observer.observe(document.querySelector('.metrics'));
  }
})();
