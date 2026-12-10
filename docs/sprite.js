//とんすけのドット絵 32x32
//main(require)とpet.html(scriptタグ)両方で使う
(function(root){

const PAL={
    o:"#4a2418",//輪郭
    O:"#e07a4f",
    d:"#b8573a",//影
    l:"#f7c7a3",//おなか
    h:"#f3e3c3",//ツノ
    e:"#1e1412",
    w:"#ffffff",
    g:"#3a3552",//メガネ
    L:"#cfe8f5",
    p:"#f29a8a",
    b:"#5b7fc4",//本
    B:"#3f5c98",
    P:"#fff6e0",
    R:"#fbfaf5",//ごはん
    r:"#e3ddd0",
    n:"#26332b",//のり
};
const N=32;
const FEET=28;//足の下のy

function blank()
{
    let g=[];
    for(let y=0;y<N;y++){
        g.push(Array(N).fill("."));
    }
    return g;
}

function put(g, x, y, c)
{
    if(x>=0 && x<N && y>=0 && y<N){
        g[y][x]=c;
    }
}

function make_frame(op)
{
    op=op || {};
    let bob=op.bob || 0;
    let g=blank();
    const Y=(y)=>y+bob;

    //からだ
    let x0=8, x1=23, y0=8, y1=24, r=5;
    for(let y=y0;y<=y1;y++){
        for(let x=x0;x<=x1;x++){
            let cx= x<x0+r ? x0+r : (x>x1-r ? x1-r : x);
            let cy= y<y0+r ? y0+r : (y>y1-r ? y1-r : y);
            if((x-cx)*(x-cx)+(y-cy)*(y-cy)<=r*r+1){
                put(g,x,Y(y), y>=22 ? "d" : "O");
            }
        }
    }
    //おなか
    for(let y=18;y<=24;y++){
        for(let x=11;x<=20;x++){
            let a=(x-15.5)/4.5, b=(y-21.5)/3.2;
            if(a*a+b*b<=1 && Y(y)<N && g[Y(y)][x]!="."){
                put(g,x,Y(y),"l");
            }
        }
    }
    //ツノ
    [[9,5],[9,6],[10,6],[10,7],[11,7],[22,5],[22,6],[21,6],[21,7],[20,7]].forEach(([x,y])=>put(g,x,Y(y),"h"));
    put(g,15,Y(7),"d"); put(g,16,Y(7),"d");

    //腕
    if(op.book){
        //本のとこで持つ
    }else if(op.arms_up){
        let a=op.arm_l || 0, b=op.arm_r || 0;
        [[6,11],[7,11],[6,12],[7,12],[7,13]].forEach(([x,y])=>put(g,x,Y(y+a),"O"));
        [[24,11],[25,11],[24,12],[25,12],[24,13]].forEach(([x,y])=>put(g,x,Y(y+b),"O"));
    }else{
        let a=op.arm_l || 0, b=op.arm_r || 0;
        [[6,17],[7,17],[6,18],[7,18]].forEach(([x,y])=>put(g,x,Y(y+a),"O"));
        [[24,17],[25,17],[24,18],[25,18]].forEach(([x,y])=>put(g,x,Y(y+b),"O"));
    }

    //足
    if(op.sit){
        //前に投げ出す
        for(let x=8;x<=12;x++){ put(g,x,26,"d"); put(g,x,27,"d"); }
        for(let x=19;x<=23;x++){ put(g,x,26,"d"); put(g,x,27,"d"); }
    }else if(op.kick){
        //右足で蹴る
        for(let x=10;x<=13;x++){ for(let y=25;y<=27;y++){ put(g,x,y,"d"); } }
        for(let x=22;x<=25;x++){ for(let y=22;y<=24;y++){ put(g,x,Y(y),"d"); } }
        put(g,26,Y(23),"d");
    }else if(op.dangle){
        //ぶらーん
        let a=op.leg_l || 0, b=op.leg_r || 0;
        for(let x=11;x<=13;x++){ for(let y=25;y<=28+a;y++){ put(g,x,Y(y),"d"); } }
        for(let x=18;x<=20;x++){ for(let y=25;y<=28+b;y++){ put(g,x,Y(y),"d"); } }
    }else{
        let a=op.leg_l || 0, b=op.leg_r || 0;
        for(let x=10;x<=13;x++){ for(let y=25;y<=27-a;y++){ put(g,x,y,"d"); } }
        for(let x=18;x<=21;x++){ for(let y=25;y<=27-b;y++){ put(g,x,y,"d"); } }
        if(bob<0){
            for(let x=10;x<=13;x++){ put(g,x,24,"d"); }
            for(let x=18;x<=21;x++){ put(g,x,24,"d"); }
        }
    }

    //しっぽ
    let tail=op.tail || 0;
    [[5,21],[6,21],[7,21],[4,22],[5,22],[6,22],[7,22],[3,23],[4,23],[5,23],[6,23],[7,23]].forEach(([x,y])=>put(g,x,Y(y),"O"));
    put(g,2,Y(22-tail),"h"); put(g,3,Y(22-tail),"h"); put(g,2,Y(21-tail),"h");

    //メガネ
    const ring=(lx)=>{
        for(let x=lx+1;x<=lx+3;x++){ put(g,x,Y(12),"g"); put(g,x,Y(16),"g"); }
        for(let y=13;y<=15;y++){ put(g,lx,Y(y),"g"); put(g,lx+4,Y(y),"g"); }
        for(let x=lx+1;x<=lx+3;x++){ for(let y=13;y<=15;y++){ put(g,x,Y(y),"L"); } }
    };
    ring(9); ring(17);
    put(g,14,Y(13),"g"); put(g,15,Y(13),"g"); put(g,16,Y(13),"g");

    //目
    let eyes=op.eyes || "normal";
    if(eyes=="closed"){
        for(const ex of [11,19]){
            put(g,ex-1,Y(15),"e"); put(g,ex,Y(15),"e"); put(g,ex+1,Y(15),"e");
        }
    }else if(eyes=="squeeze"){
        //> <
        put(g,10,Y(13),"e"); put(g,11,Y(14),"e"); put(g,10,Y(15),"e");
        put(g,20,Y(13),"e"); put(g,19,Y(14),"e"); put(g,20,Y(15),"e");
    }else if(eyes=="happy"){
        //^ ^
        for(const ex of [11,19]){
            put(g,ex-1,Y(15),"e"); put(g,ex,Y(14),"e"); put(g,ex+1,Y(14),"e"); put(g,ex+2,Y(15),"e");
        }
    }else if(eyes=="down"){
        for(const ex of [11,19]){
            put(g,ex,Y(15),"e"); put(g,ex+1,Y(15),"e");
        }
    }else{
        let lx=eyes=="left" ? -1 : 0;
        for(const ex of [11,19]){
            put(g,ex+lx,Y(14),"e"); put(g,ex+1+lx,Y(14),"e"); put(g,ex+lx,Y(15),"e"); put(g,ex+1+lx,Y(15),"e");
            put(g,ex+1+lx,Y(14),"w");
        }
    }
    if(op.glint){
        put(g,10,Y(13),"w"); put(g,18,Y(13),"w");
    }

    //ほっぺ
    put(g,9,Y(18),"p"); put(g,10,Y(18),"p"); put(g,21,Y(18),"p"); put(g,22,Y(18),"p");

    //くち
    let mouth=op.mouth || "smirk";
    if(mouth=="open"){
        put(g,15,Y(18),"e"); put(g,16,Y(18),"e"); put(g,15,Y(19),"e"); put(g,16,Y(19),"e");
        put(g,17,Y(18),"w");
    }else if(mouth=="flat"){
        put(g,15,Y(19),"e"); put(g,16,Y(19),"e"); put(g,17,Y(19),"e");
    }else{
        put(g,14,Y(18),"e"); put(g,15,Y(19),"e"); put(g,16,Y(19),"e"); put(g,17,Y(19),"e"); put(g,18,Y(18),"e");
        put(g,17,Y(20),"w");
    }

    //本 ひざの上
    if(op.book){
        for(let y=20;y<=25;y++){
            for(let x=10;x<=21;x++){
                put(g,x,Y(y), (x==15 || x==16) ? "B" : "b");
            }
        }
        put(g,12,Y(22),"P"); put(g,13,Y(22),"P");//タイトル
        put(g,18,Y(22),"P"); put(g,19,Y(22),"P");
        if(op.flip){
            for(let y=17;y<=19;y++){
                for(let x=17;x<=20;x++){
                    put(g,x,Y(y),"P");
                }
            }
        }
        //[[8,21],[9,21],[8,22],[9,22],[22,21],[23,21],[22,22],[23,22]].forEach(([x,y])=>put(g,x,Y(y),"O"));
        //↑体にまざって見えない 本の上に指
        [[9,21],[10,21],[10,22],[21,21],[22,21],[21,22]].forEach(([x,y])=>put(g,x,Y(y),"O"));
    }
    //おにぎり 口の前 biteでかじる
    if(op.onigiri){
        let bite=op.bite || 0;
        let tri=[[15,16],[14,17],[13,18],[12,19],[12,19],[12,19]];
        let got={};
        for(let i=0;i<6;i++){
            let y=20+i;
            for(let x=tri[i][0];x<=tri[i][1];x++){
                if(bite>=1 && x>=15 && y<=21){
                    continue;
                }
                if(bite>=2 && y<=22){
                    continue;
                }
                let c= (x>=14 && x<=17 && y>=23) ? "n" : (y==25 || x==12 ? "r" : "R");
                put(g,x,Y(y),c);
                got[x+","+y]=true;
            }
        }
        //おなかと同じ色で見えない ふち
        for(const k in got){
            let [x,y]=k.split(",").map(Number);
            for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
                if(!got[(x+dx)+","+(y+dy)]){
                    put(g,x+dx,Y(y+dy),"o");
                }
            }
        }
        [[11,23],[11,24],[20,23],[20,24]].forEach(([x,y])=>put(g,x,Y(y),"O"));
    }
    if(op.onigiri_up){
        let tri=[[15,16],[14,17],[13,18],[12,19]];
        for(let i=0;i<4;i++){
            for(let x=tri[i][0];x<=tri[i][1];x++){
                put(g,x,i, (x>=14 && x<=17 && i>=2) ? "n" : "R");
            }
        }
    }

    //本 頭の上 じゃーん
    if(op.book_up){
        for(let y=0;y<=3;y++){
            for(let x=11;x<=20;x++){
                put(g,x,y, (x==15 || x==16) ? "B" : "b");
            }
        }
        put(g,12,1,"P"); put(g,13,1,"P");
    }

    return add_outline(g);
}//finished

function add_outline(g)
{
    const filled=(x,y)=>x>=0 && x<N && y>=0 && y<N && g[y][x]!="." && g[y][x]!="o";
    let out=g.map(row=>row.slice());
    for(let y=0;y<N;y++){
        for(let x=0;x<N;x++){
            if(g[y][x]=="." && (filled(x-1,y) || filled(x+1,y) || filled(x,y-1) || filled(x,y+1))){
                out[y][x]="o";
            }
        }
    }
    return out;
}


//よじ登り 横向き 右が壁
function make_climb_frame(op)
{
    op=op || {};
    let g=blank();
    let up=op.up || 0;//0か1 どっちの手が上

    let x0=11, x1=23, y0=8, y1=24, r=5;
    for(let y=y0;y<=y1;y++){
        for(let x=x0;x<=x1;x++){
            let cx= x<x0+r ? x0+r : (x>x1-r ? x1-r : x);
            let cy= y<y0+r ? y0+r : (y>y1-r ? y1-r : y);
            if((x-cx)*(x-cx)+(y-cy)*(y-cy)<=r*r+1){
                put(g,x,y, y>=22 ? "d" : "O");
            }
        }
    }
    //おなか 壁がわ
    for(let y=17;y<=23;y++){
        for(let x=20;x<=22;x++){
            if(g[y][x]!="."){
                put(g,x,y,"l");
            }
        }
    }
    //せなかのトゲ
    put(g,10,12,"d"); put(g,10,16,"d");

    //ツノ 上向き
    [[13,5],[13,6],[14,6],[14,7],[19,5],[19,6],[20,6],[20,7]].forEach(([x,y])=>put(g,x,y,"h"));

    //メガネ 横から
    for(let x=15;x<=18;x++){ put(g,x,12,"g"); }
    for(let x=20;x<=21;x++){ put(g,x,11,"g"); put(g,x,15,"g"); }
    for(let y=12;y<=14;y++){ put(g,19,y,"g"); put(g,22,y,"g"); }
    for(let x=20;x<=21;x++){ for(let y=12;y<=14;y++){ put(g,x,y,"L"); } }
    //目 上を見る
    if(op.blink){
        put(g,20,13,"e"); put(g,21,13,"e");
    }else{
        put(g,20,12,"e"); put(g,21,12,"w"); put(g,20,13,"e"); put(g,21,13,"e");
    }
    put(g,21,17,"p"); put(g,22,17,"p");
    put(g,21,19,"e"); put(g,22,19,"e");

    //うで 奥はd
    let hi=[[24,8],[25,8],[24,9],[25,9],[24,10],[25,10],[24,11]];
    let lo=[[24,13],[25,13],[24,14],[25,14],[24,15]];
    if(op.both){
        hi.forEach(([x,y])=>put(g,x,y,"O"));
        lo.forEach(([x,y])=>put(g,x,y-2,"d"));
    }else if(up==0){
        lo.forEach(([x,y])=>put(g,x,y,"d"));
        hi.forEach(([x,y])=>put(g,x,y,"O"));
    }else{
        hi.forEach(([x,y])=>put(g,x,y,"d"));
        lo.forEach(([x,y])=>put(g,x,y,"O"));
    }

    //あし 壁をける
    let bent=[[22,21],[23,21],[24,21],[24,22],[25,22],[24,23],[25,23]];
    let str=[[20,25],[21,25],[22,25],[21,26],[22,26],[23,26],[22,27],[23,27]];
    if(op.both){
        bent.forEach(([x,y])=>put(g,x,y,"d"));
        bent.forEach(([x,y])=>put(g,x,y+2,"d"));
    }else if(up==0){
        bent.forEach(([x,y])=>put(g,x,y,"d"));
        str.forEach(([x,y])=>put(g,x,y,"d"));
    }else{
        bent.forEach(([x,y])=>put(g,x,y+2,"d"));
        str.forEach(([x,y])=>put(g,x,y-1,"d"));
    }

    //しっぽ たれる
    let t=op.tail || 0;
    [[9,21],[10,21],[11,21],[8,22],[9,22],[10,22],[11,22],[7,23],[8,23],[9,23]].forEach(([x,y])=>put(g,x,y,"O"));
    put(g,6,24+t,"O"); put(g,7,24,"O");
    put(g,5,25+t,"h"); put(g,6,25+t,"h");

    return add_outline(g);
}


//アニメ名→コマたち
function build_anims()
{
    let a={};
    a.stand=[ make_frame({}) ];
    a.blink=[ make_frame({ eyes:"closed" }) ];
    a.walk=[
        make_frame({ tail:0 }),
        make_frame({ bob:-1, leg_l:1, arm_l:-1, arm_r:1, tail:1 }),
        make_frame({ tail:0 }),
        make_frame({ bob:-1, leg_r:1, arm_l:1, arm_r:-1, tail:1 }),
    ];
    a.sit=[ make_frame({ bob:3, sit:true }) ];
    a.sit_blink=[ make_frame({ bob:3, sit:true, eyes:"closed" }) ];
    a.sleep=[
        make_frame({ bob:3, sit:true, eyes:"closed", mouth:"flat" }),
        make_frame({ bob:4, sit:true, eyes:"closed", mouth:"flat" }),
    ];
    a.held=[
        make_frame({ arms_up:true, dangle:true, eyes:"squeeze", mouth:"open", tail:1 }),
        make_frame({ arms_up:true, dangle:true, eyes:"squeeze", mouth:"open", arm_l:1, arm_r:-1, leg_l:1, leg_r:-1 }),
    ];
    a.fall=[
        make_frame({ arms_up:true, dangle:true, mouth:"open", tail:1 }),
        make_frame({ arms_up:true, dangle:true, mouth:"open", arm_l:1, arm_r:1 }),
    ];
    /*a.climb=[
        make_frame({ arms_up:true, arm_l:-1, arm_r:1, leg_l:1 }),
        make_frame({ arms_up:true, arm_l:1, arm_r:-1, leg_r:1 }),
    ];*/
    //↑こっち向いてて変 横向きにした
    a.climb=[
        make_climb_frame({ up:0, tail:0 }),
        make_climb_frame({ up:1, tail:1 }),
    ];
    a.cling=[
        make_climb_frame({ both:true }),
        make_climb_frame({ both:true, blink:true }),
    ];
    a.kick=[ make_frame({ kick:true, arm_l:-1, arm_r:1, eyes:"squeeze", mouth:"open" }) ];
    a.book_up=[ make_frame({ arms_up:true, arm_l:-2, arm_r:-2, glint:true, mouth:"open", tail:1, book_up:true }) ];
    let rd=make_frame({ bob:3, sit:true, book:true, eyes:"down" });
    a.read=[
        rd, rd, rd, rd, rd,
        make_frame({ bob:3, sit:true, book:true, eyes:"closed" }),
        rd, rd, rd, rd,
        make_frame({ bob:3, sit:true, book:true, eyes:"down", flip:true }),
        rd,
    ];
    a.eat_up=[ make_frame({ arms_up:true, arm_l:-2, arm_r:-2, glint:true, mouth:"open", tail:1, onigiri_up:true }) ];
    for(let b=0;b<3;b++){
        a["eat"+b]=[
            make_frame({ bob:3, sit:true, onigiri:true, bite:b, eyes:"happy", mouth:"open" }),
            make_frame({ bob:3, sit:true, onigiri:true, bite:b, eyes:"happy", mouth:"flat", tail:1 }),
        ];
    }
    a.eat_done=[
        make_frame({ bob:3, sit:true, eyes:"happy", tail:1 }),
        make_frame({ bob:3, sit:true, eyes:"happy" }),
    ];
    a.pull=[ make_frame({ arms_up:true, arm_l:-2, arm_r:-2, glint:true, mouth:"open", tail:1 }) ];
    a.talk=[
        make_frame({ mouth:"open" }),
        make_frame({}),
    ];
    a.think=[
        make_frame({ eyes:"left", glint:true, mouth:"flat" }),
        make_frame({ eyes:"left", mouth:"flat" }),
    ];
    return a;
}

const api={ PAL, N, FEET, make_frame, make_climb_frame, build_anims };
if(typeof module!=="undefined" && module.exports){
    module.exports=api;
}else{
    root.TonSprite=api;
}

})(this);
