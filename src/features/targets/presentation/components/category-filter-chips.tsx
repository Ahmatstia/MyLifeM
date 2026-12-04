import React from 'react';
import {
  ScrollView,
  Pressable,
  View,
  Text,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import { radius } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { animateLayout } from '@/shared/ui/motion';
import { hapticSelection } from '@/shared/utils/haptics';
import type { CategoryWithCount } from '@/features/categories/domain/entities/category.entity';

export interface CategoryFilterChipsProps {
  categories: CategoryWithCount[];
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  style?: ViewStyle;
}

export const CategoryFilterChips: React.FC<CategoryFilterChipsProps> = ({
  categories,
  selectedCategoryId,
  onSelectCategory,
  style,
}) => {
  const isAllSelected = selectedCategoryId === null;

  return (
    <View style={[styles.container, style]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          onPress={() => {
            if (!isAllSelected) {
              hapticSelection();
              animateLayout();
            }
            onSelectCategory(null);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: isAllSelected }}
          style={({ pressed }) => [
            styles.chip,
            isAllSelected ? styles.chipSelected : styles.chipUnselected,
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              isAllSelected ? styles.chipTextSelected : styles.chipTextUnselected,
            ]}
          >
            Semua
          </Text>
        </Pressable>

        {categories.map((cat) => {
          const isSelected = selectedCategoryId === cat.id;

          return (
            <Pressable
              key={cat.id}
              onPress={() => {
                if (!isSelected) {
                  hapticSelection();
                  animateLayout();
                }
                onSelectCategory(cat.id);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.chip,
                isSelected ? styles.chipSelected : styles.chipUnselected,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  isSelected ? styles.chipTextSelected : styles.chipTextUnselected,
                ]}
              >
                {cat.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 0,
    flexShrink: 0,
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: botanical.petrol,
    borderWidth: 1,
    borderColor: botanical.petrol,
  },
  chipUnselected: {
    backgroundColor: botanical.ivoryCard,
    borderWidth: 1,
    borderColor: botanical.ivoryLine,
  },
  chipText: {
    fontSize: 14,
    lineHeight: 18,
  },
  chipTextSelected: {
    fontFamily: botanicalFont.extrabold,
    color: botanical.citron,
  },
  chipTextUnselected: {
    fontFamily: botanicalFont.bold,
    color: botanical.ink,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.95 }],
  },
});
