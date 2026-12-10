//サッカーボール 11x11
const cv=document.getElementById("cv");
const ctx=cv.getContext("2d");

const PIX=[
    "...ooooo...",
    "..owwwwwo..",
    ".owwwkwwwo.",
    "owwwkkkwwwo",
    "owwwwkwwwso",
    "okwwwwwwwko",
    "okkwwwwwkko",
    "owwwwwwwsso",
    ".owkwwwkso.",
    "..okkwkko..",
    "...ooooo...",
];
const COL={ o:"#4a2418", w:"#ffffff", k:"#2b2730", s:"#d9d4e0" };

let st={ r:13, rot:0 };
let dpr=0;

function make_ball()
{
    let c=document.createElement("canvas");
    c.width=11;
    c.height=11;
    let x2=c.getContext("2d");
    for(let y=0;y<11;y++){
        for(let x=0;x<11;x++){
            let k=PIX[y][x];
            if(k=="."){
                continue;
            }
            x2.fillStyle=COL[k];
            x2.fillRect(x,y,1,1);
        }
    }
    return c;
}
const IMG=make_ball();

function draw()
{
    let w=window.innerWidth, h=window.innerHeight;
    let d=window.devicePixelRatio || 1;
    if(d!=dpr || cv.width!=Math.round(w*d) || cv.height!=Math.round(h*d)){
        dpr=d;
        cv.width=Math.round(w*d);
        cv.height=Math.round(h*d);
        cv.style.width=w+"px";
        cv.style.height=h+"px";
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.imageSmoothingEnabled=false;
    let s=st.r*2;
    //ctx.strokeStyle="red"; ctx.strokeRect(0,0,w,h);
    ctx.translate(w/2,h/2);
    //ドットっぽく 8段階
    let a=Math.round(st.rot/(Math.PI/4))*(Math.PI/4);
    ctx.rotate(a);
    ctx.drawImage(IMG,-s/2,-s/2,s,s);
}

window.tonsuke.on("ball",(d)=>{
    st=d;
    draw();
});
window.addEventListener("resize",draw);
draw();
