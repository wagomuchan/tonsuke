const cv=document.getElementById("cv");
const ctx=cv.getContext("2d");
const bubble=document.getElementById("bubble");
const text_el=document.getElementById("text");
const inrow=document.getElementById("inrow");
const inp=document.getElementById("in");

let st={ act:"fall", dir:1, size:96, W:300, H:296 };
let clip=null;
let dpr=0;
let hover=false;
let down=null, dragging=false;
let say_timer=null, input_timer=null;
let thinking=false, input_on=false, text_on=false;
let blink_until=0, next_blink=0;
let t_start=performance.now();

//コマを先に作る
function to_canvas(g)
{
    let c=document.createElement("canvas");
    c.width=32;
    c.height=32;
    let x2=c.getContext("2d");
    for(let y=0;y<32;y++){
        for(let x=0;x<32;x++){
            let k=g[y][x];
            if(k=="."){
                continue;
            }
            x2.fillStyle=TonSprite.PAL[k];
            x2.fillRect(x,y,1,1);
        }
    }
    return c;
}

const RAW=TonSprite.build_anims();
const F={};
for(const k in RAW){
    F[k]=RAW[k].map(to_canvas);
}

const ANIM={
    walk:{ f:F.walk, fps:8 },
    sleep:{ f:F.sleep, fps:1.2 },
    held:{ f:F.held, fps:7 },
    fall:{ f:F.fall, fps:6 },
    jump:{ f:F.fall, fps:6 },
    climb:{ f:F.climb, fps:4 },
    //cling:{ f:[F.climb[0]], fps:1 },
    cling:{ f:[F.cling[0],F.cling[0],F.cling[0],F.cling[1]], fps:2 },
    run:{ f:F.walk, fps:13 },
    kick:{ f:F.kick, fps:1 },
    pull:{ f:F.pull, fps:1 },
    book_up:{ f:F.book_up, fps:1 },
    read:{ f:F.read, fps:2 },
    eat_up:{ f:F.eat_up, fps:1 },
    eat0:{ f:F.eat0, fps:3 },
    eat1:{ f:F.eat1, fps:3 },
    eat2:{ f:F.eat2, fps:3 },
    eat_done:{ f:F.eat_done, fps:3 },
    talk:{ f:F.talk, fps:5 },
    think:{ f:F.think, fps:1.5 },
};

function cur_frame(now)
{
    let a=st.act;
    if(a=="stand" || a=="sit"){
        if(now>next_blink){
            blink_until=now+140;
            next_blink=now+2000+Math.random()*4000;
        }
        let b=now<blink_until;
        if(a=="sit"){
            return b ? F.sit_blink[0] : F.sit[0];
        }
        return b ? F.blink[0] : F.stand[0];
    }
    let an=ANIM[a] || { f:F.stand, fps:1 };
    let i=Math.floor((now-t_start)/1000*an.fps)%an.f.length;
    return an.f[i];
}

function fit_canvas()
{
    let d=window.devicePixelRatio || 1;
    if(d==dpr && cv.width==Math.round(st.W*d) && cv.height==Math.round(st.H*d)){
        return;
    }
    dpr=d;
    cv.width=Math.round(st.W*d);
    cv.height=Math.round(st.H*d);
    cv.style.width=st.W+"px";
    cv.style.height=st.H+"px";
}

function sprite_box()
{
    return { x:(st.W-st.size)/2, y: st.down ? 0 : st.H-st.size, s:st.size };
}

function draw(now)
{
    fit_canvas();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,st.W,st.H);
    ctx.imageSmoothingEnabled=false;
    let b=sprite_box();
    let f=cur_frame(now);
    ctx.save();
    if(st.dir<0){
        ctx.translate(b.x+b.s,b.y);
        ctx.scale(-1,1);
        ctx.drawImage(f,0,0,b.s,b.s);
    }else{
        ctx.drawImage(f,b.x,b.y,b.s,b.s);
    }
    ctx.restore();

    if(st.act=="sleep"){
        let k=b.s/32;
        let ph=((now-t_start)/1000)%3;
        ctx.fillStyle="#4a2418";
        ctx.font="bold "+Math.round(5*k)+"px sans-serif";
        ctx.fillText("z",b.x+b.s*0.78,b.y+b.s*0.25-ph*k*2);
        if(ph>1){
            ctx.font="bold "+Math.round(7*k)+"px sans-serif";
            ctx.fillText("Z",b.x+b.s*0.88,b.y+b.s*0.12-(ph-1)*k*2);
        }
    }
    if(clip){
        ctx.clearRect(clip.x,clip.y,clip.w,clip.h);//窓の裏
    }
    //ctx.strokeStyle="red"; ctx.strokeRect(0,0,st.W,st.H);
    requestAnimationFrame(draw);
}//finished


