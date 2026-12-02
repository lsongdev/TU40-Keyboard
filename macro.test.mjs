import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeMacro,decodeMacro,createRecorder} from './macro.mjs';
test('documented M1 sequence',()=>{const actions=[{type:1,value:4},{type:3,value:100},{type:2,value:4}]; const data=encodeMacro(0,actions);assert.deepEqual([...data],[0,3,4,64,100,192,4,128]);assert.deepEqual(decodeMacro(0,data),actions);assert.throws(()=>decodeMacro(1,data));});
test('recorder balances releases and stores delays',()=>{const actions=[];const r=createRecorder(actions);r.record(1,224,0);r.record(1,4,100);r.stop();assert.deepEqual(actions,[{type:1,value:224},{type:3,value:100},{type:1,value:4},{type:2,value:224},{type:2,value:4}]);});
