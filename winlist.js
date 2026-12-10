//ウィンドウ一覧 user32をkoffiで呼ぶ
const koffi=require("koffi");

const user32=koffi.load("user32.dll");
const dwmapi=koffi.load("dwmapi.dll");

const RECT=koffi.struct("RECT",{ left:"int32", top:"int32", right:"int32", bottom:"int32" });
const EnumWindowsProc=koffi.proto("bool __stdcall EnumWindowsProc(void *hwnd, intptr lParam)");

const EnumWindows=user32.func("bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr lParam)");
const IsWindowVisible=user32.func("bool __stdcall IsWindowVisible(void *hwnd)");
const IsIconic=user32.func("bool __stdcall IsIconic(void *hwnd)");
const GetWindowThreadProcessId=user32.func("uint32 __stdcall GetWindowThreadProcessId(void *hwnd, _Out_ uint32 *pid)");
const GetWindowTextLengthW=user32.func("int __stdcall GetWindowTextLengthW(void *hwnd)");
const GetWindowTextW=user32.func("int __stdcall GetWindowTextW(void *hwnd, _Out_ uint8_t *buf, int max)");
const GetClassNameW=user32.func("int __stdcall GetClassNameW(void *hwnd, _Out_ uint8_t *buf, int max)");
const GetWindowLongPtrW=user32.func("intptr __stdcall GetWindowLongPtrW(void *hwnd, int idx)");
const DwmGetWindowAttribute=dwmapi.func("int32 __stdcall DwmGetWindowAttribute(void *hwnd, uint32 attr, _Out_ uint8_t *pv, uint32 cb)");

const GWL_EXSTYLE=-20;
const WS_EX_TOOLWINDOW=0x80;
const DWMWA_EXTENDED_FRAME_BOUNDS=9;
const DWMWA_CLOAKED=14;

const SKIP_CLASS=["Progman","WorkerW","Shell_TrayWnd","Shell_SecondaryTrayWnd","Windows.UI.Core.CoreWindow"];

function read_wstr(buf, len)
{
    return buf.toString("utf16le",0,len*2);
}

function get_class(hwnd)
{
    let buf=Buffer.alloc(512);
    let n=GetClassNameW(hwnd,buf,256);
    return read_wstr(buf,n);
}

function get_title(hwnd)
{
    let len=GetWindowTextLengthW(hwnd);
    if(len<=0){
        return "";
    }
    let buf=Buffer.alloc((len+1)*2);
    let n=GetWindowTextW(hwnd,buf,len+1);
    return read_wstr(buf,n);
}

function is_cloaked(hwnd)
{
    let buf=Buffer.alloc(4);
    let hr=DwmGetWindowAttribute(hwnd,DWMWA_CLOAKED,buf,4);
    if(hr!=0){
        return false;
    }
    return buf.readUInt32LE(0)!=0;//別デスクトップとか
}

function get_rect(hwnd)
{
    //GetWindowRectだと影ぶん大きい→DWMのほう
    let buf=Buffer.alloc(16);
    let hr=DwmGetWindowAttribute(hwnd,DWMWA_EXTENDED_FRAME_BOUNDS,buf,16);
    if(hr!=0){
        return null;
    }
    let l=buf.readInt32LE(0), t=buf.readInt32LE(4), r=buf.readInt32LE(8), b=buf.readInt32LE(12);
    return { x:l, y:t, width:r-l, height:b-t };
}

//上(手前)から順に返す 座標は物理ピクセル
function list_windows(my_pid)
{
    let out=[];
    let cb=(hwnd, lp)=>{
        try{
            if(IsWindowVisible(hwnd)==false || IsIconic(hwnd)==true){
                return true;
            }
            let pid=[0];
            GetWindowThreadProcessId(hwnd,pid);
            if(pid[0]==my_pid){
                return true;
            }
            let ex=Number(GetWindowLongPtrW(hwnd,GWL_EXSTYLE));
            if((ex & WS_EX_TOOLWINDOW)!=0){
                return true;
            }
            if(is_cloaked(hwnd)){
                return true;
            }
            let title=get_title(hwnd);
            if(title==""){
                return true;
            }
            let cls=get_class(hwnd);
            if(SKIP_CLASS.includes(cls)){
                return true;
            }
            let r=get_rect(hwnd);
            if(r==null || r.width<120 || r.height<60){
                return true;
            }
            out.push({ hwnd:String(hwnd), title:title, cls:cls, rect:r });
        }catch(e){
            //console.log("enum err",e);
        }
        return true;
    };
    EnumWindows(cb,0);
    return out;
}//finished

module.exports={ list_windows };

/*
if(require.main===module){
    console.log(list_windows(process.pid));
}
*/
