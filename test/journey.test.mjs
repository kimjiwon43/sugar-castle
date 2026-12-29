import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,loadJourney} from '../journey.js';
import {requestReward} from '../reward.js';
test('대시로 가로지른 당근을 한 번만 수집하고 다른 층과 높이는 무시',()=>{
  const g={floor:2,px:1,py:0,pz:0,carrots:0};
  const c={floor:2,x:0,y:.55,z:0};
  assert.equal(collect({...c,floor:3},g,-1,0,0),false);
  assert.equal(collect({...c,y:3},g,-1,0,0),false);
  assert.equal(collect(c,g,-1,0,0),true);
  assert.equal(collect(c,g,-1,0,0),false);
  assert.equal(g.carrots,1);
});
test('10층 완주 기록과 30층 기록 분리',()=>{
  const store=new Map([['sugarCastleProgress',JSON.stringify({maxFloor:9,clears:4,bestTime:52})]]);
  const g=loadJourney(store,'sugarCastleProgress30');
  assert.deepEqual(g.legacy,{time:52,clears:4});
  assert.equal(g.maxFloor,9);
  assert.equal(g.bestTime,0);
  assert.equal(store.size,1);
});
test('광고 수신 확인, 중복 및 실패, 타임아웃',async()=>{
  for(const events of [['dismissed'],['failedToShow'],['userEarnedReward','userEarnedReward','dismissed'],['dismissed','userEarnedReward']]) {
    let calls=0;
    const reward=await requestReward({
      load({onEvent}){onEvent({type:'loaded'});onEvent({type:'loaded'})},
      show({onEvent}){calls++;for(const type of events)onEvent({type})}
    });
    assert.equal(calls,1);
    assert.equal(reward,events[0]==='userEarnedReward');
  }
  assert.equal(await requestReward({load(){}},10),false);
  assert.equal(await requestReward({load(){throw Error()}}),false);
});
