import assert from 'node:assert/strict';
import test from 'node:test';
import { articles, draftNotice, faqItems, helpTopics, policies, sectionId } from '../../src/features/public-information/lib/public-content.ts';

test('approved public policy pages remain draft with unique contents anchors',()=>{
 assert.equal(policies.length,4);
 assert.match(draftNotice,/Not a final policy/);
 for(const policy of policies){
  assert.equal(policy.sections.length,5);
  const anchors=policy.sections.map(s=>sectionId(s.title));
  assert.equal(new Set(anchors).size,anchors.length);
 }
 assert.match(policies.find(p=>p.slug==='cancellation-refunds')!.sections[3].body,/remain pending/);
});
test('approved FAQ keeps the agreed live-only scope and pending payments',()=>{
 assert.equal(faqItems.length,8);
 assert.match(faqItems[2].answer,/optionally record live sessions/);
 assert.match(faqItems[5].answer,/15%/);
 assert.match(faqItems[6].answer,/still being finalized/);
 assert.match(faqItems[7].answer,/later release/);
});
test('help articles use unique slugs and valid topics',()=>{
 assert.equal(helpTopics.length,6);
 assert.equal(new Set(articles.map(a=>a.slug)).size,articles.length);
 assert.ok(articles.every(a=>helpTopics.some(t=>t.slug===a.topic)));
 assert.deepEqual(articles.slice(0,3).map(x=>x.slug),['join-a-live-class','verify-your-email','teacher-applications']);
});
