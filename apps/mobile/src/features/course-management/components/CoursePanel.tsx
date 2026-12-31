import type { ReactNode } from 'react';
import { View, Text } from 'react-native';
import { usePreferences } from '@/features/preferences/providers/PreferencesProvider';
import { courseCopy } from '@senfonline/i18n';
import type { CourseStatus } from '@senfonline/api-client';

export function CoursePanel({children}: {children: ReactNode}) {
  const { colors }=usePreferences();
  return <View style={{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:16,padding:16,gap:14}}>{children}</View>;
}
export function CourseBadge({status}: {status: CourseStatus}) {
  const {colors,locale,rtl}=usePreferences();
  return <Text style={{color:colors.primary,fontWeight:'700',fontSize:15,textAlign:rtl?'right':'left'}}>{courseCopy[locale][status]}</Text>;
}
