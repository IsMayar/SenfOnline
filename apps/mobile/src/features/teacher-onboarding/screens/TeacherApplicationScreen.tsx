import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Alert, View, Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { isTeacherApplicationComplete, parseTeacherApplicationDraft, toTeacherApplicationFields, NativeAuthError, type TeacherApplicationFields, type TeacherApplication, type TeacherDraft, type TeacherProfile } from '@senfonline/api-client';
import { teacherCopy, type TeacherCopy } from '@senfonline/i18n';
import { Screen } from '@/components/layout/Screen';
import { Button, Field, Label } from '@/components/ui';
import { auth } from '@/lib/api/native-api-client';
import { errorMessage } from '@/lib/api/api-error-message';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';

type Load = 'loading' | 'missing' | 'ready' | 'denied' | 'failed';
type Action = 'submit' | 'withdraw';

function Panel({children}: {children: ReactNode}) {
  const {colors}=usePreferences();
  return <View style={{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:16,padding:16,gap:14}}>{children}</View>;
}
function Details({value,c}: {value:TeacherDraft;c:TeacherCopy}){
  const {colors,rtl}=usePreferences();
  const fields: [string,string|number|null][] = [[c.headline,value.headline],[c.biography,value.biography],[c.qualifications,value.qualificationsSummary],[c.experience,value.yearsExperience],[c.subjects,value.subjects.join(' · ')],[c.languages,value.languages.join(' · ')]];
  return <View style={{gap:14}}>{fields.map(([label,item])=><View key={label} style={{gap:3}}>
    <Text style={{color:colors.secondaryText,fontWeight:'600',textAlign:rtl?'right':'left'}}>{label}</Text>
    <Label>{item===null||item===''?c.empty:item}</Label>
  </View>)}</View>;
}

