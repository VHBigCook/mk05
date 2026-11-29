(() => {
  "use strict";

  const materials = {
    shell: [0.75, 0.80, 0.78], metal: [0.65, 0.74, 0.75], light: [0.89, 0.92, 0.87],
    graphite: [0.18, 0.24, 0.25], dark: [0.082, 0.114, 0.12], fins: [0.49, 0.59, 0.60],
    steel: [0.62, 0.69, 0.69], liner: [0.73, 0.90, 0.86], foam: [0.58, 0.68, 0.56],
    accent: [0.77, 0.92, 0.34], board: [0.16, 0.48, 0.31], solder: [0.80, 0.68, 0.33],
    blue: [0.21, 0.59, 0.68], copper: [0.72, 0.38, 0.16], red: [0.76, 0.24, 0.17]
  };
  const group = {shell:0, camera:1, battery:2, thermal:3, control:4, lid:5, physics:6};
  const modes = {
    closed: {angle:0, spread:0, inner:false},
    cut: {angle:72, spread:0, inner:true},
    exploded: {angle:73, spread:1, inner:true},
  };
  const labels = [
    {id:"camera", number:"01", title:"Камера препаратов", p:[255,129,157]},
    {id:"battery", number:"02", title:"Аккумуляторы", p:[451,239,194]},
    {id:"thermal", number:"03", title:"Теплоотвод", p:[352,373,167]},
    {id:"control", number:"04", title:"Электроника", p:[454,54,130]},
  ];
  const norm = (vector) => {
    const length = Math.hypot(...vector) || 1;
    return vector.map((value) => value / length);
  };
  const toWorld = (p) => [(p[0] - 247.5) / 100, p[2] / 100, (p[1] - 197.5) / 100];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub = (a,b) => a.map((n,i)=>n-b[i]);
  const dot = (a,b) => a.reduce((sum,n,i)=>sum+n*b[i],0);

  function mesh(modeName, field) {
    const mode = modes[modeName] || modes.cut;
    const data = [];
    const angle = mode.angle * Math.PI / 180;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const pose = (p,id,side=0) => {
      const [x,y,z] = p;
      const spread = mode.spread;
      if (id === "lid") {
        return [x, 309+(y-309)*cos+(z-257)*sin, 257-(y-309)*sin+(z-257)*cos+45*spread];
      }
      if (id === "battery") return [x+side*91*spread,y,z+37*spread];
      if (id === "control") return [x+side*39*spread,y-92*spread,z+42*spread];
      if (id === "thermal") return [x,y+76*spread,z+16*spread];
      if (id === "camera") return [x,y,z+12*spread];
      return p;
    };

    function surface(points, normal, material, id, side) {
      const posed = points.map(p=>toWorld(pose(p,id,side)));
      let n = norm(cross(sub(posed[1],posed[0]),sub(posed[2],posed[0])));
      if (!Math.hypot(...n)) return;
      let expected = normal && [normal[0],normal[2],normal[1]];
      if (expected && id === "lid") {
        expected = [normal[0],normal[2]*cos-normal[1]*sin,normal[1]*cos+normal[2]*sin];
      }
      if (expected && dot(n,expected)<0) n = n.map(v=>-v);
      const color = materials[material] || material;
      for (let index = 1; index + 1 < posed.length; index++) {
        [posed[0],posed[index],posed[index+1]].forEach(p=>data.push(...p,...n,...color,group[id]));
      }
    }

    function box(min,max,material,id="shell",side=0,bevel=0) {
      const half = max.map((v,i)=>(v-min[i])/2);
      const center = max.map((v,i)=>(v+min[i])/2);
      const radius = Math.min(bevel,...half.map(v=>v*.45));
      const core = half.map(v=>v-radius);
      function round(p) {
        if (!radius) return p.map((v,i)=>v+center[i]);
        const closest = p.map((v,i)=>Math.max(-core[i],Math.min(core[i],v)));
        const delta = norm(sub(p,closest));
        return p.map((_,i)=>center[i]+closest[i]+delta[i]*radius);
      }
      for(let axis=0;axis<3;axis++) {
        const [u,v] = [0,1,2].filter(n=>n!==axis);
        const steps = i=>radius?[-half[i],-core[i],core[i],half[i]]:[-half[i],half[i]];
        const us=steps(u), vs=steps(v);
        for(const sign of [-1,1]) {
          const normal = [0,0,0];
          normal[axis] = sign;
          const get=(a,b)=>{const p=[0,0,0];p[axis]=sign*half[axis];p[u]=a;p[v]=b;return round(p);};
          for(let i=0;i<us.length-1;i++) for(let j=0;j<vs.length-1;j++) {
            const x=us[i],nx=us[i+1],y=vs[j],ny=vs[j+1];
            surface([get(x,y),get(nx,y),get(nx,ny)],normal,material,id,side);
            surface([get(x,y),get(nx,ny),get(x,ny)],normal,material,id,side);
          }
        }
      }
    }

    function cylinder(center,radius,length,axis,material,id="shell",side=0,segments=24) {
      const [u,v]=[0,1,2].filter(n=>n!==axis);
      const point=(a,d)=>{ const p=center.slice();p[axis]+=d;p[u]+=radius*Math.cos(a);p[v]+=radius*Math.sin(a);return p;};
      for(const sign of [-1,1]) {
        const plane=[0,0,0];plane[axis]=sign;
        const cap=Array.from({length:segments},(_,i)=>point(i*2*Math.PI/segments,sign*length/2));
        surface(cap,plane,material,id,side);
      }
      for(let i=0;i<segments;i++) {
        const a=i*2*Math.PI/segments,b=(i+1)*2*Math.PI/segments;
        const normal=[0,0,0];normal[u]=Math.cos((a+b)/2);normal[v]=Math.sin((a+b)/2);
        surface([point(a,-length/2),point(b,-length/2),point(b,length/2),point(a,length/2)],normal,material,id,side);
      }
    }

    if (modeName === "airflow" || modeName === "heat") {
      ContainerPhysics.draw(modeName, field, {box, surface, cylinder});
      return {vertices:new Float32Array(data), labels:[]};
    }

    function battery(x0,x1,side) {
      box([x0,126,8],[x1,308,166],"graphite","battery",side,5);
      box([x0,126,164],[x1,308,176],"dark","battery",side,3);
      for (const [y,color] of [[150,"red"],[284,"dark"]]) {
        cylinder([(x0+x1)/2,y,176],10,6,2,color,"battery",side,18);
        cylinder([(x0+x1)/2,y,180],5,4,2,"steel","battery",side,16);
      }
      box([x0+12,173,176],[x1-12,265,177.5],"accent","battery",side,2);
      box([x0+23,188,177.5],[x1-23,250,179],"dark","battery",side,1);
      for(let k=0;k<7;k++) box([x0+9,133+k*23,34],[x0+10,139+k*23,132],"dark","battery",side);
    }

    function module(x,y,z,w,d,h,side,style="board") {
      box([x,y,z],[x+w,y+d,z+3],style,"control",side,1);
      box([x+9,y+12,z+3],[x+w-8,y+d-10,z+h],style==="board"?"dark":"fins","control",side,2);
      for(let i=0;i<4;i++) {
        box([x+4,y+6+i*(d-12)/4,z+3],[x+8,y+8+i*(d-12)/4,z+5],"solder","control",side);
        box([x+w-7,y+6+i*(d-12)/4,z+3],[x+w-3,y+8+i*(d-12)/4,z+5],"solder","control",side);
      }
    }

    // Assembly envelope and mounting frame.
    box([0,0,8],[495,395,27],"graphite","shell",0,9);
    box([10,6,17],[485,389,34],"dark","shell",0,7);
    for(const x of [18,425]) for(const y of [24,337]) box([x,y,0],[x+50,y+36,12],"dark","shell",0,5);
    for(const side of [-1,1]) {
      const x=side<0 ? 0 : 486;
      box([x,7,20],[x+9,315,67],"graphite","shell",0,3);
      box([x,7,174],[x+9,315,205],"graphite","shell",0,3);
      if(!mode.inner) {
        box([x,7,20],[x+9,313,205],"shell","shell",0,5);
        for(let i=0;i<6;i++) box([x+0.07,40+i*9,55],[x+8.93,43+i*9,87],"graphite");
      }
      const lip = side<0? 7 : 413;
      box([lip,115,12],[lip+75,314,22],"steel","shell",0,2);
    }
    box([4,1.3,23],[85.4,13,204],"shell","shell",0,5);
    box([409.6,1.3,23],[491,13,204],"shell","shell",0,5);
    box([20,.4,128],[72,2.5,177],"dark","shell",0,4);
    box([26,0,145],[66,1,170],"blue","shell",0,2);
    for(let x=0;x<4;x++) for(let z=0;z<3;z++) box([31+x*8,0,132+z*3],[36+x*8,1,134+z*3],"steel");
    for(let i=0;i<7;i++) box([418+i*8,.2,41],[422+i*8,2,75],"graphite","shell",0,1);
    box([0,312,24],[495,395,46],"graphite","shell",0,4);
    if(!mode.inner) {
      box([0,315,45],[495,395,196],"shell","shell",0,3);
      box([0,315,196],[495,395,258],"shell","shell",0,4);
    } else {
      box([0,315,44],[24,394,195],"graphite","shell",0,4);
      box([471,315,44],[495,394,195],"graphite","shell",0,4);
      box([0,387,44],[175,395,190],"graphite","shell",0,3);
      box([321,387,44],[495,395,190],"graphite","shell",0,3);
    }
    for(const side of [0,493]) for(let i=0;i<8;i++) {
      box([side,327,65+i*14],[side+2,378,71+i*14],"dark","shell",0,1);
    }
    for(let i=0;i<10;i++) box([185+i*13,393,53],[189+i*13,395,161],"graphite");

    // Chamber shell, foam and the washable liner. Front wall opens in the cutaway.
    box([85.5,0,8],[409.5,315,53],"foam","camera",0,4);
    box([85.5,0,8],[88.5,315,213],"shell","camera",0,2);
    box([406.5,0,8],[409.5,315,213],"shell","camera",0,2);
    box([88.5,3,47],[128.5,312,213],"foam","camera",0,2);
    box([366.5,3,47],[406.5,312,213],"foam","camera",0,2);
    box([130.5,45,51],[364.5,270,53],"liner","camera",0,1);
    box([128.5,45,52],[130.5,270,212],"liner","camera");
    box([364.5,45,52],[366.5,270,212],"liner","camera");
    box([88.5,270,52],[406.5,315,213],"foam","camera",0,3);
    box([130.5,268,53],[364.5,270,213],"liner","camera");
    box([85.5,312,8],[409.5,315,213],"shell","camera",0,2);
    const frontHeight=mode.inner?82:213;
    box([85.5,0,8],[409.5,3,frontHeight],"shell","camera",0,2);
    box([88.5,3,53],[406.5,43,frontHeight],"foam","camera",0,1);
    box([130.5,43,53],[364.5,45,frontHeight],"liner","camera");
    for(let x=135;x<361;x+=13) box([x,46,65],[x+4,209,68],"liner","camera");
    for(let y=50;y<209;y+=18) box([132, y, 65],[363,y+4,68],"liner","camera");
    box([130.5,210,61],[364.5,213,69],"blue","camera");
    box([130.5,210,193],[364.5,213,200],"blue","camera");
    for(let x=132;x<366;x+=12) box([x,210,66],[x+3,213,195],"liner","camera");
    box([185.5,213,53],[309.5,270,64],"liner","camera",0,2);

    box([85.5,0,213],[409.5,315,258],"shell","lid",0,8);
    box([98,10,240],[397,303,258],"graphite","lid",0,8);
    box([106,17,249],[389,295,258],"metal","lid",0,5);
    box([104,20,213],[391,295,219],"liner","lid",0,6);
    for(const x of [104,384]) box([x,21,212.5],[x+7,294,215],"dark","lid",0,2);
    for(const y of [20,289]) box([104,y,212.5],[391,y+7,215],"dark","lid",0,2);
    if(mode.inner) box([129,49,212],[367,270,214],"metal","lid",0,3);
    for(const x of [103,356]) {
      box([x,0,202],[x+32,12,225],"graphite","lid",0,3);
      box([x+4,0,205],[x+28,3,214],"accent","lid",0,1);
    }
    for(const x of [115,352]) box([x,305,247],[x+28,315,257],"graphite","lid",0,3);
    box([35,331,258],[460,352,270],"dark","shell",0,4);
    box([42,335,264],[453,348,270],"metal","shell",0,3);

    if(mode.inner) {
      battery(5.75,82.75,-1);
      battery(412.25,489.25,1);
      module(19,25,58,29,73,22,-1,"graphite");
      module(50,24,58,26,71,34,-1,"graphite");
      module(414,18,54,61,39,17,1);
      module(428,64,50,55,34,16,1,"blue");
      module(424,15,103,62,35,18,1);
      module(419,66,102,64,38,16,1);
    }

    // Cold side (inside the chamber), ceramic TEC and heat sink with rear fan.
    if(mode.inner) {
      box([192.5,226,78],[302.5,241,164],"metal","camera",0,3);
      for(let x=195;x<300;x+=8) box([x,238,80],[x+2.4,268,163],"fins","camera");
    }
    box([227.5,315,87],[267.5,319,127],"light","thermal");
    box([175.5,319,52],[319.5,330,162],"copper","thermal",0,3);
    for(let x=176;x<=318;x+=8) box([x,330,54],[x+2.7,369,160],"metal","thermal");
    for(const x of [192,296]) box([x,364,50],[x+8,390,164],"graphite","thermal",0,2);
    for(const z of [51,155]) box([192,365,z],[304,390,z+7],"graphite","thermal",0,2);
    cylinder([248,383,107],46,4,1,"dark","thermal",0,32);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const point=(r,t)=>[248+r*Math.cos(a+t),386,107+r*Math.sin(a+t)];
      surface([point(10,0),point(41,-.12),point(41,.36),point(22,.53)], [0,1,0],"steel","thermal",0);
    }
    cylinder([248,388,107],13,7,1,"graphite","thermal",0,24);
    for(const x of [198,298]) for(const z of [57,156]) cylinder([x,391,z],3,3,1,"steel","thermal",0,12);

    return {
      vertices:new Float32Array(data),
      labels: labels.map(item=>({ ...item, position:toWorld(pose(item.p,item.id,1)) })),
    };
  }

  window.ContainerGeometry={mesh,group,labels};
})();
