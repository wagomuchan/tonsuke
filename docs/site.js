//公式サイト用 sprite.jsはアプリのをコピー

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
}//finished

const RAW=TonSprite.build_anims();
const F={};
for(const k in RAW){
    F[k]=RAW[k].map(to_canvas);
}

const LINES=[
    "ふむ、今日も平和ですね。",
    "少し休憩してはいかがですか。目に悪いですよ。",
    "水分補給はしていますか。怪獣ですら水は飲みます。",
    "USBの中は意外と快適なんですよ。",
    "画面の端は眺めがいいですね。",
    "……別に、構ってほしいわけではありませんよ。",
    "メガネ、曇っていませんか。私のではなく、あなたのです。",
    "おにぎりは鮭に限ります。",
    "私の公式サイトですか。まあ、悪くないですね。",
];
const HELD=["ちょっと、つまみ上げないでいただけますか。","私にも尊厳というものがあります。","おろしてください。……今すぐに。","乱暴ですね。"];

const reduce_motion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pick(arr)
{
    return arr[Math.floor(Math.random()*arr.length)];
}

function draw_on(cv, fr)
{
    let c=cv.getContext("2d");
    c.imageSmoothingEnabled=false;
    c.clearRect(0,0,32,32);
    c.drawImage(fr,0,0);
}


//ロゴとファビコン
let logo_cv=document.getElementById("logo_cv");
draw_on(logo_cv,F.stand[0]);
document.getElementById("favicon").href=F.stand[0].toDataURL();


//ヒーロー
let hero_cv=document.getElementById("hero_cv");
let hero_bubble=document.getElementById("hero_bubble");
let hero={ act:"stand", until:0, next_blink:0, blink_until:0 };

function hero_say(text)
{
    hero_bubble.textContent=text;
    hero.act="talk";
    hero.until=performance.now()+Math.min(400+text.length*90,3000);
}

let last_line="";
hero_cv.addEventListener("click",()=>{
    let s=pick(LINES);
    while(s==last_line){
        s=pick(LINES);
    }
    last_line=s;
    hero_say(s);
});

function hero_frame(now)
{
    if(hero.act!="stand" && now>hero.until){
        hero.act="stand";
    }
    if(hero.act=="talk"){
        return F.talk[Math.floor(now/200)%2];
    }
    if(now>hero.next_blink){
        hero.blink_until=now+140;
        hero.next_blink=now+2000+Math.random()*4000;
    }
    return now<hero.blink_until ? F.blink[0] : F.stand[0];
}


//まいにちカード
const CARDS=[
    { name:"あるく", desc:"画面の下をとことこ。", f:F.walk, fps:8 },
    { name:"よじのぼる", desc:"画面の端の壁をよいしょ。", f:F.climb, fps:4 },
    { name:"ウィンドウに乗る", desc:"ウィンドウの上にぴょんと飛び乗ります。", f:F.fall, fps:6 },
    { name:"ボールあそび", desc:"けとばします。別に楽しくはないそうです。", f:F.kick.concat(F.stand), fps:2 },
    { name:"本をよむ", desc:"「しっ、いまいいところなんです。」", f:F.read, fps:2 },
    { name:"おにぎりを食べる", desc:"「……あげませんよ。」", f:F.eat0.concat(F.eat1,F.eat2,F.eat_done), fps:2.5 },
    { name:"ねる", desc:"「むにゃ……その関数名は……ダメです……」", f:F.sleep, fps:1.2 },
    { name:"つままれる", desc:"「私にも尊厳というものがあります。」", f:F.held, fps:7 },
];
let card_cvs=[];
let cards_el=document.getElementById("cards");
for(const c of CARDS){
    let d=document.createElement("div");
    d.className="card";
    let cv=document.createElement("canvas");
    cv.width=32;
    cv.height=32;
    let b=document.createElement("b");
    b.textContent=c.name;
    let p=document.createElement("p");
    p.textContent=c.desc;
    d.append(cv,b,p);
    cards_el.appendChild(d);
    card_cvs.push(cv);
}


//下のとんすけ 歩く・つまむ・投げる
let ground=document.getElementById("ground");
let walker=document.getElementById("walker");
let wb=document.getElementById("walker_bubble");
const SZ=96;
let w={ x:40, y:0, vx:0, vy:0, dir:1, act:"walk", until:0 };
let drag=null;
let say_until=0;

function ground_y()
{
    return ground.clientHeight-SZ+4;//足の下の空き分
}

function w_say(text, ms)
{
    wb.textContent=text;
    wb.style.display="block";
    say_until=performance.now()+(ms || 2500);
}

function next_act(now)
{
    let r=Math.random();
    if(r<0.45){
        w.act="walk";
        w.dir= Math.random()<0.5 ? -1 : 1;
        w.until=now+2000+Math.random()*4000;
    }else if(r<0.6){
        w.act="stand";
        w.until=now+1500+Math.random()*2000;
        if(Math.random()<0.5){
            w_say(pick(LINES),3000);
        }
    }else if(r<0.75){
        w.act="read";
        w.until=now+5000;
    }else if(r<0.88){
        w.act="eat";
        w.until=now+4500;
    }else{
        w.act="sleep";
        w.until=now+5000;
    }
}

