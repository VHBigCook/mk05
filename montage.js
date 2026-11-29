(() => {
  "use strict";
  const sheets = {
    0: {width:1840, height:1690, title:"Общий вид электромонтажа МК‑05 со всеми узлами", caption:"Питание, охлаждение и управление на одном листе. Увеличьте схему, чтобы рассмотреть контакты."},
    1: {height:744, title:"Аккумуляторы, внешний БП, зарядка и переключатели", caption:"Два АКБ, внешний БП, зарядный вход и переключатели."},
    2: {height:845, title:"Готовые модули преобразователей, Пельтье и вентиляторов", caption:"Силовые ветви Пельтье, вентиляторов и питания ESP32."},
    3: {height:846, title:"ESP32, датчики DS18B20, дисплей и входы силовых ключей", caption:"Питание и сигналы датчиков, дисплея и силовых ключей."},
    4: {height:955, title:"Клавиатура, зуммер, концевик, выбор источника и делитель напряжения", caption:"Клавиатура, зуммер, концевик крышки и контроль напряжения."},
  };
  const root = document.getElementById("montage");
  const viewport = document.getElementById("montage-viewport");
  const img = document.getElementById("montage-image");
  const fit = document.getElementById("montage-fit");
  const levelButtons = [...root.querySelectorAll("[data-montage-zoom]")];
  const tabs = [...root.querySelectorAll("[data-montage]")];
  const scales = [1, 1.25, 1.5, 2, 2.5];
  let level = 0;

  function refreshZoom() {
    const width = level === 0 ? "100%" : Math.round(Math.max(730, viewport.clientWidth) * scales[level]) + "px";
    viewport.style.setProperty("--montage-width", width);
    viewport.classList.toggle("is-zoomed", level !== 0);
    fit.textContent = level === 0 ? "Вписано" : Math.round(scales[level] * 100) + "%";
    fit.setAttribute("aria-label", level === 0 ? "Лист вписан в окно" : "Вписать лист в окно");
    levelButtons[0].disabled = level === 0;
    levelButtons[1].disabled = level === scales.length - 1;
  }

  function selectSheet(number) {
    const sheet = sheets[number];
    for (const tab of tabs) {
      const selected = tab.dataset.montage === number;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    document.getElementById("montage-sheet").setAttribute("aria-labelledby","montage-tab-" + number);
    document.getElementById("montage-caption").textContent = sheet.caption;
    img.width = sheet.width || 1500;
    img.height = sheet.height;
    img.alt = number === "0" ? sheet.title : "Монтажный лист " + number + ". " + sheet.title;
    img.src = "assets/montage-" + number + ".svg";
    document.getElementById("montage-open").href = img.getAttribute("src");
    viewport.scrollTo(0, 0);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectSheet(tab.dataset.montage));
    tab.addEventListener("keydown", event => {
      const delta = {ArrowLeft:-1,ArrowRight:1}[event.key];
      if (!delta && !["Home","End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length-1 : (index+delta+tabs.length)%tabs.length;
      selectSheet(tabs[next].dataset.montage);
      tabs[next].focus();
    });
  });
  for (const button of levelButtons) {
    button.addEventListener("click", () => {
      level = Math.max(0, Math.min(scales.length-1, level + Number(button.dataset.montageZoom)));
      refreshZoom();
    });
  }
  fit.addEventListener("click", () => { level = 0; refreshZoom(); viewport.scrollTo(0,0); });
  new ResizeObserver(refreshZoom).observe(viewport);
  refreshZoom();
})();
