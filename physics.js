(() => {
  "use strict";

  const cache = new Map();
  const fields = {airflow:"assets/flow-results.json", heat:"assets/thermal-v2-plane.json"};
  const palette = [
    [3,[.14,.33,.77]], [7,[.10,.63,.83]], [13,[.20,.73,.57]],
    [19,[.93,.76,.36]], [25,[.87,.34,.19]],
  ];
  const supply = [.31,.88,1], returnAir = [.44,.85,.73], heatIn = [1,.69,.36];

  function load(mode) {
    const path = fields[mode];
    if (!path) return Promise.resolve(null);
    if (!cache.has(path)) cache.set(path, fetch(path).then(response=>{
      if (!response.ok) throw new Error("Не удалось открыть данные расчёта");
      return response.json();
    }).then(field=>{
      if (mode==="airflow" && !field.viewer_path_yz_mm?.length) throw new Error("Расчётная траектория отсутствует");
      if (mode==="heat" && !field.temperature_C?.length) throw new Error("Температурное поле отсутствует");
      return field;
    }).catch(error=>{
      cache.delete(path);
      throw error;
    }));
    return cache.get(path);
  }

  function temperatureColor(value) {
    if (value <= palette[0][0]) return palette[0][1];
    for (let i=1;i<palette.length;i++) {
      const [high, upper]=palette[i];
      if (value>high) continue;
      const [low, lower]=palette[i-1];
      const fraction=(value-low)/(high-low);
      return lower.map((channel,j)=>channel+(upper[j]-channel)*fraction);
    }
    return palette.at(-1)[1];
  }

  function segment(surface,x,start,end,paint,width,tip) {
    const [y1,z1]=start,[y2,z2]=end;
    const dy=y2-y1,dz=z2-z1,length=Math.hypot(dy,dz);
    if (length<.05) return;
    const uy=dy/length,uz=dz/length;
    const p=(y,z,offset)=>[x,y-uz*offset,z+uy*offset];
    surface([p(y1,z1,-width),p(y2,z2,-width),p(y2,z2,width),p(y1,z1,width)],[1,0,0],paint,"physics");
    if (tip) {
      const back=Math.min(10,length*.72);
      surface([p(y2,z2,0),p(y2-uy*back,z2-uz*back,-width*3.2),p(y2-uy*back,z2-uz*back,width*3.2)],
        [1,0,0],paint,"physics");
    }
  }

  function draw(mode, field, {box,surface,cylinder}) {
    const heat=mode==="heat";
    const edge=heat?(field?.x_mm ?? 247.5):247.5;
    const cx=edge+.55;
    const spans = [
      [85.5,409.5,0,315,8,258,"shell"],
      [88.5,406.5,3,312,11,255,"foam"],
      [128.5,366.5,43,272,51,215,"liner"],
      [130.5,364.5,45,270,53,213],
    ];
    for(let i=0;i<spans.length-1;i++) {
      const [x0,,y0,y1,z0,z1,material]=spans[i];
      const [x2,,y2,y3,z2,z3]=spans[i+1];
      box([x0,y0,z0],[edge,y2,z1],material);
      box([x0,y3,z0],[edge,y1,z1],material);
      box([x0,y2,z0],[edge,y3,z2],material);
      box([x0,y2,z3],[edge,y3,z1],material);
      box([x0,y2,z2],[x2,y3,z3],material);
    }
    box([0,0,8],[edge,395,25],"graphite", "shell",0,3);
    box([5.75,126,25],[82.75,308,176],"graphite","battery",0,4);
    box([8,12,25],[81,111,175],"dark","shell",0,4);
    box([18,27,89],[68,95,100],"board","control",0,2);
    box([132.5,48,65],[edge-1,210,68],"liner");
    box([132.5,210,68],[edge-1,214,194],"blue");
    box([192.5,238,79],[edge,268,162],"metal","thermal",0,2);
    for(let xx=193;xx<edge-2;xx+=8) box([xx,216,78],[xx+2.1,240,163],"fins");
    box([192.5,212,198],[edge,259,203],"blue");
    box([192.5,212,65],[edge,257,69],"blue");
    box([227.5,312,87],[edge,319,127],"light","thermal");
    box([175.5,319,52],[edge,329,162],"copper","thermal");
    for(let xx=177;xx<edge-2;xx+=8) box([xx,329,55],[xx+2.5,371,160],"fins");
    box([174,318,45],[edge,395,51],"graphite");
    box([174,318,162],[edge,395,185],"graphite");
    box([191,372,51],[edge,393,162],"graphite","thermal");
    cylinder([217,386,107],21,5,1,"steel","thermal");
    box([205,323,218],[edge,324,224],"metal","shell",0,1);

    if (!heat) {
      for (const [y0,z0,y1,z1] of field.parcel_boxes_yz_mm) {
        box([143,y0,z0],[edge-5,y1,z1],[.60,.72,.71],"camera",0,3);
        box([143,y0,z1-10],[edge-5,y1,z1-5],[.28,.54,.57],"camera",0,1);
      }
      const route = field.viewer_path_yz_mm;
      let arrowDistance=0;
      for(let i=1;i<route.length;i++) {
        const [start,end]=[route[i-1],route[i]];
        const paint=(start[1]+end[1])/2>140?supply:returnAir;
        segment(surface,cx,start,end,paint,1.20,false);
        arrowDistance+=Math.hypot(end[0]-start[0],end[1]-start[1]);
        if (arrowDistance>=24) {
          const tail=route[Math.max(0,i-5)];
          segment(surface,cx+.1,tail,end,paint,1.15,true);
          arrowDistance=0;
        }
      }
      return;
    }

    const {y_edges_mm:ys,z_edges_mm:zs,temperature_C:values,material:materials}=field;
    for(let y=0;y<ys.length-1;y++) for(let z=0;z<zs.length-1;z++) {
      const t=values[y][z];
      if (!materials[y][z] || !Number.isFinite(t)) continue;
      surface([[cx,ys[y],zs[z]],[cx,ys[y+1],zs[z]],[cx,ys[y+1],zs[z+1]],[cx,ys[y],zs[z+1]]],
        [1,0,0],temperatureColor(t),"physics");
    }
    for (const y of [83,157,230]) {
      segment(surface,cx+1.2,[y,266],[y,209],heatIn,1.2,true);
      segment(surface,cx+1.2,[y,5],[y,57],heatIn,1.2,true);
    }
    for (const z of [95,160]) {
      segment(surface,cx+1.2,[-10,z],[48,z],heatIn,1.2,true);
      if (z>130) segment(surface,cx+1.2,[325,z],[264,z],heatIn,1.2,true);
    }
    for (const [start,end] of [[[250,111],[315,111]],[[321,111],[382,111]]]) {
      segment(surface,cx+2.6,start,end,[.98,.51,.43],1.2,true);
    }
  }

  window.ContainerPhysics={load,draw};
})();