walker.addEventListener("pointerdown",(e)=>{
    walker.setPointerCapture(e.pointerId);
    walker.classList.add("grab");
    let r=ground.getBoundingClientRect();
    drag={ ox:e.clientX-r.left-w.x, oy:e.clientY-r.top-w.y, lx:e.clientX, ly:e.clientY, lt:performance.now() };
    w.act="held";
    w.vx=0;
    w.vy=0;
    w_say(pick(HELD),2000);
});
walker.addEventListener("pointermove",(e)=>{
    if(drag==null){
        return;
    }
    let r=ground.getBoundingClientRect();
    let now=performance.now();
    let dt=Math.max(now-drag.lt,1);
    w.vx=(e.clientX-drag.lx)/dt*16;
    w.vy=(e.clientY-drag.ly)/dt*16;
    drag.lx=e.clientX;
    drag.ly=e.clientY;
    drag.lt=now;
    w.x=e.clientX-r.left-drag.ox;
    w.y=e.clientY-r.top-drag.oy;
});
function let_go()
{
    if(drag==null){
        return;
    }
    drag=null;
    walker.classList.remove("grab");
    w.act="fall";
    //w.vx=0;
    //↑投げられないとつまらない
    w.vx=Math.max(-25,Math.min(25,w.vx));
    w.vy=Math.max(-25,Math.min(25,w.vy));
}
walker.addEventListener("pointerup",let_go);
walker.addEventListener("pointercancel",let_go);

function walker_step(now)
{
    let W=ground.clientWidth;
    let gy=ground_y();
    if(w.act=="held"){
        //なにもしない ドラッグ中
    }else if(w.act=="fall"){
        w.vy+=0.8;
        w.x+=w.vx;
        w.y+=w.vy;
        if(w.x<0){ w.x=0; w.vx=-w.vx*0.5; }
        if(w.x>W-SZ){ w.x=W-SZ; w.vx=-w.vx*0.5; }
        if(w.y>=gy){
            w.y=gy;
            w.act="stand";
            w.until=now+1500;
            if(Math.abs(w.vy)>12){
                w_say("……乱暴ですね。",2000);
            }
            w.vx=0;
            w.vy=0;
        }
    }else{
        w.y=gy;
        if(now>w.until){
            next_act(now);
        }
        if(w.act=="walk"){
            w.x+=w.dir*1.2;
            if(w.x<0){ w.x=0; w.dir=1; }
            if(w.x>W-SZ){ w.x=W-SZ; w.dir=-1; }
        }
    }

    let fr;
    if(w.act=="walk"){
        fr=F.walk[Math.floor(now/125)%4];
    }else if(w.act=="held"){
        fr=F.held[Math.floor(now/140)%2];
    }else if(w.act=="fall"){
        fr=F.fall[Math.floor(now/160)%2];
    }else if(w.act=="read"){
        fr=F.read[Math.floor(now/500)%F.read.length];
    }else if(w.act=="eat"){
        let left=w.until-now;
        let k= left>3200 ? "eat0" : (left>2000 ? "eat1" : (left>900 ? "eat2" : "eat_done"));
        fr=F[k][Math.floor(now/330)%2];
    }else if(w.act=="sleep"){
        fr=F.sleep[Math.floor(now/800)%2];
    }else{
        fr= (now%4000)<140 ? F.blink[0] : F.stand[0];
    }
    draw_on(walker,fr);
    walker.style.left=w.x+"px";
    walker.style.top=w.y+"px";

    if(wb.style.display=="block"){
        if(now>say_until){
            wb.style.display="none";
        }else{
            let bx=w.x+SZ/2-wb.offsetWidth/2;
            bx=Math.max(4,Math.min(W-wb.offsetWidth-4,bx));
            wb.style.left=bx+"px";
            wb.style.top=Math.max(0,w.y-wb.offsetHeight-4)+"px";
        }
    }
}


function loop(now)
{
    draw_on(hero_cv,hero_frame(now));
    for(let i=0;i<CARDS.length;i++){
        let c=CARDS[i];
        draw_on(card_cvs[i],c.f[Math.floor(now/1000*c.fps)%c.f.length]);
    }
    walker_step(now);
    requestAnimationFrame(loop);
}

if(reduce_motion){
    //動きひかえめ 1枚だけ
    draw_on(hero_cv,F.stand[0]);
    for(let i=0;i<CARDS.length;i++){
        draw_on(card_cvs[i],CARDS[i].f[0]);
    }
    w.y=ground_y();
    walker.style.left=w.x+"px";
    walker.style.top=w.y+"px";
    draw_on(walker,F.stand[0]);
    hero_cv.addEventListener("click",()=>draw_on(hero_cv,F.talk[0]));
}else{
    requestAnimationFrame(loop);
}
