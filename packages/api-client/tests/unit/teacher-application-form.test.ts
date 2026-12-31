import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { isTeacherApplicationComplete,parseTeacherApplicationDraft,toTeacherApplicationFields,type TeacherApplicationFields } from '../../src/teacher/application-form.ts';
const blank:TeacherApplicationFields={headline:'',biography:'',qualificationsSummary:'',experience:'',subjects:'',languages:''};
const valid:TeacherApplicationFields={headline:'  Synthetic teacher  ',biography:'Synthetic biography',qualificationsSummary:'Synthetic qualification',
  experience:'0',subjects:'ریاضی\nComputer science',languages:'دری\n日本語\nپښتو'};
test('draft allows blank fields but submission requires complete saved data',()=>{
  const draft=parseTeacherApplicationDraft(blank);
  assert.ok(draft);
  assert.equal(draft.yearsExperience,null);
  assert.equal(isTeacherApplicationComplete(draft),false);
  const filled=parseTeacherApplicationDraft(valid);
  assert.ok(filled);
  assert.equal(isTeacherApplicationComplete(filled),true);
  assert.equal(filled.headline,'Synthetic teacher');
  assert.deepEqual(filled.languages,['دری','日本語','پښتو']);
  assert.equal(filled.yearsExperience,0);
  assert.equal(toTeacherApplicationFields(filled).experience,'0');
});
test('invalid experience and duplicate or oversized labels are rejected',()=>{
  assert.equal(parseTeacherApplicationDraft({...valid,experience:'81'}),null);
  assert.equal(parseTeacherApplicationDraft({...valid,experience:'1.5'}),null);
  assert.equal(parseTeacherApplicationDraft({...valid,languages:'English\nenglish'}),null);
  assert.equal(parseTeacherApplicationDraft({...valid,subjects:'a'.repeat(121)}),null);
  assert.equal(parseTeacherApplicationDraft({...valid,subjects:Array.from({length:21},(_,i)=>'Subject '+i).join('\n')}),null);
  assert.equal(parseTeacherApplicationDraft({...valid,biography:'x'.repeat(2001)}),null);
});
