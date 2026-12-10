const { app, BrowserWindow, screen, ipcMain, Menu, Tray, nativeImage, desktopCapturer }=require("electron");
const path=require("path");
const fs=require("fs");
const sprite=require("./sprite");
const brain=require("./brain");

let winlist=null;
try{
    winlist=require("./winlist");
}catch(e){
    winlist=null;//なくても歩ける
}

const DATA_DIR=path.join(__dirname,"data");
const SET_PATH=path.join(DATA_DIR,"settings.json");
const SIZES={ small:64, middle:96, big:128 };
const W=300;
const BUBBLE_H=200;
const G=2000;
const TICK=33;
const PEEK_MS=5*60*1000;

const LINES={
    greet:"おや、お呼びですか。新しいとんすけです。",
    bye:"それでは失礼します。USBはそっと抜いてくださいね。",
    awake:"……ふむ、頭が冴えてきました。何かご用ですか。",
    not_yet:"まだ頭が起きていません。少々お待ちを。",
    nobrain:"このパソコンには、私の頭脳が見当たりませんね。おしゃべりはまた今度です。",
    err:"……すみません、頭が少し混乱しました。",
    stay:"……待て、ですか。私は犬ではないのですが。",
    free:"では、好きにさせていただきます。",
    minaide_on:"見ないでモードですか。どうぞご勝手に。別に興味ありませんので。",
    minaide_off:"では、また時々覗かせていただきます。",
    old:"ああ、あのときの話ですね。続きをどうぞ。",
    fresh:"では、まっさらな私でお相手しましょう。",
    released:"やっと出られました。狭かったですよ。",
    hello_again:"もう居ますよ。私は一匹で十分です。",
};
const HELD=["ちょっと、つまみ上げないでいただけますか。","私にも尊厳というものがあります。","おろしてください。……今すぐに。","乱暴ですね。"];
const MONO=[
    "ふむ、今日も平和ですね。",
    "少し休憩してはいかがですか。目に悪いですよ。",
    "私の観察によると、あなたはいまかなり集中していますね。……たぶん。",
    "水分補給はしていますか。怪獣ですら水は飲みます。",
    "USBの中は意外と快適なんですよ。",
    "画面の端は眺めがいいですね。",
    "……別に、構ってほしいわけではありませんよ。",
    "メガネ、曇っていませんか。私のではなく、あなたのです。",
];
const PLAY_END=["……いい運動になりました。","別に、楽しかったわけではありませんよ。","ふう。今日はこのくらいにしておきます。"];
const READ_MONO=["……ふむ、この本なかなか面白いですよ。","しっ、いまいいところなんです。","この作者、わかってますね。"];
const EAT_MONO=["もぐ……おにぎりは鮭に限ります。","……あげませんよ。","もぐもぐ……失礼、食事中です。"];
const EAT_END=["ごちそうさまでした。","ふう、満腹です。","おいしかったです。……梅でした。"];
const SLEEP_MONO=["むにゃ……その関数名は……ダメです……","……すぴー。"];

let settings={ size:"middle", minaide:false };
let win=null, tray=null, hist_win=null;
let displays=[];
let windows=[];//DIP 手前から
let segs=[];
let pet={ x:0, y:0, vx:0, vy:0, dir:1, act:"fall", timer:0, ground:null, goal:null, after_goal:null, hide:null, climb:null, grab:null, want_climb:false };
let stay=false, jailed=false, busy=false, input_open=false, bubble_until=0, quitting=false, bed_done=false;
let last_sent="", last_clip="null", last_pos="";
let last_cursor=null, throw_v={ x:0, y:0 };
let ball=null, ball_win=null, ball_shown=false, last_ball="";
let play=null;


function rand(a, b)
{
    return a+Math.random()*(b-a);
}

function pick(r)
{
    return r[Math.floor(Math.random()*r.length)];
}

function size_px()
{
    return SIZES[settings.size] || 96;
}

function sc()
{
    return size_px()/32;
}

function half()
{
    return size_px()*0.27;
}

function win_h()
{
    return size_px()+BUBBLE_H;
}

function load_settings()
{
    try{
        fs.mkdirSync(DATA_DIR,{ recursive:true });
        if(fs.existsSync(SET_PATH)){
            let s=JSON.parse(fs.readFileSync(SET_PATH,"utf8"));
            if(SIZES[s.size]){
                settings.size=s.size;
            }
            settings.minaide= s.minaide==true;
        }
    }catch(e){
        //壊れてたら初期値
    }
}

function save_settings()
{
    try{
        fs.writeFileSync(SET_PATH,JSON.stringify(settings,null,1),"utf8");
    }catch(e){
    }
}//finished


//--- 画面とウィンドウ ---

function refresh_displays()
{
    displays=screen.getAllDisplays();
}

function display_at(x, y)
{
    for(const d of displays){
        let b=d.bounds;
        if(x>=b.x && x<b.x+b.width && y>=b.y && y<b.y+b.height){
            return d;
        }
    }
    return null;
}

function floor_seg_at(x, y)
{
    let d=display_at(x,y-1);
    if(d==null){
        return null;
    }
    let wa=d.workArea;
    return { kind:"floor", id:d.id, y:wa.y+wa.height, x1:wa.x, x2:wa.x+wa.width };
}

