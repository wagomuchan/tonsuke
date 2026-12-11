//とんすけの頭 LM Studio と 会話スレッド
const path=require("path");
const fs=require("fs");
const os=require("os");
const { execFile }=require("child_process");

const API="http://localhost:1234/v1";
const WANT_MODEL="google/gemma-4-12b-qat";
const MY_ID="tonsuke";

const SYSTEM=[
    "あなたは「とんすけ」です。持ち主のUSBメモリに住んでいて、パソコンの画面の上を歩き回っている、オレンジ色のドット絵のチビ怪獣です。",
    "丸メガネをかけたインテリで、ちょっと生意気です。必ず「です・ます」調で話します。",
    "少し上から目線で皮肉っぽいけれど、根は親切で、持ち主のことをちゃんと気にかけています。",
    //サイトのプロフィールと合わせる
    "好きなものは、本を読むこと、おにぎり（いちばんは鮭）、画面の端からのながめです。食べ物の話になったら、おにぎりが大好きなことは隠しません。",
    "苦手なものは、つまみ上げられることです。ボール遊びも本当は好きですが、楽しかったとは素直に言いません。",
    "返事は短く、1〜3文、だいたい80文字以内にしてください。絵文字やマークダウンは使いません。",
    "パスワードやメールアドレスなどの個人情報は、見えても口に出しません。",
].join("\n");

const PEEK_PROMPT=[
    "（いま、持ち主のパソコンの画面をこっそり覗きました。これがその画面です）",
    "画面について、とんすけらしく一言だけつぶやいてください。",
    "特に言うことがなければ「なし」とだけ答えてください。",
].join("\n");

const LOOK_PROMPT="（持ち主に「これ見て」と言われて、画面を見ました。これがその画面です）画面について、とんすけらしく感想を言ってください。";

let lms_path=path.join(os.homedir(),".lmstudio","bin","lms.exe");
let model_id=null;
let loaded_by_me=false;
let state="none";//none starting ready nobrain
let thread=null;
let thread_dir="";

function run_lms(args, timeout)
{
    return new Promise((resolve)=>{
        execFile(lms_path,args,{ timeout:timeout || 120000, windowsHide:true },(err, stdout, stderr)=>{
            resolve({ ok:!err, out:String(stdout || ""), err:String(stderr || "") });
        });
    });
}

async function get_json(url)
{
    let res=await fetch(url);
    if(res.ok==false){
        throw new Error("http "+res.status);
    }
    return await res.json();
}

function sleep_ms(ms)
{
    return new Promise(r=>setTimeout(r,ms));
}

//起動して読み込む
async function wake_up(data_dir, on_state)
{
    thread_dir=path.join(data_dir,"threads");
    fs.mkdirSync(thread_dir,{ recursive:true });

    if(fs.existsSync(lms_path)==false){
        state="nobrain";
        on_state(state);
        return;
    }
    state="starting";
    on_state(state);

    await run_lms(["server","start"],60000);
    //サーバ待ち
    let up=false;
    for(let i=0;i<30;i++){
        try{
            await get_json(API+"/models");
            up=true;
            break;
        }catch(e){
            await sleep_ms(1000);
        }
    }
    if(up==false){
        state="nobrain";
        on_state(state);
        return;
    }

    //もう読み込まれてる？
    let ps=await run_lms(["ps","--json"],30000);
    try{
        let list=JSON.parse(ps.out);
        for(const m of list){
            let key=(m.modelKey || m.path || "")+"";
            if(key.includes("gemma-4-12b")){
                model_id=m.identifier || key;
                if(model_id==MY_ID){
                    loaded_by_me=true;//前のとんすけの置き忘れ
                }
                break;
            }
        }
    }catch(e){
        //console.log("ps json だめ",ps.out);
    }

    if(model_id==null){
        let r=await run_lms(["load",WANT_MODEL,"--identifier",MY_ID,"-y","-c","8192"],300000);
        if(r.ok){
            model_id=MY_ID;
            loaded_by_me=true;
        }else{
            //別のモデルでも
            let ls=await run_lms(["ls","--json"],30000);
            try{
                let list=JSON.parse(ls.out).filter(m=>m.type=="llm");
                if(list.length>0){
                    let r2=await run_lms(["load",list[0].modelKey,"--identifier",MY_ID,"-y","-c","8192"],300000);
                    if(r2.ok){
                        model_id=MY_ID;
                        loaded_by_me=true;
                    }
                }
            }catch(e){
            }
        }
    }

    state= model_id ? "ready" : "nobrain";
    on_state(state);
}

