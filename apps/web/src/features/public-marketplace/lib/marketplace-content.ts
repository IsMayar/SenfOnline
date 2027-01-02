// Reference category treatments are decorative, not catalog or pricing authority.
export const subjectStyles = [
 ['languages','Aa','Languages','English, Arabic & more','#E3F3EF','#0F766E'],
 ['mathematics','123','Mathematics','All levels','#E8EEF7','#3D5B88'],
 ['technology','{ }','Technology','Coding & digital skills','#F4EAE1','#935B32'],
 ['science','H2O','Science','Physics, chemistry','#E8F3F5','#287489'],
 ['religious-studies','Q','Quran & Islamic studies','Reading & Tajweed','#F1E9F6','#735299'],
 ['career','CV','Career skills','Professional growth','#F9F1DD','#9A742B'],
 ['school','ABC','School & early learning','','#F9F1DD','#8A6929'],
 ['humanities','H','Humanities & society','','#E7EDF5','#496688'],
 ['business','B','Business & finance','','#E1EFE6','#38684D'],
 ['arts','A','Arts & design','','#F1E9F6','#735299'],
 ['health','+','Health sciences','','#E8F3F5','#287489'],
 ['test-preparation','AP','Exams & academic support','','#E8EEF7','#3D5B88'],
] as const;
export function subjectStyle(code:string,name:string){
 return subjectStyles.find(s=>s[0]===code||name.toLowerCase().includes(s[2].toLowerCase()))??[code,name.slice(0,2),name,'','#E3F3EF','#0F766E'] as const;
}
export const homeSteps=[
 ['Find your teacher','Compare subjects, teaching languages and available times.'],
 ['Choose a live class','Book an individual lesson or enroll in a group course.'],
 ['Learn together','Join your teacher live and revisit eligible shared recordings.'],
] as const;
export const teacherBenefits=[
 ['Live private & group classes','Choose one-to-one lessons or teach multiple students in a live group.'],
 ['Teach in any language','Share your expertise in your preferred teaching language, across subjects.'],
 ['Manage your schedule','Set your availability, define your class offering and manage bookings in one place.'],
] as const;
export const teacherSteps=[
 ['Create your account','Register as a teacher and provide your basic account information.'],
 ['Complete your application','Add your teaching profile, subjects, experience and relevant qualifications.'],
 ['Admin review','The SenfOnline team reviews your application. Teaching is enabled only after approval.'],
 ['Publish & teach live','Create classes, set your schedule and welcome students to your online classroom.'],
] as const;
export const teacherQuestions=[
 ['What can I teach?','Teach subjects you are qualified to offer in any language, for students at the appropriate level.'],
 ['Can I upload recorded courses?','No. SenfOnline focuses on live teaching. Session replays may be shared with enrolled students only when recording is permitted and consent is obtained.'],
 ['How much does SenfOnline charge?','SenfOnline receives 15% commission on each purchase. The teacher share is 85% before other applicable fees, taxes or adjustments.'],
 ['How will I receive my earnings?','Payout methods and applicable conditions will be confirmed before launch.'],
] as const;