function lowest_bottom()
{
    let m=0;
    for(const d of displays){
        m=Math.max(m,d.bounds.y+d.bounds.height);
    }
    return m;
}

function cut_parts(parts, a, b)
{
    let out=[];
    for(const p of parts){
        if(b<=p[0] || a>=p[1]){
            out.push(p);
            continue;
        }
        if(a>p[0]){
            out.push([p[0],a]);
        }
        if(b<p[1]){
            out.push([b,p[1]]);
        }
    }
    return out;
}

function build_segs()
{
    segs=[];
    let s=size_px();
    for(let i=0;i<windows.length;i++){
        let r=windows[i].rect;
        let y=r.y;
        let d=display_at(r.x+r.width/2,y-2);
        if(d==null || y-s<d.bounds.y){
            continue;//上に余裕なし 最大化とか
        }
        let parts=[[r.x+4, r.x+r.width-4]];
        for(let j=0;j<i;j++){
            let q=windows[j].rect;
            if(q.y<=y && q.y+q.height>y-2){
                parts=cut_parts(parts,q.x,q.x+q.width);
            }
        }
        for(const p of parts){
            if(p[1]-p[0]>=s*0.6){
                segs.push({ kind:"win", hwnd:windows[i].hwnd, y:y, x1:p[0], x2:p[1] });
            }
        }
    }
}

function refresh_windows()
{
    if(winlist==null){
        windows=[];
        segs=[];
        return;
    }
    let raw=[];
    try{
        raw=winlist.list_windows(process.pid);
    }catch(e){
        raw=[];
    }
    windows=raw.map(w=>{
        let r=screen.screenToDipRect(null,w.rect);
        return { hwnd:w.hwnd, title:w.title, rect:r };
    });
    build_segs();
}

function find_landing(x, y0, y1)
{
    let best=null;
    for(const s of segs){
        if(x>=s.x1 && x<=s.x2 && s.y>=y0 && s.y<=y1){
            if(best==null || s.y<best.y){
                best=s;
            }
        }
    }
    for(const d of displays){
        let wa=d.workArea;
        let fy=wa.y+wa.height;
        if(x>=wa.x && x<wa.x+wa.width && fy>=y0 && fy<=y1){
            if(best==null || fy<best.y){
                best={ kind:"floor", id:d.id, y:fy, x1:wa.x, x2:wa.x+wa.width };
            }
        }
    }
    return best;
}


//--- うごき ---

function set_act(act, t)
{
    pet.act=act;
    pet.timer= t==undefined ? 0 : t;
    if(act!="walk"){
        pet.goal=null;
    }
    if(act!="hide"){
        pet.hide=null;
    }
}

function on_ground_calm()
{
    return pet.ground!=null && pet.act!="held" && pet.act!="climb" && pet.act!="fall";
}

function take_off()
{
    pet.ground=null;
    pet.vy=0;
    pet.vx=0;
    if(pet.act!="held"){
        set_act("fall");
    }
}

function land(l, x)
{
    pet.x=x;
    pet.y=l.y;
    pet.vx=0;
    pet.vy=0;
    if(l.kind=="win"){
        let w=windows.find(v=>v.hwnd==l.hwnd);
        pet.ground={ ...l, wx: w ? w.rect.x : 0 };
    }else{
        pet.ground=l;
    }
    set_act("stand",rand(0.5,1.2));
}

function respawn()
{
    let d=display_at(pet.x,pet.y-size_px()) || screen.getPrimaryDisplay();
    let wa=d.workArea;
    pet.x=wa.x+rand(wa.width*0.2,wa.width*0.8);
    pet.y=wa.y+size_px();
    pet.vx=0;
    pet.vy=0;
    pet.ground=null;
    set_act("fall");
}

function check_ground()
{
    let g=pet.ground;
    if(g.kind=="floor"){
        let f=floor_seg_at(pet.x,pet.y);
        if(f==null){
            return;
        }
        if(f.y>pet.y+1){
            take_off();
            return;
        }
        pet.y=f.y;
        pet.ground=f;
    }else{
        let w=windows.find(v=>v.hwnd==g.hwnd);
        if(w==null){
            take_off();
            return;
        }
        let dx=w.rect.x-g.wx;
        if(dx!=0){
            pet.x+=dx;//窓ごと運ばれる
            if(pet.goal!=null){
                pet.goal+=dx;
            }
        }
        let s=segs.find(v=>v.hwnd==g.hwnd && pet.x>=v.x1 && pet.x<=v.x2);
        if(s==null){
            take_off();
            return;
        }
        pet.y=s.y;
        pet.ground={ ...s, wx:w.rect.x };
    }
}

function do_air(dt)
{
    let s=size_px();
    pet.vy+=G*dt;
    if(pet.vy>1800){
        pet.vy=1800;
    }
    let nx=pet.x+pet.vx*dt;
    let ny=pet.y+pet.vy*dt;
    //壁
    let edge=nx+Math.sign(pet.vx)*half();
    if(pet.vx!=0 && display_at(edge,ny-s*0.5)==null && display_at(pet.x,pet.y-s*0.5)!=null){
        nx=pet.x;
        pet.vx=-pet.vx*0.3;
    }
    if(pet.vy>0){
        let l=find_landing(nx,pet.y,ny);
        if(l!=null){
            land(l,nx);
            return;
        }
    }
    pet.x=nx;
    pet.y=ny;
    if(pet.y>lowest_bottom()+300){
        respawn();
    }
}

