import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,intersections} from '../worksheet.mjs';
for(const [e,n] of [[0,250],[300,0],[-80,45],[100,-300]]){
  test('A und B lotrecht über dem Profil '+[e,n],()=>{
    const a={e:2691000,n:1231000},b={e:a.e+e,n:a.n+n};
    const {project}=geometry([a,b]);
    assert.deepEqual(project([a.e,a.n]).map(x=>+x.toFixed(5)),[240,641.66667]);
    assert.deepEqual(project([b.e,b.n]).map(x=>+x.toFixed(5)),[1860,641.66667]);
  });
}
test('Nur echte Schnittpunkte innerhalb A–B',()=>{
  assert.deepEqual(intersections([[120,500],[120,900],[500,900],[500,315+980/3],[500,400],[1300,400],[1300,900],[1900,900],[1900,400]]),[500,1300]);
});
import {profileFrame,profileTop,mapBottom} from '../worksheet.mjs';
test('Oberkante fix, 8 mm Abstand, Profil wächst nach unten',()=>{
  const a=profileFrame(.54,450,600,5),b=profileFrame(.54,450,600,10);
  assert.equal(profileTop-mapBottom,80);
  assert.equal(a.top,b.top);assert.equal(a.Y(600),b.Y(600));
  assert.equal(b.bottom-a.bottom,405);
  assert.ok(Math.abs(mapBottom-315-980*2/3)<1e-8);
});
