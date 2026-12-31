export const courseStatuses = ['DRAFT','SUBMITTED','CHANGES_REQUESTED','APPROVED','REJECTED','PUBLISHED'] as const;
export type CourseStatus = typeof courseStatuses[number];
export type CourseReviewStatus = Exclude<CourseStatus,'DRAFT'>;
export type CourseDecision = Exclude<CourseReviewStatus,'SUBMITTED'>;
export type CourseClassType = 'PRIVATE'|'GROUP';
export type CourseDraft = {
  title:string; description:string|null; categoryCode:string; subjectCode:string;
  classType:CourseClassType; capacity:number; languages:string[]; learningObjectives:string[];
};
export type CourseSummary = Pick<CourseDraft,'title'|'categoryCode'|'subjectCode'|'classType'|'capacity'> & {
  id:string; status:CourseStatus; version:number; updatedAt:string;
};
export type CourseReviewEvent = {
  reviewedVersion:number; decision:CourseDecision; reasonCode:string; decidedAt:string;
};
export type CourseDetail = CourseSummary & CourseDraft & {
  createdAt:string; submittedAt:string|null; publishedAt:string|null;
  stagingOnly:boolean; publicVisible:boolean; reviewHistory:CourseReviewEvent[];
};
export type CourseQueueItem = Pick<CourseSummary,'id'|'title'|'version'> & {
  status:CourseReviewStatus; submittedAt:string;
};
export type CoursePage<T> = {items:T[];nextOffset:number|null};
export type CatalogEntry = {code:string;name:string};
export const courseDecisionReasons = {
  APPROVED:['CONTENT_ACCEPTED'],
  CHANGES_REQUESTED:['DESCRIPTION_INCOMPLETE','OBJECTIVES_UNCLEAR','CONTENT_NEEDS_REVISION'],
  REJECTED:['POLICY_VIOLATION','CONTENT_UNSUITABLE'],
  PUBLISHED:['APPROVED_FOR_STAGING'],
} as const satisfies Record<CourseDecision,readonly string[]>;
export type CourseReason = typeof courseDecisionReasons[CourseDecision][number];