export default function TeacherApplicationScreen(){
  const router=useRouter(),{locale,t,colors,rtl}=usePreferences(),c=teacherCopy[locale];
  const [load,setLoad]=useState<Load>('loading'),[eligible,setEligible]=useState(false);
  const [application,setApplication]=useState<TeacherApplication|null>(null),[fields,setFields]=useState<TeacherApplicationFields|null>(null);
  const [profile,setProfile]=useState<TeacherProfile|null>(null),[busy,setBusy]=useState(false),[stale,setStale]=useState(false);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[confirmation,setConfirmation]=useState<Action|null>(null);
  const generation=useRef(0),lock=useRef(false);
  const dirty=!!(application&&fields&&JSON.stringify(fields)!==JSON.stringify(toTeacherApplicationFields(application)));
  function clear(){
    setApplication(null);setFields(null);setProfile(null);setEligible(false);setError('');setMessage('');setConfirmation(null);setStale(false);
  }
  async function refresh(){
    const current=++generation.current;
    clear();setLoad('loading');setBusy(false);
    if(!auth.teacherEnabled){setLoad('denied');return;}
    if(!auth.hasSession){setLoad('denied');router.replace('/sign-in');return;}
    try{
      const account=await auth.getAccount();
      if(generation.current!==current)return;
      setEligible(account.eligibilityState==='ELIGIBLE');
      const data=await auth.teacherApplication();
      if(generation.current!==current)return;
      setApplication(data);setFields(toTeacherApplicationFields(data));setLoad('ready');
      if(data.status==='APPROVED'&&account.roles.includes('TEACHER')){
        try{
          const p=await auth.teacherProfile();
          if(generation.current===current&&p.status==='ACTIVE'&&p.stagingOnly&&!p.publicVisible)setProfile(p);
        }catch{
          // Activation/revocation can invalidate the current session between application and profile reads.
          if(generation.current===current&&!auth.hasSession){clear();setLoad('denied');router.replace('/sign-in');}
        }
      }
    }catch(e){
      if(generation.current!==current)return;
      if(!auth.hasSession){clear();setLoad('denied');router.replace('/sign-in');}
      else if(e instanceof NativeAuthError&&e.status===404&&e.code==='APPLICATION_NOT_FOUND')setLoad('missing');
      else if(e instanceof NativeAuthError&&e.status===403)setLoad('denied');
      else setLoad('failed');
    }
  }
  const refreshRef=useRef(refresh);refreshRef.current=refresh;
  useFocusEffect(useCallback(()=>{
    void refreshRef.current();
    return()=>{generation.current++;};
  },[]));
  async function mutate(task:()=>Promise<TeacherApplication>,success=''){
    if(lock.current||stale||!auth.teacherEnabled||!auth.hasSession)return;
    const current=generation.current;
    lock.current=true;setBusy(true);setError('');setMessage('');setConfirmation(null);
    try{
      const data=await task();
      if(generation.current!==current)return;
      setApplication(data);setFields(toTeacherApplicationFields(data));setProfile(null);setLoad('ready');setMessage(success);
    }catch(e){
      if(generation.current!==current)return;
      if(!auth.hasSession){clear();setLoad('denied');router.replace('/sign-in');return;}
      setError(e instanceof NativeAuthError&&e.status===403?c.unavailable:errorMessage(e,t));
      // No automatic mutation replay: reload authoritative state after uncertain/conflicting writes.
      setStale(true);
    }finally{lock.current=false;if(generation.current===current)setBusy(false);}
  }
  function confirmDiscard(next:()=>void){
    if(!dirty){next();return;}
    Alert.alert(c.unsaved,c.reloadConfirm,[{text:c.cancel,style:'cancel'},{text:c.confirm,onPress:next}]);
  }
  function reload(){if(!busy&&!lock.current)confirmDiscard(()=>void refresh());}
  function update(key:keyof TeacherApplicationFields,value:string){setFields(old=>old?{...old,[key]:value}:old);setMessage('');setError('');setConfirmation(null);}
  function save(){
    if(!application||!fields||!eligible||application.status!=='DRAFT')return;
    const draft=parseTeacherApplicationDraft(fields);
    if(!draft){setError(c.invalid);return;}
    void mutate(()=>auth.saveTeacherApplication(draft,application.version),c.saved);
  }
  const disabled=busy||stale||confirmation!==null;
  const canSubmit=!!(application&&application.status==='DRAFT'&&eligible&&!dirty&&isTeacherApplicationComplete(application)&&!disabled);
  const status=application?{DRAFT:c.draft,SUBMITTED:c.submitted,APPROVED:c.approved,REJECTED:c.rejected,WITHDRAWN:c.withdrawn}[application.status]:'';
  const reasons:Record<string,string>={QUALIFICATIONS_ACCEPTED:c.accepted,QUALIFICATIONS_INSUFFICIENT:c.insufficient,INELIGIBLE:c.ineligible,INFORMATION_INCOMPLETE:c.incomplete};
  if(!auth.teacherEnabled)return <Screen><Label heading>{c.title}</Label><Label>{t.unavailable}</Label><Button secondary title={t.back} onPress={()=>router.replace('/account')}/></Screen>;
  return <Screen>
    <Label heading>{c.title}</Label><Label muted>{c.subtitle}</Label>
    <Panel><Label muted>{c.staging}</Label></Panel>
    {busy&&<Text accessibilityLiveRegion="polite" style={{color:colors.secondaryText}}>{t.busy}</Text>}
    {!!error&&<Text accessibilityRole="alert" style={{color:colors.text,textAlign:rtl?'right':'left'}}>{error}</Text>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={{color:colors.primary}}>{message}</Text>}
    {load==='loading'&&<Label muted>{t.checking}</Label>}
    {(load==='denied'||load==='failed')&&<Panel><Label>{load==='denied'?c.unavailable:t.unavailable}</Label><Button secondary title={t.retry} onPress={reload}/></Panel>}
    {load==='missing'&&<Panel><Label>{c.missing}</Label><Label muted>{c.steps}</Label>
      {eligible?<Button title={c.create} disabled={disabled} onPress={()=>void mutate(()=>auth.createTeacherApplication())}/>:<Label>{c.eligible}</Label>}
      <Button secondary title={c.reload} disabled={busy} onPress={reload}/>
    </Panel>}
    {load==='ready'&&application&&<>
      <Panel><Text style={{color:colors.primary,fontWeight:'700',fontSize:17,textAlign:rtl?'right':'left'}}>{status}</Text>
        {application.status==='SUBMITTED'&&<Label muted>{c.pending}</Label>}
        {application.status==='APPROVED'&&<Label muted>{profile?c.private:c.approval}</Label>}
        {application.status==='REJECTED'&&<Label>{c.rejection}</Label>}
        {application.status==='WITHDRAWN'&&<Label>{c.withdrawal}</Label>}
        {!!application.decisionCode&&<Label>{c.reason}: {reasons[application.decisionCode]??c.empty}</Label>}
        <Button secondary title={c.reload} disabled={busy} onPress={reload}/>
      </Panel>
      <Panel><Label heading>{c.details}</Label>
        {application.status==='DRAFT'&&eligible&&fields?<>
          <Field label={c.headline} value={fields.headline} maxLength={160} editable={!disabled} onChangeText={v=>update('headline',v)}/>
          <Field label={c.biography} value={fields.biography} multiline maxLength={2000} editable={!disabled} onChangeText={v=>update('biography',v)}/>
          <Field label={c.qualifications} value={fields.qualificationsSummary} multiline maxLength={2000} editable={!disabled} onChangeText={v=>update('qualificationsSummary',v)}/>
          <Field label={c.experience} value={fields.experience} keyboardType="number-pad" maxLength={2} editable={!disabled} onChangeText={v=>update('experience',v)}/>
          <Field label={c.subjects} value={fields.subjects} multiline maxLength={2420} editable={!disabled} onChangeText={v=>update('subjects',v)}/>
          <Label muted>{c.labelHint}</Label>
          <Field label={c.languages} value={fields.languages} multiline maxLength={2420} editable={!disabled} onChangeText={v=>update('languages',v)}/>
          <Label muted>{c.labelHint}</Label>
          {dirty&&<Label>{c.unsaved}</Label>}
          <Button secondary title={c.save} disabled={disabled||!dirty} onPress={save}/>
        </>:<Details value={application} c={c}/>}
        {application.status==='DRAFT'&&!eligible&&<Label muted>{c.eligible}</Label>}
        {application.status==='DRAFT'&&<><Button title={c.submit} disabled={!canSubmit} onPress={()=>setConfirmation('submit')}/>
          {!canSubmit&&!busy&&<Label muted>{c.complete}</Label>}</>}
        {(application.status==='DRAFT'||application.status==='SUBMITTED')&&<Button secondary title={c.withdraw} disabled={disabled} onPress={()=>setConfirmation('withdraw')}/>}
        {confirmation&&<View style={{gap:12}}><Label>{confirmation==='submit'?c.confirmSubmit:c.confirmWithdraw}</Label>
          <Button title={c.confirm} disabled={busy||stale} onPress={()=>void mutate(()=>confirmation==='submit'?auth.submitTeacherApplication(application.version):auth.withdrawTeacherApplication(application.version))}/>
          <Button secondary title={c.cancel} disabled={busy} onPress={()=>setConfirmation(null)}/></View>}
      </Panel>
      {application.status==='APPROVED'&&<Panel><Label heading>{c.privateProfile}</Label><Label muted>{c.private}</Label>
        {profile?<><Label>{profile.displayName}</Label><Details value={profile} c={c}/></>:<Label>{c.profilePending}</Label>}
      </Panel>}
    </>}
    <Button secondary title={t.back} disabled={busy} onPress={()=>confirmDiscard(()=>router.replace('/account'))}/>
  </Screen>;
}