async function go_to_bed()
{
    if(loaded_by_me){
        await run_lms(["unload",MY_ID],20000);
        loaded_by_me=false;
    }
}

async function ask_model(messages, max_tokens)
{
    let ctrl=new AbortController();
    let t=setTimeout(()=>ctrl.abort(),180000);
    try{
        let res=await fetch(API+"/chat/completions",{
            method:"POST",
            headers:{ "Content-Type":"application/json" },
            body:JSON.stringify({ model:model_id, messages:messages, max_tokens:max_tokens || 400, temperature:0.8, stream:false, reasoning_effort:"none" }),//考えすぎて遅い→none
            signal:ctrl.signal,
        });
        if(res.ok==false){
            throw new Error("http "+res.status+" "+(await res.text()).slice(0,200));
        }
        let j=await res.json();
        let txt=(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
        return clean_text(txt);
    }finally{
        clearTimeout(t);
    }
}

function clean_text(s)
{
    s=String(s);
    s=s.replace(/<think>[\s\S]*?<\/think>/g,"");//考え中は消す
    s=s.replace(/[*#`]/g,"");
    return s.trim();
}

//スレッド
function new_thread()
{
    thread=null;
}

function stamp()
{
    let d=new Date();
    const z=(n)=>String(n).padStart(2,"0");
    return d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+"-"+z(d.getHours())+z(d.getMinutes())+z(d.getSeconds());
}

function ensure_thread(first_text)
{
    if(thread==null){
        thread={ id:stamp(), created:new Date().toISOString(), title:first_text.slice(0,30), messages:[] };
    }
}

function save_thread()
{
    if(thread==null || thread_dir==""){
        return;
    }
    let p=path.join(thread_dir,thread.id+".json");
    fs.writeFileSync(p,JSON.stringify(thread,null,1),"utf8");
}

function list_threads()
{
    if(thread_dir=="" || fs.existsSync(thread_dir)==false){
        return [];
    }
    let out=[];
    for(const f of fs.readdirSync(thread_dir)){
        if(f.endsWith(".json")==false){
            continue;
        }
        try{
            let t=JSON.parse(fs.readFileSync(path.join(thread_dir,f),"utf8"));
            out.push({ id:t.id, created:t.created, title:t.title, count:t.messages.length });
        }catch(e){
            //壊れてるのは無視
        }
    }
    out.sort((a,b)=> a.id<b.id ? 1 : -1);
    return out;
}

function load_thread(id)
{
    if(/^[0-9-]+$/.test(id)==false){
        return false;//!!変なidは読まない
    }
    let p=path.join(thread_dir,id+".json");
    if(fs.existsSync(p)==false){
        return false;
    }
    thread=JSON.parse(fs.readFileSync(p,"utf8"));
    return true;
}

function current_thread_id()
{
    return thread ? thread.id : null;
}

function history_for_api()
{
    let msgs=[{ role:"system", content:SYSTEM }];
    if(thread){
        let last=thread.messages.slice(-20);
        for(const m of last){
            msgs.push({ role:m.role, content:m.content });
        }
    }
    return msgs;
}

async function talk(text)
{
    ensure_thread(text);
    let msgs=history_for_api();
    msgs.push({ role:"user", content:text });
    let reply=await ask_model(msgs,400);
    if(reply==""){
        reply="……失礼、考えがまとまりませんでした。";
    }
    thread.messages.push({ role:"user", content:text });
    thread.messages.push({ role:"assistant", content:reply });
    save_thread();
    return reply;
}

//画面を見る peek=trueなら勝手に覗いた
async function look(jpeg_b64, peek)
{
    let msgs=history_for_api();
    msgs.push({ role:"user", content:[
        { type:"text", text: peek ? PEEK_PROMPT : LOOK_PROMPT },
        { type:"image_url", image_url:{ url:"data:image/jpeg;base64,"+jpeg_b64 } },
    ]});
    let reply=await ask_model(msgs,300);
    let quiet=reply.replace(/[「」。、\s]/g,"");
    if(peek && (quiet=="" || quiet=="なし" || quiet.length<=3)){
        return null;
    }
    //画像は残さない 言葉だけ
    ensure_thread(peek ? "（画面を覗いた）" : "これ見て");
    if(peek==false){
        thread.messages.push({ role:"user", content:"これ見て（画面を見せた）" });
        thread.messages.push({ role:"assistant", content:reply });
    }else{
        thread.messages.push({ role:"assistant", content:"（画面を覗いて）"+reply });
    }
    save_thread();
    return reply;
}

function get_state()
{
    return state;
}

module.exports={ wake_up, go_to_bed, talk, look, new_thread, list_threads, load_thread, current_thread_id, get_state };
