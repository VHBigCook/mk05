(() => {
  "use strict";
  const vertexShader = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec3 aColor;
    attribute float aPart;
    uniform mat4 uView;
    uniform mat4 uProjection;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying float vPart;
    void main() {
      vPosition = aPosition;
      vNormal = aNormal;
      vColor = aColor;
      vPart = aPart;
      gl_Position = uProjection * uView * vec4(aPosition, 1.0);
    }
  `;
  const fragmentShader = `
    precision mediump float;
    uniform vec3 uEye;
    uniform float uSelected;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying float vPart;
    void main() {
      if (vPart < -0.5) {
        float r = length(vPosition.xz / vec2(3.3, 2.55));
        gl_FragColor = vec4(0.015, 0.023, 0.026, 0.57 * (1.0 - smoothstep(0.14, 1.0, r)));
        return;
      }
      if (vPart > 5.5) {
        gl_FragColor = vec4(vColor, 1.0);
        return;
      }
      vec3 n = normalize(vNormal);
      vec3 eye = normalize(uEye - vPosition);
      vec3 key = normalize(vec3(-0.44, 0.83, -0.61));
      vec3 fill = normalize(vec3(0.77, 0.22, 0.35));
      float diffuse = max(dot(n, key), 0.0);
      float second = max(dot(n, fill), 0.0);
      float shine = pow(max(dot(n, normalize(key + eye)), 0.0), 29.0) * (0.15 + 0.12 * diffuse);
      float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0) * 0.055;
      vec3 base = vColor;
      if (abs(uSelected - vPart) < 0.1) base = mix(base, vec3(0.64, 0.86, 0.35), 0.18);
      vec3 color = base * (vec3(0.54, 0.59, 0.59) + diffuse * 0.54 + second * vec3(0.12, 0.17, 0.15));
      color = color * (0.70 + 0.30 * smoothstep(0.0, 1.15, vPosition.y)) + vec3(shine + rim);
      gl_FragColor = vec4(color, 1.0);
    }
  `;
  const dot = (a,b) => a.reduce((sum,n,i)=>sum+n*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const normalize = (a) => a.map(n=>n/Math.hypot(...a));
  const limit = (value,min,max) => Math.min(max,Math.max(min,value));

  function init(canvas, onProject) {
    const gl = canvas.getContext("webgl", {alpha:true,antialias:true,premultipliedAlpha:false});
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertexShader],[gl.FRAGMENT_SHADER,fragmentShader]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniforms=Object.fromEntries(["uView","uProjection","uEye","uSelected"].map(name=>[name,gl.getUniformLocation(program,name)]));
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    const stride=10;
    for (const [name,length,offset] of [["aPosition",3,0],["aNormal",3,3],["aColor",3,6],["aPart",1,9]]) {
      const index=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,length,gl.FLOAT,false,stride*4,offset*4);
    }
    gl.clearColor(0,0,0,0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

    const floor = [
      [-4,-3.3],[4,-3.3],[4,3.3],[-4,-3.3],[4,3.3],[-4,3.3],
    ].flatMap(([x,z])=>[x,-.025,z,0,1,0,0,0,0,-1]);
    const initial = {yaw:.50,pitch:.54,zoom:1};
    let {yaw,pitch,zoom}=initial;
    let mode="cut", selected=-2, model, scheduled=false, pointer=null, count=0;
    function render() {
      scheduled=false;
      const dpr=Math.min(2,window.devicePixelRatio || 1);
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(!width || !height || !model) return;
      if(canvas.width!==Math.round(width*dpr) || canvas.height!==Math.round(height*dpr)) {
        canvas.width=Math.round(width*dpr);
        canvas.height=Math.round(height*dpr);
      }
      const aspect=width/height;
      const engineering=mode==="airflow" || mode==="heat";
      const targetY=engineering?1.30:mode==="closed"?1.33:mode==="exploded"?2.49:2.17;
      const target=[engineering?-.53:0,targetY,mode==="exploded"?-.13:0];
      const direction=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
      const eye=target.map((v,i)=>v+direction[i]*14);
      const right=normalize(cross(direction,[0,1,0]));
      const up=cross(right,direction);
      const view=new Float32Array([
        right[0],up[0],direction[0],0,
        right[1],up[1],direction[1],0,
        right[2],up[2],direction[2],0,
        -dot(right,eye),-dot(up,eye),-dot(direction,eye),1,
      ]);
      const sceneHeight=engineering?3.82:mode==="closed"?5.60:mode==="exploded"?7.58:7.12;
      const sceneWidth=engineering?5.34:mode==="closed"?6.78:mode==="exploded"?8.4:7.15;
      const top=Math.max(sceneHeight,sceneWidth/aspect)/(2*zoom);
      const side=top*aspect;
      const projection=new Float32Array([1/side,0,0,0,0,1/top,0,0,0,0,-2/40,0,0,0,-1,1]);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(uniforms.uView,false,view);
      gl.uniformMatrix4fv(uniforms.uProjection,false,projection);
      gl.uniform3fv(uniforms.uEye,eye);
      gl.uniform1f(uniforms.uSelected,selected);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES,0,6);
      gl.depthMask(true);
      gl.drawArrays(gl.TRIANGLES,6,count);
      onProject(model.labels.map(({id,position})=>{
        const delta=position.map((v,i)=>v-eye[i]);
        return {id, x:(1+dot(right,delta)/side)*width/2,y:(1-dot(up,delta)/top)*height/2};
      }),width,height,mode);
    }
    const update=()=>{
      if (!scheduled) {
        scheduled=true;
        requestAnimationFrame(render);
      }
    };
    function setMode(value,field){
      const engineering=value==="airflow" || value==="heat";
      const previousEngineering=mode==="airflow" || mode==="heat";
      if (engineering && !previousEngineering) ({yaw,pitch,zoom}={yaw:1.35,pitch:.34,zoom:1});
      if (!engineering && previousEngineering) ({yaw,pitch,zoom}=initial);
      mode=value;
      model=ContainerGeometry.mesh(value,field);
      count=model.vertices.length/stride;
      const all=new Float32Array(floor.length+model.vertices.length);
      all.set(floor);
      all.set(model.vertices,floor.length);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,all,gl.STATIC_DRAW);
      update();
    }
    function changeZoom(delta){
      zoom=limit(zoom*Math.exp(delta*.13),.64,1.85);
      update();
    }
    function reset(){
      ({yaw,pitch,zoom}=mode==="airflow" || mode==="heat"?{yaw:1.35,pitch:.34,zoom:1}:initial);
      update();
    }
    canvas.addEventListener("pointerdown",event=>{
      if (pointer || (event.pointerType==="mouse" && event.button!==0)) return;
      pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add("drag");
    });
    canvas.addEventListener("pointermove",event=>{
      if (!pointer || pointer.id!==event.pointerId) return;
      yaw-=(event.clientX-pointer.x)*.009;
      pitch=limit(pitch+(event.clientY-pointer.y)*.008,.10,1.42);
      pointer.x=event.clientX;
      pointer.y=event.clientY;
      update();
    });
    const release=event=>{
      if (pointer?.id!==event.pointerId) return;
      pointer=null;
      canvas.classList.remove("drag");
    };
    for (const action of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(action,release);
    canvas.addEventListener("wheel",event=>{
      if (document.activeElement!==canvas && !event.ctrlKey) return;
      event.preventDefault();
      changeZoom(limit(-event.deltaY/75,-2,2));
    },{passive:false});
    canvas.addEventListener("keydown",event=>{
      switch(event.key){
        case "ArrowLeft":yaw+=.12;break;
        case "ArrowRight":yaw-=.12;break;
        case "ArrowUp":pitch=limit(pitch+.10,.10,1.42);break;
        case "ArrowDown":pitch=limit(pitch-.10,.10,1.42);break;
        case "+":case "=":changeZoom(1);break;
        case "-":changeZoom(-1);break;
        case "Home":reset();break;
        default:return;
      }
      event.preventDefault();
      update();
    });
    new ResizeObserver(update).observe(canvas);
    setMode("cut");
    return {setMode,changeZoom,reset,select(id){selected=ContainerGeometry.group[id] ?? -2;update();}};
  }
  window.ContainerViewer={init};
})();