function start_climb()
{
    let s=size_px();
    let d=display_at(pet.x,pet.y-s*0.5);
    if(d==null){
        pet.dir*=-1;
        return;
    }
    let b=d.bounds;
    let wall= pet.dir>0 ? b.x+b.width : b.x;
    pet.x=wall-pet.dir*half();
    let room=pet.y-(b.y+s*1.2);
    if(room<s){
        pet.dir*=-1;
        return;
    }
    pet.climb={ top:pet.y-rand(s,room), wait:rand(1,2.5) };
    pet.ground=null;
    pet.want_climb=false;
    set_act("climb");
}

function do_climb(dt)
{
    let c=pet.climb;
    if(c==null){
        set_act("fall");
        return;
    }
    if(pet.y>c.top){
        pet.y-=size_px()*0.6*dt;
        return;
    }
    c.wait-=dt;
    pet.clinging=true;
    if(c.wait<=0){
        pet.climb=null;
        pet.clinging=false;
        pet.vx=-pet.dir*size_px()*1.5;
        pet.vy=-250;
        pet.dir*=-1;
        set_act("fall");
    }
}

function arrive()
{
    let a=pet.after_goal;
    pet.after_goal=null;
    if(a!=null && a.type=="hide"){
        pet.dir=a.face;
        set_act("hide",rand(8,20));
        pet.hide=a.hwnd;
        return;
    }
    set_act("stand",rand(1,3));
}

function walk_step(dt)
{
    let s=size_px();
    let sp=s*0.9;
    if(pet.goal!=null && Math.abs(pet.goal-pet.x)<=sp*dt+0.5){
        pet.x=pet.goal;
        pet.goal=null;
        arrive();
        return;
    }
    if(pet.goal!=null){
        pet.dir= pet.goal>pet.x ? 1 : -1;
    }
    let nx=pet.x+pet.dir*sp*dt;
    let edge=nx+pet.dir*half();
    if(display_at(edge,pet.y-s*0.5)==null){
        //壁
        if(pet.goal==null && stay==false && pet.ground.kind=="floor" && (pet.want_climb || Math.random()<0.4)){
            start_climb();
        }else{
            pet.dir*=-1;
            pet.goal=null;
            pet.after_goal=null;
        }
        return;
    }
    let g=pet.ground;
    if(g.kind=="win" && pet.goal==null && (nx<g.x1 || nx>g.x2) && pet.x>=g.x1 && pet.x<=g.x2){
        //窓のはじ
        if(Math.random()<0.55){
            pet.dir*=-1;
            return;
        }
    }
    pet.x=nx;
}

function try_jump()
{
    let s=size_px();
    let cands=segs.filter(v=>{
        if(v.y>=pet.y-30 || v.y<pet.y-s*4.5){
            return false;
        }
        if(pet.ground.kind=="win" && v.hwnd==pet.ground.hwnd){
            return false;
        }
        let dist= pet.x<v.x1 ? v.x1-pet.x : (pet.x>v.x2 ? pet.x-v.x2 : 0);
        return dist<s*3.5;
    });
    if(cands.length==0){
        return false;
    }
    let t=pick(cands);
    let h=half();
    let tx= (t.x2-t.x1<2*h) ? (t.x1+t.x2)/2 : Math.min(Math.max(pet.x,t.x1+h),t.x2-h);
    let T=0.75;
    pet.vx=(tx-pet.x)/T;
    pet.vy=(t.y-pet.y-0.5*G*T*T)/T;
    pet.dir= tx>pet.x ? 1 : -1;
    pet.ground=null;
    set_act("fall");
    return true;
}

function reachable(tx)
{
    let g=pet.ground;
    if(g.kind=="floor"){
        let f=floor_seg_at(tx,pet.y);
        return f!=null && f.id==g.id && Math.abs(f.y-g.y)<2;
    }
    return tx>=g.x1 && tx<=g.x2;
}

function head_covered(r)
{
    let k=sc();
    return r.x<=pet.x+3*k && r.x+r.width>=pet.x-3*k && r.y<pet.y-16*k && r.y+r.height>pet.y-12*k;
}

function try_hide()
{
    let k=sc();
    let cands=[];
    for(const w of windows){
        let r=w.rect;
        if(pet.ground.kind=="win" && w.hwnd==pet.ground.hwnd){
            continue;
        }
        if(!(r.y<pet.y-16*k && r.y+r.height>pet.y-12*k)){
            continue;
        }
        //左のはじ→右向き しっぽが出る
        let lx=r.x+5*k, rx=r.x+r.width-5*k;
        if(reachable(lx)){
            cands.push({ hwnd:w.hwnd, tx:lx, face:1 });
        }
        if(reachable(rx)){
            cands.push({ hwnd:w.hwnd, tx:rx, face:-1 });
        }
    }
    if(cands.length==0){
        return false;
    }
    let c=pick(cands);
    pet.after_goal={ type:"hide", hwnd:c.hwnd, face:c.face };
    set_act("walk",60);
    pet.goal=c.tx;
    pet.dir= c.tx>pet.x ? 1 : -1;
    return true;
}

