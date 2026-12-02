import {readMacro,writeMacro,createRecorder,MAX_ACTIONS} from './macro.mjs';
import {usageForCode} from './tester.mjs?v=7';
import {keyLabel} from './keycodes.mjs?v=5';
export function setupMacros({getDevice,operate,isBusy}) {
  const el=id=>document.getElementById('macro-'+id);
  const slot=el('slot'), list=el('actions'), status=el('status'), capture=el('capture');
  let actions=[], recorder, loaded=false, dirty=false;
  for(let i=0;i<32;i++)slot.add(new Option('M'+(i+1),i));
  function render(){
    const busy=isBusy(), connected=!!getDevice()?.opened;
    el('count').textContent=actions.length+' / '+MAX_ACTIONS;
    slot.disabled=busy||!!recorder;
    el('read').disabled=busy||!connected||!!recorder;
    el('save').disabled=busy||!connected||!!recorder||!loaded||!dirty;
    el('record').disabled=busy||(!recorder&&actions.length>=MAX_ACTIONS);
    el('record').textContent=recorder?'停止录制':'开始录制';
    el('clear').disabled=busy||!!recorder;
    el('timing').disabled=busy||!!recorder;
    el('wait-add').disabled=busy||!!recorder||actions.length>=MAX_ACTIONS;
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
  let selected=0;
  function stop(){if(!recorder)return;recorder.stop();recorder=undefined;dirty=true;status.textContent='录制结束，请检查动作序列。';render();}
  function reset(){stop();actions=[];loaded=false;dirty=false;status.textContent='先读取宏槽，或离线录制草稿。';render();}
  slot.onchange=()=>{if(dirty&&!confirm('放弃当前宏草稿？')){slot.value=selected;return;}selected=Number(slot.value);reset();};
  el('read').onclick=()=>{if(dirty&&!confirm('读取将覆盖当前宏草稿，继续？'))return;
    operate(async()=>{const dev=getDevice(), index=Number(slot.value);try{
      const actual=await readMacro(dev,index);if(dev!==getDevice())throw Error('设备已断开');
      actions=actual;loaded=true;dirty=false;status.textContent='已读取 M'+(index+1);
    }catch(e){status.textContent=e.message;}render();});
  };
  el('save').onclick=()=>{if(!confirm('覆盖 M'+(Number(slot.value)+1)+'？'))return;
    operate(async()=>{const dev=getDevice();try{await writeMacro(dev,Number(slot.value),actions);if(dev!==getDevice())throw Error('设备已断开');dirty=false;status.textContent='已写入，回读一致。';}catch(e){status.textContent=e.message;}render();});
  };
  el('clear').onclick=()=>{actions=[];dirty=true;render();};
  el('wait-add').onclick=()=>{const input=el('wait');if(!input.reportValidity())return;actions.push({type:3,value:input.valueAsNumber});dirty=true;render();};
  el('record').addEventListener('mousedown',event=>{if(recorder)event.preventDefault();});
  el('record').onclick=()=>{if(recorder){stop();return;}recorder=createRecorder(actions,el('timing').checked);capture.focus();status.textContent='录制中：点击停止或离开输入区结束。';render();};
  for(const [name,type] of [['keydown',1],['keyup',2]])capture.addEventListener(name,event=>{
    if(!recorder)return;event.preventDefault();event.stopPropagation();
    if(event.repeat)return;
    const usage=usageForCode(event.code);
    if(usage==null){status.textContent='此系统键码无法录制：'+event.code;return;}
    if(recorder.record(type,usage,performance.now())){dirty=true;render();}
    else if(type===1&&!recorder.held.has(usage)){stop();status.textContent='已达到动作上限，录制停止。';}
  });
  capture.addEventListener('blur',event=>{if(event.relatedTarget!==el('record'))stop();});window.addEventListener('blur',stop);
  return {render,stop,reset};
}
