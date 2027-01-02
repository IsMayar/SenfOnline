export const classroomViews = [
 'teacher-group-lobby','student-group-lobby','teacher-private-lobby','student-private-lobby','waiting-room','admit-student','teacher-group-class','student-group-class','teacher-private-class','student-private-class','active-speaker','class-chat','participants','raise-hand','hand-queue','share-screen-selection','teacher-screen-sharing','student-screen-sharing','teacher-whiteboard','student-whiteboard','device-settings','more-controls','request-recording','recording-consent','teacher-recording','student-recording','recording-blocked','withdraw-consent','low-bandwidth','reconnecting','permission-blocked','report-concern','end-class','leave-class','student-summary','teacher-summary','recording-processing','review-recording','student-replay','student-more-controls','session-ended'
] as const;
export type ClassroomView = typeof classroomViews[number];
export const classroomPath = (view:ClassroomView) => '/classroom-design-preview/'+view;
export const isClassroomView = (view:string):view is ClassroomView => classroomViews.some(v=>v===view);
export function isTeacher(view:ClassroomView) {
 return view.startsWith('teacher-') || ['admit-student','hand-queue','share-screen-selection','more-controls','request-recording','recording-blocked','end-class','recording-processing','review-recording'].includes(view);
}
export const isPrivate = (view:ClassroomView)=>view.includes('private');
export const isLobby = (view:ClassroomView)=>view.endsWith('lobby')||view==='waiting-room'||view==='permission-blocked';
export const isSummary = (view:ClassroomView)=>view.endsWith('summary')||view==='recording-processing'||view==='session-ended';
export const isReplay = (view:ClassroomView)=>view==='review-recording'||view==='student-replay';
export const isLive = (view:ClassroomView)=>!isLobby(view)&&!isSummary(view)&&!isReplay(view);
export const classFor = (view:ClassroomView):ClassroomView => isTeacher(view)?(isPrivate(view)?'teacher-private-class':'teacher-group-class'):(isPrivate(view)?'student-private-class':'student-group-class');