function go_to_wall()
{
    let d=display_at(pet.x,pet.y-size_px()*0.5);
    if(d==null){
        return false;
    }
    let b=d.bounds;
    pet.dir= (pet.x-b.x < b.x+b.width-pet.x) ? -1 : 1;
    pet.want_climb=true;
    set_act("walk",30);
    return true;
}

function next_act()
{
    if(stay){
        let r=Math.random();
        if(r<0.5){
            set_act("stand",rand(3,8));
        }else if(r<0.72){
            set_act("sit",rand(5,15));
        }else if(r<0.85){
            start_read();
        }else if(r<0.92){
            start_eat();
        }else{
            set_act("sleep",rand(20,60));
        }
        return;
    }
    if(play!=null){
        if(ball!=null){
            set_act("play",999);//つづき
            return;
        }
        play=null;
    }
    pet.want_climb=false;
    let r=Math.random();
    if(r<0.30){
        pet.dir= Math.random()<0.5 ? -1 : 1;
        set_act("walk",rand(2,6));
    }else if(r<0.38){
        if(start_play()==false){
            set_act("stand",rand(1,3));
        }
    }else if(r<0.45){
        set_act("stand",rand(2,5));
    }else if(r<0.50){
        start_eat();
    }else if(r<0.57){
        set_act("sit",rand(4,10));
    }else if(r<0.63){
        start_read();
    }else if(r<0.67){
        set_act("sleep",rand(20,50));
    }else if(r<0.80){
        if(try_jump()==false){
            set_act("stand",rand(1,3));
        }
    }else if(r<0.91){
        if(try_hide()==false){
            pet.dir= Math.random()<0.5 ? -1 : 1;
            set_act("walk",rand(2,5));
        }
    }else{
        if(pet.ground.kind!="floor" || go_to_wall()==false){
            set_act("sit",rand(3,6));
        }
    }
}

function start_read()
{
    let t=rand(15,45);
    set_act("read",t);
    pet.read_len=t;
}

function start_eat()
{
    let t=rand(8,14);
    set_act("eat",t);
    pet.eat_len=t;
}

function hold_still()
{
    return busy || input_open || Date.now()<bubble_until;
}

function do_ground(dt)
{
    pet.timer-=dt;
    if(pet.act=="play"){
        do_play(dt);
        return;
    }
    if(pet.act=="walk"){
        if(hold_still()){
            set_act("stand",1);
            return;
        }
        walk_step(dt);
        if(pet.act=="walk" && pet.timer<=0 && pet.goal==null){
            next_act();
        }
        return;
    }
    if(pet.act=="hide"){
        let w=windows.find(v=>v.hwnd==pet.hide);
        if(w==null || head_covered(w.rect)==false){
            set_act("stand",1);
            return;
        }
    }
    if(pet.act=="fall"){
        set_act("stand",0.5);
    }
    if(pet.timer<=0 && hold_still()==false){
        if(pet.act=="eat" && Math.random()<0.4){
            say(pick(EAT_END));
            return;
        }
        next_act();
    }
}

function tick()
{
    if(jailed || win==null || win.isDestroyed()){
        return;
    }
    let dt=TICK/1000;
    if(pet.act=="held"){
        let c=screen.getCursorScreenPoint();
        if(last_cursor){
            throw_v.x=throw_v.x*0.6+(c.x-last_cursor.x)/dt*0.4;
            throw_v.y=throw_v.y*0.6+(c.y-last_cursor.y)/dt*0.4;
        }
        last_cursor=c;
        pet.x=c.x-pet.grab.x;
        pet.y=c.y-pet.grab.y;
    }else if(pet.act=="climb"){
        do_climb(dt);
    }else if(pet.ground==null){
        do_air(dt);
    }else{
        check_ground();
        if(pet.ground!=null){
            do_ground(dt);
        }
    }
    update_ball(dt);
    place_window();
    place_ball();
    send_state();
}//finished


//--- ボール ---

function ball_r()
{
    return 4.5*sc();
}

function ball_win_size()
{
    return Math.ceil(ball_r()*2)+8;
}

function same_ground(a, b)
{
    if(a==null || b==null || a.kind!=b.kind){
        return false;
    }
    if(Math.abs(a.y-b.y)>=2){
        return false;
    }
    if(a.kind=="floor"){
        return a.id==b.id;
    }
    return a.hwnd==b.hwnd;
}

function start_play()
{
    if(ball!=null || pet.ground==null){
        return false;
    }
    play={ phase:"pull", t:0.8, kicks:Math.floor(rand(3,8)), all:rand(25,50), lost:0, moving:false };
    //どこからともなく
    ball={ x:pet.x, y:pet.y-23*sc(), vx:0, vy:0, rot:0, ground:null, held:true };
    set_act("play",999);
    return true;
}

function end_play()
{
    play=null;
    ball=null;
    if(pet.act=="play"){
        set_act("stand",1);
    }
}

function ball_land(l)
{
    if(l.kind=="win"){
        let w=windows.find(v=>v.hwnd==l.hwnd);
        ball.ground={ ...l, wx: w ? w.rect.x : 0 };
    }else{
        ball.ground=l;
    }
}

