//とんすけ入りUSBを作る
//node tools/make_usb.js E:
const path=require("path");
const fs=require("fs");
const readline=require("readline");

const ROOT=path.join(__dirname,"..");
const APP_FILES=[
    "main.js","brain.js","sprite.js","winlist.js","preload.js",
    "pet.html","pet.js","ball.html","ball.js","history.html","history.js",
    "package.json",
];
const MODS=["koffi","@koromix"];
const LAUNCHER="とんすけを呼ぶ.bat";

function ask(q)
{
    let rl=readline.createInterface({ input:process.stdin, output:process.stdout });
    return new Promise(r=>rl.question(q,(a)=>{
        rl.close();
        r(a.trim());
    }));
}

function to_drive(s)
{
    let m=/^([a-zA-Z]):?[\\/]?$/.exec(s || "");
    if(m==null){
        return null;
    }
    return m[1].toUpperCase()+":\\";
}

function dir_size(p)
{
    let sum=0;
    for(const f of fs.readdirSync(p,{ withFileTypes:true })){
        let q=path.join(p,f.name);
        if(f.isDirectory()){
            sum+=dir_size(q);
        }else{
            sum+=fs.statSync(q).size;
        }
    }
    return sum;
}

function mb(n)
{
    return Math.round(n/1024/1024)+"MB";
}

async function main()
{
    if(process.platform!="win32"){
        console.log("とんすけはWindowsにしか住めません。");
        process.exit(1);
    }
    let electron_dir=path.join(ROOT,"node_modules","electron","dist");
    if(fs.existsSync(path.join(electron_dir,"electron.exe"))==false){
        console.log("electronがありません。先に npm install してください。");
        process.exit(1);
    }

    let args=process.argv.slice(2);
    let yes=args.includes("-y");
    let arg=args.find(a=>a!="-y");
    if(arg==undefined){
        arg=await ask("USBメモリのドライブ文字は？（例 E）: ");
    }
    let drive=to_drive(arg);
    if(drive==null){
        console.log("ドライブ文字がへんです: "+arg);
        process.exit(1);
    }
    let sys=(process.env.SystemDrive || "C:").toUpperCase()+"\\";
    if(drive==sys){
        console.log(drive+" はWindowsのドライブです。USBメモリを指定してください。");//!!
        process.exit(1);
    }
    if(fs.existsSync(drive)==false){
        console.log(drive+" が見つかりません。USBメモリはささってますか？");
        process.exit(1);
    }
    //このフォルダがもうそのUSBの中 2匹目ができちゃう
    let here=path.parse(path.resolve(ROOT)).root.toUpperCase();
    if(here==drive){
        console.log(drive+" にはもう、このとんすけ（"+path.resolve(ROOT)+"）が住んでいます。");
        console.log("このフォルダの「"+LAUNCHER+"」で呼べば、いちばん新しいとんすけが出てきます。");
        process.exit(1);
    }

    let need=dir_size(electron_dir)+30*1024*1024;
    try{
        let st=fs.statfsSync(drive);
        let free=st.bavail*st.bsize;
        if(free<need){
            console.log("空きが足りません。必要: "+mb(need)+" 空き: "+mb(free));
            process.exit(1);
        }
    }catch(e){
        //はかれなくても続ける
    }

    let dest=path.join(drive,"tonsuke");
    console.log("");
    console.log(dest+" にとんすけを入れます（約"+mb(need)+"）。");
    console.log("USBの中のほかのファイルは消しません。");
    if(!yes){
        let a=await ask("よろしいですか？ (y/n): ");
        if(a.toLowerCase()!="y"){
            console.log("やめました。");
            return;
        }
    }

    let app_dir=path.join(dest,"app");
    fs.mkdirSync(app_dir,{ recursive:true });

    console.log("からだを入れています…");
    for(const f of APP_FILES){
        fs.copyFileSync(path.join(ROOT,f),path.join(app_dir,f));
    }
    for(const m of MODS){
        let src=path.join(ROOT,"node_modules",m);
        if(fs.existsSync(src)){
            fs.cpSync(src,path.join(app_dir,"node_modules",m),{ recursive:true });
        }
    }
    //app/data は会話の記録 上書きしない

    console.log("electronを入れています…（少し時間がかかります）");
    fs.cpSync(electron_dir,path.join(dest,"electron"),{ recursive:true });

    let bat=[
        "@echo off",
        "cd /d \"%~dp0tonsuke\"",
        "start \"\" \"electron\\electron.exe\" \"app\"",
        "",
    ].join("\r\n");
    fs.writeFileSync(path.join(drive,LAUNCHER),bat,"ascii");

    console.log("");
    console.log("できました！ "+path.join(drive,LAUNCHER)+" をダブルクリックすると、とんすけが出てきます。");
}

main().catch(e=>{
    console.log("失敗しました: "+e.message);
    process.exit(1);
});
