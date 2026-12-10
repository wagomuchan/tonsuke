function fmt_date(iso)
{
    let d=new Date(iso);
    if(isNaN(d.getTime())){
        return "";
    }
    const z=(n)=>String(n).padStart(2,"0");
    return d.getFullYear()+"/"+z(d.getMonth()+1)+"/"+z(d.getDate())+" "+z(d.getHours())+":"+z(d.getMinutes());
}

async function show_list()
{
    let ul=document.getElementById("list");
    let r=await window.tonsuke.threads();
    ul.textContent="";
    if(r.list.length==0){
        let li=document.createElement("div");
        li.className="empty";
        li.textContent="まだ誰もいません。";
        ul.appendChild(li);
        return;
    }
    for(const t of r.list){
        let li=document.createElement("li");
        if(t.id==r.current){
            li.className="now";
        }
        let a=document.createElement("div");
        a.className="date";
        a.textContent=fmt_date(t.created)+"　"+Math.floor(t.count/2)+"往復"+(t.id==r.current ? "　（いまのとんすけ）" : "");
        let b=document.createElement("div");
        b.className="title";
        b.textContent=t.title;
        li.appendChild(a);
        li.appendChild(b);
        li.addEventListener("click",()=>window.tonsuke.send("load-thread",t.id));
        ul.appendChild(li);
    }
}

document.getElementById("new").addEventListener("click",()=>window.tonsuke.send("new-thread"));
show_list();