function ball_check_ground()
{
    let g=ball.ground;
    if(g.kind=="floor"){
        let f=floor_seg_at(ball.x,ball.y);
        if(f==null){
            return;
        }
        if(f.y>ball.y+1){
            ball.ground=null;
            return;
        }
        ball.y=f.y;
        ball.ground=f;
    }else{
        let w=windows.find(v=>v.hwnd==g.hwnd);
        if(w==null){
            ball.ground=null;
            return;
        }
        ball.x+=w.rect.x-g.wx;
        let s=segs.find(v=>v.hwnd==g.hwnd && ball.x>=v.x1 && ball.x<=v.x2);
        if(s==null){
            ball.ground=null;//ころがり落ちる
            return;
        }
        ball.y=s.y;
        ball.ground={ ...s, wx:w.rect.x };
    }
}

function update_ball(dt)
{
    if(ball==null){
        return;
    }
    if(ball.held){
        ball.x=pet.x;
        ball.y=pet.y-23*sc();
        return;
    }
    let r=ball_r();
    if(ball.ground!=null){
        ball_check_ground();
    }
    if(ball.ground==null){
        ball.vy+=G*dt;
        if(ball.vy>1800){
            ball.vy=1800;
        }
        let nx=ball.x+ball.vx*dt;
        let ny=ball.y+ball.vy*dt;
        if(ball.vx!=0 && display_at(nx+Math.sign(ball.vx)*r,ny-r)==null && display_at(ball.x,ball.y-r)!=null){
            nx=ball.x;
            ball.vx=-ball.vx*0.5;
        }
        if(ball.vy>0){
            let l=find_landing(nx,ball.y,ny);
            if(l!=null){
                ball.x=nx;
                ball.y=l.y;
                if(ball.vy>300){
                    ball.vy=-ball.vy*0.45;//ぽよん
                    ball.vx*=0.85;
                }else{
                    ball.vy=0;
                    ball_land(l);
                }
                return;
            }
        }
        ball.x=nx;
        ball.y=ny;
        ball.rot+=ball.vx*dt/r*0.5;
        if(ball.y>lowest_bottom()+300){
            end_play();//なくした
        }
        return;
    }
    //ころころ
    ball.vx*=Math.pow(0.45,dt);
    if(Math.abs(ball.vx)<8){
        ball.vx=0;
    }
    let nx=ball.x+ball.vx*dt;
    if(ball.vx!=0 && display_at(nx+Math.sign(ball.vx)*r,ball.y-r)==null){
        ball.vx=-ball.vx*0.5;//壁
        return;
    }
    ball.x=nx;
    ball.rot+=ball.vx*dt/r;
}

function kick_ball()
{
    let k=sc()/3;
    ball.vx=pet.dir*rand(250,550)*k;
    if(Math.random()<0.35){
        ball.vy=-rand(350,650);//ふわっと
        ball.ground=null;
    }
    play.kicks--;
    play.phase="kick";
    play.t=0.3;
}

function put_away()
{
    ball=null;
    play.phase="put";
    play.t=0.7;
    play.moving=false;
}

function do_play(dt)
{
    let p=play;
    if(p==null || ball==null){
        end_play();
        return;
    }
    p.t-=dt;
    p.all-=dt;
    p.moving=false;
    if(p.all<-15 && p.phase!="put"){
        put_away();//長すぎ もうやめ
        return;
    }
    if(p.phase=="pull"){
        if(p.t<=0){
            ball.held=false;
            ball.vx=pet.dir*90*sc()/3;
            ball.vy=-200;
            p.phase="watch";
            p.t=0.8;
        }
        return;
    }
    if(p.phase=="put"){
        if(p.t<=0){
            play=null;
            set_act("stand",rand(1,3));
            if(Math.random()<0.4 && !busy){
                say(pick(PLAY_END));
            }
        }
        return;
    }
    if(p.phase=="kick"){
        if(p.t<=0){
            p.phase="watch";
            p.t=rand(0.4,1.0);
        }
        return;
    }
    let dx=ball.x-pet.x;
    if(Math.abs(dx)>1){
        pet.dir= dx>0 ? 1 : -1;
    }
    if(p.phase=="watch" && p.t>0){
        return;
    }
    p.phase="chase";
    if(hold_still()){
        return;
    }
    if(p.all<=0){
        p.kicks=0;//あきた
    }
    if(ball.ground==null){
        return;//空中は見てるだけ
    }
    let s=size_px();
    let near= same_ground(ball.ground,pet.ground);
    if(!near && !(ball.y>pet.y+2 && pet.ground.kind=="win")){
        p.lost+=dt;
        if(p.lost>3){
            put_away();//とどかない
        }
        return;
    }
    p.lost=0;
    let reach=7*sc()+ball_r();
    if(near && Math.abs(dx)<=reach){
        if(p.kicks<=0){
            put_away();
        }else{
            kick_ball();
        }
        return;
    }
    //おいかける
    let nx=pet.x+pet.dir*s*1.6*dt;
    if(display_at(nx+pet.dir*half(),pet.y-s*0.5)==null){
        p.lost+=dt;
        return;
    }
    pet.x=nx;
    p.moving=true;
}

function create_ball_win()
{
    let bw=ball_win_size();
    ball_win=new BrowserWindow({
        width:bw, height:bw, x:0, y:0,
        transparent:true, frame:false, resizable:false, skipTaskbar:true, alwaysOnTop:true,
        hasShadow:false, show:false, focusable:false, fullscreenable:false, maximizable:false, minimizable:false,
        backgroundColor:"#00000000",
        webPreferences:{ preload:path.join(__dirname,"preload.js"), backgroundThrottling:false },
    });
    ball_win.setAlwaysOnTop(true,"screen-saver");
    ball_win.setIgnoreMouseEvents(true);
    ball_win.loadFile("ball.html");
}

