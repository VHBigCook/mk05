(() => {
  "use strict";

  const views={
    upper:"Подача под крышкой и возврат под корзиной",
    lower:"Нижняя подача с обратным потоком под крышкой",
    short:"Подача и возврат рядом у задней стенки",
  };
  const captions={
    upper:"Струя идёт вперёд по верхнему зазору. Воздух проходит вокруг упаковок и возвращается снизу.",
    lower:"При развороте контура поток охватывает зону загрузки, струя входит снизу.",
    short:"Часть воздуха возвращается в задний отсек, почти не доходя до передней зоны загрузки.",
  };
  const buttons=[...document.querySelectorAll("[data-flow-case]")];
  const figure=document.getElementById("flow-image");
  const link=document.getElementById("flow-image-link");
  const caption=document.getElementById("flow-caption");

  function show(id) {
    figure.src="assets/flow-"+id+".png";
    figure.alt=views[id];
    link.href=figure.src;
    caption.textContent=captions[id];
    for(const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.flowCase===id));
  }
  for(const button of buttons) button.addEventListener("click",()=>show(button.dataset.flowCase));
})();
