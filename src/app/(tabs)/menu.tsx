import React from 'react';
import { Redirect } from 'expo-router';

// The Menu tab opens the shared drawer through its tabPress listener; redirect direct deep links cleanly.
export default function MenuRoute() {
  return <Redirect href="/(tabs)" />;
}