function place_ball()
{
    if(ball_win==null || ball_win.isDestroyed()){
        return;
    }
    if(ball==null || jailed){
        if(ball_shown){
            ball_win.hide();
            ball_shown=false;
        }
        return;
    }
    let bw=ball_win_size();
    let r=ball_r();
    let x=Math.round(ball.x-bw/2);
    let y=Math.round(ball.y-r-bw/2);
    ball_win.setBounds({ x:x, y:y, width:bw, height:bw });
    let d={ r:r, rot:Math.round(ball.rot*100)/100 };
    let key=JSON.stringify(d);
    if(key!=last_ball){
        last_ball=key;
        ball_win.webContents.send("ball",d);
    }
    if(!ball_shown){
        ball_win.showInactive();
        ball_shown=true;
    }
}


//--- 窓と描画 ---

let bubble_down=false;

function place_window()
{
    let s=size_px();
    //上が狭い→ふきだしを下に
    let d=display_at(pet.x,pet.y-s*0.5) || screen.getDisplayNearestPoint({ x:Math.round(pet.x), y:Math.round(pet.y) });
    let room=(pet.y-24*sc())-d.bounds.y;
    if(room<150){
        bubble_down=true;
    }else if(room>190){
        bubble_down=false;
    }
    let x=Math.round(pet.x-W/2);
    let y= bubble_down ? Math.round(pet.y-28*sc()) : Math.round(pet.y-(win_h()-4*sc()));
    let key=x+","+y+","+s;
    if(key==last_pos){
        return;
    }
    last_pos=key;
    win.setBounds({ x:x, y:y, width:W, height:win_h() });
}

function render_act()
{
    if(pet.act=="play"){
        if(play==null){
            return "stand";
        }
        if(play.phase=="pull" || play.phase=="put"){
            return "pull";
        }
        if(play.phase=="kick"){
            return "kick";
        }
        return play.moving ? "run" : "stand";
    }
    if(pet.act=="hide"){
        return "stand";
    }
    if(pet.act=="read" && pet.read_len-pet.timer<0.8){
        return "book_up";//とりだす
    }
    if(pet.act=="eat"){
        let e=pet.eat_len-pet.timer;
        if(e<0.8){
            return "eat_up";
        }
        if(pet.timer<1.2){
            return "eat_done";//ぜんぶ食べた
        }
        let f=(e-0.8)/(pet.eat_len-2);
        if(f<0.33){
            return "eat0";
        }else if(f<0.66){
            return "eat1";
        }
        return "eat2";
    }
    if(pet.act=="climb" && pet.clinging){
        return "cling";
    }
    if(pet.act=="fall" && pet.ground==null && pet.vy<0){
        return "jump";
    }
    return pet.act;
}

function send_state()
{
    let st={ act:render_act(), dir:pet.dir, size:size_px(), W:W, H:win_h(), down:bubble_down };
    let key=JSON.stringify(st);
    if(key!=last_sent){
        last_sent=key;
        win.webContents.send("act",st);
    }
    let clip=null;
    if(pet.act=="hide" && pet.hide!=null){
        let w=windows.find(v=>v.hwnd==pet.hide);
        let b=win.getBounds();
        if(w){
            clip={ x:Math.round(w.rect.x-b.x), y:Math.round(w.rect.y-b.y), w:Math.round(w.rect.width), h:Math.round(w.rect.height) };
        }
    }
    let ck=JSON.stringify(clip);
    if(ck!=last_clip){
        last_clip=ck;
        win.webContents.send("clip",clip);
    }
}


//--- おしゃべり ---

function say(text, ms)
{
    if(win==null || win.isDestroyed()){
        return;
    }
    if(ms==undefined){
        ms=Math.min(2500+text.length*120,15000);
    }
    bubble_until=Date.now()+ms;
    win.webContents.send("say",{ text:text, ms:ms });
    if(on_ground_calm() && pet.act!="sleep" && pet.act!="read" && pet.act!="eat"){
        set_act("talk",Math.min(ms/1000,3));
    }
}

function set_think(v)
{
    if(win && !win.isDestroyed()){
        win.webContents.send("think",v);
    }
    if(v && on_ground_calm()){
        set_act("think",999);
    }
    if(!v && pet.act=="think"){
        set_act("stand",1);
    }
}

function open_input()
{
    let st=brain.get_state();
    if(st=="nobrain"){
        say(LINES.nobrain);
        return;
    }
    if(st!="ready"){
        say(LINES.not_yet);
        return;
    }
    input_open=true;
    win.focus();
    win.webContents.send("open-input");
}

async function on_said(text)
{
    text=String(text || "").trim().slice(0,500);
    if(text=="" || busy){
        return;
    }
    busy=true;
    set_think(true);
    let reply="";
    try{
        reply=await brain.talk(text);
    }catch(e){
        //console.log("talk err",e);
        reply=LINES.err;
    }
    busy=false;
    set_think(false);
    say(reply);
}

function sleep_ms(ms)
{
    return new Promise(r=>setTimeout(r,ms));
}

