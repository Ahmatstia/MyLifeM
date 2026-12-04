import { touchTarget, typography, space } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';

export const formInputBase = Object.assign(Object.create(null), {
  minHeight: 48,
  minWidth: 0,
  paddingHorizontal: 14,
  paddingVertical: 10,
  borderRadius: 18,
  borderWidth: 1.2,
  borderColor: botanical.ivoryLine,
  backgroundColor: botanical.ivoryCard,
  color: botanical.ink,
  fontFamily: botanicalFont.medium,
  fontSize: typography.bodyMedium.fontSize,
});

export const formInputCompact = Object.assign(Object.create(null), {
  minHeight: touchTarget.min,
  minWidth: 0,
  paddingHorizontal: 12,
  paddingVertical: 8,
  borderRadius: 16,
  color: botanical.ink,
  fontFamily: botanicalFont.medium,
  fontSize: typography.bodyMedium.fontSize,
});

export const formTextArea = Object.assign(Object.create(null), {
  minHeight: 92,
  textAlignVertical: 'top' as const,
});

export const formLabelSpacing = Object.assign(Object.create(null), {
  marginTop: space[3],
  marginBottom: space[2],
});
