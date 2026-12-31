import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { complete,parseDraft,toFields,type DraftFields } from '../../src/features/teacher/lib/draft.ts';
const blank:DraftFields={headline:'',biography:'',qualificationsSummary:'',experience:'',subjects:'',languages:''};
const valid:DraftFields={headline:'  Synthetic teacher  ',biography:'Synthetic biography',qualificationsSummary:'Synthetic qualification',
  experience:'0',subjects:'ریاضی\nComputer science',languages:'دری\n日本語\nپښتو'};
test('draft allows blank fields but submission requires complete saved data',()=>{
  const draft=parseDraft(blank);
  assert.ok(draft);
  assert.equal(draft.yearsExperience,null);
  assert.equal(complete(draft),false);
  const filled=parseDraft(valid);
  assert.ok(filled);
  assert.equal(complete(filled),true);
  assert.equal(filled.headline,'Synthetic teacher');
  assert.deepEqual(filled.languages,['دری','日本語','پښتو']);
  assert.equal(filled.yearsExperience,0);
  assert.equal(toFields(filled).experience,'0');
});
test('invalid experience and duplicate or oversized labels are rejected',()=>{
  assert.equal(parseDraft({...valid,experience:'81'}),null);
  assert.equal(parseDraft({...valid,experience:'1.5'}),null);
  assert.equal(parseDraft({...valid,languages:'English\nenglish'}),null);
  assert.equal(parseDraft({...valid,subjects:'a'.repeat(121)}),null);
  assert.equal(parseDraft({...valid,subjects:Array.from({length:21},(_,i)=>'Subject '+i).join('\n')}),null);
  assert.equal(parseDraft({...valid,biography:'x'.repeat(2001)}),null);
});
