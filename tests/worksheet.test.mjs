import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,intersections} from '../worksheet.mjs';
for(const [e,n] of [[0,250],[300,0],[-80,45],[100,-300]]){
  test('A und B lotrecht über dem Profil '+[e,n],()=>{
    const a={e:2691000,n:1231000},b={e:a.e+e,n:a.n+n};
    const {project}=geometry([a,b]);
    assert.deepEqual(project([a.e,a.n]).map(Math.round),[240,805]);
    assert.deepEqual(project([b.e,b.n]).map(Math.round),[1860,805]);
  });
}
test('Nur echte Schnittpunkte innerhalb A–B',()=>{
  assert.deepEqual(intersections([[120,700],[120,900],[500,900],[500,805],[500,600],[1300,600],[1300,900],[1900,900],[1900,600]]),[500,1300]);
});
