import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import './i18n';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { ActivityIndicator, View, StyleSheet } from 'react-native';

import { AuthProvider, useAuth } from './app/context/AuthProvider';
import { useTranslation } from 'react-i18next';
import { AppApiBootstrap } from './src/auth/AppApiBootstrap';
import { tokenStorage } from './src/auth/tokenStorage';
import { getApiBaseUrl } from './src/config/apiConfig';
import { useMissionOverlayListener } from './src/hooks/useMissionOverlayListener';
import {
  navigationRef,
  flushPendingMissionNavigation,
} from './src/navigation/navigationRef';
import { attachPendingMissionAppStateListener } from './src/navigation/pendingMissionNavigation';
import { MissionScreen } from './src/screens/MissionScreen';
import { preloadImageClassifier } from './src/services/imageClassifier';
import { RealUsageTracker } from './src/components/RealUsageTracker';

import LandingPage from './LandingPage';
import WelcomePage from './WelcomePage';
import signin from './app/screens/signin';
import singup from './app/screens/singup';
import TodoList from './app/screens/TodoList';
import Getgift from './app/screens/Getgift';
import Messenger from './app/screens/Messenger';
import ParametrePage from './app/screens/ParametrePage';
import UpdatePage from './app/screens/UpdatePage';
import Home from './app/screens/Home';
import AccessPage from './app/screens/AccessPage';
import ForgotPassword from './app/screens/ForgotPassword';
import SafeGuardMonitorPage from './app/screens/SafeGuardMonitorPage';

export type RootStackParamList = {
  Landing: undefined;
  WelcomePage: undefined;
  signin: undefined;
  singup: undefined;
  TodoList: undefined;
  Getgift: undefined;
  Messenger: undefined;
  ParametrePage: undefined;
  UpdatePage: undefined;
  Home: undefined;
  Access: undefined;
  ForgotPassword: undefined;
  SafeGuardMonitor: undefined;
};

type DrawerParamList = {
  HomeScreen: undefined;
  TodoList: undefined;
  Getgift: undefined;
  Messenger: undefined;
  ParametrePage: undefined;
  UpdatePage: undefined;
  SafeGuardMonitor: undefined;
};

type LoggedInStackParamList = {
  AppMain: undefined;
  MissionScreen: {
    missionId: string;
    title: string;
    description: string;
    points: number;
    missionType: string;
    metadata: Record<string, unknown>;
  };
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Drawer = createDrawerNavigator<DrawerParamList>();
const LoggedInStack = createNativeStackNavigator<LoggedInStackParamList>();

const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Landing" component={LandingPage} />
    <Stack.Screen name="WelcomePage" component={WelcomePage} />
    <Stack.Screen name="signin" component={signin} />
    <Stack.Screen name="singup" component={singup} />
    <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
  </Stack.Navigator>
);

type MainDrawerNavigatorProps = {
  initialRouteName: keyof DrawerParamList;
};

const MainDrawerNavigator = ({ initialRouteName }: MainDrawerNavigatorProps) => {
  const { t } = useTranslation();

  return (
    <Drawer.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: styles.drawer,
        drawerInactiveTintColor: '#000',
        drawerActiveTintColor: '#007BFF',
        drawerActiveBackgroundColor: 'rgba(0, 123, 255, 0.15)',
        drawerLabelStyle: styles.drawerLabel,
        drawerItemStyle: styles.drawerItem,
      }}
      backBehavior="history"
    >
      <Drawer.Screen
        name="HomeScreen"
        component={Home as React.ComponentType<any>}
        options={{ drawerLabel: t('screens.drawerList.Home') }}
      />
      <Drawer.Screen
        name="TodoList"
        component={TodoList as React.ComponentType<any>}
        options={{ drawerLabel: t('screens.drawerList.TodoList') }}
      />
      <Drawer.Screen
        name="Getgift"
        component={Getgift as React.ComponentType<any>}
        options={{ drawerLabel: t('screens.drawerList.getGift') }}
      />
      <Drawer.Screen
        name="Messenger"
        component={Messenger as React.ComponentType<any>}
        options={{ drawerLabel: t('screens.drawerList.messenger') }}
      />
      <Drawer.Screen
        name="SafeGuardMonitor"
        component={SafeGuardMonitorPage as React.ComponentType<any>}
        options={{ drawerLabel: 'SafeGuard Monitor' }}
      />
      <Drawer.Screen
        name="ParametrePage"
        component={ParametrePage as React.ComponentType<any>}
        options={{ drawerLabel: t('screens.drawerList.ParmetrePage') }}
      />
      <Drawer.Screen
        name="UpdatePage"
        component={UpdatePage as React.ComponentType<any>}
        options={{ drawerLabel: t('screens.drawerList.updatePage') }}
      />
    </Drawer.Navigator>
  );
};

const HomeWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="HomeScreen" />
);
const TodoListWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="TodoList" />
);
const GetgiftWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="Getgift" />
);
const MessengerWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="Messenger" />
);
const SafeGuardMonitorWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="SafeGuardMonitor" />
);
const ParametrePageWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="ParametrePage" />
);
const UpdatePageWithDrawer = () => (
  <MainDrawerNavigator initialRouteName="UpdatePage" />
);

const AppStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Home" component={HomeWithDrawer} />
    <Stack.Screen name="TodoList" component={TodoListWithDrawer} />
    <Stack.Screen name="Getgift" component={GetgiftWithDrawer} />
    <Stack.Screen name="Messenger" component={MessengerWithDrawer} />
    <Stack.Screen name="SafeGuardMonitor" component={SafeGuardMonitorWithDrawer} />
    <Stack.Screen name="ParametrePage" component={ParametrePageWithDrawer} />
    <Stack.Screen name="UpdatePage" component={UpdatePageWithDrawer} />
    <Stack.Screen name="Access" component={AccessPage} />
  </Stack.Navigator>
);

const LoggedInNavigator = () => {
  const { pfeToken } = useAuth();

  useMissionOverlayListener();

  useEffect(() => {
    preloadImageClassifier();
    attachPendingMissionAppStateListener();
  }, []);

  return (
    <LoggedInStack.Navigator screenOptions={{ headerShown: false }}>
      <LoggedInStack.Screen name="AppMain" component={AppStack} />
      <LoggedInStack.Screen
        name="MissionScreen"
        component={MissionScreen}
        options={{
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
      {/* RealUsageTracker needs hasToken — runs in background when bridged */}
    </LoggedInStack.Navigator>
  );
};

const styles = StyleSheet.create({
  drawer: {
    backgroundColor: '#ECE378',
  },
  drawerLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  drawerItem: {
    borderRadius: 12,
    marginHorizontal: 10,
    marginVertical: 4,
  },
});

const RootNavigator = () => {
  const { user, isLoading, pfeToken } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        flushPendingMissionNavigation();
      }}
    >
      {user ? (
        <AppApiBootstrap
          baseUrl={getApiBaseUrl()}
          getAccessToken={() => tokenStorage.getToken()}
        >
          <View style={{ flex: 1 }}>
            <LoggedInNavigator />
            <RealUsageTracker hasToken={Boolean(pfeToken)} />
          </View>
        </AppApiBootstrap>
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
