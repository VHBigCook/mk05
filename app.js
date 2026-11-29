(() => {
  "use strict";
  const parts = {
    camera: {
      index:"01 / КАМЕРА", title:"Камера препаратов",
      text:"Съёмная перфорированная корзина оставляет проход для воздуха. Основная зона загрузки отделена от холодного блока защитной решёткой.",
      specs:["230 × 161 × 135 мм","40 мм PIR/PUR"],
    },
    battery: {
      index:"02 / ПИТАНИЕ",title:"Аккумуляторы",
      text:"Два Canbat CLI20-12 установлены зеркально у основания и соединены параллельно. Каждый модуль имеет свою BMS и предохранитель у положительной клеммы.",
      specs:["12,8 В · 40 А·ч","512 Вт·ч","2 × 2,49 кг"],
    },
    thermal: {
      index:"03 / ТЕПЛООТВОД",title:"Узел охлаждения",
      text:"TEC1-12706 передаёт тепло из камеры на задний радиатор. Боковые воздухозаборы подают наружный воздух, а вентилятор выводит его назад. Внутри конденсат собирается в съёмный поддон.",
      specs:["TEC 40 × 40 мм","77 мм под горячий узел"],
    },
    control: {
      index:"04 / УПРАВЛЕНИЕ",title:"Электроника",
      text:"В левой передней секции стоят преобразователи Mean Well. Справа размещены ESP32, XL4015 и два силовых ключа DFR0457. Три датчика измеряют температуру камеры и сторон Пельтье.",
      specs:["ESP32-DevKitC-32E","3 × DS18B20","5 В / 12 В"],
    },
  };
  const sheets = {
    1: {
      title:"АКБ и выбор источника",
      text:"Две батареи объединены параллельно. Переключатель SA1 выбирает работу от АКБ, внешнего БП или зарядку с отключённой нагрузкой.",
      facts:[["АКБ","12,8 В · 40 А·ч"],["Вход БП","15 В DC · ≥8 А"],["Заряд","14,2 В CC/CV · до 5 А"]],
    },
    2: {
      title:"Силовые цепи и охлаждение",
      text:"Три преобразователя питают Пельтье, вентиляторы и логику. Ключи DFR0457 коммутируют Пельтье и горячий вентилятор раздельно.",
      facts:[["Пельтье","7–8 В · до 4 А"],["Вентиляторы","12 В DC"],["Контроллер","5 В DC"]],
    },
    3: {
      title:"Управление и сигналы",
      text:"На листе показаны контакты ESP32, измерение напряжения шины и подключения дисплея, датчиков, клавиатуры и концевика крышки.",
      facts:[["Логика","3,3 В"],["Датчики","GPIO27 · 1-Wire"],["Тахосигнал","GPIO36"]],
    },
  };
  const byId=(id)=>document.getElementById(id);
  const pins=new Map();
  const buttons=[...document.querySelectorAll("[data-mode]")];
  const cards=[...document.querySelectorAll(".component[data-part]")];
  const tabs=[...document.querySelectorAll("[data-sheet]")];
  const selection=byId("viewer-selection");
  const physics=byId("viewer-physics");
  let activePart="camera", viewer=null;
  let activeMode="cut", modeRequest=0;

  function selectPart(id) {
    const part=parts[id];
    if (!part) return;
    if (activeMode==="closed" || !physics.hidden) setMode("cut");
    activePart=id;
    viewer?.select(id);
    for(const button of [...cards,...pins.values()]) {
      button.setAttribute("aria-pressed",String(button.dataset.part===id));
    }
    byId("part-index").textContent=part.index;
    byId("part-title").textContent=part.title;
    byId("part-text").textContent=part.text;
    byId("part-specs").replaceChildren(...part.specs.map(value=>{
      const element=document.createElement("span");element.textContent=value;return element;
    }));
    const tag=document.createElement("span");
    tag.textContent=part.index.slice(0,2);
    selection.replaceChildren(tag,document.createTextNode(part.title));
    selection.hidden=!viewer;
  }

  function onProject(positions,width,height,mode) {
    for(const {id,x,y} of positions){
      const pin=pins.get(id);
      if(!pin) continue;
      pin.hidden=mode==="closed" || x<12 || x>width-12 || y<12 || y>height-12;
      pin.style.left=x+"px";
      pin.style.top=y+"px";
    }
  }

  async function setMode(mode) {
    if(!viewer) return;
    const request=++modeRequest;
    const isPhysics=mode==="airflow" || mode==="heat";
    let field;
    if(isPhysics) {
      physics.hidden=false;
      physics.dataset.layer="";
      byId("viewer-physics-title").textContent="Загрузка расчёта…";
      try {
        field=await ContainerPhysics.load(mode);
      } catch(error) {
        if(request===modeRequest) byId("viewer-physics-title").textContent=error.message;
        return;
      }
      if(request!==modeRequest) return;
      for(const pin of pins.values()) pin.hidden=true;
    }
    activeMode=mode;
    for(const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.mode===mode));
    selection.hidden=mode==="closed" || isPhysics || !selection.childElementCount;
    physics.hidden=!isPhysics;
    physics.dataset.layer=isPhysics?mode:"";
    byId("viewer-physics-title").textContent=mode==="heat"?"Расчётное поле и пути тепла":"Расчётная траектория холодного контура";
    viewer.setMode(mode,field);
  }

  for (const label of ContainerGeometry.labels) {
    const button=document.createElement("button");
    button.type="button";
    button.className="pin";
    button.dataset.part=label.id;
    button.textContent=label.number;
    button.title=label.title;
    button.hidden=true;
    button.setAttribute("aria-label",label.title);
    button.setAttribute("aria-pressed",String(label.id===activePart));
    button.addEventListener("click",()=>selectPart(label.id));
    pins.set(label.id,button);
    byId("hotspots").append(button);
  }
  try { viewer=ContainerViewer.init(byId("model-canvas"),onProject); }
  catch(error) { console.error(error); }
  if(!viewer) {
    byId("model-fallback").hidden=false;
    for(const element of document.querySelectorAll(".viewer button, [data-show-mode]")) element.disabled=true;
  } else {
    for(const button of buttons) button.addEventListener("click",()=>setMode(button.dataset.mode));
    for(const button of document.querySelectorAll("[data-show-mode]")) {
      button.addEventListener("click",()=>{
        setMode(button.dataset.showMode);
        byId("viewer").scrollIntoView({block:"center"});
        byId("model-canvas").focus({preventScroll:true});
      });
    }
    for(const button of document.querySelectorAll("[data-zoom]")) {
      button.addEventListener("click",()=>viewer.changeZoom(Number(button.dataset.zoom)));
    }
    byId("reset-view").addEventListener("click",()=>viewer.reset());
  }
  for(const card of cards) card.addEventListener("click",()=>selectPart(card.dataset.part));

  function selectSheet(number) {
    const sheet=sheets[number];
    for(const tab of tabs) {
      const active=tab.dataset.sheet===String(number);
      tab.setAttribute("aria-selected",String(active));
      tab.tabIndex=active?0:-1;
    }
    byId("active-sheet").setAttribute("aria-labelledby","tab-"+number);
    byId("sheet-preview").src="assets/electrical-"+number+".png";
    byId("sheet-preview").alt="Лист "+number+". "+sheet.title;
    byId("sheet-link").href="assets/electrical.pdf#page="+number;
    byId("sheet-link").setAttribute("aria-label","Открыть лист "+number+" электрической схемы в PDF");
    byId("sheet-title").textContent=sheet.title;
    byId("sheet-no").textContent="ЛИСТ 0"+number+" / 03";
    byId("sheet-text").textContent=sheet.text;
    byId("sheet-facts").replaceChildren(...sheet.facts.map(([name,value])=>{
      const row=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=name;
      dd.textContent=value;
      row.append(dt,dd);
      return row;
    }));
  }
  tabs.forEach((tab,index)=>{
    tab.addEventListener("click",()=>selectSheet(tab.dataset.sheet));
    tab.addEventListener("keydown",event=>{
      if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
      event.preventDefault();
      let next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(event.key==="ArrowLeft"?-1:1)+tabs.length)%tabs.length;
      selectSheet(tabs[next].dataset.sheet);
      tabs[next].focus();
    });
  });
})();
