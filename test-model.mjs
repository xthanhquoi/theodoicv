import assert from 'node:assert/strict';
import {applyAction,publish,manages} from './model.mjs';
import {office} from './office.mjs';
const user={name:'A',label:'Quản trị thử',active:true,role:'admin'},people=[user,{name:'B',label:'Cán bộ',active:true,role:'staff'}],catalog={products:[]},id='CV-TEST',day='2026-12-04';
function act(previous,action,fields,actor=user){return applyAction({previous,form:new URLSearchParams({action,id:previous?id:'',revision:previous?.revision||0,...fields}),user:actor,people,catalog,id,calendarDay:day})}
const intake={title:'Báo cáo & tổng hợp',received:day,reference:'Nội bộ',quantity:1};
assert(!manages({...user,active:false}));
assert.throws(()=>act(null,'intake',intake,{...user,role:'staff'}));
let t=act(null,'intake',intake);
const assignment={...intake,owner:'B',assigned:day,deadline:day};
assert.throws(()=>act(t,'assign',{...assignment,owner:'A'}));
assert.throws(()=>act(t,'assign',{...assignment,partners:'A'}));
t=act(t,'assign',assignment);
t=act(t,'update-progress',{progress:80,progressNote:'Nội bộ'});
t=act(t,'file-output',{completed:day,issued:day,outputNumber:'01',outputTitle:'Báo cáo'});
assert.equal(t.history.length,4);assert.equal(publish(t).progress,100);assert(!JSON.stringify(publish(t)).includes('Nội bộ'));
for(const ext of ['docx','xlsx'])assert.equal((await office(ext,[t],new URLSearchParams(),people,day))[0],80);
console.log('OK · Quy trình quản trị, giới hạn công khai, Word và Excel.');
