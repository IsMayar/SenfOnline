export type DiscoveryQueryKind = 'courses'|'teachers'|'detail';
export const isDiscoveryId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const code=(v:string)=>v.length<=64&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v);

/** Canonical bounded query shared by the web proxy and client integrations. */
export function discoveryQuery(kind:DiscoveryQueryKind,params:URLSearchParams):string|null {
  const allowed=new Set(kind==='detail'?['locale']:['locale','q','category','subject','language','classType','limit','offset',
    ...(kind==='courses'?['teacherId','sort']:[])]);
  let valid=true;
  params.forEach((_value,key)=>{if(!allowed.has(key)||params.getAll(key).length!==1)valid=false;});
  if(!valid)return null;
  const locale=params.get('locale')??'en';
  if(!['en','fa-AF','ps-AF','ar'].includes(locale))return null;
  const result=new URLSearchParams({locale});
  if(kind==='detail')return '?'+result.toString();
  const limit=params.get('limit')??'25',offset=params.get('offset')??'0';
  if(!/^\d{1,2}$/.test(limit)||Number(limit)<1||Number(limit)>50||!/^\d{1,5}$/.test(offset)||Number(offset)>10000)return null;
  const q=params.get('q')??'',language=params.get('language')??'',category=params.get('category')??'',subject=params.get('subject')??'';
  const classType=params.get('classType')??'',teacherId=params.get('teacherId')??'',sort=params.get('sort')??'newest';
  if(q.length>120||language.length>120||(category&&!code(category))||(subject&&(!category||!code(subject)))
    ||!['','PRIVATE','GROUP'].includes(classType)||(teacherId&&!isDiscoveryId(teacherId))||!['newest','title'].includes(sort))return null;
  for(const [key,value] of Object.entries({q:q.trim(),category,subject,language:language.trim(),classType,teacherId}))if(value)result.set(key,value);
  if(kind==='courses')result.set('sort',sort);
  result.set('limit',String(Number(limit)));result.set('offset',String(Number(offset)));
  return '?'+result.toString();
}
