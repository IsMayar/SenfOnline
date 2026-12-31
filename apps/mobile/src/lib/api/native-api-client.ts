import { Platform } from 'react-native';
import { NativeAuthClient } from '@senfonline/api-client';
export const auth = new NativeAuthClient(
  process.env.EXPO_PUBLIC_SENF_API_ORIGIN ?? '',
  Platform.OS !== 'web' && process.env.EXPO_PUBLIC_SENF_NATIVE_AUTH_ENABLED === 'true',
  fetch,
  process.env.EXPO_PUBLIC_SENF_NATIVE_TEACHER_ENABLED === 'true',
  process.env.EXPO_PUBLIC_SENF_NATIVE_COURSES_ENABLED === 'true',
);