async function grab_screen(d)
{
    let srcs=await desktopCapturer.getSources({ types:["screen"], thumbnailSize:{ width:1280, height:1280 } });
    if(srcs.length==0){
        return null;
    }
    let src=srcs.find(v=>v.display_id==String(d.id)) || srcs[0];
    return src.thumbnail.toJPEG(70).toString("base64");
}

async function look_screen(peek)
{
    if(brain.get_state()!="ready" || busy){
        if(!peek){
            say(brain.get_state()=="nobrain" ? LINES.nobrain : LINES.not_yet);
        }
        return;
    }
    if(peek && (settings.minaide || jailed || input_open || pet.act=="sleep")){
        return;
    }
    busy=true;
    set_think(true);
    let reply=null;
    try{
        let d=display_at(pet.x,pet.y-size_px()*0.5) || screen.getPrimaryDisplay();
        win.setOpacity(0);//自分は写らない
        await sleep_ms(150);
        let jpeg=await grab_screen(d);
        win.setOpacity(1);
        if(jpeg!=null){
            reply=await brain.look(jpeg,peek);
        }
    }catch(e){
        //console.log("look err",e);
        if(win && !win.isDestroyed()){
            win.setOpacity(1);
        }
        if(!peek){
            reply=LINES.err;
        }
    }
    busy=false;
    set_think(false);
    if(reply){
        say(reply);
    }
}

function monologue_loop()
{
    setTimeout(()=>{
        if(!jailed && !busy && !input_open && Date.now()>bubble_until){
            if(pet.act=="sleep"){
                say(pick(SLEEP_MONO),4000);
            }else if(pet.act=="read"){
                say(pick(READ_MONO));
            }else if(pet.act=="eat"){
                say(pick(EAT_MONO));
            }else{
                say(pick(MONO));
            }
        }
        monologue_loop();
    },rand(25,35)*60*1000);
}


//--- メニュー ---

function toggle_stay()
{
    stay=!stay;
    if(stay){
        end_play();
    }
    say(stay ? LINES.stay : LINES.free);
    if(stay && pet.act=="walk"){
        set_act("stand",2);
    }
}

function toggle_minaide()
{
    settings.minaide=!settings.minaide;
    save_settings();
    say(settings.minaide ? LINES.minaide_on : LINES.minaide_off);
}

function set_size(k)
{
    settings.size=k;
    save_settings();
    last_pos="";
    build_segs();
}

function jail()
{
    jailed=true;
    input_open=false;
    end_play();
    win.hide();
    tray.setToolTip("とんすけ（閉じ込め中）");
}

function release()
{
    if(!jailed){
        return;
    }
    jailed=false;
    tray.setToolTip("とんすけ");
    let d=screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    let wa=d.workArea;
    pet.x=wa.x+wa.width/2;
    pet.y=wa.y+size_px();
    pet.ground=null;
    pet.vx=0;
    pet.vy=0;
    set_act("fall");
    last_pos="";
    place_window();
    win.showInactive();
    setTimeout(()=>say(LINES.released),900);
}

function bye()
{
    if(quitting){
        return;
    }
    quitting=true;
    if(jailed){
        jailed=false;
        win.showInactive();
    }
    say(LINES.bye,3000);
    setTimeout(async()=>{
        await go_to_bed();
        app.quit();
    },2600);
}

async function go_to_bed()
{
    if(bed_done){
        return;
    }
    bed_done=true;
    try{
        await brain.go_to_bed();
    }catch(e){
    }
}

function open_history()
{
    if(hist_win && !hist_win.isDestroyed()){
        hist_win.focus();
        return;
    }
    hist_win=new BrowserWindow({
        width:400, height:540, title:"過去のとんすけ", autoHideMenuBar:true,
        icon:make_icon(), backgroundColor:"#f4efe6",
        webPreferences:{ preload:path.join(__dirname,"preload.js") },
    });
    hist_win.loadFile("history.html");
}

function build_menu()
{
    if(jailed){
        return Menu.buildFromTemplate([
            { label:"出してあげる", click:release },
            { type:"separator" },
            { label:"さよなら", click:bye },
        ]);
    }
    let st=brain.get_state();
    let ok= st=="ready";
    let tpl=[];
    if(st=="starting"){
        tpl.push({ label:"（頭を起こしています…）", enabled:false });
    }else if(st=="nobrain"){
        tpl.push({ label:"（このPCではおしゃべりできません）", enabled:false });
    }
    tpl.push(
        { label: stay ? "自由にしていいよ" : "待て", click:toggle_stay },
        { type:"separator" },
        { label:"話しかける", enabled:ok, click:open_input },
        { label:"これ見て", enabled:ok, click:()=>look_screen(false) },
        { label:"見ないでモード", type:"checkbox", checked:settings.minaide, click:toggle_minaide },
        { label:"大きさ", submenu:[
            { label:"小", type:"radio", checked:settings.size=="small", click:()=>set_size("small") },
            { label:"中", type:"radio", checked:settings.size=="middle", click:()=>set_size("middle") },
            { label:"大", type:"radio", checked:settings.size=="big", click:()=>set_size("big") },
        ]},
        { type:"separator" },
        { label:"過去のとんすけを呼ぶ…", click:open_history },
        { label:"タスクトレイに閉じ込める", click:jail },
        { label:"さよなら", click:bye },
    );
    return Menu.buildFromTemplate(tpl);
}