//--- ふきだし ---

function place_bubble()
{
    let k=st.size/32;
    if(st.down){
        bubble.style.bottom="auto";
        bubble.style.top=Math.round(28*k+8)+"px";
        bubble.classList.add("down");
    }else{
        bubble.style.top="auto";
        bubble.style.bottom=Math.round(st.size-5*k+6)+"px";
        bubble.classList.remove("down");
    }
}

function update_bubble()
{
    let show=text_on || input_on || thinking;
    bubble.style.display= show ? "block" : "none";
    inrow.style.display= input_on ? "block" : "none";
    text_el.style.display= (text_on || thinking) ? "block" : "none";
    bubble.classList.toggle("has-text",text_on || thinking);
    place_bubble();
}

function show_text(t, ms)
{
    thinking=false;
    text_el.classList.remove("dots");
    text_el.textContent=t;
    text_on=true;
    clearTimeout(say_timer);
    say_timer=setTimeout(()=>{
        text_on=false;
        update_bubble();
    },ms);
    update_bubble();
}

function open_input()
{
    input_on=true;
    update_bubble();
    inp.focus();
    poke_input_timer();
}

function close_input()
{
    if(!input_on){
        return;
    }
    input_on=false;
    inp.blur();
    update_bubble();
    window.tonsuke.send("input-closed");
}

function poke_input_timer()
{
    clearTimeout(input_timer);
    input_timer=setTimeout(close_input,90000);
}

inp.addEventListener("keydown",(e)=>{
    poke_input_timer();
    if(e.isComposing || e.keyCode==229){
        return;//変換中
    }
    if(e.key=="Enter"){
        let t=inp.value.trim();
        if(t!="" && !thinking){
            window.tonsuke.send("said",t);
            inp.value="";
        }
        e.preventDefault();
    }else if(e.key=="Escape"){
        close_input();
    }
});


//--- マウス ---

function on_sprite(x, y)
{
    let b=sprite_box();
    if(x<b.x || x>=b.x+b.s || y<b.y || y>=b.y+b.s){
        return false;
    }
    let px=ctx.getImageData(Math.floor(x*dpr),Math.floor(y*dpr),1,1).data;
    return px[3]>0;
}

function on_bubble(x, y)
{
    if(bubble.style.display!="block"){
        return false;
    }
    let r=bubble.getBoundingClientRect();
    return x>=r.left-4 && x<=r.right+4 && y>=r.top-4 && y<=r.bottom+10;
}

function set_hover(v)
{
    if(v!=hover){
        hover=v;
        window.tonsuke.send("hover",v);
    }
}

window.addEventListener("mousemove",(e)=>{
    if(dragging){
        return;
    }
    set_hover(on_sprite(e.clientX,e.clientY) || on_bubble(e.clientX,e.clientY));
});
window.addEventListener("mouseleave",()=>{
    if(!dragging){
        set_hover(false);
    }
});

cv.addEventListener("pointerdown",(e)=>{
    if(e.button!=0 || !on_sprite(e.clientX,e.clientY)){
        return;
    }
    down={ x:e.screenX, y:e.screenY };
    cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove",(e)=>{
    if(down==null || dragging){
        return;
    }
    let dx=e.screenX-down.x, dy=e.screenY-down.y;
    if(dx*dx+dy*dy>16){
        dragging=true;
        set_hover(true);
        window.tonsuke.send("drag-start");
    }
});
function end_drag()
{
    if(dragging){
        window.tonsuke.send("drag-end");
    }
    dragging=false;
    down=null;
}
cv.addEventListener("pointerup",end_drag);
cv.addEventListener("pointercancel",end_drag);
cv.addEventListener("lostpointercapture",end_drag);

cv.addEventListener("dblclick",(e)=>{
    if(on_sprite(e.clientX,e.clientY)){
        window.tonsuke.send("poke");
    }
});
window.addEventListener("contextmenu",(e)=>{
    e.preventDefault();
    if(on_sprite(e.clientX,e.clientY)){
        window.tonsuke.send("menu");
    }
});


//--- mainから ---

window.tonsuke.on("act",(d)=>{
    st=d;
    place_bubble();
});
window.tonsuke.on("clip",(c)=>{
    clip=c;
});
window.tonsuke.on("say",(d)=>{
    show_text(d.text,d.ms);
});
window.tonsuke.on("think",(v)=>{
    thinking=v;
    if(v){
        text_el.textContent="";
        text_el.classList.add("dots");
        clearTimeout(say_timer);
        text_on=false;
    }else{
        text_el.classList.remove("dots");
    }
    update_bubble();
});
window.tonsuke.on("open-input",open_input);
window.tonsuke.on("close-input",close_input);

requestAnimationFrame(draw);
