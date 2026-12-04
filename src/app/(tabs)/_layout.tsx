import React, { useState, useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { Flag, ListTodo, Home, CalendarDays, Equal } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, layout } from '@/theme/tokens';
import { botanical, botanicalFont } from '@/features/tasks/presentation/components/botanical-tokens';
import { BottomNavButton, BottomNavIcon } from '@/shared/ui/bottom-nav-button';
import {
  AppSidebarDrawer,
  registerSidebarOpener,
} from '@/shared/ui/app-sidebar-drawer';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { motion } from '@/shared/ui/motion';
import { hapticSelection } from '@/shared/utils/haptics';

export const unstable_settings = {
  anchor: 'index',
};

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const bottomInset = Math.max(0, insets.bottom);
  const barWidth = Math.min(width - insets.left - insets.right - space[8], layout.maxWidth);
  const sideInset = Math.max(space[4], Math.round((width - barWidth) / 2));
  const [isSidebarVisible, setIsSidebarVisible] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    registerSidebarOpener(() => setIsSidebarVisible(true));
    return () => registerSidebarOpener(null);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: botanical.ivory }}>
      <Tabs
        backBehavior="initialRoute"
        safeAreaInsets={{ bottom: 0 }}
        screenListeners={{
          tabPress: () => hapticSelection(),
        }}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: botanical.ivory },
          animation: reducedMotion ? 'none' : 'shift',
          transitionSpec: {
            animation: 'timing',
            config: { duration: motion.duration.base, easing: motion.easing.enter },
          },
          tabBarHideOnKeyboard: true,
          tabBarButton: (props) => <BottomNavButton {...props} />,
          tabBarStyle: {
            position: 'absolute',
            left: 0,
            right: 0,
            marginHorizontal: sideInset,
            bottom: bottomInset + space[2],
            height: 70 + Math.max(0, fontScale - 1) * 20,
            backgroundColor: botanical.petrol,
            borderRadius: 36,
            borderWidth: 0,
            borderTopWidth: 0,
            paddingBottom: 4,
            paddingTop: 4,
            paddingHorizontal: 6,
            shadowColor: botanical.petrolDeep,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.18,
            shadowRadius: 16,
            elevation: 6,
          },
          tabBarActiveTintColor: botanical.ink,
          tabBarActiveBackgroundColor: 'transparent',
          tabBarInactiveTintColor: 'rgba(246, 239, 223, 0.85)',
          tabBarInactiveBackgroundColor: 'transparent',
          tabBarLabelPosition: 'below-icon',
          tabBarItemStyle: { marginHorizontal: 2 },
          tabBarIconStyle: { width: 32, height: 24 },
          tabBarLabelStyle: {
            fontSize: 11,
            lineHeight: 14,
            fontFamily: botanicalFont.bold,
            marginTop: 2,
          },
        }}
      >
        <Tabs.Screen
          name="targets"
          options={{
            title: 'Target',
            tabBarIcon: ({ focused }) => (
              <BottomNavIcon icon={Flag} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="tasks"
          options={{
            title: 'Tugas',
            tabBarIcon: ({ focused }) => (
              <BottomNavIcon icon={ListTodo} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="index"
          options={{
            title: 'Hari ini',
            tabBarIcon: ({ focused }) => (
              <BottomNavIcon icon={Home} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="agenda"
          options={{
            title: 'Kalender',
            tabBarIcon: ({ focused }) => (
              <BottomNavIcon icon={CalendarDays} focused={focused} />
            ),
          }}
        />
        <Tabs.Screen
          name="menu"
          options={{
            title: 'Menu',
            tabBarIcon: ({ focused }) => (
              <BottomNavIcon icon={Equal} focused={focused} />
            ),
          }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              setIsSidebarVisible(true);
            },
          }}
        />
        <Tabs.Screen name="projects" options={{ href: null }} />
      </Tabs>

      <AppSidebarDrawer
        visible={isSidebarVisible}
        onClose={() => setIsSidebarVisible(false)}
      />
    </View>
  );
}
