import {readMacro,writeMacro,createRecorder,MAX_ACTIONS} from './macro.mjs';
import {usageForCode} from './tester.mjs?v=7';
import {keyLabel} from './keycodes.mjs?v=5';
export function setupMacros({getDevice,operate,isBusy}) {
  const el=id=>document.getElementById('macro-'+id);
  const list=el('actions'), status=el('status'), capture=el('capture');
  let actions=[], recorder, loaded=false, dirty=false, selected=0;
  const slots=Array.from({length:32},(_,i)=>{
    const button=document.createElement('button');
    button.type='button';button.className='button choice-button';button.textContent='M'+(i+1);
    button.onclick=()=>selectSlot(i);el('slots').append(button);return button;
  });
  function render(){
    const busy=isBusy(), connected=!!getDevice()?.opened;
    el('count').textContent=actions.length+' / '+MAX_ACTIONS;
    slots.forEach((button,i)=>{button.disabled=busy||!!recorder;button.setAttribute('aria-pressed',String(i===selected));});
    el('read').disabled=busy||!connected||!!recorder;
    el('save').disabled=busy||!connected||!!recorder||!loaded||!dirty;
    el('record').disabled=busy||!!recorder||actions.length>=MAX_ACTIONS||(connected&&!loaded);
    el('stop').disabled=!recorder;
    el('clear').disabled=busy||!!recorder||(connected&&!loaded);
    el('timing').disabled=busy||!!recorder;
    el('wait-add').disabled=busy||!!recorder||actions.length>=MAX_ACTIONS||(connected&&!loaded);
    list.replaceChildren(...actions.map((a,i)=>{
      const tr=document.createElement('tr');
      const value=a.type===3?a.value+' ms':keyLabel(a.value);
      for(const t of [i+1,({1:'按下',2:'松开',3:'等待'})[a.type]||'未知',value]){
        const td=document.createElement('td');td.textContent=t;tr.append(td);
      }
      const td=document.createElement('td'), del=document.createElement('button');
      del.type='button';del.className='button';del.textContent='删除';del.disabled=busy||!!recorder;
      del.onclick=()=>{actions.splice(i,1);dirty=true;render();};td.append(del);tr.append(td);return tr;
    }));
  }
  function stop(){if(!recorder)return;recorder.stop();recorder=undefined;dirty=true;status.textContent='录制结束，请检查动作序列。';render();}
  function reset(){stop();actions=[];loaded=false;dirty=false;status.textContent='连接后自动读取所选宏槽。';render();}
  async function loadSelected(){
    const dev=getDevice(), index=selected;
    if(!dev?.opened)return;
    status.textContent='正在读取 M'+(index+1)+'…';
    try{
      const actual=await readMacro(dev,index);
      if(dev!==getDevice()||index!==selected)return;
      actions=actual;loaded=true;dirty=false;status.textContent='已读取 M'+(index+1)+(actions.length?'':'（空槽）');
    }catch(e){if(dev===getDevice()&&index===selected)status.textContent='读取失败：'+e.message;}
    render();
  }
  function selectSlot(index){
    if(isBusy()||recorder)return;
    if(index===selected&&loaded)return;
    if(dirty&&!confirm('放弃当前宏草稿？'))return;
    selected=index;reset();
    if(getDevice()?.opened)operate(loadSelected);
  }
  function activate(){
    if(!loaded&&!dirty&&!isBusy()&&getDevice()?.opened)operate(loadSelected);
  }
  el('read').onclick=()=>{
    if(isBusy()||recorder||!getDevice()?.opened)return;
    if(dirty&&!confirm('读取将覆盖当前宏草稿，继续？'))return;
    reset();operate(loadSelected);
  };
  el('save').onclick=()=>{if(!confirm('覆盖 M'+(selected+1)+'？'))return;
    operate(async()=>{const dev=getDevice();try{await writeMacro(dev,selected,actions);if(dev!==getDevice())throw Error('设备已断开');dirty=false;status.textContent='已写入，回读一致。';}catch(e){status.textContent=e.message;}render();});
  };
  el('clear').onclick=()=>{actions=[];dirty=true;render();};
  el('wait-add').onclick=()=>{const input=el('wait');if(!input.reportValidity())return;actions.push({type:3,value:input.valueAsNumber});dirty=true;render();};
  // Start and stop are intentionally separate actions: blur may stop recording
  // before a pointer click arrives, but the stop button can never start it.
  el('stop').addEventListener('pointerdown',event=>{if(recorder)event.preventDefault();});
  el('stop').onclick=stop;
  el('record').onclick=()=>{
    if(recorder||isBusy()||actions.length>=MAX_ACTIONS||(getDevice()?.opened&&!loaded))return;
    recorder=createRecorder(actions,el('timing').checked);
    capture.focus();status.textContent='录制中：点击停止或离开输入区结束。';render();
  };
  for(const [name,type] of [['keydown',1],['keyup',2]])capture.addEventListener(name,event=>{
    if(!recorder)return;event.preventDefault();event.stopPropagation();
    if(event.repeat)return;
    const usage=usageForCode(event.code);
    if(usage==null){status.textContent='此系统键码无法录制：'+event.code;return;}
    if(recorder.record(type,usage,performance.now())){dirty=true;render();}
    else if(type===1&&!recorder.held.has(usage)){stop();status.textContent='已达到动作上限，录制停止。';}
  });
  capture.addEventListener('blur',stop);window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return {render,stop,reset,activate,loadSelected};
}
