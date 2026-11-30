/**
 * Bottom tab navigator — Rider and Driver tabs.
 *
 * The active tab is determined by the user's role, but both tabs are
 * always accessible so a user can switch roles without logging out.
 */

import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, font } from '@/theme';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function TabIcon({ name, focused }: { name: IoniconName; focused: boolean }) {
  return (
    <Ionicons
      name={name}
      size={24}
      color={focused ? colors.primary : colors.textSub}
    />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle:          { backgroundColor: colors.bg },
        headerTintColor:      colors.text,
        headerTitleStyle:     { fontWeight: '600', color: colors.text },
        headerShadowVisible:  false,
        tabBarStyle: {
          backgroundColor:   colors.surface,
          borderTopColor:    colors.border,
          borderTopWidth:    1,
          height:            64,
          paddingBottom:     12,
        },
        tabBarActiveTintColor:   colors.primary,
        tabBarInactiveTintColor: colors.textSub,
        tabBarLabelStyle: {
          fontSize:   font.size.xs,
          fontWeight: font.weight.medium,
          marginTop:  -4,
        },
      }}
    >
      <Tabs.Screen
        name="rider"
        options={{
          title:         'My Trips',
          headerShown:   false,
          tabBarLabel:   'Rider',
          tabBarIcon:    ({ focused }) => <TabIcon name={focused ? 'bag' : 'bag-outline'} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="driver"
        options={{
          title:         'Open Trips',
          headerShown:   false,
          tabBarLabel:   'Driver',
          tabBarIcon:    ({ focused }) => <TabIcon name={focused ? 'car' : 'car-outline'} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