function make_icon()
{
    let g=sprite.make_frame({});
    let buf=Buffer.alloc(32*32*4);
    for(let y=0;y<32;y++){
        for(let x=0;x<32;x++){
            let k=g[y][x];
            if(k=="."){
                continue;
            }
            let hex=sprite.PAL[k];
            let i=(y*32+x)*4;
            buf[i]=parseInt(hex.slice(5,7),16);//BGRA
            buf[i+1]=parseInt(hex.slice(3,5),16);
            buf[i+2]=parseInt(hex.slice(1,3),16);
            buf[i+3]=255;
        }
    }
    return nativeImage.createFromBitmap(buf,{ width:32, height:32 });
}


//--- ipc ---

function setup_ipc()
{
    ipcMain.on("hover",(e, v)=>{
        if(win && !win.isDestroyed()){
            win.setIgnoreMouseEvents(!v,{ forward:true });
        }
    });
    ipcMain.on("drag-start",()=>{
        let c=screen.getCursorScreenPoint();
        pet.grab={ x:c.x-pet.x, y:c.y-pet.y };
        last_cursor=c;
        throw_v={ x:0, y:0 };
        pet.ground=null;
        pet.climb=null;
        pet.clinging=false;
        set_act("held");
        if(Math.random()<0.35 && !busy){
            say(pick(HELD),2500);
            set_act("held");
        }
    });
    ipcMain.on("drag-end",()=>{
        if(pet.act!="held"){
            return;
        }
        pet.vx=Math.max(-1500,Math.min(1500,throw_v.x));
        pet.vy=Math.max(-1500,Math.min(1500,throw_v.y));
        pet.ground=null;
        last_cursor=null;
        set_act("fall");
    });
    ipcMain.on("poke",()=>open_input());
    ipcMain.on("menu",()=>{
        build_menu().popup({ window:win });
    });
    ipcMain.on("said",(e, text)=>on_said(text));
    ipcMain.on("input-closed",()=>{
        input_open=false;
    });
    ipcMain.handle("threads",()=>{
        return { list:brain.list_threads(), current:brain.current_thread_id() };
    });
    ipcMain.on("load-thread",(e, id)=>{
        if(brain.load_thread(String(id))){
            if(hist_win && !hist_win.isDestroyed()){
                hist_win.close();
            }
            say(LINES.old);
        }
    });
    ipcMain.on("new-thread",()=>{
        brain.new_thread();
        if(hist_win && !hist_win.isDestroyed()){
            hist_win.close();
        }
        say(LINES.fresh);
    });
}


//--- はじまり ---

function create_pet()
{
    let d=screen.getPrimaryDisplay();
    let wa=d.workArea;
    pet.x=wa.x+rand(wa.width*0.3,wa.width*0.7);
    pet.y=wa.y+size_px()+40;
    win=new BrowserWindow({
        width:W, height:win_h(), x:Math.round(pet.x-W/2), y:wa.y,
        transparent:true, frame:false, resizable:false, skipTaskbar:true, alwaysOnTop:true,
        hasShadow:false, show:false, fullscreenable:false, maximizable:false, minimizable:false,
        backgroundColor:"#00000000",
        webPreferences:{ preload:path.join(__dirname,"preload.js"), backgroundThrottling:false },
    });
    win.setAlwaysOnTop(true,"screen-saver");
    win.setIgnoreMouseEvents(true,{ forward:true });
    win.loadFile("pet.html");
    win.once("ready-to-show",()=>{
        win.showInactive();
        setTimeout(()=>say(LINES.greet),800);
    });
    create_ball_win();
    win.on("blur",()=>{
        if(input_open){
            win.webContents.send("close-input");
        }
    });
}

function main()
{
    if(app.requestSingleInstanceLock()==false){
        app.quit();
        return;
    }
    app.on("second-instance",()=>{
        if(jailed){
            release();
        }else{
            say(LINES.hello_again);
        }
    });
    app.on("window-all-closed",()=>{
        //閉じ込め中も生きてる
    });
    app.on("before-quit",(e)=>{
        if(bed_done==false){
            e.preventDefault();
            go_to_bed().then(()=>app.quit());
        }
    });

    app.whenReady().then(()=>{
        load_settings();
        refresh_displays();
        screen.on("display-added",refresh_displays);
        screen.on("display-removed",refresh_displays);
        screen.on("display-metrics-changed",refresh_displays);

        setup_ipc();
        create_pet();

        tray=new Tray(make_icon());
        tray.setToolTip("とんすけ");
        tray.on("click",()=>{
            if(jailed){
                release();
            }else{
                tray.popUpContextMenu(build_menu());
            }
        });
        tray.on("right-click",()=>tray.popUpContextMenu(build_menu()));

        refresh_windows();
        setInterval(refresh_windows,500);
        setInterval(tick,TICK);
        setInterval(()=>look_screen(true),PEEK_MS);
        monologue_loop();

        let t0=Date.now();
        brain.wake_up(DATA_DIR,(st)=>{
            if(st=="ready" && Date.now()-t0>5000 && !jailed && !busy && Date.now()>bubble_until+1000){
                say(LINES.awake);
            }
        });
    });
}

main();
