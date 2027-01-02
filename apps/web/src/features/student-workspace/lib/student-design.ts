export const studentScreens = ['dashboard','my-courses','course-detail','private-lessons','lesson-detail','calendar','recordings','recording-player','messages','conversation','favorites','purchases','purchase-detail','notifications','profile','preferences','security','support','reschedule','empty-learning','workspace-menu'] as const;
export type StudentView = typeof studentScreens[number];
export function isStudentView(value:string):value is StudentView { return studentScreens.some(screen=>screen===value); }
export const activeView = (view:StudentView):StudentView => ({'course-detail':'my-courses','empty-learning':'my-courses','lesson-detail':'private-lessons','reschedule':'private-lessons','recording-player':'recordings','conversation':'messages','purchase-detail':'purchases','preferences':'profile','security':'profile'} as Partial<Record<StudentView,StudentView>>)[view]??view;
export const studentNav = [
 ['dashboard','Dashboard','home'],['my-courses','My courses','book'],['private-lessons','Private lessons','user'],['calendar','Calendar','calendar'],['recordings','Recordings','play'],['messages','Messages','message'],['favorites','Saved','heart'],['purchases','Purchases','wallet'],['notifications','Notifications','bell'],['profile','Settings','settings'],['support','Help center','help']
] as const;
export const initials=(name:string)=>name.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join('')||'S';
