import 'react-native-gesture-handler';
import React from 'react';
import './i18n';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { ActivityIndicator, View, StyleSheet } from 'react-native';

import { AuthProvider, useAuth } from './app/context/AuthProvider';
import { useTranslation } from 'react-i18next';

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
};

type DrawerParamList = {
  HomeScreen: undefined;
  TodoList: undefined;
  Getgift: undefined;
  Messenger: undefined;
  ParametrePage: undefined;
  UpdatePage: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Drawer = createDrawerNavigator<DrawerParamList>();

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
        options={{
          drawerLabel: t('screens.drawerList.Home'),
        }}
      />

      <Drawer.Screen
        name="TodoList"
        component={TodoList as React.ComponentType<any>}
        options={{
          drawerLabel: t('screens.drawerList.TodoList'),
        }}
      />

      <Drawer.Screen
        name="Getgift"
        component={Getgift as React.ComponentType<any>}
        options={{
          drawerLabel: t('screens.drawerList.getGift'),
        }}
      />

      <Drawer.Screen
        name="Messenger"
        component={Messenger as React.ComponentType<any>}
        options={{
          drawerLabel: t('screens.drawerList.messenger'),
        }}
      />

      <Drawer.Screen
        name="ParametrePage"
        component={ParametrePage as React.ComponentType<any>}
        options={{
          drawerLabel: t('screens.drawerList.ParmetrePage'),
        }}
      />

      <Drawer.Screen
        name="UpdatePage"
        component={UpdatePage as React.ComponentType<any>}
        options={{
          drawerLabel: t('screens.drawerList.updatePage'),
        }}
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
    <Stack.Screen name="ParametrePage" component={ParametrePageWithDrawer} />
    <Stack.Screen name="UpdatePage" component={UpdatePageWithDrawer} />
    <Stack.Screen name="Access" component={AccessPage} />
  </Stack.Navigator>
);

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
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? <AppStack /> : <AuthStack />}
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