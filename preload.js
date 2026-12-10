const { contextBridge, ipcRenderer }=require("electron");

const SEND=["hover","drag-start","drag-end","poke","menu","said","input-closed","load-thread","new-thread"];
const ON=["act","clip","say","think","open-input","close-input","ball"];

contextBridge.exposeInMainWorld("tonsuke",{
    send:(ch, data)=>{
        if(SEND.includes(ch)){
            ipcRenderer.send(ch,data);
        }
    },
    on:(ch, fn)=>{
        if(ON.includes(ch)){
            ipcRenderer.on(ch,(e, d)=>fn(d));
        }
    },
    threads:()=>ipcRenderer.invoke("threads"),
});
